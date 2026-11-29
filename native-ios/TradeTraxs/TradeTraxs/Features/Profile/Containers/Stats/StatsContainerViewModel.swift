import Foundation
import Observation

@Observable
@MainActor
final class StatsContainerViewModel {
    private(set) var state: ProfileSectionLoadState = .idle
    private(set) var metrics: ProfileStatisticsMetrics.Result?
    private(set) var isRefreshing = false

    var sectionChromeState: ProfileSectionLoadState {
        let hasSettled = hasLoadedAnalytics || metrics != nil || state.hasSettledPresentation
        let count = metrics?.filteredTradeCount ?? 0
        return state.preservingSettledContent(hasSettledLoad: hasSettled, itemCount: count)
    }

    var selectedMode: ProfileStatisticsMetrics.Mode = .all {
        didSet {
            guard oldValue != selectedMode else { return }
            recompute()
        }
    }

    var selectedTimeframe: ProfileStatisticsMetrics.Timeframe = .allTime {
        didSet {
            guard oldValue != selectedTimeframe else { return }
            if !selectedTimeframe.isAllTime {
                scheduleTradeInputsLoadIfNeeded()
            }
            recompute()
        }
    }

    private let profileID: ProfileID
    private let trades: any TradeRepository
    private let rpc: (any RPCClient)?
    private let session: any SessionProviding
    private let achievements: any AchievementRepository
    private let detailCache: DetailPresentationCache

    /// Server-side mode payloads, primary stats source when profile V2 is enabled.
    private var modeResults: [ProfileStatisticsMetrics.Mode: ProfileStatisticsMetrics.Result] = [:]
    /// Legacy fallback only when statistics RPC is unavailable.
    private var tradeInputs: [ProfileStatisticsMetrics.TradeInput] = []
    private var hasLoadedTradeInputs = false
    private var tradeInputsTask: Task<Void, Never>?
    private var accountModes: [TradingAccountID: TradingAccountMode] = [:]
    private var analyticsTask: Task<Void, Never>?
    private var hasLoadedAnalytics = false
    private var analyticsFetchedAt: Date?
    private var canViewContent = true
    private var isScreenOwned = false
    private var awaitingScreenBootstrap = false
    private let initialLoadFailureGrace = ProfileSectionFailureGrace()
    private var didScheduleLockedProfileShadow = false
    private var visibilityIdentity = ProfileAnalyticsVisibilityIdentity(token: "")

    init(
        profileID: ProfileID,
        trades: any TradeRepository,
        rpc: (any RPCClient)? = nil,
        session: any SessionProviding,
        achievements: any AchievementRepository,
        detailCache: DetailPresentationCache
    ) {
        self.profileID = profileID
        self.trades = trades
        self.rpc = rpc
        self.session = session
        self.achievements = achievements
        self.detailCache = detailCache
    }

    var filterEmptyMessage: String? {
        guard metrics != nil else { return nil }
        guard hasLoadedAnalytics || !modeResults.isEmpty || !tradeInputs.isEmpty else { return nil }
        guard metrics?.filteredTradeCount == 0 else { return nil }
        return "No trades for this filter selection"
    }

    func applyBootstrap(_ snapshot: ProfileState) {
        if snapshot.didBootstrap || snapshot.phase == .loaded {
            isScreenOwned = true
        }
        let nextVisibility = ProfileAnalyticsVisibilityIdentity.from(
            snapshot: snapshot,
            subjectProfileID: profileID
        )
        let visibilityChanged = nextVisibility.token != visibilityIdentity.token
        visibilityIdentity = nextVisibility
        if snapshot.isContentLocked {
            canViewContent = false
            state = .contentLocked
            scheduleLockedProfileShadowIfNeeded()
            Task {
                await ProfileAnalyticsPresentationCoordinator.handleLockedProfile(
                    subjectProfileID: profileID,
                    session: session
                )
            }
            return
        }
        canViewContent = true
        accountModes = snapshot.accountModes

        // Statistics are never screen-bootstrap payload, do not defer the tab load on header phase.
        awaitingScreenBootstrap = false

        if hasLoadedAnalytics {
            if snapshot.phase == .loaded || metrics != nil {
                awaitingScreenBootstrap = false
                initialLoadFailureGrace.cancel()
            }
            recompute()
            return
        }

        var nextState: ProfileSectionLoadState?
        if (snapshot.phase == .loading || snapshot.didBootstrap), metrics == nil, !state.hasSettledPresentation {
            nextState = .loading
        }

        let bootstrapSettled = snapshot.phase == .loaded || metrics != nil
        if bootstrapSettled {
            awaitingScreenBootstrap = false
            initialLoadFailureGrace.cancel()
        }

        let kickDeferredLoad = canViewContent && !hasLoadedAnalytics

        ProfileSectionInitialLoad.applyBootstrapMissingSectionPlan(
            ProfileSectionInitialLoad.BootstrapMissingSectionPlan(
                nextState: nextState,
                kickDeferredLoad: kickDeferredLoad
            ),
            setState: { [self] next in state = next },
            kickDeferredLoad: { [self] in scheduleAnalyticsLoadIfNeeded() }
        )

        if visibilityChanged, canViewContent, !hasLoadedAnalytics {
            scheduleAnalyticsLoadIfNeeded()
        }
    }

