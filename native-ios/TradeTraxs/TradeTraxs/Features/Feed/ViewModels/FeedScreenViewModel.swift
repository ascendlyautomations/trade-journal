import Foundation
import Observation

/// Canonical Feed screen owner, one bootstrap, one ``FeedState``, render-only children.
///
/// Matches Profile Bootstrap V2:
/// Screen ViewModel → coordinated bootstrap → shared state → views render / paginate only.
@Observable
@MainActor
final class FeedScreenViewModel {
    typealias Phase = FeedState.Phase

    private(set) var state = FeedState()

    private let feed: any FeedRepository
    private let trades: any TradeRepository
    private let profiles: any ProfileRepository
    private let achievements: any AchievementRepository
    private let session: any SessionProviding
    private let detailCache: DetailPresentationCache
    private let engagementStore: EngagementStore
    private let vaultStore: VaultStore
    private let navigationCoordinator: NavigationCoordinator
    private let realtimeHub: RealtimeHub?
    private let rpc: (any RPCClient)?
    private let messages: (any MessageRepository)?
    private weak var currentUserProfile: CurrentUserProfileStore?

    private var bootstrapTask: Task<Void, Never>?
    private var paginationTask: Task<Void, Never>?
    private var realtimeTask: Task<Void, Never>?
    private var bootstrapGeneration: UInt64 = 0
    private var pendingNetworkReconcile = false
    private var pendingFeedNetworkReconcile = false
    @ObservationIgnored private nonisolated(unsafe) var blockObserver: NSObjectProtocol?

    init(
        feed: any FeedRepository,
        trades: any TradeRepository,
        profiles: any ProfileRepository,
        achievements: any AchievementRepository,
        session: any SessionProviding,
        detailCache: DetailPresentationCache,
        engagementStore: EngagementStore,
        vaultStore: VaultStore,
        navigationCoordinator: NavigationCoordinator,
        realtimeHub: RealtimeHub? = nil,
        rpc: (any RPCClient)? = nil,
        messages: (any MessageRepository)? = nil,
        currentUserProfile: CurrentUserProfileStore? = nil
    ) {
        self.feed = feed
        self.trades = trades
        self.profiles = profiles
        self.achievements = achievements
        self.session = session
        self.detailCache = detailCache
        self.engagementStore = engagementStore
        self.vaultStore = vaultStore
        self.navigationCoordinator = navigationCoordinator
        self.realtimeHub = realtimeHub
        self.rpc = rpc
        self.messages = messages
        self.currentUserProfile = currentUserProfile
        blockObserver = NotificationCenter.default.addObserver(
            forName: .userBlockListDidChange,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let viewModel = self else { return }
            Task { @MainActor in
                viewModel.applyBlockedAuthorsToLoadedFeed()
            }
        }
    }

    deinit {
        if let blockObserver {
            NotificationCenter.default.removeObserver(blockObserver)
        }
    }

    // MARK: - Published façade (views bind these; owned by ``state``)

    var phase: FeedState.Phase { state.phase }
    var entries: [FeedTimelineEntry] { state.entries }
    /// Strip bubbles for the carousel; ``state.stories`` keeps the full active catalog per author.
    var stories: [Story] {
        let active = ActiveStorySemantics.filterActive(state.stories)
        guard let viewerID = state.viewerID else { return active }
        return ActiveStorySemantics.stripStories(from: active, viewerID: viewerID)
    }
    var isRefreshing: Bool { state.isRefreshing }
    var isLoadingMore: Bool { state.isLoadingMore }
    var viewerID: ProfileID? { state.viewerID }
    var visibleEntries: [FeedTimelineEntry] { state.cachedVisibleEntries }
    var visibleEntryIDs: [String] { state.cachedVisibleEntryIDs }
    var showsEmpty: Bool {
        reconcileSharedFeedScopeWithState()
        return state.showsEmpty
    }

    var isQueryReloadInProgress: Bool {
        state.isQueryReloadInProgress
    }

    var scope: FeedScope {
        reconcileSharedFeedScopeWithState()
        return state.scope
    }

    var contentFilter: FeedContentFilter {
        get { state.contentFilter }
        set { state.contentFilter = newValue }
    }

    /// Incremented when scope/filter intentionally resets the list scroll surface.
    private(set) var listScrollPresentationEpoch: UInt64 = 0
    private(set) var retainedListScrollOffset: CGFloat?
    private(set) var retainedClipsActiveEntryID: String?

    func rememberListScrollOffset(_ y: CGFloat) {
        guard retainedListScrollOffset != y else { return }
        retainedListScrollOffset = y
    }

    func rememberClipsActiveEntryID(_ entryID: String?) {
        guard retainedClipsActiveEntryID != entryID else { return }
        retainedClipsActiveEntryID = entryID
    }

    func resetScrollPresentation() {
        retainedListScrollOffset = nil
        retainedClipsActiveEntryID = nil
        listScrollPresentationEpoch &+= 1
    }

    /// Home-style tab reselect at feed root, programmatic scroll-to-top (UIKit scrollsToTop is off).
    func scrollToTopForTabReselect() {
        resetScrollPresentation()
    }

    // MARK: - Lifecycle

    /// Exactly one bootstrap on first presentation.
    func loadIfNeeded() {
        guard bootstrapTask == nil, !state.didBootstrap else { return }
        bootstrapGeneration &+= 1
        let generation = bootstrapGeneration
        bootstrapTask = Task {
            await resolveInitialFeedScopeBeforeBootstrap()
            await performBootstrap(forceNetwork: false, resetting: true, generation: generation, trigger: .initial)
            bootstrapTask = nil
            if pendingNetworkReconcile {
                pendingNetworkReconcile = false
                scheduleDeferredFeedNetworkReconcile(generation: generation)
            }
        }
    }

    func noteTabBecameActive() {
        refreshLiveBroadcastDiscovery()
        guard pendingFeedNetworkReconcile else { return }
        pendingFeedNetworkReconcile = false
        let generation = bootstrapGeneration
        scheduleDeferredFeedNetworkReconcile(generation: generation)
    }

    func refreshLiveBroadcastDiscovery(force: Bool = false) {
        LiveBroadcastDiscoverySessionStore.shared.refreshIfStale(
            viewerID: state.viewerID,
            force: force
        )
    }

    func followingLiveBroadcasts() -> [ExploreLiveTraderNow] {
        let following = detailCache.viewerFollowingIDs() ?? []
        return LiveBroadcastDiscoverySessionStore.shared.followingDiscoverableItems(
            followingIDs: following,
            viewerID: state.viewerID
        )
    }

    /// Stories + live carousel above Global and Following timelines (not scope-specific).
    func feedCarouselLiveBroadcasts() -> [ExploreLiveTraderNow] {
        LiveBroadcastDiscoverySessionStore.shared.feedCarouselDiscoverableItems(
            joinedRoomIDs: TradeRoomMembershipStore.shared.allJoinedRoomIDs,
            viewerID: state.viewerID
        )
    }

    func watchLiveBroadcast(_ item: ExploreLiveTraderNow) {
        LiveBroadcastDiscoveryNavigation.watch(item, navigationCoordinator: navigationCoordinator)
    }

    private func scheduleDeferredFeedNetworkReconcile(generation: UInt64) {
        Task(priority: .utility) { @MainActor in
            await AuthenticatedLaunchPhasing.waitUntilDeferredStartupNetworkingAllowed()
            guard AuthenticatedLaunchPhasing.activeTab == .feed else {
                self.pendingFeedNetworkReconcile = true
                return
            }
            await self.performBootstrap(
                forceNetwork: true,
                resetting: true,
                generation: generation,
                trigger: .initial
            )
        }
    }

