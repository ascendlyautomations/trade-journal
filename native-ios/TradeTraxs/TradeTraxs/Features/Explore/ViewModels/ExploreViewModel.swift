import Foundation
import Observation

@Observable
@MainActor
final class ExploreViewModel {
    enum Phase: Equatable {
        case idle
        case loading
        case loaded
        case failed(String)
    }

    enum SearchPhase: Equatable {
        case idle
        case searching
        case failed(String)
    }

    private(set) var phase: Phase = .idle
    private(set) var searchPhase: SearchPhase = .idle
    private(set) var searchPeople: [ExploreTraderSuggestion] = []
    private(set) var searchRooms: [ExploreRoomSuggestion] = []

    private let joinCoordinator: TradeRoomJoinActionCoordinator
    private(set) var isLoadingMoreTraders = false
    var searchText = ""

    private let explore: any ExploreRepository
    private let search: any SearchRepository
    private let profiles: any ProfileRepository
    private let rooms: any RoomRepository
    private let session: any SessionProviding
    private let detailCache: DetailPresentationCache
    private let navigationCoordinator: NavigationCoordinator
    private let store: ExploreSessionStore
    private let rpc: (any RPCClient)?
    private let messages: (any MessageRepository)?

    private var viewerID: ProfileID?
    @ObservationIgnored private nonisolated(unsafe) var blockListObserver: NSObjectProtocol?
    private var bootstrapTask: Task<Void, Never>?
    private var searchTask: Task<Void, Never>?
    private var searchGeneration: UInt64 = 0
    private var enrichTask: Task<Void, Never>?
    private var hydrateTask: Task<Void, Never>?
    private var suggestedTradersPrepareTask: Task<Void, Never>?
    private var liveTradersTask: Task<Void, Never>?
    @ObservationIgnored private var liveTradersVisitFetched = false
    @ObservationIgnored private var liveTradersLoadGeneration: UInt64 = 0
    private var inFlightFollow: Set<ProfileID> = []

    private(set) var liveTradersNow: [ExploreLiveTraderNow] = []
    private(set) var liveTradersLoading = false
    private(set) var liveTradersError: String?

    #if DEBUG
    private(set) var lastProbe: ExploreLoadProbe.Snapshot?
    #endif

    init(
        explore: any ExploreRepository,
        search: any SearchRepository,
        profiles: any ProfileRepository,
        rooms: any RoomRepository,
        session: any SessionProviding,
        detailCache: DetailPresentationCache,
        navigationCoordinator: NavigationCoordinator,
        store: ExploreSessionStore? = nil,
        rpc: (any RPCClient)? = nil,
        joinCoordinator: TradeRoomJoinActionCoordinator? = nil,
        messages: (any MessageRepository)? = nil
    ) {
        self.explore = explore
        self.search = search
        self.profiles = profiles
        self.rooms = rooms
        self.session = session
        self.detailCache = detailCache
        self.navigationCoordinator = navigationCoordinator
        self.store = store ?? .shared
        self.rpc = rpc
        self.joinCoordinator = joinCoordinator ?? .shared
        self.messages = messages
        blockListObserver = DiscoveryBlockedPeersObserver.install(messages: messages) { [weak self] in
            self?.applyBlockedPeersToVisibleDiscovery()
        }
    }

    deinit {
        if let blockListObserver {
            NotificationCenter.default.removeObserver(blockListObserver)
        }
    }

    var suggestedTraders: [ExploreTraderSuggestion] {
        let base = FeedBlockedAuthorsFilter.shared.filterTraderSuggestions(store.suggestedTraders)
        return ExploreSuggestedTradersSelection.discoverableAvatarFirst(
            base,
            viewerID: viewerID,
            followingIDs: store.viewerFollowingIDs,
            profile: { resolvedProfile(for: $0) }
        )
    }

    var homeSuggestedTraders: [ExploreTraderSuggestion] {
        ExploreSuggestedTradersSelection.homePreview(
            homeSuggestedTraderPool(),
            viewerID: viewerID,
            followingIDs: store.viewerFollowingIDs,
            profile: { resolvedProfile(for: $0) }
        )
    }

    private func homeSuggestedTraderPool() -> [ExploreTraderSuggestion] {
        var seen = Set<ProfileID>()
        var merged: [ExploreTraderSuggestion] = []
        let home = FeedBlockedAuthorsFilter.shared.filterTraderSuggestions(store.homeSuggestedTraders)
        let directory = FeedBlockedAuthorsFilter.shared.filterTraderSuggestions(store.suggestedTraders)
        for trader in home where seen.insert(trader.id).inserted {
            merged.append(trader)
        }
        for trader in directory where seen.insert(trader.id).inserted {
            merged.append(trader)
        }
        return merged
    }
    var suggestedRooms: [ExploreRoomSuggestion] { store.suggestedRooms }
    var popularRooms: [ExploreRoomSuggestion] { store.popularRooms }