    func loadIfNeeded() {
        scheduleAnalyticsLoadIfNeeded()
    }

    func refresh() async {
        if isScreenOwned {
            analyticsTask?.cancel()
            analyticsTask = nil
            isRefreshing = true
            scheduleAnalyticsLoadIfNeeded(force: true)
            isRefreshing = false
            return
        }
        analyticsTask?.cancel()
        isRefreshing = true
        hasLoadedAnalytics = false
        modeResults = [:]
        tradeInputs = []
        hasLoadedTradeInputs = false
        tradeInputsTask?.cancel()
        tradeInputsTask = nil
        didScheduleLockedProfileShadow = false
        Task {
            await ProfileAnalyticsV2ShadowSession.shared.clearShadowKeys(
                forSubjectProfile: profileID.rawValue
            )
        }
        await performLoad(forceNetwork: true)
        isRefreshing = false
    }

    func setMode(_ mode: ProfileStatisticsMetrics.Mode) {
        guard selectedMode != mode else { return }
        ExperienceHaptics.play(.selection)
        selectedMode = mode
    }

    func setTimeframe(_ timeframe: ProfileStatisticsMetrics.Timeframe) {
        guard selectedTimeframe != timeframe else { return }
        ExperienceHaptics.play(.selection)
        selectedTimeframe = timeframe
    }

    func loadMoreIfNeeded() async {
        // Stats are a single aggregate, no pagination.
    }

    // MARK: - Load

    private func scheduleAnalyticsLoadIfNeeded(force: Bool = false) {
        guard canViewContent else {
            state = .contentLocked
            return
        }
        if !force, hasLoadedAnalytics { return }
        guard analyticsTask == nil else { return }
        analyticsTask = Task { await performLoad(forceNetwork: force) }
    }

