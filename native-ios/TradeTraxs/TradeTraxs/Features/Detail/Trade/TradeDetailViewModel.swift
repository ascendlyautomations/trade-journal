import Foundation
import Observation
import SwiftUI

@Observable
@MainActor
final class TradeDetailViewModel {
    enum Phase: Equatable {
        case loading
        case loaded
        case failed(DetailLoadFailurePresentation)
    }

    private(set) var phase: Phase = .loading
    private(set) var trade: Trade?
    private(set) var images: [TradeImage] = []
    private(set) var notes: [TradeNote] = []
    private(set) var accountName: String?
    /// Owner-only, never used for public Trade Detail titles.
    private(set) var accountNumber: String?
    /// Account status, Funded / Eval / Live (web account `mode`).
    private(set) var accountMode: TradingAccountMode?
    /// Account size from `accounts.account_size`.
    private(set) var accountSize: Decimal?
    private(set) var author: Profile?
    private(set) var authorAvatar: Image?
    private(set) var isOwner = false
    private(set) var isDeleting = false
    var deleteErrorMessage: String?
    private(set) var ownerAnalytics: TradeDetailAnalytics.Result?

    let tradeID: TradeID

    private let trades: any TradeRepository
    private let tradeDetailRepository: any TradeDetailRepository
    private let profiles: any ProfileRepository
    private let session: any SessionProviding
    private let imagePipeline: any ImagePipeline
    private let cache: DetailPresentationCache
    private let navigationCoordinator: NavigationCoordinator
    private let rpc: any RPCClient
    private var loadTask: Task<Void, Never>?
    /// Prevents repeat account fetches when size is legitimately absent.
    private let experience: TradeDetailExperience
    private var didResolveAccountMetadata = false
    /// Invalidates in-flight owner comparison loads when detail hydrates or edits land.
    private var ownerAnalyticsGeneration: UInt64 = 0

    convenience init(
        tradeID: TradeID,
        trades: any TradeRepository,
        profiles: any ProfileRepository,
        session: any SessionProviding,
        imagePipeline: any ImagePipeline,
        cache: DetailPresentationCache,
        navigationCoordinator: NavigationCoordinator,
        rpc: any RPCClient,
        experience: TradeDetailExperience = .social
    ) {
        self.init(
            tradeID: tradeID,
            trades: trades,
            tradeDetailRepository: DefaultTradeDetailRepository(
                trades: trades,
                session: session,
                detailCache: cache
            ),
            profiles: profiles,
            session: session,
            imagePipeline: imagePipeline,
            cache: cache,
            navigationCoordinator: navigationCoordinator,
            rpc: rpc,
            experience: experience
        )
    }

    init(
        tradeID: TradeID,
        trades: any TradeRepository,
        tradeDetailRepository: any TradeDetailRepository,
        profiles: any ProfileRepository,
        session: any SessionProviding,
        imagePipeline: any ImagePipeline,
        cache: DetailPresentationCache,
        navigationCoordinator: NavigationCoordinator,
        rpc: any RPCClient,
        experience: TradeDetailExperience = .social
    ) {
        self.tradeID = tradeID
        self.trades = trades
        self.tradeDetailRepository = tradeDetailRepository
        self.profiles = profiles
        self.session = session
        self.imagePipeline = imagePipeline
        self.cache = cache
        self.navigationCoordinator = navigationCoordinator
        self.rpc = rpc
        self.experience = experience
        applyInitialCacheSeed()
    }