    /// Suggested discovery rows, excludes rooms the viewer already joined (inbox / RPC flags).
    var suggestedTradeRooms: [ExploreRoomSuggestion] {
        let joinedInbox = Set(MessagesInboxStore.shared.rooms.map(\.id))
        func eligible(_ rooms: [ExploreRoomSuggestion]) -> [ExploreRoomSuggestion] {
            rooms.filter { room in
                !joinedInbox.contains(room.id)
                    && room.isJoined != true
                    && room.isMember != true
            }
        }
        let fromSuggested = eligible(suggestedRooms)
        if !fromSuggested.isEmpty { return fromSuggested }
        return eligible(popularRooms)
    }

    var followRevision: Int { FollowMutationCoordinator.shared.revision }
    var viewerFollowingIDs: Set<ProfileID> { store.viewerFollowingIDs }
    var tradersFailedMessage: String? { store.tradersFailedMessage }
    var roomsFailedMessage: String? { store.roomsFailedMessage }
    var canLoadMoreTraders: Bool { store.tradersNextCursor != nil }

    var isSearching: Bool {
        searchText.trimmingCharacters(in: .whitespacesAndNewlines).count >= 2
    }

    var showsSearchEmpty: Bool {
        isSearching
            && searchPhase == .idle
            && searchPeople.isEmpty
            && searchRooms.isEmpty
    }

    var showsDiscoveryEmpty: Bool {
        phase == .loaded
            && !isSearching
            && suggestedTraders.isEmpty
            && suggestedTradeRooms.isEmpty
    }

    func loadIfNeeded() {
        if store.hasBootstrapped {
            phase = .loaded
            guard hydrateTask == nil else { return }
            hydrateTask = Task {
                defer { hydrateTask = nil }
                await resolveViewerID()
                await DiscoveryBlockedPeersObserver.sync(messages: messages, force: false)
                applyBlockedPeersToVisibleDiscovery()
            }
            return
        }
        guard bootstrapTask == nil else { return }
        bootstrapTask = Task {
            await resolveViewerID()
            await bootstrap()
            bootstrapTask = nil
        }
    }

    /// Called when Explore becomes visible, one fetch per visit (see `exploreScreenDidDisappear`).
    func exploreScreenDidAppear(imagePipeline: any ImagePipeline) {
        loadLiveTradersForVisit()
        suggestedTradersPrepareTask?.cancel()
        suggestedTradersPrepareTask = Task {
            guard !Task.isCancelled else { return }
            await prefetchHomeSuggestedTraderAvatars(imagePipeline: imagePipeline)
        }
    }

    func exploreScreenDidDisappear() {
        liveTradersVisitFetched = false
        liveTradersLoadGeneration &+= 1
        liveTradersTask?.cancel()
        liveTradersTask = nil
        suggestedTradersPrepareTask?.cancel()
        suggestedTradersPrepareTask = nil
    }

    func resolvedProfile(for trader: ExploreTraderSuggestion) -> Profile {
        var merged = trader.profile
        if let cached = detailCache.profile(id: trader.id) {
            merged = merged.mergingCachedPresentation(with: cached)
        }
        return merged
    }

    func refresh() async {
        bootstrapTask?.cancel()
        liveTradersTask?.cancel()
        store.invalidate()
        phase = .loading
        await DiscoveryBlockedPeersObserver.sync(messages: messages, force: true)
        await bootstrap()
        loadLiveTradersForVisit(force: true)
    }