    private func performLoad(forceNetwork: Bool = false) async {
        defer { analyticsTask = nil }

        if ProfileSectionSupport.isLocalDevelopmentProfile(profileID) {
            applyFixtures()
            hasLoadedAnalytics = true
            analyticsFetchedAt = Date()
            return
        }

#if DEBUG
        ProfileStatsTrace.loadStart(subject: profileID.rawValue)
#endif
        initialLoadFailureGrace.cancel()

        let loadGeneration = await ProfileAnalyticsGRDBSession.shared.currentGeneration()
        await ProfileAnalyticsGRDBSession.shared.setActiveSubjectProfile(profileID.rawValue)

        let paintedFromCache = await paintCachedAnalyticsSnapshotIfAvailable(forceNetwork: forceNetwork)
        if !paintedFromCache, metrics == nil, !state.hasSettledPresentation {
            state = .loading
        }

        if ProfileAnalyticsPresentationCoordinator.usesProfileAnalyticsV2, let rpc {
            if paintedFromCache {
                Task { [weak self] in
                    await self?.reconcileProfileAnalyticsV2(
                        forceNetwork: forceNetwork,
                        loadGeneration: loadGeneration,
                        rpc: rpc
                    )
                }
                return
            }
            await reconcileProfileAnalyticsV2(
                forceNetwork: forceNetwork,
                loadGeneration: loadGeneration,
                rpc: rpc
            )
            if hasLoadedAnalytics {
                return
            }
        }

        if BackendV2FeatureFlags.isEnabled(.profile), let rpc {
            do {
                let applied = try await ProfileStatisticsBootstrapLoader.load(
                    profileID: profileID,
                    rpc: rpc
                )
                adoptModeResults(applied.modeResults)
                hasLoadedAnalytics = true
                analyticsFetchedAt = Date()
                initialLoadFailureGrace.cancel()
                recompute()
                prefetchTradeInputsIfNeeded()
                scheduleProfileAnalyticsV2Shadow(v1ModeResults: applied.modeResults)
#if DEBUG
                ProfileStatsTrace.finalState(subject: profileID.rawValue, state: "loaded-v1")
#endif
                return
            } catch ProfileStatisticsBootstrapLoader.LoaderError.flagOff,
                    ProfileStatisticsBootstrapLoader.LoaderError.rpcUnavailable {
                // Fall through to legacy trade pagination.
            } catch {
                guard !Task.isCancelled else { return }
                #if DEBUG
                ProfileStatisticsBootstrapFailureDiagnostic.log(
                    rpcName: BackendV2Versioning.RPCName.profileStatisticsBootstrap.rawValue,
                    error: error
                )
                #endif
                ProfileAnalyticsGRDBProbe.logFallback(
                    viewer: profileID.rawValue,
                    subject: profileID.rawValue,
                    reason: "v1_rpc_error"
                )
            }
        }

        do {
            let inputs = try await ProfileStatisticsTradeLoader.loadPublicTradeInputs(
                profileID: profileID,
                trades: trades,
                rpc: rpc,
                accountModes: accountModes,
                session: session,
                detailCache: detailCache
            )
            if inputs.isEmpty, !modeResults.isEmpty {
                hasLoadedAnalytics = true
                analyticsFetchedAt = Date()
                initialLoadFailureGrace.cancel()
                recompute()
                return
            }
            tradeInputs = inputs
            hasLoadedAnalytics = true
            hasLoadedTradeInputs = true
            analyticsFetchedAt = Date()
            initialLoadFailureGrace.cancel()
            recompute()
            scheduleProfileAnalyticsV2Shadow(v1ModeResults: v1ModeResultsForShadow())
#if DEBUG
            ProfileStatsTrace.finalState(subject: profileID.rawValue, state: "loaded-trades-fallback")
#endif
        } catch {
            guard !Task.isCancelled else { return }
            if metrics == nil {
                let message = ProfileSectionSupport.message(for: error)
                initialLoadFailureGrace.scheduleIfNeeded(message: message) { [weak self] in
                    guard let self else { return false }
                    return metrics == nil && !hasLoadedAnalytics
                } present: { [weak self] message in
                    self?.state = .failed(message: message)
                }
            }
#if DEBUG
            ProfileStatsTrace.finalState(subject: profileID.rawValue, state: "failed")
#endif
        }
    }

    @discardableResult
    private func paintCachedAnalyticsSnapshotIfAvailable(forceNetwork: Bool) async -> Bool {
        guard ProfileAnalyticsPresentationCoordinator.usesProfileAnalyticsGRDB,
              !forceNetwork,
              canViewContent
        else {
#if DEBUG
            ProfileStatsTrace.cacheMiss(subject: profileID.rawValue)
#endif
            return false
        }
        let viewerScope = await ProfileAnalyticsV2ShadowCoordinator.viewerScopeID(session: session)
        let store = AnalyticsLocalStore.sharedStore()
        let cacheKey = store.profileAnalyticsCacheKey(
            viewerScopeID: viewerScope,
            subjectProfileID: profileID,
            visibility: visibilityIdentity
        )
        guard let cached = try? await store.readProfileAnalyticsSnapshot(key: cacheKey),
              !cached.modeResults.isEmpty
        else {
#if DEBUG
            ProfileStatsTrace.cacheMiss(subject: profileID.rawValue)
#endif
            return false
        }
        modeResults = cached.modeResults
        recompute()
        prefetchTradeInputsIfNeeded()
#if DEBUG
        let tradeCount = cached.modeResults[.all]?.filteredTradeCount ?? 0
        ProfileStatsTrace.cacheHit(subject: profileID.rawValue, tradeCount: tradeCount)
        ProfileStatsTrace.firstRender(subject: profileID.rawValue, source: "grdb")
#endif
        return true
    }