    private func applyInitialCacheSeed() {
        let cacheOID = ObjectIdentifier(cache)
        if let handoff = SocialTradeOpenHandoff.consume(for: tradeID) {
            cache.ensurePresentationSeed(forPreview: handoff)
            applySeed(handoff)
            #if DEBUG
            SharedTradeOpenDiagnostics.initialRender(
                tradeID: tradeID,
                state: "handoff",
                cacheInstance: cacheOID,
                tradeNonNil: trade != nil
            )
            #endif
            if experience == .journal {
                Task { await loadSupplementaries(for: handoff) }
            }
            return
        }
        if let authoritative = cache.authoritativeDetail(id: tradeID) {
            applySeed(authoritative)
            phase = .loaded
            #if DEBUG
            SharedTradeOpenDiagnostics.initialRender(
                tradeID: tradeID,
                state: "authoritative",
                cacheInstance: cacheOID,
                tradeNonNil: trade != nil
            )
            #endif
            Task { await loadSupplementaries(for: authoritative) }
            return
        }
        if let shell = presentationShellTrade() {
            applySeed(shell)
            #if DEBUG
            SharedTradeOpenDiagnostics.initialRender(
                tradeID: tradeID,
                state: "presentationSeed",
                cacheInstance: cacheOID,
                tradeNonNil: trade != nil
            )
            #endif
            if experience == .journal {
                Task { await loadSupplementaries(for: shell) }
            }
            return
        }
        #if DEBUG
        SharedTradeOpenDiagnostics.initialRender(
            tradeID: tradeID,
            state: "empty",
            cacheInstance: cacheOID,
            tradeNonNil: false
        )
        #endif
    }

    var mediaReference: MediaReference? {
        images.first?.media ?? trade?.thumbnail
    }

    var authorDisplayName: String { DetailAuthorPresentation.displayName(for: author) }
    var authorUsername: String { DetailAuthorPresentation.username(for: author) }
    var authorInitials: String { DetailAuthorPresentation.initials(for: author) }

    /// Header identity, journal+owner: `Name • Number`; public copy action: `Copy Traded`.
    var accountIdentityLine: String? {
        if trade?.mode == .copyTraded, accountDisplayAudience == .public {
            return "Copy Traded"
        }
        return TradeDisplay.accountIdentityLine(
            name: accountName,
            size: accountSize,
            mode: accountMode,
            accountNumber: accountDisplayAudience == .owner ? accountNumber : nil,
            audience: accountDisplayAudience,
            category: nil,
            publicAccountBadge: trade?.publicAccountBadge
        )
    }

    /// Grouped copy-action mode line under side/timing on social detail.
    var socialCopyTradeModeSummary: String? {
        cache.copyTradePublicModeSummary(for: tradeID)
    }

    /// Feed-parity author subline (`@username · 1d`), publication not execution time.
    var socialFeedPostPublishedAt: Date? {
        guard experience == .social else { return nil }
        if let seeded = cache.feedPostPublishedAt(forTrade: tradeID) {
            return seeded
        }
        return trade?.firstPublishedAt
    }

    /// Share caption (`public_description`), never private journal notes.
    var displayPublicCaption: String? {
        guard experience == .social else { return nil }
        let trimmed = trade?.publicCaption?
            .trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return trimmed.isEmpty ? nil : trimmed
    }

    /// Owner copy-trade context (journal detail), shared with Trades list cards.
    var copyTradeOwnerDisplay: CopyTradeOwnerJournalDisplay? {
        guard experience == .journal, isOwner, let trade, trade.mode == .copyTraded else { return nil }
        let profileID = trade.ownerProfileID
        let accounts = cache.accounts(for: profileID) ?? []
        let history = SessionOwnerTradesStore.shared.cached(for: profileID) ?? []
        let members = CopyTradePresentation.ownerJournalMembers(for: trade, ownerTrades: history)
        let copyGroups = OwnerAccountFilterMenuSupport.copyGroups(for: profileID)
        return CopyTradePresentation.ownerJournalDisplay(
            members: members,
            accounts: accounts,
            copyGroups: copyGroups
        )
    }

    /// Owner journal subtitle, `Name • AccountNumber • Funded` (full number, not masked).
    var accountSummaryLine: String? {
        guard experience == .journal, isOwner else { return accountIdentityLine }
        if copyTradeOwnerDisplay != nil { return nil }
        var parts: [String] = []
        if let accountName, !accountName.isEmpty {
            parts.append(accountName)
        }
        if let accountNumber = TradingAccountDisplay.normalizedAccountNumber(accountNumber) {
            parts.append(accountNumber)
        }
        if let accountMode {
            parts.append(TradeDisplay.accountModeCompactTitle(accountMode))
        }
        return parts.isEmpty ? nil : parts.joined(separator: TradingAccountDisplay.separator)
    }

    private var accountDisplayAudience: TradingAccountDisplay.Audience {
        switch experience {
        case .journal where isOwner:
            return .owner
        default:
            return .public
        }
    }