    func searchChanged() {
        searchTask?.cancel()
        searchGeneration &+= 1
        let generation = searchGeneration
        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard query.count >= 2 else {
            searchPeople = []
            searchRooms = []
            searchPhase = .idle
            return
        }

        #if DEBUG
        let forceFixtures = ProcessInfo.processInfo.arguments.contains("-uitesting-explore-search")
            || ProcessInfo.processInfo.arguments.contains("-uitesting-explore-home")
        #else
        let forceFixtures = false
        #endif

        if viewerID == DemoExperienceSupport.profileID {
            let lowered = query.lowercased()
            let exclude = viewerID ?? DemoExperienceSupport.profileID
            let matches = DemoGraph.traders(excluding: exclude).filter {
                $0.profile.displayName.lowercased().contains(lowered)
                    || $0.profile.username.lowercased().contains(lowered)
            }
            searchPeople = FeedBlockedAuthorsFilter.shared.filterTraderSuggestions(matches)
            searchRooms = []
            return
        }
        if forceFixtures || (viewerID.map(isLocalDevelopment) ?? false) {
            let lowered = query.lowercased()
            let exclude = viewerID ?? ExploreFixtures.viewerID
            let matches = ExploreFixtures.traders(excluding: exclude).filter {
                $0.profile.displayName.lowercased().contains(lowered)
                    || $0.profile.username.lowercased().contains(lowered)
            }
            searchPeople = FeedBlockedAuthorsFilter.shared.filterTraderSuggestions(matches)
            searchRooms = ExploreFixtures.rooms().filter {
                $0.name.lowercased().contains(lowered) || $0.slug.lowercased().contains(lowered)
            }
            // Broaden screenshot/demo search so "alex" hits people while rooms stay discoverable.
            #if DEBUG
            if searchRooms.isEmpty, forceFixtures {
                searchRooms = ExploreFixtures.rooms()
            }
            #endif
            searchPhase = .idle
            return
        }

        searchPhase = .searching
        searchTask = Task {
            try? await Task.sleep(nanoseconds: 300_000_000)
            guard !Task.isCancelled, generation == searchGeneration else { return }
            await performSearch(query: query, generation: generation)
        }
    }

    func loadMoreTradersIfNeeded() {
        guard canLoadMoreTraders, !isLoadingMoreTraders, !isSearching else { return }
        isLoadingMoreTraders = true
        Task {
            defer { isLoadingMoreTraders = false }
            await loadMoreTraders()
        }
    }

    func isFollowing(_ trader: ExploreTraderSuggestion) -> Bool {
        guard let viewerID else { return viewerFollowingIDs.contains(trader.id) }
        return FollowMutationCoordinator.shared.isFollowing(viewer: viewerID, target: trader.id)
    }

    func showsFollowControl(for trader: ExploreTraderSuggestion) -> Bool {
        guard let viewerID else { return true }
        return viewerID != trader.id
    }

    var authenticatedProfileID: ProfileID? { viewerID }

    var pendingUnfollow: ExploreTraderSuggestion?

    /// Search results, optimistic follow/unfollow without confirmation (matches Suggested Traders).
    func toggleSearchFollow(_ trader: ExploreTraderSuggestion) {
        Task {
            await resolveViewerID()
            guard let viewerID, viewerID != trader.id else { return }
            if AppLaunchController.shared.isDemoExperienceActive {
                DemoModeAuthGatePresenter.shared.requireAuthentication()
                return
            }
            guard !inFlightFollow.contains(trader.id) else { return }
            performFollowChange(trader, currentlyFollowing: isFollowing(trader))
        }
    }

    func toggleFollow(_ trader: ExploreTraderSuggestion) {
        Task {
            await resolveViewerID()
            guard let viewerID, viewerID != trader.id else { return }
            if AppLaunchController.shared.isDemoExperienceActive {
                DemoModeAuthGatePresenter.shared.requireAuthentication()
                return
            }
            guard !inFlightFollow.contains(trader.id) else { return }
            if isFollowing(trader) {
                ExperienceHaptics.play(.warning)
                pendingUnfollow = trader
                return
            }
            performFollowChange(trader, currentlyFollowing: false)
        }
    }

    func confirmUnfollow() {
        guard let trader = pendingUnfollow else { return }
        pendingUnfollow = nil
        performFollowChange(trader, currentlyFollowing: true)
    }

    private func performFollowChange(_ trader: ExploreTraderSuggestion, currentlyFollowing: Bool) {
        guard let viewerID else { return }
        ExperienceHaptics.play(.selection)
        inFlightFollow.insert(trader.id)
        let next = !currentlyFollowing
        FollowMutationCoordinator.shared.applyEdgeChange(
            viewer: viewerID,
            target: trader.id,
            isFollowing: next
        )
        patchSearchPersonFollowerCount(trader.id, delta: next ? 1 : -1)

        Task {
            defer { inFlightFollow.remove(trader.id) }
            do {
                if currentlyFollowing {
                    try await profiles.unfollow(from: viewerID, to: trader.id)
                } else {
                    try await profiles.follow(from: viewerID, to: trader.id)
                }
            } catch {
                FollowMutationCoordinator.shared.applyEdgeChange(
                    viewer: viewerID,
                    target: trader.id,
                    isFollowing: currentlyFollowing
                )
                patchSearchPersonFollowerCount(trader.id, delta: currentlyFollowing ? 1 : -1)
            }
        }
    }