    private func markFeedCriticalVisibleSurfaceReadyIfActive() {
        guard AuthenticatedLaunchPhasing.activeTab == .feed else { return }
        AuthenticatedLaunchPhasing.markCriticalVisibleSurfaceReady(tab: .feed)
    }

    /// Standard lifecycle alias for ``loadIfNeeded``.
    func bootstrapIfNeeded() async {
        loadIfNeeded()
        await bootstrapTask?.value
    }

    func refresh() async {
        await refresh(trigger: .pullRefresh)
    }

    /// Phase 10F, bounded first-page head reconcile after Realtime reconnect (merge, no pagination reset).
    func reconcileHeadAfterSocialReconnect(expectedViewerGeneration: UInt64) async {
        guard state.didBootstrap else { return }
        guard state.phase == .loaded else { return }
        _ = expectedViewerGeneration
        let generation = bootstrapGeneration
        if state.entries.isEmpty {
            await performBootstrap(
                forceNetwork: true,
                resetting: true,
                generation: generation,
                trigger: .reconnectRepair
            )
        } else {
            await performReconnectHeadReconcile(generation: generation)
        }
    }

    /// Following-scope edge, refresh timeline without postgres_changes author watches.
    func reconcileFollowingAfterRelationshipChange() async {
        reconcileSharedFeedScopeWithState()
        guard state.scope == .following, state.didBootstrap else { return }
        applyBlockedAuthorsToLoadedFeed(persist: true)
        await refresh(trigger: .followingChanged)
    }

    func flushPendingFeedImpressions() async {
        guard !ExploreModeSupport.skipsAuthenticatedViewerServices else { return }
        let viewerID: ProfileID?
        if let existing = state.viewerID {
            viewerID = existing
        } else if let userID = await session.currentUserID {
            viewerID = ProfileID(userID.rawValue)
        } else {
            viewerID = nil
        }
        guard let viewerID else { return }
        FeedImpressionCoordinator.shared.configure(rpc: rpc, viewerID: viewerID)
        await FeedImpressionCoordinator.shared.flushAllPending(rpc: rpc, viewerID: viewerID)
    }

    func syncFeedImpressionSession() async {
        guard !ExploreModeSupport.skipsAuthenticatedViewerServices else { return }
        if let viewerID = state.viewerID {
            FeedImpressionCoordinator.shared.configure(rpc: rpc, viewerID: viewerID)
        } else if let userID = await session.currentUserID {
            let viewerID = ProfileID(userID.rawValue)
            state.viewerID = viewerID
            FeedImpressionCoordinator.shared.configure(rpc: rpc, viewerID: viewerID)
        }
    }

    func refresh(trigger: FeedLoadTrigger) async {
        reconcileSharedFeedScopeWithState()
        await flushPendingFeedImpressions()
        cancelInFlightLoads()
        bootstrapGeneration &+= 1
        let generation = bootstrapGeneration
        prepareQueryReload(resetEntriesPhase: false)
        state.isRefreshing = true
        bootstrapTask = Task.detached { @MainActor [weak self] in
            guard let self else { return }
            await self.performBootstrap(forceNetwork: true, resetting: true, generation: generation, trigger: trigger)
            self.state.isRefreshing = false
            self.bootstrapTask = nil
        }
        await bootstrapTask?.value
    }

    /// Journal mutations must never insert the viewer's own trades into the Feed timeline.
    func applyJournalPublicTrade(_ trade: Trade) {
        applyJournalPublicTradeRemoval(tradeID: trade.id)
    }

    func applyJournalPublicTradeRemoval(tradeID: TradeID) {
        let raw = tradeID.rawValue
        guard state.entries.contains(where: { $0.id == raw }) else { return }
        state.entries.removeAll { $0.id == raw }
        rebuildVisibleEntriesCache()
        persistFeedFirstPage()
    }

    func applyPostRemoval(postID: PostID) {
        guard state.entries.contains(where: { matchesPost($0, postID: postID) }) else { return }
        state.entries.removeAll { matchesPost($0, postID: postID) }
        rebuildVisibleEntriesCache()
        persistFeedFirstPage()
    }

    func applyReelRemoval(reelID: ReelID) {
        guard state.entries.contains(where: { matchesReel($0, reelID: reelID) }) else { return }
        state.entries.removeAll { matchesReel($0, reelID: reelID) }
        rebuildVisibleEntriesCache()
        if let viewerID = state.viewerID {
            SocialEntityPersistedCacheCoordinator.removeReel(id: reelID, viewerID: viewerID)
        }
        persistFeedFirstPage()
    }

    func applyAchievementRemoval(achievementID: AchievementID) {
        let postIDRawValues = Set(
            detailCache.achievementPostIDs(for: achievementID).map(\.rawValue)
        )
        guard state.entries.contains(where: {
            matchesAchievement($0, achievementID: achievementID, postIDRawValues: postIDRawValues)
        }) else { return }
        state.entries.removeAll {
            matchesAchievement($0, achievementID: achievementID, postIDRawValues: postIDRawValues)
        }
        rebuildVisibleEntriesCache()
        if let viewerID = state.viewerID {
            SocialEntityPersistedCacheCoordinator.removeAchievement(
                id: achievementID,
                viewerID: viewerID
            )
        }
        persistFeedFirstPage()
    }

    private func matchesPost(_ entry: FeedTimelineEntry, postID: PostID) -> Bool {
        if case .post(_, let post) = entry { return post.id == postID }
        return entry.id == postID.rawValue
    }

    private func matchesReel(_ entry: FeedTimelineEntry, reelID: ReelID) -> Bool {
        if case .clip(_, let reel) = entry { return reel.id == reelID }
        return entry.id == reelID.rawValue
    }

    private func matchesAchievement(
        _ entry: FeedTimelineEntry,
        achievementID: AchievementID,
        postIDRawValues: Set<String>
    ) -> Bool {
        if case .achievement(_, let achievement) = entry {
            return achievement.id == achievementID
        }
        if entry.item.achievementID == achievementID {
            return true
        }
        return postIDRawValues.contains(entry.id)
    }

    /// Standard lifecycle, pages using the last visible entry when available.
    func loadMore() async {
        guard let currentID = state.cachedVisibleEntries.last?.id else { return }
        await loadMoreIfNeeded(currentID: currentID)
    }

    func loadMoreIfNeeded(currentID: String) async {
        guard state.hasMore, !state.isLoadingMore, state.phase == .loaded else { return }
        guard bootstrapTask == nil, !state.isRefreshing else { return }
        guard state.cachedVisibleEntries.last?.id == currentID else { return }
        guard paginationTask == nil else { return }

        reconcileSharedFeedScopeWithState()
        let generation = bootstrapGeneration
        let queryScope = state.scope
        let queryFilter = state.contentFilter
        let queryCursor = state.nextCursor

        state.isLoadingMore = true
        paginationTask = Task {
            defer {
                if generation == bootstrapGeneration {
                    state.isLoadingMore = false
                }
                paginationTask = nil
            }
            await performBootstrap(
                forceNetwork: true,
                resetting: false,
                generation: generation,
                trigger: .pagination,
                queryScope: queryScope,
                queryFilter: queryFilter,
                queryCursor: queryCursor
            )
        }
        await paginationTask?.value
    }

    func subscribeRealtime() {}

    func unsubscribeRealtime() {}

    func handleRealtimeEvent(_ event: MessageRealtimeSignal) {
        _ = event
    }

#if DEBUG
    func testing_setLoadedEntries(_ entries: [FeedTimelineEntry], viewerID: ProfileID) {
        publishFeedEntries(entries)
        state.viewerID = viewerID
        state.phase = .loaded
        state.didBootstrap = true
    }