    func loadIfNeeded() {
        guard loadTask == nil, phase != .loaded || trade == nil else { return }
        loadTask = Task { await performLoad() }
    }

    func refresh() async {
        loadTask?.cancel()
        didResolveAccountMetadata = false
        await performLoad(forceNetwork: true)
    }

    func editTrade() {
        guard isOwner else { return }
        ExperienceHaptics.play(.selection)
        if let trade, cache.authoritativeDetail(id: tradeID) != nil {
            cache.seedAuthoritativeDetail(trade, authority: .authoritativeMutation)
        }
        navigationCoordinator.editTrade(tradeID)
    }

    func openTradeAIConversation(conversationID: AIConversationID?) {
        navigationCoordinator.pushHome(
            .tradeAIConversation(tradeID: tradeID, conversationID: conversationID)
        )
    }

    func openAuthor() {
        guard let profileID = trade?.ownerProfileID else { return }
        navigationCoordinator.pushOtherProfile(profileID)
    }

    var visibleLinkedReel: Reel? {
        guard experience == .social else { return nil }
        let viewerID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
        return FeedLinkedContentResolver.visibleLinkedReel(
            for: tradeID,
            cache: cache,
            viewerID: viewerID
        )
    }

    func openLinkedClip(_ reelID: ReelID) {
        ExperienceHaptics.play(.selection)
        guard let reel = cache.reel(id: reelID) else { return }
        cache.applyReelTradeLink(reel: reel, tradeID: tradeID)
        navigationCoordinator.pushReelDetail(reel.id)
    }

    func deleteTrade() async -> Bool {
        guard isOwner, !isDeleting else { return false }
        isDeleting = true
        deleteErrorMessage = nil
        defer { isDeleting = false }
        do {
            guard let userID = await session.currentUserID else {
                throw AppError.domain(.permission(.notAuthenticated))
            }
            let owner = ProfileID(userID.rawValue)
            try await OwnerTradeDeletionService.deleteOwnedTrade(
                tradeID: tradeID,
                owner: owner,
                previous: trade,
                trades: trades,
                session: session,
                detailCache: cache,
                tradeDetailRepository: tradeDetailRepository
            )
            ExperienceHaptics.play(.success)
            navigationCoordinator.completeTradeDeletionNavigation()
            return true
        } catch {
            deleteErrorMessage = ProfileSectionSupport.message(for: error)
            ExperienceHaptics.play(.warning)
            return false
        }
    }

    /// Apply an in-session edit without a full detail bootstrap.
    func applyUpdated(_ trade: Trade) {
        guard trade.id == tradeID else { return }
        cache.seedAuthoritativeDetail(trade, authority: .authoritativeMutation)
        Task { await tradeDetailRepository.replaceCachedDetail(trade, authority: .authoritativeMutation) }
        images = []
        notes = []
        applySeed(trade)
        if let preview = trade.notePreview, !preview.isEmpty {
            notes = [
                TradeNote(
                    id: TradeNoteID(trade.id.rawValue),
                    tradeID: trade.id,
                    body: preview,
                    createdAt: trade.createdAt,
                    updatedAt: trade.updatedAt
                ),
            ]
        }
        Task {
            await resolveAccountMetadata(for: trade)
            await loadOwnerAnalytics(for: trade)
        }
    }

    func handleJournalMutation() {
        switch TradeJournalMutationStore.shared.latest {
        case .updated(let trade) where trade.id == tradeID:
            applyUpdated(trade)
        case .deleted(let id, _) where id == tradeID:
            navigationCoordinator.completeTradeDeletionNavigation()
        default:
            break
        }
    }

    // MARK: - Private