    private func patchSearchPersonFollowerCount(_ id: ProfileID, delta: Int) {
        guard let index = searchPeople.firstIndex(where: { $0.id == id }) else { return }
        var person = searchPeople[index]
        person.followerCount = max(0, person.followerCount + delta)
        searchPeople[index] = person
    }

    func openTrader(_ trader: ExploreTraderSuggestion) {
        ExperienceHaptics.play(.selection)
        detailCache.seed(trader.profile)
        if trader.id == viewerID {
            navigationCoordinator.open(.tab(.profile))
            navigationCoordinator.open(.popToRoot(.profile))
            return
        }
        navigationCoordinator.open(.feed(.profile(trader.id)))
    }

    func openRoom(_ room: ExploreRoomSuggestion) {
        ExperienceHaptics.play(.selection)
        TradeRoomDiscoveryMemberCountCache.record(room)
        navigationCoordinator.open(.feed(.room(room.id)))
    }

    func openLiveTraderProfile(_ item: ExploreLiveTraderNow) {
        ExperienceHaptics.play(.selection)
        if item.broadcasterProfileID == viewerID {
            navigationCoordinator.open(.tab(.profile))
            navigationCoordinator.open(.popToRoot(.profile))
            return
        }
        navigationCoordinator.open(.feed(.profile(item.broadcasterProfileID)))
    }

    func watchLiveTrader(_ item: ExploreLiveTraderNow) {
        let roomTitle = {
            let custom = item.streamTitle?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return custom.isEmpty ? item.roomName : custom
        }()
        guard RoomBroadcastCoordinator.shared.beginPendingWatchJoin(
            roomID: item.roomID,
            roomTitle: roomTitle
        ) != nil else {
            return
        }
        ExperienceHaptics.play(.selection)
        if let slug = item.roomSlug?.trimmingCharacters(in: .whitespacesAndNewlines), !slug.isEmpty {
            RoomNavigationFocusStore.shared.registerRoomAlias([item.roomID, RoomID(slug)])
        }
        RoomNavigationFocusStore.shared.seed(
            roomID: item.roomID,
            sectionID: nil,
            messageID: nil,
            openLiveBroadcast: true
        )
        navigationCoordinator.open(.feed(.room(item.roomID)))
    }

    func retryLiveTraders() {
        loadLiveTradersForVisit(force: true)
    }

    private func loadLiveTradersForVisit(force: Bool = false) {
        if liveTradersVisitFetched, !force { return }
        if liveTradersLoading, !force { return }
        liveTradersTask?.cancel()
        liveTradersLoadGeneration &+= 1
        let generation = liveTradersLoadGeneration
        liveTradersTask = Task {
            await loadLiveTraders(generation: generation)
        }
    }

    func joinSearchRoom(_ room: ExploreRoomSuggestion) async {
        await resolveViewerID()
        guard let viewerID else { return }
        let prior = joinState(for: room.id)
        guard TradeRoomJoinPresentation.isInteractive(prior) else { return }

        let inboxStore = MessagesInboxStore.shared
        let result = await joinCoordinator.performJoinAction(
            room: room,
            viewerID: viewerID,
            rooms: rooms,
            inboxStore: inboxStore
        )

        if result == .joined {
            patchSearchRoomJoined(room.id)
        } else if result == .requested {
            patchSearchRoomRequested(room.id)
        }
    }

    func leaveSearchRoom(_ room: ExploreRoomSuggestion) async {
        await resolveViewerID()
        guard let viewerID else { return }
        guard room.ownerProfileID != viewerID else { return }
        guard joinState(for: room.id) == .joined else { return }
        let inboxStore = MessagesInboxStore.shared
        ExperienceHaptics.play(.warning)
        do {
            try await rooms.leave(roomID: room.id, profileID: viewerID)
            TradeRoomMembershipSync.applyLeft(
                roomID: room.id,
                viewerID: viewerID,
                inboxStore: inboxStore
            )
            SessionTradeRoomsDiscoveryStore.shared.invalidate(viewerID: viewerID)
            patchSearchRoomLeft(room.id)
            ExperienceHaptics.play(.success)
        } catch {
            ExperienceHaptics.play(.warning)
        }
    }