    func testing_setPagination(nextCursor: String?, hasMore: Bool) {
        state.nextCursor = nextCursor
        state.hasMore = hasMore
    }

    func testing_isQueryReloadInProgress() -> Bool {
        bootstrapTask != nil || state.isRefreshing || state.isQueryReloadInProgress
    }

    func testing_applyRealtimeSignal(_ signal: MessageRealtimeSignal) async {
        _ = signal
    }
#endif

    func setScope(_ next: FeedScope) {
        reconcileSharedFeedScopeWithState()
        guard state.scope != next else { return }
        ExperienceHaptics.play(.selection)
        resetScrollPresentation()
        state.scope = next
        if let viewerID = state.viewerID {
            FeedScopeSessionStore.shared.setScope(next, for: viewerID)
        }
        Task {
            if let userID = await session.currentUserID {
                FeedScopePreferenceStore.save(next, for: userID)
                FeedScopeSessionStore.shared.setScope(next, for: ProfileID(userID.rawValue))
            }
        }
        if next == .global {
            state.stories = []
        }
        cancelInFlightLoads()
        bootstrapGeneration &+= 1
        let generation = bootstrapGeneration
        hydrateFilterSnapshotFromSessionStore(clearTimelineOnCacheMiss: true)
        prepareQueryReload(resetEntriesPhase: false)
        state.isQueryReloadInProgress = true
        bootstrapTask = Task {
            await performFilterScopedReload(generation: generation, trigger: .scopeChanged)
            bootstrapTask = nil
        }
    }

    /// User tapped a filter chip, never invoked from SwiftUI bindings on appear.
    func userSelectedContentFilter(_ next: FeedContentFilter) {
        guard state.contentFilter != next else { return }
        ExperienceHaptics.play(.selection)
        reconcileSharedFeedScopeWithState()
        resetScrollPresentation()
        state.contentFilter = next
        cancelInFlightLoads()
        bootstrapGeneration &+= 1
        let generation = bootstrapGeneration
        hydrateFilterSnapshotFromSessionStore(clearTimelineOnCacheMiss: true)
        prepareQueryReload(resetEntriesPhase: false)
        state.isQueryReloadInProgress = true
        bootstrapTask = Task {
            await performFilterScopedReload(generation: generation, trigger: .contentFilterChanged)
            bootstrapTask = nil
        }
    }

    /// Tests / previews, same semantics as an explicit user filter tap.
    func setContentFilter(_ next: FeedContentFilter) {
        userSelectedContentFilter(next)
    }

    func open(_ entry: FeedTimelineEntry, scrollToComments: Bool = false) {
        ExperienceHaptics.play(.selection)
        if scrollToComments {
            switch entry {
            case .trade(_, let summary):
                detailCache.requestScrollToComments(.trade(summary.id))
            case .post(_, let post):
                detailCache.requestScrollToComments(.post(post.id))
            case .achievement(_, let achievement):
                detailCache.requestScrollToComments(.achievement(achievement.id))
            case .clip:
                break
            }
        }
        switch entry {
        case .trade(_, let summary):
            detailCache.seedPresentationSeed(DetailPresentationSeed(summary: summary))
            detailCache.seedFeedPostPublishedAt(entry.createdAt, forTrade: summary.id)
            if let postID = entry.feedTradeEngagementPostID {
                detailCache.seedFeedEngagementTarget(.feedPost(postID), forTrade: summary.id)
            }
            #if DEBUG
            SharedTradeOpenDiagnostics.tapped(tradeID: summary.id)
            TradeSummaryFeedTelemetry.recordDetailBoundary(action: "open", tradeID: summary.id.rawValue)
            SharedTradeOpenDiagnostics.destinationCreated(
                tradeID: summary.id,
                seedAvailable: true
            )
            #endif
            navigationCoordinator.pushFeed(.trade(summary.id))
        case .post(_, let post):
            detailCache.seed(post)
            navigationCoordinator.pushFeedProfilePost(post.id)
        case .clip(_, let reel):
            detailCache.seed(reel)
            navigationCoordinator.pushFeed(.reel(reel.id))
        case .achievement(_, let achievement):
            detailCache.seed(achievement)
            detailCache.seedFeedEngagementTarget(entry.interactionTarget, forAchievement: achievement.id)
            detailCache.seedFeedPostPublishedAt(entry.createdAt, forAchievement: achievement.id)
            navigationCoordinator.pushFeed(.achievement(achievement.id))
        }
    }

    func openComments(_ entry: FeedTimelineEntry) {
        open(entry, scrollToComments: true)
    }

    func openAuthor(_ profileID: ProfileID) {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.pushFeed(.profile(profileID))
    }

    func openLinkedTrade(_ tradeID: TradeID) {
        navigationCoordinator.pushTradeDetail(tradeID, cache: detailCache)
    }

    func openLinkedClip(_ reelID: ReelID) {
        ExperienceHaptics.play(.selection)
        guard let reel = detailCache.reel(id: reelID) else { return }
        detailCache.seed(reel)
        navigationCoordinator.pushFeed(.reel(reelID))
    }

    func openStory(_ story: Story) {
        guard ActiveStorySemantics.isActive(createdAt: story.createdAt) else { return }
        ExperienceHaptics.play(.selection)
        if let viewerID = state.viewerID {
            StoryViewerViewRecords.shared.rebindIfNeeded(viewerID: viewerID)
        }
        detailCache.seed(story)
        if let author = detailCache.profile(id: story.authorProfileID)
            ?? FollowListFixtures.profile(id: story.authorProfileID)
        {
            detailCache.seed(author)
        }
        let slides = storySlidesForOpening(authorID: story.authorProfileID, fallback: story)
        let entryID = ActiveStorySemantics.preferredEntryStoryID(
            in: slides,
            hasViewed: { StoryViewerViewRecords.shared.hasViewed($0) }
        ) ?? story.id
        if let entry = slides.first(where: { $0.id == entryID }) ?? slides.first {
            detailCache.seed(entry)
        }
        navigationCoordinator.present(fullScreen: .storyViewer(entryID, .feedCarousel))
    }

    /// Full author slide deck when the session catalog has it; otherwise the tapped strip story alone.
    private func storySlidesForOpening(authorID: ProfileID, fallback: Story) -> [Story] {
        let fromCatalog = FeedStoriesCatalogStore.shared.slides(for: authorID)
        if !fromCatalog.isEmpty { return fromCatalog }
        return ActiveStorySemantics.chronologicallyOrderedActive([fallback])
    }