    private func reconcileProfileAnalyticsV2(
        forceNetwork: Bool,
        loadGeneration: UInt64,
        rpc: any RPCClient
    ) async {
        do {
#if DEBUG
            ProfileStatsTrace.revisionStart(subject: profileID.rawValue)
#endif
            if let presentation = try await ProfileAnalyticsPresentationCoordinator.load(
                request: ProfileAnalyticsPresentationCoordinator.Request(
                    subjectProfileID: profileID,
                    visibility: visibilityIdentity,
                    canViewStatistics: canViewContent,
                    forceNetwork: forceNetwork,
                    loadGeneration: loadGeneration
                ),
                session: session,
                rpc: rpc
            ) {
                guard !Task.isCancelled else { return }
                await ProfileAnalyticsGRDBSession.shared.setActiveSubjectProfile(profileID.rawValue)
                guard await ProfileAnalyticsGRDBSession.shared.isActiveSubjectProfile(
                    profileID.rawValue
                ) else {
#if DEBUG
                    ProfileStatsTrace.applyRejected(
                        subject: profileID.rawValue,
                        reason: "inactive_subject"
                    )
#endif
                    if analyticsTask == nil, !hasLoadedAnalytics {
                        scheduleAnalyticsLoadIfNeeded(force: true)
                    }
                    return
                }
                adoptModeResults(presentation.modeResults)
                hasLoadedAnalytics = true
                analyticsFetchedAt = Date()
                initialLoadFailureGrace.cancel()
                recompute()
                prefetchTradeInputsIfNeeded()
#if DEBUG
                ProfileStatsTrace.applyAccepted(
                    subject: profileID.rawValue,
                    source: presentation.source.rawValue
                )
                ProfileStatsTrace.finalState(subject: profileID.rawValue, state: "loaded-v2")
#endif
                return
            }
#if DEBUG
            ProfileStatsTrace.revisionEnd(subject: profileID.rawValue, outcome: "nil_response")
#endif
            ProfileAnalyticsGRDBProbe.logFallback(
                viewer: profileID.rawValue,
                subject: profileID.rawValue,
                reason: "v2_unavailable_or_locked"
            )
        } catch {
            guard !Task.isCancelled else { return }
#if DEBUG
            ProfileStatsTrace.revisionEnd(subject: profileID.rawValue, outcome: "error")
#endif
            ProfileAnalyticsGRDBProbe.logFallback(
                viewer: profileID.rawValue,
                subject: profileID.rawValue,
                reason: "v2_error"
            )
        }
    }

    private func v1ModeResultsForShadow() -> [ProfileStatisticsMetrics.Mode: ProfileStatisticsMetrics.Result] {
        if !modeResults.isEmpty {
            return modeResults
        }
        var computed: [ProfileStatisticsMetrics.Mode: ProfileStatisticsMetrics.Result] = [:]
        for mode in ProfileStatisticsMetrics.Mode.allCases {
            computed[mode] = ProfileStatisticsMetrics.compute(from: tradeInputs, selectedMode: mode)
        }
        return computed
    }

    private func scheduleLockedProfileShadowIfNeeded() {
        guard !didScheduleLockedProfileShadow else { return }
        didScheduleLockedProfileShadow = true
        scheduleProfileAnalyticsV2Shadow(v1ModeResults: [:])
    }

    private func scheduleProfileAnalyticsV2Shadow(
        v1ModeResults: [ProfileStatisticsMetrics.Mode: ProfileStatisticsMetrics.Result],
        force: Bool = false
    ) {
        guard BackendV2FeatureFlags.isEnabled(.profileAnalyticsV2Shadow) else { return }
        guard !ProfileAnalyticsPresentationCoordinator.usesProfileAnalyticsV2 else { return }
        guard let rpc else { return }
        let subjectID = profileID
        Task {
            let viewerScope = await ProfileAnalyticsV2ShadowCoordinator.viewerScopeID(session: session)
            let generation = await ProfileAnalyticsV2ShadowSession.shared.currentGeneration()
            ProfileAnalyticsV2ShadowCoordinator.schedule(
                rpc: rpc,
                session: session,
                request: ProfileAnalyticsV2ShadowCoordinator.Request(
                    subjectProfileID: subjectID,
                    viewerScopeID: viewerScope,
                    shadowGeneration: generation,
                    v1CanViewStatistics: canViewContent,
                    v1ModeResults: v1ModeResults,
                    force: force
                )
            )
        }
    }

    private func applyFixtures() {
        let samples: [Trade]
        if profileID == DemoExperienceSupport.profileID {
            samples = DemoCanonicalDataset.trades().filter { $0.visibility == .public }
            accountModes = DemoCanonicalDataset.accountModes()
        } else {
            samples = ProfileTradeFixtures.samples(owner: profileID)
                .filter { $0.visibility == .public }
            accountModes = ProfileTradeFixtures.accountModes()
        }
        tradeInputs = samples.map {
            ProfileStatisticsMetrics.tradeInput(from: $0, accountModes: accountModes)
        }
        hasLoadedTradeInputs = true
        modeResults = [:]
        recompute()
    }