    func joinState(for roomID: RoomID) -> TradeRoomDiscoveryJoinState {
        if let room = searchRooms.first(where: { $0.id == roomID }) {
            let joined = room.isJoined == true
                || joinCoordinator.isJoined(roomID: roomID, inboxStore: MessagesInboxStore.shared)
            return joinCoordinator.effectiveState(for: room, isJoined: joined)
        }
        if joinCoordinator.isJoined(roomID: roomID, inboxStore: MessagesInboxStore.shared) { return .joined }
        return joinCoordinator.mutationStates[roomID] ?? .idle
    }

    private func patchSearchRoomRequested(_ roomID: RoomID) {
        if let index = searchRooms.firstIndex(where: { $0.id == roomID }) {
            searchRooms[index].viewerJoinRequestState = .pending
        }
    }

    func openLeaderboards() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.open(.feed(.leaderboard))
    }

    func openSuggestedTraders() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.open(.feed(.suggestedTraders))
    }

    func openTradeRooms() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.open(.feed(.rooms))
    }

    // MARK: - Private

    private func loadLiveTraders(generation: UInt64) async {
        liveTradersLoading = true
        liveTradersError = nil
        defer {
            liveTradersLoading = false
            liveTradersTask = nil
        }
        do {
            let items = try await explore.liveTradersNow(limit: 12)
            guard generation == liveTradersLoadGeneration else { return }
            guard !Task.isCancelled else { return }
            liveTradersNow = items
            liveTradersError = nil
            liveTradersVisitFetched = true
        } catch {
            guard generation == liveTradersLoadGeneration else { return }
            guard !Self.shouldSuppressLiveTradersError(error) else { return }
            liveTradersNow = []
            liveTradersError = "Couldn't load live traders."
        }
    }

    private static func shouldSuppressLiveTradersError(_ error: Error) -> Bool {
        if Task.isCancelled { return true }
        if error is CancellationError { return true }
        if case AppError.cancelled = error { return true }
        if case AppError.transport(let network) = error, network == .cancelled { return true }
        if let network = error as? NetworkError, network == .cancelled { return true }
        return false
    }

    private func bootstrap() async {
        #if DEBUG
        ExploreLoadProbe.beginBootstrap()
        #endif
        phase = store.hasBootstrapped ? .loaded : .loading

        if let raw = await session.currentUserID?.rawValue {
            viewerID = ProfileID(raw)
        }
        await DiscoveryBlockedPeersObserver.sync(messages: messages, force: false)

        if let viewerID, viewerID == DemoExperienceSupport.profileID {
            let traders = DemoGraph.traders(excluding: viewerID)
            let rooms = [
                ExploreRoomSuggestion(
                    id: DemoExploreTradeRoom.roomID,
                    name: DemoExploreTradeRoom.room().name,
                    slug: DemoExploreTradeRoom.room().slug,
                    description: DemoExploreTradeRoom.room().description,
                    memberCount: DemoExploreTradeRoom.room().memberCount,
                    ownerProfileID: DemoExploreTradeRoom.hostProfileID,
                    roomKind: .community,
                    isJoined: false,
                    isMember: false
                )
            ]
            DemoGraph.seedFeedCache(detailCache, viewerID: viewerID)
            store.applyBootstrap(
                traders: traders,
                rooms: rooms,
                suggestedRooms: rooms,
                following: Set(DemoGraph.following().map(\.id)),
                tradersNextCursor: nil
            )
            phase = .loaded
            bootstrapTask = nil
            return
        }

        if let viewerID, isLocalDevelopment(viewerID) {
            let traders = ExploreFixtures.traders(excluding: viewerID)
            let rooms = ExploreFixtures.rooms()
            ExploreFixtures.seedDetailCache(detailCache, viewer: viewerID)
            store.applyBootstrap(
                traders: traders,
                rooms: rooms,
                suggestedRooms: rooms,
                following: [],
                tradersNextCursor: nil
            )
            phase = .loaded
            #if DEBUG
            ExploreLoadProbe.noteRequest("fixtures", blocking: true)
            lastProbe = ExploreLoadProbe.firstUsefulRender(sections: ["suggestedTraders", "popularRooms"])
            #endif
            bootstrapTask = nil
            return
        }

        if let viewerID, let rpc,
           let applied = try? await ExploreBootstrapLoader.load(
               viewerID: viewerID,
               rpc: rpc,
               detailCache: detailCache
           )
        {
            #if DEBUG
            ExploreLoadProbe.noteRequest("rpc_v1_explore_bootstrap", blocking: true)
            #endif
            store.applyBootstrap(
                traders: applied.traders,
                homeSuggestedTraders: applied.homeSuggestedTraders,
                rooms: applied.rooms,
                suggestedRooms: [],
                following: applied.followingIDs,
                tradersNextCursor: applied.tradersNextCursor
            )
            seedFollowingRelationshipsIfNeeded(applied.followingIDs)
            phase = .loaded
            #if DEBUG
            lastProbe = ExploreLoadProbe.firstUsefulRender(
                sections: [
                    applied.homeSuggestedTraders.isEmpty && applied.traders.isEmpty ? nil : "suggestedTraders",
                ].compactMap { $0 }
            )
            #endif
            bootstrapTask = nil
            Task {
                let suggestedRooms = await loadSuggestedTradeRooms(viewerID: viewerID)
                guard !Task.isCancelled else { return }
                if !suggestedRooms.isEmpty {
                    store.replaceSuggestedRooms(suggestedRooms)
                }
            }
            return
        }

        // First useful paint: directory page + avatar-qualified home pool in parallel.
        async let profilesPage = fetchProfilesPage(cursor: nil)
        async let homeProfilesTask = fetchHomeProfilesWithAvatars()

        let page = await profilesPage
        let homeProfiles = await homeProfilesTask

        #if DEBUG
        ExploreLoadProbe.noteRequest("discoverableProfiles")
        #endif

        var exclude = Set<ProfileID>()
        if let viewerID { exclude.insert(viewerID) }
        if let cachedFollowing = detailCache.viewerFollowingIDs() {
            exclude.formUnion(cachedFollowing)
        }
        FeedBlockedAuthorsFilter.shared.unionBlockedPeers(into: &exclude)

        let directoryProfiles = page?.items ?? []
        let ranked = ExploreTraderRanking.rank(
            profiles: directoryProfiles,
            excluding: exclude,
            limit: 32,
            minScore: 3
        )
        let rankedDirectory = ranked.map { suggestion -> ExploreTraderSuggestion in
            detailCache.seed(suggestion.profile)
            return suggestion
        }

        let homeRanked = ExploreTraderRanking.rank(
            profiles: homeProfiles.filter { !exclude.contains($0.id) },
            excluding: exclude,
            limit: 12,
            minScore: 1
        )
        let rankedHome = homeRanked.map { suggestion -> ExploreTraderSuggestion in
            detailCache.seed(suggestion.profile)
            return suggestion
        }

        if page == nil && rankedHome.isEmpty && rankedDirectory.isEmpty {
            phase = .failed("Couldn't load Explore")
            bootstrapTask = nil
            return
        }

        store.applyBootstrap(
            traders: rankedDirectory,
            homeSuggestedTraders: rankedHome,
            rooms: [],
            suggestedRooms: [],
            following: detailCache.viewerFollowingIDs() ?? [],
            tradersNextCursor: page?.nextCursor
        )
        if page == nil {
            store.setTradersFailed("Couldn't load suggested traders")
        }

        phase = .loaded
        #if DEBUG
        lastProbe = ExploreLoadProbe.firstUsefulRender(
            sections: [
                rankedHome.isEmpty && rankedDirectory.isEmpty ? nil : "suggestedTraders",
            ].compactMap { $0 }
        )
        #endif

        enrichTask?.cancel()
        enrichTask = Task {
            await hydrateFollowingAndFilter()
            await enrichTradersWithActivity()
            let suggestedRooms = await loadSuggestedTradeRoomsIfPossible()
            guard !Task.isCancelled, !suggestedRooms.isEmpty else { return }
            store.replaceSuggestedRooms(suggestedRooms)
        }
        bootstrapTask = nil
    }

    private func hydrateFollowingAndFilter() async {
        let following = await loadFollowingIDs()
        guard !Task.isCancelled else { return }
        store.updateFollowing(following)
        if let viewerID {
            FollowMutationCoordinator.shared.seedViewerFollowingRelationships(
                ids: following,
                viewer: viewerID
            )
        }
    }

    private func resolveViewerID() async {
        if viewerID != nil { return }
        if let raw = await session.currentUserID?.rawValue {
            viewerID = ProfileID(raw)
        }
    }

    private func seedFollowingRelationshipsIfNeeded(_ following: Set<ProfileID>) {
        guard let viewerID else { return }
        FollowMutationCoordinator.shared.seedViewerFollowingRelationships(
            ids: following,
            viewer: viewerID
        )
    }

    private func enrichTradersWithActivity() async {
        guard !Task.isCancelled else { return }
        #if DEBUG
        ExploreLoadProbe.noteRequest("tradeActivitySummaries", blocking: false)
        ExploreLoadProbe.noteRequest("socialCounts", blocking: false)
        #endif
        let summaries = (try? await explore.tradeActivitySummaries(limit: 1500)) ?? [:]
        let ids = store.suggestedTraders.map(\.id)
        let counts = (try? await explore.socialCounts(for: ids)) ?? .empty
        guard !Task.isCancelled, !store.suggestedTraders.isEmpty else { return }

        let traderProfiles = store.suggestedTraders.map(\.profile)
        var exclude = store.viewerFollowingIDs
        if let viewerID { exclude.insert(viewerID) }
        FeedBlockedAuthorsFilter.shared.unionBlockedPeers(into: &exclude)
        let reranked = ExploreTraderRanking.rank(
            profiles: traderProfiles,
            tradeSummaries: summaries,
            followerCounts: counts.followers,
            excluding: exclude,
            limit: max(16, store.suggestedTraders.count),
            minScore: 1
        )
        store.replaceTraders(reranked)
    }

    private func loadMoreTraders() async {
        guard let cursor = store.tradersNextCursor else { return }

        if let viewerID, let rpc,
           let offset = Int(cursor),
           let applied = try? await ExploreBootstrapLoader.load(
               viewerID: viewerID,
               rpc: rpc,
               detailCache: detailCache,
               traderOffset: offset
           )
        {
            for trader in applied.traders { detailCache.seed(trader.profile) }
            store.appendTraders(applied.traders, nextCursor: applied.tradersNextCursor)
            return
        }

        guard let page = await fetchProfilesPage(cursor: cursor) else { return }
        var exclude = store.viewerFollowingIDs
        if let viewerID { exclude.insert(viewerID) }
        exclude.formUnion(store.suggestedTraders.map(\.id))
        FeedBlockedAuthorsFilter.shared.unionBlockedPeers(into: &exclude)
        let ranked = ExploreTraderRanking.rank(
            profiles: page.items,
            excluding: exclude,
            limit: page.items.count,
            minScore: 2
        )
        for trader in ranked { detailCache.seed(trader.profile) }
        store.appendTraders(ranked, nextCursor: page.nextCursor)
    }

    private func fetchHomeProfilesWithAvatars() async -> [Profile] {
        do {
            return try await explore.discoverableProfilesWithAvatars(limit: 12)
        } catch {
            return []
        }
    }

    private func prefetchHomeSuggestedTraderAvatars(imagePipeline: any ImagePipeline) async {
        let profiles = homeSuggestedTraders.map { resolvedProfile(for: $0) }
        await ExploreProfileHydration.prefetchAvatars(for: profiles, imagePipeline: imagePipeline)
    }

    private func performSearch(query: String, generation: UInt64) async {
        await resolveViewerID()
        do {
            async let peoplePage = search.search(
                query: query,
                kinds: [.profile],
                page: PageRequest(limit: 12),
                excludingProfileID: viewerID
            )
            async let rooms = explore.searchRooms(query: query, limit: 12)
            let page = try await peoplePage
            let roomHits = (try? await rooms) ?? []
            guard !Task.isCancelled, generation == searchGeneration else { return }

            let profileIDs = page.items.compactMap { item -> ProfileID? in
                guard item.kind == .profile, let id = item.profileID, id != viewerID else { return nil }
                return id
            }
            var confirmedAbsent = store.avatarConfirmedAbsentIDs
            let fetchedProfiles = (try? await SessionProfileStore.shared.profiles(
                ids: profileIDs,
                detailCache: detailCache,
                repository: profiles,
                acceptCached: { ExploreProfileHydration.isAvatarResolved($0, confirmedAbsent: confirmedAbsent) }
            )) ?? []
            let authoritative = Dictionary(uniqueKeysWithValues: fetchedProfiles.map { ($0.id, $0) })
            for profile in fetchedProfiles {
                if profile.avatar == nil {
                    confirmedAbsent.insert(profile.id)
                } else {
                    confirmedAbsent.remove(profile.id)
                }
            }
            store.updateAvatarConfirmedAbsent(confirmedAbsent)

            var people: [ExploreTraderSuggestion] = []
            for result in page.items where result.kind == .profile {
                guard let id = result.profileID, id != viewerID else { continue }
                let profile = authoritative[id]
                    ?? detailCache.profile(id: id)?.mergingCachedPresentation(with: Profile(
                        id: id,
                        userID: UserID(id.rawValue),
                        username: result.title,
                        displayName: result.subtitle ?? result.title,
                        bio: nil,
                        avatar: nil,
                        traderType: nil,
                        tradingStyle: nil,
                        primaryMarket: nil,
                        startedTradingAt: nil,
                        isPrivate: false,
                        isCreator: false,
                        createdAt: .now
                    ))
                    ?? Profile(
                        id: id,
                        userID: UserID(id.rawValue),
                        username: result.title,
                        displayName: result.subtitle ?? result.title,
                        bio: nil,
                        avatar: nil,
                        traderType: nil,
                        tradingStyle: nil,
                        primaryMarket: nil,
                        startedTradingAt: nil,
                        isPrivate: false,
                        isCreator: false,
                        createdAt: .now
                    )
                people.append(
                    ExploreTraderSuggestion(
                        profile: profile,
                        followerCount: 0,
                        score: 0,
                        identityLine: ExploreTraderRanking.identityLine(for: profile)
                    )
                )
            }
            var searchConfirmedAbsent = store.avatarConfirmedAbsentIDs
            let (hydratedPeople, _) = await ExploreProfileHydration.hydrateTraders(
                people,
                authoritativeProfiles: authoritative,
                detailCache: detailCache,
                repository: profiles,
                confirmedAbsent: &searchConfirmedAbsent
            )
            store.updateAvatarConfirmedAbsent(searchConfirmedAbsent)
            guard !Task.isCancelled, generation == searchGeneration else { return }
            searchPeople = FeedBlockedAuthorsFilter.shared.filterTraderSuggestions(hydratedPeople)
            searchRooms = TradeRoomMembershipSync.applyMembershipFlags(to: roomHits)
            searchPhase = .idle
        } catch {
            guard !Task.isCancelled, generation == searchGeneration else { return }
            searchPhase = .failed(UserFacingError.message(for: error))
        }
    }

    private func fetchProfilesPage(cursor: String?) async -> CursorPage<Profile>? {
        do {
            return try await explore.discoverableProfiles(
                page: PageRequest(cursor: cursor, limit: 24)
            )
        } catch {
            return nil
        }
    }

    private func loadSuggestedTradeRoomsIfPossible() async -> [ExploreRoomSuggestion] {
        guard let viewerID else { return [] }
        return await loadSuggestedTradeRooms(viewerID: viewerID)
    }

    private func loadSuggestedTradeRooms(viewerID: ProfileID) async -> [ExploreRoomSuggestion] {
        if let cached = SessionTradeRoomsDiscoveryStore.shared.cached(for: viewerID, scope: .all, category: nil) {
            if !cached.suggested.isEmpty { return cached.suggested }
            if !cached.popular.isEmpty { return cached.popular }
        }
        do {
            let suggested = try await explore.discoverRooms(mode: .suggested, scope: .all, limit: 12)
            if !suggested.isEmpty { return suggested }
            return try await explore.discoverRooms(mode: .popular, scope: .all, limit: 12)
        } catch {
            return []
        }
    }

    private func loadFollowingIDs() async -> Set<ProfileID> {
        guard let viewerID else { return [] }
        return await ExploreFollowingSupport.loadFollowingIDs(
            viewerID: viewerID,
            detailCache: detailCache,
            profiles: profiles
        )
    }

    private func patchSearchRoomJoined(_ roomID: RoomID) {
        guard let index = searchRooms.firstIndex(where: { $0.id == roomID }) else { return }
        var updated = searchRooms[index]
        updated.isJoined = true
        updated.isMember = true
        updated.viewerJoinRequestState = nil
        searchRooms[index] = TradeRoomMembershipSync.patchExploreRoomSuggestion(updated)
    }

    private func patchSearchRoomLeft(_ roomID: RoomID) {
        guard let index = searchRooms.firstIndex(where: { $0.id == roomID }) else { return }
        var updated = searchRooms[index]
        updated.isJoined = false
        updated.isMember = false
        searchRooms[index] = updated
    }

    func applyRoomMetadata(_ room: TradeRoom) {
        store.applyRoomMetadata(from: room)
        if let index = searchRooms.firstIndex(where: { $0.id == room.id }) {
            searchRooms[index].applyMetadata(from: room)
        }
    }

    private func applyBlockedPeersToVisibleDiscovery() {
        let filteredTraders = FeedBlockedAuthorsFilter.shared.filterTraderSuggestions(store.suggestedTraders)
        if filteredTraders.count != store.suggestedTraders.count {
            store.replaceTraders(filteredTraders)
        }
        let filteredSearch = FeedBlockedAuthorsFilter.shared.filterTraderSuggestions(searchPeople)
        if filteredSearch.count != searchPeople.count {
            searchPeople = filteredSearch
        }
    }

    private func isLocalDevelopment(_ id: ProfileID) -> Bool {
        DemoExperienceSupport.usesLocalBundledSocialData(id)
    }
}