    private func performLoad(forceNetwork: Bool = false) async {
        defer { loadTask = nil }
        let hydrationStarted = CFAbsoluteTimeGetCurrent()
        if !forceNetwork, let authoritative = cache.authoritativeDetail(id: tradeID) {
            applySeed(authoritative)
            phase = .loaded
            #if DEBUG
            SharedTradeOpenDiagnostics.statePublished(tradeID: tradeID)
            #endif
            await loadSupplementaries(for: authoritative)
            return
        }

        if trade == nil, let shell = presentationShellTrade() {
            applySeed(shell)
        }

        if trade == nil {
            phase = .loading
        }

        #if DEBUG
        let source = trade == nil ? "TradeDetailRepository.load" : "TradeDetailRepository.load(background)"
        SharedTradeOpenDiagnostics.hydrationStarted(tradeID: tradeID, source: source)
        #endif

        do {
            let loaded = try await tradeDetailRepository.load(
                tradeID: tradeID,
                policy: TradeDetailLoadPolicy(forceNetwork: forceNetwork)
            )
            guard !Task.isCancelled else {
                #if DEBUG
                SharedTradeOpenDiagnostics.hydrationCancelled(tradeID: tradeID, reason: "taskCancelled")
                #endif
                scheduleHydrationRecoveryAfterCancellation()
                return
            }
            #if DEBUG
            let elapsedMs = Int((CFAbsoluteTimeGetCurrent() - hydrationStarted) * 1000)
            SharedTradeOpenDiagnostics.hydrationResponse(
                tradeID: tradeID,
                status: "success",
                elapsedMs: elapsedMs
            )
            SharedTradeOpenDiagnostics.hydrationDecoded(tradeID: tradeID)
            #endif
            applySeed(loaded)
            phase = .loaded
            #if DEBUG
            SharedTradeOpenDiagnostics.statePublished(tradeID: tradeID)
            #endif
            await loadSupplementaries(for: loaded)
        } catch {
            guard !Task.isCancelled else {
                #if DEBUG
                SharedTradeOpenDiagnostics.hydrationCancelled(tradeID: tradeID, reason: "taskCancelled")
                #endif
                scheduleHydrationRecoveryAfterCancellation()
                return
            }
            #if DEBUG
            let elapsedMs = Int((CFAbsoluteTimeGetCurrent() - hydrationStarted) * 1000)
            SharedTradeOpenDiagnostics.hydrationResponse(
                tradeID: tradeID,
                status: "failure",
                elapsedMs: elapsedMs
            )
            SharedTradeOpenDiagnostics.hydrationFailed(
                tradeID: tradeID,
                error: ProfileSectionSupport.message(for: error)
            )
            #endif
            if trade == nil {
                phase = .failed(
                    DetailLoadFailureSupport.presentation(for: error, content: .trade)
                )
            }
        }
    }

    private func presentationShellTrade() -> Trade? {
        cache.presentationSeed(id: tradeID)?.previewTrade ?? cache.previewTrade(id: tradeID)
    }

    private func scheduleHydrationRecoveryAfterCancellation() {
        guard trade == nil else { return }
        Task { @MainActor in
            guard trade == nil, loadTask == nil else { return }
            loadIfNeeded()
        }
    }

    private func applySeed(_ seed: Trade) {
        trade = seed
        if let accountID = seed.accountID {
            let cachedName = cache.accountName(for: accountID)
            accountMode = resolveAccountMode(for: seed)
            accountSize = cache.accountSize(for: accountID)
            switch experience {
            case .journal:
                accountName = cachedName
                accountNumber = cache.accountNumber(for: accountID)
            case .social:
                accountName = cachedName.map {
                    PublicAccountPrivacy.publicSafeAccountName(
                        rawName: $0,
                        accountNumber: nil,
                        category: nil,
                        mode: accountMode
                    )
                }
                accountNumber = nil
            }
        } else {
            accountMode = seed.accountMode
        }
        if images.isEmpty, let thumb = seed.thumbnail {
            images = [
                TradeImage(
                    id: TradeImageID(thumb.id),
                    tradeID: seed.id,
                    media: thumb,
                    sortOrder: 0
                ),
            ]
        }
        if notes.isEmpty {
            let body = seed.notes?.trimmingCharacters(in: .whitespacesAndNewlines)
                ?? seed.notePreview?.trimmingCharacters(in: .whitespacesAndNewlines)
            if let body, !body.isEmpty {
                notes = [
                    TradeNote(
                        id: TradeNoteID(seed.id.rawValue),
                        tradeID: seed.id,
                        body: body,
                        createdAt: seed.createdAt,
                        updatedAt: seed.updatedAt
                    ),
                ]
            }
        }
        applyOwnerAccountMetadataSync(for: seed)
    }