    func openCreateStory() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.openCompose(.story)
    }

    /// Inserts a newly published story into the strip without a full feed reload.
    func applyStoryCreated(_ story: Story) {
        guard ActiveStorySemantics.isActive(createdAt: story.createdAt) else { return }
        detailCache.seed(story)
        guard let viewerID = state.viewerID else { return }

        if story.authorProfileID == viewerID {
            ViewerActiveStoryStore.shared.applyStoryCreated(story, viewerID: viewerID)
        }

        guard state.scope == .following else { return }

        if shouldSuppressFeedAuthor(story.authorProfileID), story.authorProfileID != viewerID {
            return
        }

        state.stories.removeAll { $0.id == story.id }
        state.stories.append(story)
        syncStoriesCatalogIfNeeded()
        state.lastUpdated = Date()
        persistFeedFirstPage()
    }

    /// Removes a deleted story from the strip without a full feed reload.
    func applyStoryDeleted(_ storyID: StoryID) {
        ViewerActiveStoryStore.shared.applyStoryDeleted(storyID)
        FeedStoriesCatalogStore.shared.removeStory(id: storyID)
        guard state.scope == .following else { return }
        detailCache.removeStory(id: storyID)
        state.stories.removeAll { $0.id == storyID }
        if let viewerID = state.viewerID {
            ViewerActiveStoryStore.shared.sync(viewerID: viewerID, stories: state.stories)
        }
        syncStoriesCatalogIfNeeded()
        state.lastUpdated = Date()
        persistFeedFirstPage()
    }

    func author(for profileID: ProfileID) -> Profile? {
        detailCache.profile(id: profileID)
            ?? FollowListFixtures.profile(id: profileID)
    }

    func stopRealtime() {
        realtimeTask?.cancel()
        realtimeTask = nil
    }

    // MARK: - Block filtering

    private func syncBlockedAuthorsFromServer(force: Bool) async {
        guard let messages else { return }
        await FeedBlockedAuthorsFilter.shared.syncFromServer(messages: messages, force: force)
        guard let viewerID = state.viewerID else { return }
        let blocked = FeedBlockedAuthorsFilter.shared.blockedPeerIDs
        FeedPersistedCacheCoordinator.persistBlockedPeers(viewerID: viewerID, peers: blocked)
        FeedPersistedCacheCoordinator.pruneBlockedAuthors(viewerID: viewerID, blocked: blocked)
        FeedPersistedCacheCoordinator.pruneViewerOwnContent(viewerID: viewerID)
    }

    private func rebuildVisibleEntriesCache() {
        state.rebuildVisibleEntries(
            blockedPeerIDs: FeedBlockedAuthorsFilter.shared.blockedPeerIDs,
            viewerID: state.viewerID
        )
    }

    private func assignFeedEntries(_ entries: [FeedTimelineEntry]) {
        state.entries = FeedViewerOwnershipFilter.filterEntries(entries, viewerID: state.viewerID)
        _ = FeedEngagementCacheRestore.seedEngagementStore(from: entries, into: engagementStore)
        rebuildVisibleEntriesCache()
    }

    private func publishFeedEntries(_ entries: [FeedTimelineEntry]) {
        MainThreadWorkProbe.measure("feed.state.publish", surface: "feed") {
            assignFeedEntries(entries)
        }
    }

    private func applyBlockedAuthorsToLoadedFeed(persist: Bool = true) {
        guard let viewerID = state.viewerID else { return }
        let filteredEntries = FeedBlockedAuthorsFilter.shared.filterEntries(state.entries)
        let filteredStories = FeedBlockedAuthorsFilter.shared.filterStories(state.stories, viewerID: viewerID)
        guard filteredEntries != state.entries || filteredStories != state.stories else { return }
        publishFeedEntries(filteredEntries)
        state.stories = filteredStories
        if persist {
            persistFeedFirstPage()
        }
        state.lastUpdated = Date()
    }

    private func shouldBeginFreshRankSession(
        trigger: FeedLoadTrigger,
        resetting: Bool,
        resolvedCursor: String?,
        forceNetwork: Bool,
        guestPublicFeed: Bool
    ) -> Bool {
        guard !guestPublicFeed, resetting, resolvedCursor == nil, forceNetwork else { return false }
        switch trigger {
        case .pullRefresh, .scopeChanged, .contentFilterChanged, .followingChanged:
            return true
        case .initial:
            return true
        case .reconnectRepair, .pagination, .realtime, .navigationReturn,
             .contentMutation, .journalMutation, .sessionChanged:
            return false
        }
    }

    private func buildRankSessionArguments(
        viewerID: ProfileID,
        scope: FeedScope,
        filter: FeedContentFilter,
        cursor: String?,
        forceNewSession: Bool
    ) -> FeedRankSessionArguments? {
        guard BackendV2FeatureFlags.isEnabled(.feedRotatingRank) else { return nil }
        if cursor == nil {
            _ = FeedRotatingSessionStore.begin(
                viewerID: viewerID,
                scope: scope,
                filter: filter,
                forceNew: forceNewSession
            )
        }
        guard let session = FeedRotatingSessionStore.session(
            viewerID: viewerID,
            scope: scope,
            filter: filter
        ), session.usesV2 else { return nil }
        let arguments = FeedRankSessionArguments(
            sessionSeed: session.sessionID,
            rankFrozenAtISO: ISO8601.string(from: session.rankFrozenAt),
            scanCursor: forceNewSession ? nil : session.scanCursor
        )
        if cursor == nil {
            FeedRotatingRankProbe.rankBootstrapScheduled(
                scope: scope.rawValue,
                filter: filter.rpcValue,
                sessionID: session.sessionID,
                rankFrozenAt: arguments.rankFrozenAtISO,
                rankCursor: cursor,
                scanCursor: arguments.scanCursor,
                forceNew: forceNewSession
            )
        }
        return arguments
    }

    private func persistFeedFirstPage() {
        reconcileSharedFeedScopeWithState()
        guard let viewerID = state.viewerID else { return }
        FeedPersistedCacheCoordinator.persistFirstPage(
            viewerID: viewerID,
            scope: state.scope,
            contentFilter: state.contentFilter,
            entries: state.entries,
            stories: state.stories,
            nextCursor: state.nextCursor,
            engagementStore: engagementStore
        )
    }

    private func hydrateDiskFeedCacheIfNeeded(
        scope: FeedScope,
        contentFilter: FeedContentFilter
    ) async -> Bool {
        guard let userID = await session.currentUserID else { return false }
        let viewerID = ProfileID(userID.rawValue)
        state.viewerID = viewerID
        let hydrateStart = Date()
        guard await FeedPersistedCacheCoordinator.hydratePageAsync(
            viewerID: viewerID,
            scope: scope,
            contentFilter: contentFilter,
            detailCache: detailCache,
            blockedFilter: FeedBlockedAuthorsFilter.shared
        ) != nil else { return false }
        FeedPersistedCacheCoordinator.pruneViewerOwnContent(viewerID: viewerID)
        let resolved = FeedSessionStore.shared.resolvedEntries(
            viewerID: viewerID,
            scope: scope,
            contentFilter: contentFilter
        )
        guard !resolved.entries.isEmpty else { return false }
        #if DEBUG
        let exactKey = FeedSessionStore.cacheKey(
            viewerID: viewerID,
            scope: scope,
            contentFilter: contentFilter,
            cursor: nil
        )
        let ageMs = FeedSessionStore.shared.restore(key: exactKey).map {
            Int(Date().timeIntervalSince($0.loadedAt) * 1000)
        } ?? 0
        FeedPersistentCacheProbe.recordDiskHit(
            items: resolved.entries.count,
            ageMs: ageMs,
            firstRenderMs: Int(Date().timeIntervalSince(hydrateStart) * 1000)
        )
        MainThreadFreezeProbe.event("feed.diskHydrate", "items=\(resolved.entries.count)")
        #endif
        return true
    }

    private func shouldSuppressFeedAuthor(_ profileID: ProfileID) -> Bool {
        FeedBlockedAuthorsFilter.shared.contains(profileID)
    }

    // MARK: - Bootstrap

    private func resolveInitialFeedScopeBeforeBootstrap() async {
        if ExploreModeSupport.usesLiveCommunityFeed {
            state.scope = ExploreModeSupport.feedScope
            return
        }
        guard let userID = await session.currentUserID else {
            state.scope = .global
            return
        }
        state.scope = await FeedScopeSessionStore.shared.resolvedInitialScope(
            userID: userID,
            profileStore: currentUserProfile
        )
    }

    /// Keeps ``FeedScopeSessionStore`` and ``FeedState.scope`` aligned for all queries and cache keys.
    private func reconcileSharedFeedScopeWithState() {
        if ExploreModeSupport.usesLiveCommunityFeed {
            let exploreScope = ExploreModeSupport.feedScope
            if state.scope != exploreScope {
                state.scope = exploreScope
            }
            return
        }
        guard let viewerID = state.viewerID else { return }
        if let shared = FeedScopeSessionStore.shared.scope(for: viewerID) {
            applySharedScopeToState(shared)
            return
        }
        FeedScopeSessionStore.shared.setScope(state.scope, for: viewerID)
    }

    private func applySharedScopeToState(_ shared: FeedScope) {
        guard state.scope != shared else { return }
        state.scope = shared
        if shared == .global {
            state.stories = []
        }
    }

    private func bindViewerScopedFeedScopeIfNeeded(viewerID: ProfileID) {
        if let shared = FeedScopeSessionStore.shared.scope(for: viewerID) {
            applySharedScopeToState(shared)
        } else {
            FeedScopeSessionStore.shared.setScope(state.scope, for: viewerID)
        }
    }

    private func ensureSharedFeedScopeBeforeBootstrapQuery() async {
        guard !ExploreModeSupport.skipsAuthenticatedViewerServices else { return }
        guard let userID = await session.currentUserID else { return }
        let viewerID = ProfileID(userID.rawValue)
        if state.viewerID == nil {
            state.viewerID = viewerID
        }
        bindViewerScopedFeedScopeIfNeeded(viewerID: viewerID)
    }

    private func cancelInFlightLoads() {
        bootstrapTask?.cancel()
        bootstrapTask = nil
        paginationTask?.cancel()
        paginationTask = nil
        state.isLoadingMore = false
        if state.viewerID != nil {
            Task {
                await BackendV2SingleFlight.shared.cancelKeys(
                    containing: "|\(BackendV2Versioning.RPCName.feed.rawValue)|"
                )
            }
        }
    }

    /// Synchronously drop pagination state so stale tail rows cannot page during a query reload.
    private func prepareQueryReload(resetEntriesPhase: Bool) {
        state.nextCursor = nil
        state.hasMore = false
        if resetEntriesPhase, state.entries.isEmpty {
            state.phase = .loading
        }
    }

    /// Synchronously apply session cache / sibling-filter rows before a scoped reload.
    private func hydrateFilterSnapshotFromSessionStore(clearTimelineOnCacheMiss: Bool = false) {
        reconcileSharedFeedScopeWithState()
        guard let viewerID = state.viewerID else { return }
        let resolved = FeedSessionStore.shared.resolvedEntries(
            viewerID: viewerID,
            scope: state.scope,
            contentFilter: state.contentFilter
        )
        let key = FeedState.firstPageCacheKey(
            viewerID: viewerID,
            scope: state.scope,
            contentFilter: state.contentFilter
        )
        let knownEmpty = key.map { state.knownEmptyFilterKeys.contains($0) } ?? false
        FeedFilterCacheProbe.logHydrate(
            filter: state.contentFilter,
            scope: state.scope,
            source: resolved.source,
            cachedCount: resolved.entries.count,
            knownEmpty: knownEmpty
        )
        guard !resolved.entries.isEmpty else {
            if clearTimelineOnCacheMiss {
                publishFeedEntries([])
                if state.scope == .global {
                    state.stories = []
                }
            }
            return
        }
        MainThreadWorkProbe.measure("feed.rows.transform", surface: "feed") {
            publishFeedEntries(FeedBlockedAuthorsFilter.shared.filterEntries(resolved.entries))
        }
        if state.scope == .following,
           let exact = FeedSessionStore.shared.restore(
            key: FeedSessionStore.cacheKey(
                viewerID: viewerID,
                scope: state.scope,
                contentFilter: state.contentFilter,
                cursor: nil
            )
           ) {
            state.stories = FeedBlockedAuthorsFilter.shared.filterStories(
                exact.stories,
                viewerID: viewerID
            )
            state.nextCursor = exact.nextCursor
            state.hasMore = exact.nextCursor != nil
        }
        if state.phase != .loaded {
            state.phase = .loaded
        }
        if let key, knownEmpty {
            state.knownEmptyFilterKeys.remove(key)
        }
    }

    /// Cache-first reload, then authoritative network refresh (stale-while-revalidate).
    private func performFilterScopedReload(generation: UInt64, trigger: FeedLoadTrigger) async {
        await performBootstrap(
            forceNetwork: false,
            resetting: true,
            generation: generation,
            trigger: trigger
        )
        state.isQueryReloadInProgress = false
        guard generation == bootstrapGeneration, !Task.isCancelled else { return }
        Task(priority: .utility) { @MainActor in
            await self.performBootstrap(
                forceNetwork: true,
                resetting: true,
                generation: generation,
                trigger: trigger
            )
        }
    }

    private func noteFilterLoadResult(
        entries: [FeedTimelineEntry],
        scope: FeedScope,
        filter: FeedContentFilter,
        viewerID: ProfileID?,
        authoritativeNetworkSuccess: Bool
    ) {
        guard authoritativeNetworkSuccess else { return }
        guard let viewerID,
              let key = FeedState.firstPageCacheKey(
                viewerID: viewerID,
                scope: scope,
                contentFilter: filter
              )
        else { return }
        let visible = entries.filter { $0.matches(filter: filter) }
        if visible.isEmpty {
            state.knownEmptyFilterKeys.insert(key)
        } else {
            state.knownEmptyFilterKeys.remove(key)
        }
        FeedFilterCacheProbe.logNetworkRefresh(
            filter: filter,
            scope: scope,
            resultCount: visible.count,
            knownEmpty: visible.isEmpty
        )
    }

    private func shouldApplyBootstrapResult(
        generation: UInt64,
        resetting: Bool,
        queryScope: FeedScope,
        queryFilter: FeedContentFilter,
        queryCursor: String?
    ) -> Bool {
        guard generation == bootstrapGeneration, !Task.isCancelled else { return false }
        guard state.scope == queryScope, state.contentFilter == queryFilter else { return false }
        if !resetting {
            guard state.nextCursor == queryCursor else { return false }
        }
        return true
    }

    /// First-page network delta after Realtime reconnect, no pagination reset.
    private func performReconnectHeadReconcile(generation: UInt64) async {
        guard BackendV2FeatureFlags.isEnabled(.feed), let rpc else { return }
        if let sessionUserID = await session.currentUserID,
           DemoExperienceSupport.usesLocalBundledSocialData(ProfileID(sessionUserID.rawValue)) {
            return
        }
        reconcileSharedFeedScopeWithState()
        let guestPublicFeed = ExploreModeSupport.skipsAuthenticatedViewerServices
        let resolvedScope = state.scope
        let resolvedFilter = state.contentFilter
        let existing = state.entries
        guard !existing.isEmpty else { return }

        let viewerID: ProfileID
        if guestPublicFeed {
            viewerID = ExploreModeSupport.guestFeedViewerID
        } else if let userID = await session.currentUserID {
            viewerID = ProfileID(userID.rawValue)
        } else {
            return
        }
        let feedScope = guestPublicFeed ? FeedScope.global : resolvedScope

        do {
            let loaded = try await FeedBootstrapLoader.loadTimeline(
                viewerID: viewerID,
                scope: feedScope,
                contentFilter: resolvedFilter,
                cursor: nil,
                limit: 20,
                rpc: rpc,
                feed: feed,
                trades: trades,
                profiles: profiles,
                achievements: achievements,
                detailCache: detailCache,
                forceNetwork: true,
                allowNetwork: true,
                guestPublicMode: guestPublicFeed,
                traceTrigger: "feed.reconnectHead",
                rankSession: buildRankSessionArguments(
                    viewerID: viewerID,
                    scope: resolvedScope,
                    filter: resolvedFilter,
                    cursor: nil,
                    forceNewSession: false
                )
            )
            guard generation == bootstrapGeneration, !Task.isCancelled else { return }
            guard state.scope == resolvedScope, state.contentFilter == resolvedFilter else { return }

            let filteredEntries = FeedBlockedAuthorsFilter.shared.filterEntries(loaded.entries)
            let result = FeedPersistentReconcile.reconcileFirstPage(
                existing: existing,
                incoming: filteredEntries,
                preserveEntryIDs: []
            )
            assignFeedEntries(FeedBlockedAuthorsFilter.shared.filterEntries(result.entries))
            for (target, snapshot) in loaded.engagement {
                engagementStore.seed(snapshot, for: target)
            }
            prefetchEngagement()
            state.lastUpdated = Date()
            persistFeedFirstPage()
        } catch {
            // Soft-fail, keep cached timeline and pagination cursors.
        }
    }

    private func performBootstrap(
        forceNetwork: Bool,
        resetting: Bool,
        generation: UInt64? = nil,
        trigger: FeedLoadTrigger,
        queryScope: FeedScope? = nil,
        queryFilter: FeedContentFilter? = nil,
        queryCursor: String? = nil
    ) async {
        FeedLoadProbe.record(trigger)
        let activeGeneration = generation ?? bootstrapGeneration
        if resetting, (queryCursor ?? (resetting ? nil : state.nextCursor)) == nil {
            await ensureSharedFeedScopeBeforeBootstrapQuery()
        } else {
            reconcileSharedFeedScopeWithState()
        }
        let resolvedScope = queryScope ?? state.scope
        let resolvedFilter = queryFilter ?? state.contentFilter
        let resolvedCursor = resetting ? nil : (queryCursor ?? state.nextCursor)
        let existingForReconcile = resetting && forceNetwork && resolvedCursor == nil
            ? state.entries
            : []

        if resetting, resolvedCursor == nil {
            if !forceNetwork {
                _ = await hydrateDiskFeedCacheIfNeeded(scope: resolvedScope, contentFilter: resolvedFilter)
            }
            hydrateFilterSnapshotFromSessionStore()
        } else if resetting, !forceNetwork {
            hydrateFilterSnapshotFromSessionStore()
        }

        let hadCachedFirstRender = resetting && resolvedCursor == nil && !state.entries.isEmpty
        #if DEBUG
        if resetting, resolvedCursor == nil {
            let resolved = state.viewerID.map {
                FeedSessionStore.shared.resolvedEntries(
                    viewerID: $0,
                    scope: resolvedScope,
                    contentFilter: resolvedFilter
                )
            }
            CacheDecisionProbe.log(
                surface: "feed",
                cacheExists: resolved?.entries.isEmpty == false,
                cacheUsable: hadCachedFirstRender,
                action: hadCachedFirstRender ? "renderCache" : "networkRequired",
                reason: forceNetwork
                    ? "backgroundReconcile"
                    : (resolved?.source.rawValue ?? "none")
            )
            let cacheSource = hadCachedFirstRender
                ? "disk"
                : (resolved?.source.rawValue ?? "none")
            FeedLoadTrace.log(
                trigger: trigger,
                generation: activeGeneration,
                scope: resolvedScope,
                filter: resolvedFilter,
                caller: "FeedScreenViewModel.performBootstrap",
                cacheSource: cacheSource,
                networkRequired: !hadCachedFirstRender || forceNetwork
            )
        }
        #endif

        let guestPublicFeed = ExploreModeSupport.skipsAuthenticatedViewerServices
        let localBundledSocial: Bool
        if let sessionUserID = await session.currentUserID {
            localBundledSocial = DemoExperienceSupport.usesLocalBundledSocialData(
                ProfileID(sessionUserID.rawValue)
            )
        } else {
            localBundledSocial = false
        }
        let blockPeerSync: Task<Void, Never>?
        if resetting {
            if guestPublicFeed {
                blockPeerSync = nil
            } else if forceNetwork || !FeedBlockedAuthorsFilter.shared.hasSyncedFromServer {
                blockPeerSync = Task {
                    await syncBlockedAuthorsFromServer(force: forceNetwork)
                }
            } else {
                blockPeerSync = nil
            }
            if state.cachedVisibleEntries.isEmpty, state.entries.isEmpty, !hadCachedFirstRender {
                state.phase = .loading
            }
            if !(hadCachedFirstRender && forceNetwork) {
                state.nextCursor = nil
                state.hasMore = false
            }
        } else {
            blockPeerSync = nil
        }

        if !localBundledSocial, BackendV2FeatureFlags.isEnabled(.feed), let rpc {
            let sessionUserID = await session.currentUserID
            if guestPublicFeed || sessionUserID != nil {
                let viewerID: ProfileID
                if guestPublicFeed {
                    viewerID = ExploreModeSupport.guestFeedViewerID
                } else if let userID = sessionUserID {
                    viewerID = ProfileID(userID.rawValue)
                } else {
                    viewerID = ExploreModeSupport.guestFeedViewerID
                }
                let feedScope = guestPublicFeed ? FeedScope.global : resolvedScope
                if !guestPublicFeed {
                    state.viewerID = viewerID
                    FeedImpressionCoordinator.shared.configure(rpc: rpc, viewerID: viewerID)
                }
                let forceNewRankSession = shouldBeginFreshRankSession(
                    trigger: trigger,
                    resetting: resetting,
                    resolvedCursor: resolvedCursor,
                    forceNetwork: forceNetwork,
                    guestPublicFeed: guestPublicFeed
                )
                if forceNewRankSession {
                    await flushPendingFeedImpressions()
                    FeedRotatingRankProbe.impressionFlushCompletedBeforeRank(
                        viewerID: viewerID.rawValue,
                        scope: resolvedScope.rawValue,
                        filter: resolvedFilter.rpcValue,
                        forceNew: true,
                        remainingPending: FeedImpressionCoordinator.shared
                            .debugPendingImpressionCount(viewerID: viewerID.rawValue)
                    )
                }
                if hadCachedFirstRender && !forceNetwork && resolvedCursor == nil {
                    #if DEBUG
                    FeedLoadTrace.log(
                        trigger: trigger,
                        generation: activeGeneration,
                        scope: resolvedScope,
                        filter: resolvedFilter,
                        caller: "FeedScreenViewModel.performBootstrap.cacheOnlyReturn",
                        cacheSource: "disk",
                        networkRequired: false
                    )
                    #endif
                    state.viewerID = viewerID
                    state.phase = .loaded
                    state.didBootstrap = true
                    pendingNetworkReconcile = true
                    markFeedCriticalVisibleSurfaceReadyIfActive()
                    prefetchEngagement(source: .memory)
                    if blockPeerSync != nil {
                        Task(priority: .utility) { @MainActor in
                            await blockPeerSync?.value
                            self.applyBlockedAuthorsToLoadedFeed(persist: false)
                        }
                    }
                    return
                }
                do {
                    let loaded = try await FeedBootstrapLoader.loadTimeline(
                        viewerID: viewerID,
                        scope: feedScope,
                        contentFilter: resolvedFilter,
                        cursor: resolvedCursor,
                        limit: 20,
                        rpc: rpc,
                        feed: feed,
                        trades: trades,
                        profiles: profiles,
                        achievements: achievements,
                        detailCache: detailCache,
                        forceNetwork: forceNetwork,
                        allowNetwork: forceNetwork || !hadCachedFirstRender,
                        guestPublicMode: guestPublicFeed,
                        traceTrigger: forceNetwork ? "feed.reconcile" : "feed.initial",
                        rankSession: buildRankSessionArguments(
                            viewerID: viewerID,
                            scope: resolvedScope,
                            filter: resolvedFilter,
                            cursor: resolvedCursor,
                            forceNewSession: forceNewRankSession
                        )
                    )
                    guard shouldApplyBootstrapResult(
                        generation: activeGeneration,
                        resetting: resetting,
                        queryScope: resolvedScope,
                        queryFilter: resolvedFilter,
                        queryCursor: resolvedCursor
                    ) else { return }
                    if loaded.rotatingRankFallback {
                        FeedRotatingSessionStore.markV1Fallback(
                            viewerID: viewerID,
                            scope: resolvedScope,
                            filter: resolvedFilter
                        )
                        state.nextCursor = nil
                    }
                    state.viewerID = viewerID
                    let filteredEntries = FeedBlockedAuthorsFilter.shared.filterEntries(loaded.entries)
                    let filteredStories = FeedBlockedAuthorsFilter.shared.filterStories(
                        loaded.stories,
                        viewerID: viewerID
                    )
                    let rotatingRankOrdered = BackendV2FeatureFlags.isEnabled(.feedRotatingRank)
                        && !loaded.rotatingRankFallback
                        && !guestPublicFeed
                    if resolvedCursor == nil, rotatingRankOrdered {
                        FeedRotatingRankProbe.rankBootstrapCompleted(
                            scope: resolvedScope.rawValue,
                            filter: resolvedFilter.rpcValue,
                            sessionID: FeedRotatingSessionStore.session(
                                viewerID: viewerID,
                                scope: resolvedScope,
                                filter: resolvedFilter
                            )?.sessionID,
                            itemCount: filteredEntries.count
                        )
                    }
                    let useReconcileMerge = resetting
                        && resolvedCursor == nil
                        && forceNetwork
                        && !existingForReconcile.isEmpty
                        && (!rotatingRankOrdered || trigger == .reconnectRepair)
                    if resetting {
                        if useReconcileMerge {
                            let reconcileStart = Date()
                            let result = FeedPersistentReconcile.reconcileFirstPage(
                                existing: existingForReconcile,
                                incoming: filteredEntries,
                                preserveEntryIDs: []
                            )
                            MainThreadWorkProbe.measure("feed.reconcileApply", surface: "feed") {
                                assignFeedEntries(
                                    FeedBlockedAuthorsFilter.shared.filterEntries(result.entries)
                                )
                            }
                            #if DEBUG
                            FeedPersistentCacheProbe.recordReconcile(
                                inserted: result.inserted,
                                updated: result.updated,
                                removed: result.removed,
                                durationMs: Int(Date().timeIntervalSince(reconcileStart) * 1000)
                            )
                            #endif
                        } else {
                            MainThreadWorkProbe.measure("feed.bootstrapApply", surface: "feed") {
                                assignFeedEntries(filteredEntries)
                            }
                        }
                        state.stories = filteredStories
                        syncViewerStoryStoreIfNeeded()
                        if resolvedCursor == nil {
                            noteFilterLoadResult(
                                entries: state.entries,
                                scope: resolvedScope,
                                filter: resolvedFilter,
                                viewerID: viewerID,
                                authoritativeNetworkSuccess: true
                            )
                            persistFeedFirstPage()
                        }
                    } else if loaded.rotatingRankFallback {
                        assignFeedEntries(filteredEntries)
                    } else if rotatingRankOrdered {
                        assignFeedEntries(
                            FeedPersistentReconcile.appendUniquePreservingOrder(
                                existing: state.entries,
                                incoming: filteredEntries
                            )
                        )
                    } else {
                        let existing = Set(state.entries.map(\.id))
                        let appended = filteredEntries.filter { !existing.contains($0.id) }
                        assignFeedEntries(FeedSupport.sortDescending(state.entries + appended))
                    }
                    if BackendV2FeatureFlags.isEnabled(.feedRotatingRank), !loaded.rotatingRankFallback {
                        if let next = loaded.nextCursor {
                            if FeedRotatingSessionStore.isRankCursor(next) {
                                state.nextCursor = next
                            } else {
                                state.nextCursor = nil
                                FeedRotatingSessionStore.setScanCursor(
                                    viewerID: viewerID,
                                    scope: resolvedScope,
                                    filter: resolvedFilter,
                                    scanCursor: next
                                )
                            }
                            state.hasMore = true
                        } else {
                            state.nextCursor = nil
                            state.hasMore = false
                        }
                    } else {
                        state.nextCursor = loaded.nextCursor
                        state.hasMore = loaded.nextCursor != nil
                    }
                    for (target, snapshot) in loaded.engagement {
                        engagementStore.seed(snapshot, for: target)
                    }
                    if loaded.engagement.isEmpty {
                        prefetchEngagement()
                    }
                    state.phase = .loaded
                    state.didBootstrap = true
                    state.lastUpdated = Date()
                    if resetting, resolvedCursor == nil {
                        markFeedCriticalVisibleSurfaceReadyIfActive()
                    }
                    if hadCachedFirstRender && !forceNetwork && resolvedCursor == nil {
                        pendingNetworkReconcile = true
                    }
                    scheduleBackgroundEntryHydration(
                        items: loaded.pendingHydrationItems,
                        feedItemOrder: loaded.feedItemOrder,
                        generation: activeGeneration,
                        resetting: resetting,
                        queryScope: resolvedScope,
                        queryFilter: resolvedFilter,
                        queryCursor: resolvedCursor,
                        viewerID: viewerID
                    )
                    await blockPeerSync?.value
                    applyBlockedAuthorsToLoadedFeed()
                    return
                } catch FeedBootstrapLoader.LoaderError.cacheMissSkipped {
                    guard shouldApplyBootstrapResult(
                        generation: activeGeneration,
                        resetting: resetting,
                        queryScope: resolvedScope,
                        queryFilter: resolvedFilter,
                        queryCursor: resolvedCursor
                    ) else { return }
                    if hadCachedFirstRender && !forceNetwork {
                        state.phase = .loaded
                        state.didBootstrap = true
                        pendingNetworkReconcile = true
                        await blockPeerSync?.value
                        applyBlockedAuthorsToLoadedFeed()
                        return
                    }
                } catch is FeedBootstrapLoader.LoaderError {
                    // Controlled fallback to legacy REST merge.
                } catch {
                    guard shouldApplyBootstrapResult(
                        generation: activeGeneration,
                        resetting: resetting,
                        queryScope: resolvedScope,
                        queryFilter: resolvedFilter,
                        queryCursor: resolvedCursor
                    ) else { return }
                    await blockPeerSync?.value
                    applyBlockedAuthorsToLoadedFeed()
                    if state.entries.isEmpty {
                        state.phase = .failed(FeedSupport.message(for: error))
                    }
                    // A failed first attempt must stay settled. loadIfNeeded only
                    // starts another initial bootstrap while didBootstrap is false.
                    state.didBootstrap = true
                    return
                }
            }
        }

        let context = FeedBootstrap.Context(
            feed: feed,
            trades: trades,
            profiles: profiles,
            achievements: achievements,
            session: session,
            detailCache: detailCache,
            scope: resolvedScope,
            contentFilter: resolvedFilter,
            cursor: resolvedCursor
        )

        do {
            let page: FeedBootstrap.PageResult
            if resetting {
                page = try await FeedBootstrap.loadInitial(context)
            } else {
                page = try await FeedBootstrap.loadMore(context)
            }
            guard shouldApplyBootstrapResult(
                generation: activeGeneration,
                resetting: resetting,
                queryScope: resolvedScope,
                queryFilter: resolvedFilter,
                queryCursor: resolvedCursor
            ) else { return }

            state.viewerID = page.viewerID
            let filteredEntries = FeedBlockedAuthorsFilter.shared.filterEntries(page.entries)
            let filteredStories: [Story]
            if let viewerID = page.viewerID {
                filteredStories = FeedBlockedAuthorsFilter.shared.filterStories(page.stories, viewerID: viewerID)
            } else {
                filteredStories = page.stories
            }
            if resetting {
                assignFeedEntries(filteredEntries)
                state.stories = filteredStories
                syncViewerStoryStoreIfNeeded()
                if resolvedCursor == nil {
                    noteFilterLoadResult(
                        entries: filteredEntries,
                        scope: resolvedScope,
                        filter: resolvedFilter,
                        viewerID: page.viewerID,
                        authoritativeNetworkSuccess: true
                    )
                    if let viewerID = page.viewerID {
                        FeedPersistedCacheCoordinator.persistFirstPage(
                            viewerID: viewerID,
                            scope: resolvedScope,
                            contentFilter: resolvedFilter,
                            entries: filteredEntries,
                            stories: filteredStories,
                            nextCursor: page.nextCursor,
                            engagementStore: engagementStore
                        )
                    }
                }
            } else {
                assignFeedEntries(
                    CopyTradeFeedDedupe.mergeTimeline(
                        existing: state.entries,
                        incoming: filteredEntries
                    )
                )
            }
            state.nextCursor = page.nextCursor
            state.hasMore = page.nextCursor != nil
            if page.usedDevelopmentFixtures {
                state.hasMore = false
            }
            prefetchEngagement()
            state.phase = .loaded
            state.didBootstrap = true
            state.lastUpdated = Date()
            if let viewerID = page.viewerID {
                await FollowMutationCoordinator.shared.hydrateViewerFollowingRelationshipsIfNeeded(viewer: viewerID)
            }
            await blockPeerSync?.value
            applyBlockedAuthorsToLoadedFeed()
        } catch {
            guard shouldApplyBootstrapResult(
                generation: activeGeneration,
                resetting: resetting,
                queryScope: resolvedScope,
                queryFilter: resolvedFilter,
                queryCursor: resolvedCursor
            ) else { return }
            await blockPeerSync?.value
            applyBlockedAuthorsToLoadedFeed()
            if state.entries.isEmpty {
                state.phase = .failed(FeedSupport.message(for: error))
            } else {
                state.phase = .loaded
            }
            state.didBootstrap = true
        }
    }

    private func prefetchEngagement(source: FeedEngagementCacheProbe.FeedSource = .network) {
        let visible = state.cachedVisibleEntries
        let summary = FeedEngagementCacheRestore.seedEngagementStore(from: visible, into: engagementStore)
        let targets = visible.map(\.interactionTarget)
        let missing = targets.filter { !engagementStore.hasLoaded($0) }
        #if DEBUG
        FeedEngagementCacheProbe.logRestore(
            source: source,
            summary: summary,
            totalVisibleTargets: targets.count,
            missingAfterRestore: missing.count,
            networkFallbackScheduled: !missing.isEmpty
        )
        #endif
        if !missing.isEmpty {
            engagementStore.prefetch(missing)
        }
        let vaultRefs = visible.compactMap { VaultContentRef.from($0.interactionTarget) }
        vaultStore.prefetch(vaultRefs)
    }

    /// Network hydration for rows that could not be built from bootstrap embeds alone.
    private func scheduleBackgroundEntryHydration(
        items: [FeedItem],
        feedItemOrder: [String],
        generation: UInt64,
        resetting: Bool,
        queryScope: FeedScope,
        queryFilter: FeedContentFilter,
        queryCursor: String?,
        viewerID: ProfileID
    ) {
        guard !items.isEmpty else { return }
        Task {
            #if DEBUG
            FeedRpcLoadProbe.recordNetworkHydrate()
            #endif
            var hydrated = await FeedBootstrap.hydrate(
                items,
                feed: feed,
                trades: trades,
                profiles: profiles,
                achievements: achievements,
                detailCache: detailCache
            )
            let hydratedIDs = Set(hydrated.map(\.id))
            let stillMissing = items.filter { !hydratedIDs.contains($0.id) }
            if !stillMissing.isEmpty {
                try? await Task.sleep(nanoseconds: 1_000_000_000)
                if !Task.isCancelled {
                    let retryHydrated = await FeedBootstrap.hydrate(
                        stillMissing,
                        feed: feed,
                        trades: trades,
                        profiles: profiles,
                        achievements: achievements,
                        detailCache: detailCache
                    )
                    hydrated.append(contentsOf: retryHydrated)
                }
            }
            guard shouldApplyBootstrapResult(
                generation: generation,
                resetting: resetting,
                queryScope: queryScope,
                queryFilter: queryFilter,
                queryCursor: queryCursor
            ), !hydrated.isEmpty else { return }

            let merged = FeedBootstrap.mergeHydratedEntries(
                existing: state.entries,
                hydrated: hydrated,
                feedItemOrder: feedItemOrder
            )
            assignFeedEntries(FeedBlockedAuthorsFilter.shared.filterEntries(merged))
            state.lastUpdated = Date()
            prefetchEngagement()

            if queryCursor == nil {
                noteFilterLoadResult(
                    entries: state.entries,
                    scope: queryScope,
                    filter: queryFilter,
                    viewerID: viewerID,
                    authoritativeNetworkSuccess: true
                )
                FeedPersistedCacheCoordinator.persistFirstPage(
                    viewerID: viewerID,
                    scope: queryScope,
                    contentFilter: queryFilter,
                    entries: state.entries,
                    stories: state.stories,
                    nextCursor: state.nextCursor,
                    engagementStore: engagementStore
                )
            }
        }
    }

    private func syncViewerStoryStoreIfNeeded() {
        reconcileSharedFeedScopeWithState()
        guard state.scope == .following, let viewerID = state.viewerID else { return }
        syncStoriesCatalogIfNeeded()
        ViewerActiveStoryStore.shared.sync(viewerID: viewerID, stories: state.stories)
    }

    /// Full per-author catalog for story viewer navigation; carousel uses ``stories`` strip only.
    private func syncStoriesCatalogIfNeeded() {
        guard state.scope == .following, let viewerID = state.viewerID else { return }
        let active = ActiveStorySemantics.filterActive(state.stories)
        guard !active.isEmpty else {
            FeedStoriesCatalogStore.shared.replace(catalog: [], viewerID: viewerID, isFullCatalog: true)
            return
        }
        detailCache.seed(stories: active)
        FeedStoriesCatalogStore.shared.replace(catalog: active, viewerID: viewerID, isFullCatalog: true)
    }

    private func upsert(_ entry: FeedTimelineEntry) {
        var working = state.entries
        if let index = working.firstIndex(where: { $0.id == entry.id }) {
            working[index] = entry
        } else {
            working.append(entry)
        }
        assignFeedEntries(FeedSupport.sortDescending(working))
        persistFeedFirstPage()
    }

}

extension FeedScreenViewModel: ScreenLifecycle, ScreenRealtimeHandling {}

/// Compatibility alias, tests and call sites may still reference ``FeedViewModel``.
typealias FeedViewModel = FeedScreenViewModel