    private func prefetchTradeInputsIfNeeded() {
        scheduleTradeInputsLoadIfNeeded()
    }

    private func scheduleTradeInputsLoadIfNeeded() {
        guard canViewContent else { return }
        guard !hasLoadedTradeInputs else { return }
        guard tradeInputsTask == nil else { return }
        tradeInputsTask = Task { [weak self] in
            guard let self else { return }
            defer { tradeInputsTask = nil }
            do {
                let inputs = try await ProfileStatisticsTradeLoader.loadPublicTradeInputs(
                    profileID: profileID,
                    trades: trades,
                    rpc: rpc,
                    accountModes: accountModes,
                    session: session,
                    detailCache: detailCache
                )
                guard !Task.isCancelled else { return }
                guard !inputs.isEmpty else { return }
                tradeInputs = inputs
                hasLoadedTradeInputs = true
                recompute()
            } catch {
                guard !Task.isCancelled else { return }
            }
        }
    }

    /// An empty analytics payload is not proof the section is empty once results are on screen.
    private func adoptModeResults(
        _ incoming: [ProfileStatisticsMetrics.Mode: ProfileStatisticsMetrics.Result]
    ) {
        if incoming.isEmpty, !modeResults.isEmpty { return }
        modeResults = incoming
    }

    private func recompute() {
        if !selectedTimeframe.isAllTime {
            scheduleTradeInputsLoadIfNeeded()
        }

        // Client pipeline for filtered timeframes only (server `modeResults` are authoritative All Time).
        let canUseClientPipeline =
            hasLoadedTradeInputs && !tradeInputs.isEmpty && !selectedTimeframe.isAllTime
        if selectedTimeframe.isAllTime, let server = modeResults[selectedMode] {
            metrics = server
        } else if canUseClientPipeline {
            metrics = ProfileStatisticsMetrics.compute(
                from: tradeInputs,
                selectedMode: selectedMode,
                selectedTimeframe: selectedTimeframe
            )
        } else if selectedTimeframe.isAllTime,
                  hasLoadedTradeInputs,
                  !tradeInputs.isEmpty
        {
            metrics = ProfileStatisticsMetrics.compute(
                from: tradeInputs,
                selectedMode: selectedMode,
                selectedTimeframe: selectedTimeframe
            )
        } else if canViewContent, !hasLoadedTradeInputs {
            scheduleTradeInputsLoadIfNeeded()
            if metrics == nil {
                metrics = ProfileStatisticsMetrics.compute(
                    from: [],
                    selectedMode: selectedMode,
                    selectedTimeframe: selectedTimeframe
                )
            }
        } else if metrics == nil {
            metrics = ProfileStatisticsMetrics.compute(
                from: [],
                selectedMode: selectedMode,
                selectedTimeframe: selectedTimeframe
            )
        }

#if DEBUG
        if let metrics {
            let source: String
            if canUseClientPipeline {
                source = "client_trades"
            } else if selectedTimeframe.isAllTime, modeResults[selectedMode] != nil {
                source = "server_mode_results"
            } else {
                source = "skeleton_or_retained"
            }
            ProfileStatsTrace.metricsSource(
                subject: profileID.rawValue,
                source: source,
                timeframe: selectedTimeframe.rawValue,
                mode: selectedMode.rawValue,
                sessionTotal: metrics.sessionTotal
            )
        }
#endif

        let allCount: Int = {
            if selectedTimeframe.isAllTime, let all = modeResults[.all] {
                return all.filteredTradeCount
            }
            if canUseClientPipeline {
                return ProfileStatisticsMetrics.compute(
                    from: tradeInputs,
                    selectedMode: .all,
                    selectedTimeframe: selectedTimeframe
                ).filteredTradeCount
            }
            if let all = modeResults[.all] { return all.filteredTradeCount }
            return ProfileStatisticsMetrics.compute(from: tradeInputs, selectedMode: .all).filteredTradeCount
        }()

        if allCount == 0 {
            if !hasLoadedAnalytics, case .failed = state {
                // Keep failure state until analytics retry succeeds.
            } else if !hasLoadedAnalytics, metrics == nil, !state.hasSettledPresentation {
                state = .loading
            } else if metrics != nil || hasLoadedAnalytics {
                state = .empty
            }
        } else {
            state = .loaded(itemCount: max(metrics?.filteredTradeCount ?? 0, 1))
        }
    }
}