    private func loadSupplementaries(for trade: Trade) async {
        let userID = await session.currentUserID
        isOwner = userID?.rawValue == trade.ownerProfileID.rawValue

        if author == nil, let cachedAuthor = cache.profile(id: trade.ownerProfileID) {
            author = cachedAuthor
        }

        if ProfileSectionSupport.isLocalDevelopmentProfile(trade.ownerProfileID) {
            if let accountID = trade.accountID {
                if accountName == nil {
                    let raw = ProfileTradeFixtures.accountNames()[accountID]
                        ?? cache.accountName(for: accountID)
                    accountName = experience == .social
                        ? raw.map {
                            PublicAccountPrivacy.publicSafeAccountName(
                                rawName: $0,
                                accountNumber: nil,
                                category: nil,
                                mode: accountMode
                            )
                        }
                        : raw
                }
                if accountMode == nil {
                    accountMode = resolveAccountMode(for: trade)
                }
                if accountSize == nil, experience == .journal, isOwner {
                    accountSize = ProfileTradeFixtures.accountSizes()[accountID]
                        ?? cache.accountSize(for: accountID)
                }
                if experience == .journal, isOwner {
                    accountNumber = ProfileTradeFixtures.accountNumbers()[accountID]
                        ?? cache.accountNumber(for: accountID)
                } else {
                    accountNumber = nil
                }
            }
            if let cached = cache.profile(id: trade.ownerProfileID) {
                author = cached
            } else {
                author = try? await SessionProfileStore.shared.profiles(
                    ids: [trade.ownerProfileID],
                    detailCache: cache,
                    repository: profiles
                ).first
            }
            await loadAuthorAvatar()
            await loadOwnerAnalytics(for: trade)
            return
        }

        // Authoritative detail row already includes notes + image_url, avoid redundant full-row GETs.
        let hasAuthoritativeDetail = cache.authoritativeDetail(id: trade.id) != nil
        let needsImages = images.isEmpty && !hasAuthoritativeDetail
        let needsNotes = notes.isEmpty && !hasAuthoritativeDetail
        async let imagesTask: [TradeImage] = {
            guard needsImages else { return [] }
            return (try? await trades.images(for: trade.id)) ?? []
        }()
        async let notesTask: [TradeNote] = {
            guard needsNotes else { return [] }
            return (try? await trades.notes(for: trade.id)) ?? []
        }()
        async let authorTask: Profile? = {
            try? await SessionProfileStore.shared.profiles(
                ids: [trade.ownerProfileID],
                detailCache: cache,
                repository: profiles
            ).first
        }()

        let fetchedImages = await imagesTask
        let fetchedNotes = await notesTask
        let fetchedAuthor = await authorTask

        if !fetchedImages.isEmpty {
            images = fetchedImages
        }
        if !fetchedNotes.isEmpty {
            notes = fetchedNotes
        }
        if let cachedAuthor = cache.profile(id: trade.ownerProfileID) {
            author = fetchedAuthor.map {
                SocialEntityPresentationMerge.profile(replace: cachedAuthor, with: $0)
            } ?? cachedAuthor
        } else {
            author = fetchedAuthor ?? author
        }
        await loadAuthorAvatar()
        await resolveAccountMetadata(for: trade)
        await loadOwnerAnalytics(for: trade)
    }

    private func loadOwnerAnalytics(for trade: Trade) async {
        guard isOwner, experience == .journal else {
            ownerAnalytics = nil
            return
        }
        guard let userID = await session.currentUserID else { return }
        let profileID = ProfileID(userID.rawValue)
        guard profileID == trade.ownerProfileID else {
            ownerAnalytics = nil
            return
        }
        guard let tradeForAnalytics = authoritativeTradeForOwnerAnalytics(
            preferred: trade,
            ownerProfileID: profileID
        ) else {
            return
        }

        ownerAnalyticsGeneration &+= 1
        let generation = ownerAnalyticsGeneration

        let accountModes = Dictionary(
            uniqueKeysWithValues: (cache.accounts(for: profileID) ?? []).map { ($0.id, $0.mode) }
        )

        var dataSource = "client_fallback(\(SessionOwnerTradesStore.shared.cached(for: profileID) != nil ? "SessionOwnerTradesStore.cache" : "TradeRepository.trades"))"
        var rpcPayload: TradeDetailOwnerComparisonBootstrapV1.DataPayload?
        var rpcError: String?
        var analyticsResult: TradeDetailAnalytics.Result?

        do {
            let bootstrap = try await TradeDetailComparisonLoader.loadBootstrap(
                trade: tradeForAnalytics,
                rpc: rpc
            )
            rpcPayload = bootstrap.data
            guard generation == ownerAnalyticsGeneration,
                  let tradeForFilters = authoritativeTradeForOwnerAnalytics(
                      preferred: tradeForAnalytics,
                      ownerProfileID: profileID
                  )
            else { return }

            analyticsResult = TradeDetailAnalytics.map(
                from: bootstrap.data,
                trade: tradeForFilters,
                accountModes: accountModes
            )
            dataSource = BackendV2Versioning.RPCName.tradeDetailOwnerComparison.rawValue
        } catch {
            rpcError = String(describing: error)
            let history: [Trade]
            if let cached = SessionOwnerTradesStore.shared.cached(for: profileID) {
                history = cached
            } else {
                history = (try? await SessionOwnerTradesStore.shared.trades(
                    for: profileID,
                    detailCache: cache,
                    repository: trades
                )) ?? []
            }

            guard generation == ownerAnalyticsGeneration,
                  let tradeForFilters = authoritativeTradeForOwnerAnalytics(
                      preferred: tradeForAnalytics,
                      ownerProfileID: profileID
                  )
            else { return }

            analyticsResult = TradeDetailAnalytics.analyze(
                trade: tradeForFilters,
                history: history,
                accountModes: accountModes
            )
        }

        guard generation == ownerAnalyticsGeneration else { return }
        ownerAnalytics = analyticsResult

        #if DEBUG
        let debugHistory = SessionOwnerTradesStore.shared.cached(for: profileID) ?? []
        let diagnosticsTrade = authoritativeTradeForOwnerAnalytics(
            preferred: tradeForAnalytics,
            ownerProfileID: profileID
        ) ?? tradeForAnalytics
        TradeDetailTickerHistoryDiagnostics.log(
            TradeDetailTickerHistoryDiagnostics.Context(
                trade: diagnosticsTrade,
                profileID: profileID,
                dataSource: dataSource,
                rpcPayload: rpcPayload,
                rpcError: rpcError,
                rawHistory: debugHistory,
                accountModes: accountModes,
                displayedHistory: ownerAnalytics?.tickerHistory
            )
        )
        #endif
    }

    /// Comparison filter chips require detail-only fields; list/presentation shells must not drive analytics.
    private func authoritativeTradeForOwnerAnalytics(
        preferred: Trade,
        ownerProfileID: ProfileID
    ) -> Trade? {
        if let authoritative = cache.authoritativeDetail(id: tradeID) {
            return authoritative
        }
        if ProfileSectionSupport.isLocalDevelopmentProfile(ownerProfileID),
           preferred.id == tradeID
        {
            return self.trade?.id == tradeID ? self.trade : preferred
        }
        return nil
    }

    private func resolveAccountMetadata(for trade: Trade) async {
        guard let accountID = trade.accountID else {
            if accountMode == nil {
                accountMode = trade.accountMode
            }
            didResolveAccountMetadata = true
            return
        }

        if accountName == nil, let cached = cache.accountName(for: accountID) {
            accountName = experience == .social
                ? PublicAccountPrivacy.publicSafeAccountName(
                    rawName: cached,
                    accountNumber: nil,
                    category: nil,
                    mode: accountMode
                )
                : cached
        }
        if experience == .journal, isOwner, accountNumber == nil {
            accountNumber = resolveOwnerAccountNumber(accountID: accountID, ownerProfileID: trade.ownerProfileID)
        }
        if accountMode == nil, let cached = cache.accountMode(for: accountID),
           cache.hasAccounts(for: trade.ownerProfileID)
        {
            accountMode = cached
        }
        if accountMode == nil {
            accountMode = trade.accountMode
        }
        if accountSize == nil, let cached = cache.accountSize(for: accountID) {
            accountSize = cached
        }

        guard isOwner, experience == .journal else {
            accountNumber = nil
            if accountMode == nil {
                accountMode = trade.accountMode
            }
            didResolveAccountMetadata = true
            return
        }

        // Session accounts already resolved for this profile, never refetch.
        if cache.hasAccounts(for: trade.ownerProfileID) {
            if accountNumber == nil {
                accountNumber = resolveOwnerAccountNumber(accountID: accountID, ownerProfileID: trade.ownerProfileID)
            }
            didResolveAccountMetadata = true
            return
        }

        // Skip network only when owner identity (including account number) is already complete.
        if accountName != nil, accountMode != nil, accountNumber != nil {
            didResolveAccountMetadata = true
            return
        }
        guard !didResolveAccountMetadata else { return }

        guard let viewerID = await session.currentUserID,
              ProfileID(viewerID.rawValue) == trade.ownerProfileID,
              let _ = try? await SessionAccountsStore.shared.accounts(
                  for: trade.ownerProfileID,
                  detailCache: cache,
                  repository: trades,
                  viewerProfileID: ProfileID(viewerID.rawValue)
              )
        else {
            didResolveAccountMetadata = true
            return
        }
        didResolveAccountMetadata = true
        if accountName == nil {
            accountName = cache.accountName(for: accountID)
        }
        if accountNumber == nil {
            accountNumber = resolveOwnerAccountNumber(accountID: accountID, ownerProfileID: trade.ownerProfileID)
        }
        if accountMode == nil {
            accountMode = cache.accountMode(for: accountID)
        }
        if accountSize == nil {
            accountSize = cache.accountSize(for: accountID)
        }
    }

    private func applyOwnerAccountMetadataSync(for trade: Trade) {
        guard experience == .journal, let accountID = trade.accountID else { return }

        if SessionAccountsStore.shared.cached(for: trade.ownerProfileID) != nil {
            isOwner = true
        }

        if accountNumber == nil {
            accountNumber = resolveOwnerAccountNumber(accountID: accountID, ownerProfileID: trade.ownerProfileID)
        }
        if accountName == nil,
           let name = resolveOwnerAccountName(accountID: accountID, ownerProfileID: trade.ownerProfileID)
        {
            accountName = name
        }
        if accountMode == nil {
            accountMode = resolveAccountMode(for: trade)
        }
        if accountSize == nil {
            accountSize = cache.accountSize(for: accountID)
                ?? SessionAccountsStore.shared.cached(for: trade.ownerProfileID)?
                    .first(where: { $0.id == accountID })?.size?.amount
        }
    }

    private func resolveOwnerAccountNumber(
        accountID: TradingAccountID,
        ownerProfileID: ProfileID
    ) -> String? {
        if let cached = cache.accountNumber(for: accountID, audience: .owner) {
            return cached
        }
        if let sessionAccount = SessionAccountsStore.shared.cached(for: ownerProfileID)?
            .first(where: { $0.id == accountID }),
           let number = TradingAccountDisplay.normalizedAccountNumber(sessionAccount.accountNumber)
        {
            return number
        }
        if let row = cache.accounts(for: ownerProfileID)?.first(where: { $0.id == accountID }),
           let number = TradingAccountDisplay.normalizedAccountNumber(row.accountNumber)
        {
            return number
        }
        return nil
    }

    private func resolveOwnerAccountName(
        accountID: TradingAccountID,
        ownerProfileID: ProfileID
    ) -> String? {
        if let cached = cache.accountName(for: accountID) {
            return cached
        }
        return SessionAccountsStore.shared.cached(for: ownerProfileID)?
            .first(where: { $0.id == accountID })?.name
    }

    /// Linked `accounts.mode` for the trade owner when cached; otherwise denormalized trade fields.
    private func resolveAccountMode(for trade: Trade) -> TradingAccountMode? {
        if let accountID = trade.accountID,
           cache.hasAccounts(for: trade.ownerProfileID),
           let cached = cache.accountMode(for: accountID)
        {
            return cached
        }
        return trade.accountMode
    }

    private func loadAuthorAvatar() async {
        authorAvatar = await DetailAuthorPresentation.loadAvatar(
            for: author,
            imagePipeline: imagePipeline
        )
    }
}
