import Foundation
import Observation

/// Home Dashboard, session-cached trades → presentation metrics → idle.
///
/// Load path: Initial Load → Session Cache → Repository → Realtime subscribe → Idle.
/// Filter changes recompute locally; pull-to-refresh is the only forced refetch.
///
/// Bootstrap is progressive:
/// 1. Trades + accounts (blocking for first useful render)
/// 2. Withdrawal ledger / prop cycles (deferred, updates Payouts chip when ready)
///
/// `home.dashboard` is intentionally not called, it duplicated a 500-trade fetch
/// and never drove UI math.
@MainActor
private final class TradingRulesHydrationTicket {
    var task: Task<Void, Never>?
}

@Observable
@MainActor
final class DashboardViewModel {
    private(set) var phase: DashboardLoadPhase = .idle
    private(set) var summary: DashboardChartMetrics.Summary?
    private(set) var psychologyReport: PsychologyAnalyticsReport?
    private(set) var psychologyInsightsUnlockProgress: PsychologyInsightsUnlockProgress = .zero
    /// False until daily check-ins for psychology have been loaded (avoids 0/5 · 0/5 flash).
    private(set) var psychologyUnlockMetricsReady = false
    /// True after the first trade-based psychology report pass (does not wait on check-in hydrate).
    private(set) var psychologyInsightsReady = false
    private(set) var psychologyGuardrailNotices: [PsychologyGuardrailNotice] = []
    private(set) var accounts: [TradingAccount] = []
    private(set) var accountNames: [TradingAccountID: String] = [:]
    private(set) var isRefreshing = false

    var accountFilter: DashboardAccountFilter = .all
    var dateRange: DashboardDateRange = .thirtyDays
    var accountTypeFilter: ProfileStatisticsMetrics.Mode = .all
    var showPublicOnly = false
    var customDateInterval: DateInterval?
    var showsScopeFilterSheet = false
    var draftScopeFilters = DashboardScopeFilterDraft.defaults
    var showsEquityDrawdownSettings = false
    var equityDrawdownLimitDraft = ""
    var equityDrawdownFloorCapDraft = ""
    var equityDrawdownTypeDraft: LivePersonalDrawdownType = .fixed
    private(set) var isSavingEquityDrawdownSettings = false
    var equityDrawdownSettingsError: String?
    /// Widened preset for the equity hero when the dashboard selection has no trades in-range.
    private(set) var effectiveEquityChartRange: DashboardDateRange = .thirtyDays

    private let trades: any TradeRepository
    private let achievements: any AchievementRepository
    private let dailyCheckIns: any TraderDailyCheckInRepository
    private let session: any SessionProviding
    private let detailCache: DetailPresentationCache
    private let navigationCoordinator: NavigationCoordinator
    private let realtimeHub: RealtimeHub?
    private let rpc: (any RPCClient)?
    private let tradingPreferences: (any TradingPreferencesRepository)?
    private var preferenceContext: PreferenceRuleContext?
    private var preferenceLoadGeneration: UInt64 = 0
    private var tradingRulesHydrationTask: Task<Void, Never>?

    private var profileID: ProfileID?
    private var tradeInputs: [DashboardChartMetrics.Input] = []
    private var payoutTotal: Decimal?
    /// V3 compact bootstrap payout aggregate; interim display only when scope and calculation match Withdrawals home.
    private var v3BootstrapPayoutTotal: Decimal?
    private var loadTask: Task<Void, Never>?
    private var secondaryTask: Task<Void, Never>?
    private(set) var hasLoaded = false
    /// Vertical offset saved when leaving the dashboard. Restored once when the Home tab view is created again.
    private(set) var retainedScrollOffset: CGFloat?
    /// Incremented when the Home tab is reselected at root, resets scroll without system scroll-to-top.
    private(set) var listScrollPresentationEpoch: UInt64 = 0
    /// Deferred bell / getting-started / check-in bootstrap. Lives on the model so a recreated Home tab does not start it again.
    private var didStartDeferredDashboardBootstrap = false
    private var coldLoadFinished = false
    private(set) var coldLoadAttemptCount = 0
    private static let maxColdLoadAttempts = 3
    private(set) var lastDisplayedEquityHeroChartPoints: [ProfileStatisticsMetrics.EquityPoint] = []
    private var contractDecodeFailed = false
    private var loadGeneration: UInt64 = 0
    private var pendingHistoryBackfill = false
    /// Prevents overlapping dashboard psychology check-in hydrates (launch + secondary).
    private var psychologyCheckInsHydrationInFlight = false
    /// Manual date-range override (persists across account switches).
    private var hasUserSelectedDateRangeForCurrentFilter = false
    /// When true, pick the best preset for ``accountFilter`` once trade history is authoritative.
    private var pendingAutomaticDateRangeResolution = true
    /// True once owner trade history is authoritative enough to pick a date preset.
    private var initialTradeHistoryReady = false
    /// Server-reported total trades (V2 bootstrap); nil on legacy REST bootstrap.
    private var authoritativeTotalTradeCount: Int?
    /// Funded prop-firm payout cycles keyed by account, drives Prop Firm Status card boundaries.
    private var payoutCyclesByAccount: [TradingAccountID: [AccountPayoutCycle]] = [:]
    /// Dashboard V3 authoritative analytical payload (no fat trade window).
    private var analyticsV3Bootstrap: AnalyticsDashboardBootstrapV3?
    private var equityChartSummary: DashboardChartMetrics.Summary?
    private var equityChartAccountFilter: DashboardAccountFilter?
    private var analyticsV3Revision: Int64 = 0
    private var lastAccountScopedSummary: DashboardChartMetrics.Summary?
    private var lastAccountScopedFilter: DashboardAccountFilter?
    private var lastV3MetricsLookup: DashboardAnalyticsAccountMetricsLookup?
    private var accountChartSelectionToken: UInt64 = 0
    private var accountChartHydrateTask: Task<Void, Never>?
    private var aggregateChartSelectionToken: UInt64 = 0
    private var aggregateChartHydrateTask: Task<Void, Never>?
    private var scopeFilterTradesHydrateTask: Task<Void, Never>?
    /// Bumped on scope-filter edits, stale owner-trade hydrates must not commit.
    private var scopeMetricsSelectionToken: UInt64 = 0
    var appliedScopeFiltersRevision: UInt64 { scopeMetricsSelectionToken }
    private var scopeFilterDraftBaselineWhenPresented: DashboardScopeFilterDraft?
    /// True while scoped KPIs need owner trades that are not in memory yet (avoid painting $0).
    private(set) var isScopeFilteredMetricsLoading = false
    private var ownerTradesWireNetworkRefreshAttempted = false
    private var dashboardGRDBBackgroundReconcileScheduled = false
    private var equityChartOverlayRetryScheduled = false
    private var analyticsReconciliationObserver: NSObjectProtocol?
    /// Home tab selected, offscreen Dashboard must not run chart overlay RPC work.
    private var isHomeTabActive = true
    private var pendingChartOverlayRefreshAfterInactive = false
    /// One remote hydrate attempt per revision + account scope; prevents drop/refetch loops.
    private var chartOverlayFetchSettledSelectionKey: String?
    private var tradingRulesRecomputeTask: Task<Void, Never>?
    private var tradingRulesRecomputeSequence: UInt64 = 0
    private var lastTradingAnalyticsRecomputeFingerprint: UInt64?
    private var psychologyRecomputeTask: Task<Void, Never>?
    private var psychologyRecomputeSequence: UInt64 = 0
    private var lastPsychologyRecomputeFingerprint: UInt64?
    private var psychologyCheckInsHydrateTask: Task<Void, Never>?
    private var tradingRulesColdPresentationBootstrapped = false
    private var prioritizedOwnerTradesForRulesTask: Task<Void, Never>?
    /// TraxsPro Dashboard interactive preview, canonical trades only, no owner store hydration.
    let loadsTraxsProPreviewSampleOnly: Bool
    private var rulesPresentationStore: TradingRulesComplianceSessionStore {
        TradingRulesCompliancePresentationStores.store(forPreviewUI: loadsTraxsProPreviewSampleOnly)
    }
    private var scorecardPresentationStore: TradingScorecardSessionStore {
        TradingScorecardPresentationStores.store(forPreviewUI: loadsTraxsProPreviewSampleOnly)
    }
    private var traxsProPreviewAppliedInitialScope = false
    /// Preview-only withdrawal ledger — never written to ``WithdrawalsHistoryStore``.
    private var previewLedgerByAccount: [TradingAccountID: [AccountPayoutEntry]] = [:]

    private final class LiveBox {
        weak var model: DashboardViewModel?
        init(_ model: DashboardViewModel) { self.model = model }
    }

    private static var liveBoxes: [LiveBox] = []

    private var usesDashboardAnalyticsV3: Bool {
        BackendV2FeatureFlags.isEnabled(.dashboardAnalyticsV3)
    }

    private var usesDashboardAnalyticsGRDB: Bool {
        usesDashboardAnalyticsV3 && BackendV2FeatureFlags.isEnabled(.dashboardAnalyticsGRDB)
    }

    /// Test / composition seam, `home` retained for call-site compatibility but unused.
    init(
        home: any HomeRepository,
        trades: any TradeRepository,
        achievements: any AchievementRepository,
        dailyCheckIns: any TraderDailyCheckInRepository,
        session: any SessionProviding,
        detailCache: DetailPresentationCache,
        navigationCoordinator: NavigationCoordinator,
        realtimeHub: RealtimeHub? = nil,
        rpc: (any RPCClient)? = nil,
        tradingPreferences: (any TradingPreferencesRepository)? = nil,
        loadsTraxsProPreviewSampleOnly: Bool = false
    ) {
        _ = home
        self.loadsTraxsProPreviewSampleOnly = loadsTraxsProPreviewSampleOnly
        self.trades = trades
        self.achievements = achievements
        self.dailyCheckIns = dailyCheckIns
        self.session = session
        self.detailCache = detailCache
        self.navigationCoordinator = navigationCoordinator
        self.realtimeHub = realtimeHub
        self.rpc = rpc
        self.tradingPreferences = tradingPreferences
        Self.register(self)
    }

    /// Cancels in-flight dashboard work and drops presentation for every live Home model.
    static func resetAllForSessionBoundary() {
        liveBoxes.removeAll { $0.model == nil }
        for box in liveBoxes {
            box.model?.resetForSessionBoundary()
        }
    }

    private static func register(_ model: DashboardViewModel) {
        liveBoxes.removeAll { $0.model == nil }
        liveBoxes.append(LiveBox(model))
    }

    /// Logout / account switch. Keeps the date-range preference. Drops the previous account's rows.
    func resetForSessionBoundary() {
        loadTask?.cancel()
        secondaryTask?.cancel()
        accountChartHydrateTask?.cancel()
        aggregateChartHydrateTask?.cancel()
        scopeFilterTradesHydrateTask?.cancel()
        tradingRulesHydrationTask?.cancel()
        psychologyCheckInsHydrateTask?.cancel()
        psychologyRecomputeTask?.cancel()
        loadTask = nil
        secondaryTask = nil
        accountChartHydrateTask = nil
        aggregateChartHydrateTask = nil
        scopeFilterTradesHydrateTask = nil
        tradingRulesHydrationTask = nil
        psychologyCheckInsHydrateTask = nil
        psychologyRecomputeTask = nil
        lastTradingAnalyticsRecomputeFingerprint = nil
        lastPsychologyRecomputeFingerprint = nil
        tradingRulesColdPresentationBootstrapped = false
        prioritizedOwnerTradesForRulesTask?.cancel()
        prioritizedOwnerTradesForRulesTask = nil
        TradingRulesComplianceRecomputeCoordinator.resetForSessionBoundary()
        loadGeneration &+= 1
        hasLoaded = false
        coldLoadFinished = false
        coldLoadAttemptCount = 0
        lastDisplayedEquityHeroChartPoints = []
        contractDecodeFailed = false
        isRefreshing = false
        summary = nil
        psychologyReport = nil
        psychologyInsightsUnlockProgress = .zero
        psychologyUnlockMetricsReady = false
        psychologyInsightsReady = false
        psychologyGuardrailNotices = []
        preferenceContext = nil
        accounts = []
        accountNames = [:]
        tradeInputs = []
        payoutTotal = nil
        v3BootstrapPayoutTotal = nil
        analyticsV3Bootstrap = nil
        analyticsV3Revision = 0
        equityChartSummary = nil
        equityChartAccountFilter = nil
        lastAccountScopedSummary = nil
        lastAccountScopedFilter = nil
        lastV3MetricsLookup = nil
        profileID = nil
        accountFilter = .all
        pendingHistoryBackfill = false
        dashboardGRDBBackgroundReconcileScheduled = false
        equityChartOverlayRetryScheduled = false
        isHomeTabActive = true
        pendingChartOverlayRefreshAfterInactive = false
        chartOverlayFetchSettledSelectionKey = nil
        scopeMetricsSelectionToken = 0
        isScopeFilteredMetricsLoading = false
        ownerTradesWireNetworkRefreshAttempted = false
        retainedScrollOffset = nil
        didStartDeferredDashboardBootstrap = false
        phase = .idle
    }

    var hasInFlightLoad: Bool { loadTask != nil }

    /// Records the scroll offset when the dashboard leaves the screen. Not called while the user is scrolling.
    func rememberScrollOffset(_ y: CGFloat) {
        guard retainedScrollOffset != y else { return }
        retainedScrollOffset = y
    }

    func scrollToTopForTabReselect() {
        retainedScrollOffset = nil
        listScrollPresentationEpoch &+= 1
    }

    /// Returns false when this presentation already started the post-paint bootstrap.
    func beginDeferredDashboardBootstrapIfNeeded() -> Bool {
        if didStartDeferredDashboardBootstrap { return false }
        didStartDeferredDashboardBootstrap = true
        return true
    }

    /// Bound from ``DashboardHomeView`` via ``Environment/tabIsActive``, gates chart overlay RPC work.
    func setHomeTabActive(_ active: Bool) {
        guard isHomeTabActive != active else { return }
        isHomeTabActive = active
        DashboardHomeSurfaceGate.setHomeTabActive(active)
        if !active {
            if needsEquityChartOverlayFetch(ignoreSettlement: true) {
                pendingChartOverlayRefreshAfterInactive = true
            }
            return
        }
        flushDeferredHomeSurfaceWork()
        if pendingChartOverlayRefreshAfterInactive {
            pendingChartOverlayRefreshAfterInactive = false
        }
        restoreTradingRulesPresentationIfNeeded()
        ensureEquityChartOverlayIfNeeded()
    }

    func openPsychologyAnalytics(highlightSection: String? = nil) {
        PsychologyAnalyticsSessionStore.shared.focusSection(highlightSection)
        navigationCoordinator.pushHome(.psychologyAnalytics)
    }

    func openTradingRulesAnalytics() {
        ExperienceHaptics.play(.selection)
        stageDestinationAccountFilterForLinkedNavigation()
        let demo = ExploreModeSupport.isActive
        let profileID = ownerAccountsProfileID
        if ProMonetizationPolicy.shouldShowEntitlementVerification(
            demoModeActive: demo,
            profileID: profileID
        ) {
            navigationCoordinator.pushTradingRulesAnalytics()
            return
        }
        navigationCoordinator.pushTradingRulesAnalytics()
    }

    func openTradingRulesSettings() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.pushHome(.settings(.tradingAnalytics))
    }

    func isTradingRulesComplianceDashboardSource(profileID: ProfileID) -> Bool {
        self.profileID == profileID
    }

    var profileIDForTradingRulesCache: ProfileID? {
        profileID
    }

    func ensureTradingRulesComplianceForPresentation(
        dependencies: TradingRulesComplianceLoadDependencies? = nil,
        discardIfOlderThan baseline: UInt64? = nil
    ) async {
        guard let profileID else { return }
        if loadsTraxsProPreviewSampleOnly {
            recomputeTradingRulesCompliance()
            return
        }
        let publishBaseline = baseline ?? TradingRulesComplianceRecomputeCoordinator.currentGeneration
        let deps = dependencies ?? TradingRulesComplianceLoadDependencies(
            detailCache: detailCache,
            tradesRepository: trades,
            tradingPreferences: tradingPreferences
        )
        let accountList: [TradingAccount]
        if !accounts.isEmpty {
            accountList = accounts
        } else if let cached = SessionAccountsStore.shared.cached(for: profileID) {
            accountList = cached
        } else if let seeded = detailCache.accounts(for: profileID) {
            accountList = seeded
        } else {
            accountList = []
        }
        let scope = PsychologyAnalyticsScopeResolver.resolve(
            filter: clientScopeFilter(),
            profileID: profileID,
            accounts: accountList
        )
        adoptCachedTradingRulesPreferencesIfNeeded()
        let output = await TradingRulesComplianceSnapshotBuilder.build(
            profileID: profileID,
            scope: scope,
            accounts: accountList,
            dependencies: deps,
            injectedPreferences: preferenceContext,
            dashboardInsights: insightsPresentation
        )
        guard !Task.isCancelled else { return }
        guard TradingRulesComplianceRecomputeCoordinator.isCurrent(publishBaseline) else {
            RulesPreviewDebugLog.log("ensureTradingRulesComplianceForPresentation discard stale baseline=\(publishBaseline)")
            return
        }
        let preferencesUnavailable = output.preferencesContext == nil || output.preferencesError != nil
        if preferencesUnavailable,
           !output.hasConfiguredRules,
           rulesPresentationStore.retainsConfiguredRules(for: profileID)
        {
            RulesPreviewDebugLog.log("ensureTradingRulesComplianceForPresentation skip overwrite configured rules")
            return
        }
        let token = TradingRulesComplianceRecomputeCoordinator.beginPublish()
        _ = rulesPresentationStore.commit(
            output: output,
            profileID: profileID,
            scope: scope,
            ready: true,
            inputFingerprint: nil,
            generation: token,
            preferencesUnavailable: preferencesUnavailable
        )
        if preferenceContext == nil, let context = output.preferencesContext {
            preferenceContext = context
            TradingRulesCompliancePreferencesCache.store(context, for: profileID)
        }
    }

    func ensurePsychologyAnalyticsReportForPresentation() async {
        guard let profileID else { return }
        await primePsychologyCheckInsForDashboard(profileID: profileID, forceNetwork: false)
        recomputePsychology()
        scheduleTradingRulesComplianceRecompute()
    }

    func isPsychologyAnalyticsDashboardSource(profileID: ProfileID) -> Bool {
        self.profileID == profileID
    }

    var psychologyPostUnlockGapMessages: [String] {
        guard dashboardPsychologyInsightCards.isEmpty else { return [] }
        guard let report = psychologyReport else { return [] }
        guard !psychologyInsightsUnlockProgress.showsRequirementMessage else { return [] }
        let trades = resolvedFilteredTradesForDashboard()
        let checkIns = psychologyCheckInsForUnlockGate()
        return PsychologyProgressMessaging.postUnlockInsightGapMessages(
            report: report,
            trades: trades,
            checkIns: checkIns
        )
    }

    var psychologyHasMatchedCheckInDays: Bool {
        EarlyPsychologyInsightsBuilder.hasMatchedData(
            trades: resolvedFilteredTradesForDashboard(),
            checkIns: psychologyCheckInsForUnlockGate()
        )
    }

    func psychologySectionID(for category: PsychologyInsightCategory) -> String {
        switch category {
        case .sleep: return "sleep"
        case .mentalState: return "mentalState"
        case .conviction: return "conviction"
        case .discipline: return "discipline"
        case .emotion: return "emotion"
        case .afterLosses: return "afterLosses"
        case .tradeFrequency: return "tradeFrequency"
        case .combined: return "combined"
        }
    }

    var accountFilterTitle: String {
        OwnerAccountFilterMenuSupport.menuTitle(
            filter: accountFilter,
            accounts: accounts,
            profileID: profileID
        )
    }

    /// Report-style KPIs for the scoped TraxsPro preview sample (production ``TradingReportGenerator`` math).
    var traxsProPreviewScopeMetrics: TradingReportMetrics? {
        guard loadsTraxsProPreviewSampleOnly else { return nil }
        let trades = resolvedFilteredTradesForDashboard()
        guard !trades.isEmpty else { return nil }
        return TradingReportGenerator.metrics(for: trades)
    }

    /// Compact hero KPI row, glanceable outcomes (Net P&L lives on the equity hero).
    var metricChips: [DashboardMetricChip] {
        guard let summary else { return [] }
        let emptyScope = confirmedEmptyScopeAnalytics
        return [
            DashboardMetricChip(
                id: "win",
                label: "Win Rate",
                value: DashboardEmptyScopeMetricDisplay.value(
                    ProfileDisplay.formatWinRate(summary.winRate),
                    usePlaceholders: emptyScope
                ),
                tone: .neutral
            ),
            DashboardMetricChip(
                id: "pf",
                label: "Profit Factor",
                value: DashboardEmptyScopeMetricDisplay.value(
                    Self.factor(summary.profitFactor),
                    usePlaceholders: emptyScope
                ),
                tone: {
                    guard !emptyScope, let pf = summary.profitFactor else { return .neutral }
                    return pf >= 1 ? .positive : .negative
                }()
            ),
            DashboardMetricChip(
                id: "expectancy",
                label: "Expectancy",
                value: DashboardEmptyScopeMetricDisplay.value(
                    summary.expectancy.map(Self.money) ?? ProfileHeaderMetric.placeholderValue,
                    usePlaceholders: emptyScope
                ),
                tone: {
                    guard !emptyScope, let e = summary.expectancy else { return .neutral }
                    return e >= 0 ? .positive : .negative
                }()
            ),
            DashboardMetricChip(
                id: "rr",
                label: "Avg Target RR",
                value: DashboardEmptyScopeMetricDisplay.value(
                    summary.averageRR.map { NumberDisplay.ratio($0, fractionDigits: 2) }
                        ?? ProfileHeaderMetric.placeholderValue,
                    usePlaceholders: emptyScope
                ),
                tone: .neutral
            ),
        ]
    }

    /// Present only when a single prop-firm account is selected.
    var propFirmStatus: PropFirmStatusSnapshot? {
        guard let account = selectedAccount, account.isPropFirmAccount else { return nil }
        let trades = accountScopedTrades(for: account.id)
        let cycles = payoutCyclesByAccount[account.id] ?? []
        return PropFirmStatusSnapshot.build(
            account: account,
            trades: trades,
            payoutCycles: cycles
        )
    }

    /// Single-account selection from the account filter (nil for All Accounts).
    var selectedAccount: TradingAccount? {
        guard case .account(let id) = accountFilter else { return nil }
        return accounts.first(where: { $0.id == id })
    }

    var equityHeroShowsAccountValue: Bool {
        DashboardEquityHeroPresentation.showsAccountValue(forSelectedAccount: selectedAccount)
    }

    /// Starting balance for the selected account, chart offset and fallback tracked value.
    var equityHeroAccountStartingBalance: Decimal? {
        DashboardEquityHeroPresentation.accountStartingBalance(forSelectedAccount: selectedAccount)
    }

    var equityHeroTitle: String {
        DashboardEquityHeroPresentation.title(showsAccountValue: equityHeroShowsAccountValue)
    }

    func payoutCyclesForAccountValueSummary(accountID: TradingAccountID) -> [AccountPayoutCycle] {
        resolvedPayoutCycles(for: accountID)
    }

    /// Equity hero line above the curve; single account or All Accounts aggregate.
    func equityHeroWithdrawalSummary(
        ledgerByAccount: [TradingAccountID: [AccountPayoutEntry]]
    ) -> AccountTrackedBalanceSupport.WithdrawalSummary? {
        let scope = clientScopeFilter()
        if case .account(let id) = accountFilter, let account = selectedAccount {
            return AccountTrackedBalanceSupport.withdrawalSummary(
                account: account,
                payoutCycles: resolvedPayoutCycles(for: id),
                ledgerEntries: ledgerByAccount[id] ?? [],
                scope: scope
            )
        }
        if case .all = accountFilter {
            let cyclesByAccount = Dictionary(
                uniqueKeysWithValues: accounts.map { ($0.id, resolvedPayoutCycles(for: $0.id)) }
            )
            return AccountTrackedBalanceSupport.aggregateWithdrawalSummary(
                accounts: accounts,
                cyclesByAccount: cyclesByAccount,
                ledgerByAccount: ledgerByAccount,
                scope: scope
            )
        }
        return nil
    }

    var equityHeroSummary: DashboardChartMetrics.Summary? {
        guard equityChartAccountFilter == accountFilter else { return nil }
        return equityChartSummary
    }

    var equityHeroDisplayValue: Decimal {
        guard let heroSummary = equityHeroSummary ?? summary else { return 0 }
        if usesDashboardAnalyticsV3, !selectedChartOverlayLoaded, !equityHeroShowsAccountValue {
            return heroSummary.netPnL
        }
        guard equityHeroShowsAccountValue, let account = selectedAccount else {
            return heroSummary.currentEquity
        }
        let starting = equityHeroAccountStartingBalance ?? 0
        let lifetimeResolved = lifetimeRealizedPnLWithSource(for: account.id)
        let lifetime = lifetimeResolved.lifetime
        let replayCount = accountScopedTrades(for: account.id).count
        let propSnapshot = propFirmStatus
        let displayed = AccountTrackedBalanceSupport.dashboardAccountBalance(
            account: account,
            startingBalance: starting,
            lifetimeRealizedPnL: lifetime,
            propFirmSnapshot: propSnapshot,
            manualPayoutEntries: manualPayoutEntries(for: account.id),
            propFirmTradeReplayCount: replayCount
        )
        #if DEBUG
        logDashboardAccountBalanceAudit(
            account: account,
            starting: starting,
            lifetime: lifetime,
            lifetimeSource: lifetimeResolved.source,
            propFirmReplayBalance: propSnapshot?.currentBalance,
            replayCount: replayCount,
            displayed: displayed
        )
        #endif
        return displayed
    }

    /// Web `resolveDashboardLiveSingleAccountId` + live personal drawdown gear (not All Accounts / prop / sim).
    var canConfigureEquityDrawdownSettings: Bool {
        guard case .account = accountFilter, let account = selectedAccount else { return false }
        guard !account.isPropFirmAccount else { return false }
        return PropFirmPayoutPolicy.supportsLiveWithdrawal(for: account)
    }

    var equityHeroChartPoints: [ProfileStatisticsMetrics.EquityPoint] {
        guard equityChartAccountFilter == accountFilter else {
            return lastDisplayedEquityHeroChartPoints
        }
        if let account = selectedAccount,
           DashboardLivePersonalDrawdownHeroSeries.usesLivePersonalDrawdownSeries(for: account)
        {
            if let personal = resolvedLivePersonalDrawdownHeroPoints(), !personal.isEmpty {
                lastDisplayedEquityHeroChartPoints = personal
                return personal
            }
            return lastDisplayedEquityHeroChartPoints
        }
        if let accountEquity = resolvedAccountEquityHeroPoints(), !accountEquity.isEmpty {
            lastDisplayedEquityHeroChartPoints = accountEquity
            return accountEquity
        }
        if let points = resolvedEquityHeroChartPoints(), !points.isEmpty {
            lastDisplayedEquityHeroChartPoints = points
            return points
        }
        let chartSummary = equityChartSummary ?? summary
        if let account = selectedAccount,
           DashboardLivePersonalDrawdownHeroSeries.usesLivePersonalDrawdownSeries(for: account)
        {
            return lastDisplayedEquityHeroChartPoints
        }
        if isEquityChartOverlayLoading {
            if !lastDisplayedEquityHeroChartPoints.isEmpty {
                return lastDisplayedEquityHeroChartPoints
            }
            guard let chartSummary else { return [] }
            let fallback = DashboardEquityHeroPresentation.chartPoints(
                chartSummary.equityData,
                propStartingBalance: equityHeroAccountStartingBalance
            )
            if !fallback.isEmpty {
                lastDisplayedEquityHeroChartPoints = fallback
            }
            return fallback
        }
        guard let chartSummary else { return lastDisplayedEquityHeroChartPoints }
        let points = DashboardEquityHeroPresentation.chartPoints(
            chartSummary.equityData,
            propStartingBalance: equityHeroAccountStartingBalance
        )
        if !points.isEmpty {
            lastDisplayedEquityHeroChartPoints = points
        }
        if points.count < DashboardEquityChartRangeResolver.minimumTradeCountForEquityCurve,
           let local = localTradeHistoryEquityHeroChartPoints()
        {
            lastDisplayedEquityHeroChartPoints = local
            return local
        }
        return points
    }

    /// Scope KPIs are ready for equity-curve empty vs loading (excludes cold load and in-flight scope hydrates).
    var equityCurveScopeMetricsAuthoritative: Bool {
        guard summary != nil, hasLoaded, !isScopeFilteredMetricsLoading else { return false }
        if usesDashboardAnalyticsV3 {
            guard analyticsV3Bootstrap != nil else { return false }
        }
        return true
    }

    /// Authoritative zero-trade scope: show placeholders on trade-derived KPIs, not numeric zeros.
    var confirmedEmptyScopeAnalytics: Bool {
        guard let summary else { return false }
        return DashboardEmptyScopeMetricDisplay.usesPlaceholders(
            tradeCount: summary.tradeCount,
            scopeMetricsAuthoritative: equityCurveScopeMetricsAuthoritative
        )
    }

    private var equityCurveMinimumTradeCount: Int {
        DashboardEquityChartRangeResolver.minimumTradeCountForEquityCurve
    }

    private var scopeTradeCountBelowEquityCurveMinimum: Bool {
        (summary?.tradeCount ?? 0) < equityCurveMinimumTradeCount
    }

    /// True only while the chart overlay for this account has not resolved.
    /// A loaded empty series and a failed overlay both leave this spinner.
    var isEquityChartOverlayLoading: Bool {
        guard usesDashboardAnalyticsV3, analyticsV3Bootstrap != nil else { return false }
        if equityCurveScopeMetricsAuthoritative, scopeTradeCountBelowEquityCurveMinimum {
            return false
        }
        switch selectedAccountChartsAvailability {
        case .loading:
            return true
        case .failed, .failedNonRetryable:
            return false
        case .loaded:
            return !selectedChartOverlayLoaded
        case .notRequested:
            if selectedChartOverlayLoaded { return false }
            return accountChartHydrateTask != nil || aggregateChartHydrateTask != nil
                || needsEquityChartOverlayFetch(ignoreSettlement: true)
        }
    }

    private func manualPayoutEntries(for accountID: TradingAccountID) -> [AccountPayoutEntry] {
        WithdrawalsHistoryStore.shared.ledgerByAccount[accountID] ?? []
    }

    private func resolvedPayoutCycles(for accountID: TradingAccountID) -> [AccountPayoutCycle] {
        let fromStore = WithdrawalsHistoryStore.shared.cyclesByAccount[accountID] ?? []
        if !fromStore.isEmpty { return fromStore }
        return payoutCyclesByAccount[accountID] ?? []
    }

    /// Keeps prop balance/summary aligned after local withdrawal store mutations.
    func syncAfterWithdrawalStoreMutation() {
        for (accountID, cycles) in WithdrawalsHistoryStore.shared.cyclesByAccount {
            payoutCyclesByAccount[accountID] = cycles
        }
        lastDisplayedEquityHeroChartPoints = []
        let payoutBefore = payoutTotal
        refreshAuthoritativePayoutTotal()
        attachAccountLevelPayoutsToSummary()
        if payoutTotal == payoutBefore { return }
        recompute()
    }

    func openEquityDrawdownSettings() {
        guard let account = selectedAccount,
              PropFirmPayoutPolicy.supportsLiveWithdrawal(for: account)
        else { return }
        let draft = LivePersonalDrawdownEngine.gearDraft(from: account)
        equityDrawdownLimitDraft = draft.limitDigits
        equityDrawdownFloorCapDraft = draft.floorCapDigits
        equityDrawdownTypeDraft = draft.limitType
        equityDrawdownSettingsError = nil
        showsEquityDrawdownSettings = true
    }

    func cancelEquityDrawdownSettings() {
        showsEquityDrawdownSettings = false
        equityDrawdownSettingsError = nil
    }

    func saveEquityDrawdownSettings() async {
        guard let profileID,
              let account = selectedAccount,
              PropFirmPayoutPolicy.supportsLiveWithdrawal(for: account)
        else { return }

        guard LivePersonalDrawdownEngine.resolvedStartingBalance(for: account) != nil else {
            equityDrawdownSettingsError =
                TradingAccountStartingBalancePolicy.liveLedgerMessage
            return
        }

        let parsed = LivePersonalDrawdownEngine.parseGearDraft(
            limitDigits: equityDrawdownLimitDraft,
            limitType: equityDrawdownTypeDraft,
            floorCapDigits: equityDrawdownFloorCapDraft,
            includeFloorCapField: equityDrawdownTypeDraft == .trailing,
            limitPolicy: .clearWhenEmptyOrZero
        )
        let config: LivePersonalDrawdownConfig?
        switch parsed {
        case .success(let value):
            config = value
        case .failure(let error):
            equityDrawdownSettingsError = error.message
            return
        }

        isSavingEquityDrawdownSettings = true
        equityDrawdownSettingsError = nil
        defer { isSavingEquityDrawdownSettings = false }

        do {
            let updated = try await trades.updateLivePersonalDrawdownConfig(
                id: account.id,
                ownerID: profileID,
                config: config
            )
            if let index = accounts.firstIndex(where: { $0.id == updated.id }) {
                accounts[index] = updated
            }
            SessionAccountsStore.shared.seed(accounts, for: profileID)
            detailCache.seed(accounts: accounts, for: profileID)
            AccountPersistedCacheCoordinator.noteAccountPatched(updated, viewerID: profileID)
            AccountMutationStore.shared.noteAccountUpdated(
                updated,
                allAccounts: accounts
            )
            lastDisplayedEquityHeroChartPoints = []
            recompute()
            showsEquityDrawdownSettings = false
        } catch {
            equityDrawdownSettingsError = UserFacingError.message(for: error)
        }
    }

    private func buildLivePersonalDrawdownHeroPoints() -> [ProfileStatisticsMetrics.EquityPoint]? {
        guard equityHeroShowsAccountValue, let account = selectedAccount else { return nil }
        let input = DashboardLivePersonalDrawdownHeroSeries.Input(
            account: account,
            lifetimeTrades: accountScopedTrades(for: account.id),
            ledgerEntries: manualPayoutEntries(for: account.id),
            period: LivePersonalDrawdownEngine.PeriodContext(
                dateRange: effectiveEquityChartRange,
                customInterval: customDateInterval
            )
        )
        guard let points = DashboardLivePersonalDrawdownHeroSeries.resolve(input) else { return nil }
        #if DEBUG
        LivePersonalDrawdownChartAudit.logHeroSeries(account: account, points: points)
        #endif
        return points
    }

    private func resolvedLivePersonalDrawdownHeroPoints() -> [ProfileStatisticsMetrics.EquityPoint]? {
        buildLivePersonalDrawdownHeroPoints()
    }

    /// Single-account hero, balance progression, daily closes on long presets, prop drawdown overlay when configured.
    private func resolvedAccountEquityHeroPoints() -> [ProfileStatisticsMetrics.EquityPoint]? {
        guard equityHeroShowsAccountValue, let account = selectedAccount else { return nil }
        guard !DashboardLivePersonalDrawdownHeroSeries.usesLivePersonalDrawdownSeries(for: account) else {
            return nil
        }

        let period = DashboardAccountEquityChartEngine.PeriodContext(
            dateRange: effectiveEquityChartRange,
            customInterval: customDateInterval
        )
        let lifetimeTrades = accountScopedTrades(for: account.id)
        var samples = DashboardAccountEquityChartEngine.computeEquitySeries(
            account: account,
            lifetimeTrades: lifetimeTrades,
            ledgerEntries: manualPayoutEntries(for: account.id),
            payoutCycles: resolvedPayoutCycles(for: account.id),
            period: period
        )
        guard !samples.isEmpty else { return nil }

        if account.isPropFirmAccount,
           let maxDd = account.propFirmRules?.maxDrawdown,
           maxDd > 0,
           let floorSamples = PropFirmDrawdownEquityEngine.computeEquitySeries(
               account: account,
               lifetimeTrades: lifetimeTrades,
               payoutCycles: resolvedPayoutCycles(for: account.id),
               period: LivePersonalDrawdownEngine.PeriodContext(
                   dateRange: .all,
                   customInterval: nil
               )
           )
        {
            samples = DashboardAccountEquityChartEngine.attachPropFirmDrawdownFloors(
                equitySamples: samples,
                floorSamples: floorSamples
            )
        }

        let points = DashboardAccountEquityChartEngine.mapToEquityPoints(samples)
        guard points.count >= DashboardEquityChartRangeResolver.minimumTradeCountForEquityCurve else {
            return nil
        }
        return points
    }

    private var equityHeroLifetimeRealizedPnL: Decimal {
        guard case .account(let id) = accountFilter else { return 0 }
        return lifetimeRealizedPnL(for: id)
    }

    /// Cumulative realized P&L for one account, bootstrap metrics when available, else cached trades.
    private func lifetimeRealizedPnL(for accountID: TradingAccountID) -> Decimal {
        lifetimeRealizedPnLWithSource(for: accountID).0
    }

    private func lifetimeRealizedPnLWithSource(
        for accountID: TradingAccountID
    ) -> (lifetime: Decimal, source: String) {
        if usesDashboardAnalyticsV3,
           let bootstrap = analyticsV3Bootstrap,
           let lifetime = DashboardAnalyticsMapper.lifetimeRealizedPnL(
               in: bootstrap,
               accountID: accountID,
               accountCharts: nil
           )
        {
            return (lifetime, "analyticsV3Bootstrap.all")
        }
        return (lifetimeRealizedPnLFromTradeInputs(accountID: accountID), "tradeInputs.all")
    }

    #if DEBUG
    private func logDashboardAccountBalanceAudit(
        account: TradingAccount,
        starting: Decimal,
        lifetime: Decimal,
        lifetimeSource: String,
        propFirmReplayBalance: Decimal?,
        replayCount: Int,
        displayed: Decimal
    ) {
        let expectedFromInputs = starting + lifetime
        DashboardAccountBalanceAudit.log(
            DashboardAccountBalanceAudit.Context(
                accountID: account.id,
                accountMode: account.mode,
                accountCategory: account.category,
                startingBalance: starting,
                lifetimeRealizedPnL: lifetime,
                lifetimeSource: lifetimeSource,
                propFirmReplayBalance: propFirmReplayBalance,
                propFirmTradeReplayCount: replayCount,
                tradeInputCountForAccount: replayCount,
                expectedBalance: expectedFromInputs,
                displayedBalance: displayed,
                usesAnalyticsV3: usesDashboardAnalyticsV3
            )
        )
    }
    #endif

    private func lifetimeRealizedPnLFromTradeInputs(accountID: TradingAccountID) -> Decimal {
        accountScopedTrades(for: accountID).reduce(into: Decimal.zero) { partial, trade in
            partial += trade.realizedPnL?.amount ?? 0
        }
    }

    private func accountScopedTrades(for accountID: TradingAccountID) -> [Trade] {
        DashboardChartMetrics.filteredTrades(
            from: tradeInputs,
            accountFilter: .account(accountID),
            dateRange: .all,
            now: Date()
        )
    }

    private var selectedChartOverlayLoaded: Bool {
        guard usesDashboardAnalyticsV3 else { return true }
        guard let overlay = rawChartOverlayForFilter() else { return false }
        return DashboardAnalyticsChartsSupport.chartsReadyForPresentation(overlay)
    }

    private var selectedAccountChartsLoaded: Bool {
        selectedChartOverlayLoaded
    }

    private var selectedAccountChartsAvailability: DashboardAnalyticsChartsAvailability {
        guard usesDashboardAnalyticsV3 else { return .loaded }
        switch accountFilter {
        case .all:
            return DashboardAnalyticsAggregateChartsStore.shared.availability(revision: analyticsV3Revision)
        case .account(let id):
            return DashboardAnalyticsAccountChartsStore.shared.availability(
                accountID: id,
                revision: analyticsV3Revision
            )
        case .copyTradingAll, .copyTradingGroup:
            return .failedNonRetryable
        }
    }

    func accountMenuTitle(for account: TradingAccount) -> String {
        TradingAccountDisplay.ownerDropdownLine(for: account)
    }

    var accountsForMenu: [TradingAccount] {
        let selectedID: TradingAccountID? = {
            if case .account(let id) = accountFilter { return id }
            return nil
        }()
        let resolved = OwnerAccountDropdownSupport.menuAccounts(
            profileID: profileID,
            fallback: accounts,
            preservingSelection: selectedID
        )
        return DashboardAccountScopePolicy.menuAccounts(
            from: resolved,
            preservingSelection: selectedID
        )
    }

    var ownerAccountsProfileID: ProfileID? { profileID }

    func openPropFirmDetails() {
        guard case .account(let id) = accountFilter else { return }
        navigationCoordinator.open(.home(.propFirm(id)))
    }

    /// Performance section detail cards, supporting metrics below the KPI row.
    var performanceCards: [DashboardMetricChip] {
        guard let summary else { return [] }
        let emptyScope = confirmedEmptyScopeAnalytics
        let maxDrawdownValue: String = {
            if emptyScope { return DashboardEmptyScopeMetricDisplay.placeholder }
            if summary.maxDrawdown > 0 { return Self.signedMoney(-summary.maxDrawdown) }
            return Self.money(0)
        }()
        return [
            DashboardMetricChip(
                id: "avgWin",
                label: "Avg Win",
                value: DashboardEmptyScopeMetricDisplay.value(
                    summary.avgWin.map(Self.money) ?? ProfileHeaderMetric.placeholderValue,
                    usePlaceholders: emptyScope
                ),
                tone: .positive
            ),
            DashboardMetricChip(
                id: "avgLoss",
                label: "Avg Loss",
                value: DashboardEmptyScopeMetricDisplay.value(
                    summary.avgLoss.map(Self.money) ?? ProfileHeaderMetric.placeholderValue,
                    usePlaceholders: emptyScope
                ),
                tone: .negative
            ),
            DashboardMetricChip(
                id: "best",
                label: "Best Trade",
                value: DashboardEmptyScopeMetricDisplay.value(
                    summary.bestTrade.map(Self.money) ?? ProfileHeaderMetric.placeholderValue,
                    usePlaceholders: emptyScope
                ),
                tone: .positive
            ),
            DashboardMetricChip(
                id: "worst",
                label: "Biggest Loss",
                value: DashboardEmptyScopeMetricDisplay.value(
                    summary.biggestLoss.map(Self.money) ?? ProfileHeaderMetric.placeholderValue,
                    usePlaceholders: emptyScope
                ),
                tone: .negative
            ),
            DashboardMetricChip(
                id: "dd",
                label: "Max Drawdown",
                value: maxDrawdownValue,
                tone: emptyScope || summary.maxDrawdown <= 0 ? .neutral : .negative
            ),
        ]
    }

    /// Performance → Payouts card, reads ``WithdrawalsHistoryStore`` live (same math as Withdrawals home).
    func payoutsCardMetricChip(
        withdrawalsHistory: WithdrawalsHistoryStore,
        ledgerRowCount: Int,
        completedPropCycleCount: Int,
        achievementPayoutCount: Int
    ) -> DashboardMetricChip {
        _ = ledgerRowCount
        _ = completedPropCycleCount
        _ = achievementPayoutCount
        let display = payoutsCardDisplay(withdrawalsHistory: withdrawalsHistory)
        return DashboardMetricChip(
            id: "payouts",
            label: "Payouts",
            value: display.formatted,
            tone: display.tone
        )
    }

    private struct PayoutsCardDisplay {
        var formatted: String
        var tone: DashboardMetricTone
        var total: Decimal?
    }

    private func accountsRequiringWithdrawalLedgerHydration() -> [TradingAccount] {
        switch accountFilter {
        case .all:
            return accounts.filter(\.showInAccountDropdowns)
        case .account(let id):
            if let account = accounts.first(where: { $0.id == id }) {
                return [account]
            }
            return []
        case .copyTradingAll, .copyTradingGroup:
            return copyFilterLinkedAccounts()
        }
    }

    /// Re-run shared owner hydrate when accounts or visibility change (underlying data, not display filter).
    private func reconcileWithdrawalLedgerHydrationAfterAccountsChange() {
        guard let profileID, !loadsTraxsProPreviewSampleOnly else { return }
        scheduleOwnerWithdrawalsHydration(profileID: profileID, forceNetwork: true)
        refreshAuthoritativePayoutTotal()
        attachAccountLevelPayoutsToSummary()
    }

    private func ownerWithdrawalsHydrationComplete() -> Bool {
        guard let profileID else { return false }
        return WithdrawalsOwnerHydration.hasCompletedFullHydration(
            profileID: profileID,
            fundedAccountCount: fundedPropAccountIDs().count
        )
    }

    private func withdrawalsLedgerReady(withdrawalsHistory: WithdrawalsHistoryStore) -> Bool {
        guard let profileID, withdrawalsHistory.profileID == profileID else { return false }
        guard !accounts.isEmpty else { return ownerWithdrawalsHydrationComplete() }
        let required = accountsRequiringWithdrawalLedgerHydration()
        guard !required.isEmpty else { return ownerWithdrawalsHydrationComplete() }
        return required.allSatisfy { withdrawalsHistory.ledgerByAccount[$0.id] != nil }
    }

    private func payoutsCardDataReady(withdrawalsHistory: WithdrawalsHistoryStore) -> Bool {
        guard withdrawalsLedgerReady(withdrawalsHistory: withdrawalsHistory) else { return false }
        return ownerWithdrawalsHydrationComplete()
    }

    private func withdrawalLedgerStillLoading(withdrawalsHistory: WithdrawalsHistoryStore) -> Bool {
        guard !accounts.isEmpty else { return false }
        if ownerWithdrawalsHydrationComplete() { return false }
        let required = accountsRequiringWithdrawalLedgerHydration()
        if required.isEmpty { return true }
        return required.contains { withdrawalsHistory.ledgerByAccount[$0.id] == nil }
    }

    private func payoutsCardDisplay(
        withdrawalsHistory: WithdrawalsHistoryStore
    ) -> PayoutsCardDisplay {
        if loadsTraxsProPreviewSampleOnly {
            let scope = clientScopeFilter()
            let total = PayoutHistorySupport.dashboardPayoutsCardTotal(
                accounts: accounts,
                entriesByAccount: previewLedgerByAccount,
                cyclesByAccount: [:],
                achievementPayouts: [],
                accountFilter: accountFilter,
                scope: scope
            )
            if payoutTotal != total {
                payoutTotal = total
                attachAccountLevelPayoutsToSummary()
            }
            return PayoutsCardDisplay(
                formatted: ProfileDisplay.formatMoney(total),
                tone: total > 0 ? .positive : .neutral,
                total: total
            )
        }
        guard payoutsCardDataReady(withdrawalsHistory: withdrawalsHistory) else {
            if let interim = interimBootstrapPayoutCardDisplay(withdrawalsHistory: withdrawalsHistory) {
                return interim
            }
            if let staged = payoutCardDisplayPreservingLastKnownTotal(
                withdrawalsHistory: withdrawalsHistory
            ) {
                return staged
            }
            #if DEBUG
            let withdrawalsPageTotal = PayoutHistorySupport.withdrawalsScreenTotal(
                accounts: accounts,
                entriesByAccount: withdrawalsHistory.ledgerByAccount,
                cyclesByAccount: mergedWithdrawalCyclesByAccount(
                    withdrawalsHistory: withdrawalsHistory
                ),
                achievementPayouts: withdrawalsHistory.achievementPayouts
            )
            DashboardWithdrawalsTotalProbe.log(
                withdrawalsPageTotal: withdrawalsPageTotal,
                dashboardComputedTotal: nil,
                dashboardUIBoundTotal: nil,
                ledgerRows: withdrawalsHistory.ledgerEntryCount(),
                completedPropCycles: withdrawalsHistory.completedPropCycleCount(),
                achievementExtraRows: withdrawalsHistory.achievementPayouts.count,
                hydrationComplete: ownerWithdrawalsHydrationComplete(),
                accountFilter: accountFilterTitle,
                dateScope: scopeFilterTimeLabel
            )
            #endif
            return PayoutsCardDisplay(
                formatted: ProfileHeaderMetric.placeholderValue,
                tone: .neutral,
                total: nil
            )
        }

        let cycles = mergedWithdrawalCyclesByAccount(withdrawalsHistory: withdrawalsHistory)
        let scope = clientScopeFilter()
        let total = PayoutHistorySupport.dashboardPayoutsCardTotal(
            accounts: accounts,
            entriesByAccount: withdrawalsHistory.ledgerByAccount,
            cyclesByAccount: cycles,
            achievementPayouts: withdrawalsHistory.achievementPayouts,
            accountFilter: accountFilter,
            scope: scope
        )
        let withdrawalsPageTotal = PayoutHistorySupport.withdrawalsScreenTotal(
            accounts: accounts,
            entriesByAccount: withdrawalsHistory.ledgerByAccount,
            cyclesByAccount: cycles,
            achievementPayouts: withdrawalsHistory.achievementPayouts
        )
        if payoutTotal != total {
            payoutTotal = total
            attachAccountLevelPayoutsToSummary()
        }
        #if DEBUG
        DashboardWithdrawalsTotalProbe.log(
            withdrawalsPageTotal: withdrawalsPageTotal,
            dashboardComputedTotal: total,
            dashboardUIBoundTotal: total,
            ledgerRows: withdrawalsHistory.ledgerEntryCount(),
            completedPropCycles: withdrawalsHistory.completedPropCycleCount(),
            achievementExtraRows: withdrawalsHistory.achievementPayouts.count,
            hydrationComplete: ownerWithdrawalsHydrationComplete(),
            accountFilter: accountFilterTitle,
            dateScope: scopeFilterTimeLabel
        )
        #endif
        return PayoutsCardDisplay(
            formatted: ProfileDisplay.formatMoney(total),
            tone: total > 0 ? .positive : .neutral,
            total: total
        )
    }

    /// Keeps the last scoped payout visible while owner hydrate runs; uses store when ledger buckets exist.
    private func payoutCardDisplayPreservingLastKnownTotal(
        withdrawalsHistory: WithdrawalsHistoryStore
    ) -> PayoutsCardDisplay? {
        if withdrawalsLedgerReady(withdrawalsHistory: withdrawalsHistory) {
            let cycles = mergedWithdrawalCyclesByAccount(withdrawalsHistory: withdrawalsHistory)
            let scope = clientScopeFilter()
            let total = PayoutHistorySupport.dashboardPayoutsCardTotal(
                accounts: accounts,
                entriesByAccount: withdrawalsHistory.ledgerByAccount,
                cyclesByAccount: cycles,
                achievementPayouts: withdrawalsHistory.achievementPayouts,
                accountFilter: accountFilter,
                scope: scope
            )
            if payoutTotal != total {
                payoutTotal = total
            }
            return PayoutsCardDisplay(
                formatted: ProfileDisplay.formatMoney(total),
                tone: total > 0 ? .positive : .neutral,
                total: total
            )
        }
        guard let payoutTotal else { return nil }
        return PayoutsCardDisplay(
            formatted: ProfileDisplay.formatMoney(payoutTotal),
            tone: payoutTotal > 0 ? .positive : .neutral,
            total: payoutTotal
        )
    }

    /// Positive bootstrap achievements aggregate while ledger rows are still loading (Withdrawals home scope only).
    private func interimBootstrapPayoutCardDisplay(
        withdrawalsHistory: WithdrawalsHistoryStore
    ) -> PayoutsCardDisplay? {
        guard let bootstrap = v3BootstrapPayoutTotal, bootstrap > 0 else { return nil }
        let scope = clientScopeFilter()
        guard PayoutHistorySupport.v3BootstrapPayoutTotalMatchesWithdrawalsHomeInterim(
            accountFilter: accountFilter,
            scope: scope
        ) else { return nil }
        guard accounts.contains(where: { account in
            TradingAccountCombinedAllAccountsVisibility.contributes(
                tradeAccountID: account.id,
                visibilityByAccountID: scope.accountShowInDropdowns
            )
        }) else { return nil }
        guard withdrawalLedgerStillLoading(withdrawalsHistory: withdrawalsHistory) else { return nil }
        let cycles = mergedWithdrawalCyclesByAccount(withdrawalsHistory: withdrawalsHistory)
        let recorded = PayoutHistorySupport.withdrawalsPageRecordedTotal(
            accounts: accounts,
            entriesByAccount: withdrawalsHistory.ledgerByAccount,
            cyclesByAccount: cycles
        )
        guard recorded == 0 else { return nil }
        return PayoutsCardDisplay(
            formatted: ProfileDisplay.formatMoney(bootstrap),
            tone: .positive,
            total: bootstrap
        )
    }

    private func mergedWithdrawalCyclesByAccount(
        withdrawalsHistory: WithdrawalsHistoryStore
    ) -> [TradingAccountID: [AccountPayoutCycle]] {
        var merged = withdrawalsHistory.cyclesByAccount
        for (accountID, cycles) in payoutCyclesByAccount where !cycles.isEmpty {
            if merged[accountID]?.isEmpty != false {
                merged[accountID] = cycles
            }
        }
        return merged
    }

    func loadIfNeeded() {
        if let profileID, !SessionViewerGate.shared.allowsDisplay(owner: profileID.rawValue) {
            resetForSessionBoundary()
        }
        if hasLoaded {
            if loadsTraxsProPreviewSampleOnly {
                return
            }
            SessionNetworkProbe.record(.cacheHit, resource: "dashboard.navigationReturn")
            if let profileID {
                Task { await startRealtime(profileID: profileID) }
            }
            flushDeferredHomeSurfaceWork()
            ensureEquityChartOverlayIfNeeded()
            restoreTradingRulesPresentationIfNeeded()
            return
        }
        if summary == nil,
           coldLoadAttemptCount >= Self.maxColdLoadAttempts,
           loadTask == nil
        {
            return
        }
        guard loadTask == nil else { return }
        loadGeneration &+= 1
        let generation = loadGeneration
        loadTask = Task { await performLoad(generation: generation) }
        Task { await loadTradingPreferences() }
    }

    func refreshTradingPreferencesAfterEditorSave() {
        Task { await loadTradingPreferences() }
    }

    private func loadTradingPreferences() async {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        preferenceLoadGeneration &+= 1
        let loadToken = preferenceLoadGeneration
        guard let tradingPreferences, let signedIn = await session.currentUserID else {
            return
        }
        guard loadToken == preferenceLoadGeneration else { return }
        let userID = ProfileID(signedIn.rawValue)
        let outcome = await TradingRulesCompliancePreferencesCache.load(
            for: userID,
            repository: tradingPreferences,
            injected: nil
        )
        guard loadToken == preferenceLoadGeneration else { return }
        switch outcome {
        case .loaded(let loaded):
            preferenceContext = loaded
            recomputePsychology()
            scheduleTradingRulesComplianceRecompute()
        case .failed:
            adoptCachedTradingRulesPreferencesIfNeeded()
            if preferenceContext != nil {
                recomputePsychology()
                scheduleTradingRulesComplianceRecompute()
            }
        case .skipped:
            adoptCachedTradingRulesPreferencesIfNeeded()
        }
        refreshDashboardReadinessProbes()
    }

    /// Lazy V3 equity curve, re-request chart overlay when the dashboard becomes visible before hydration finished or after a failed/cancelled fetch.
    func ensureEquityChartOverlayIfNeeded() {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        guard usesDashboardAnalyticsV3, analyticsV3Bootstrap != nil, profileID != nil else { return }
        if equityCurveScopeMetricsAuthoritative, scopeTradeCountBelowEquityCurveMinimum {
            return
        }
        guard isHomeTabActive else {
            if needsEquityChartOverlayFetch(ignoreSettlement: true) {
                pendingChartOverlayRefreshAfterInactive = true
            }
            return
        }
        reconcileStaleChartLoadingStateIfNeeded()
        dropSelectedChartOverlayCacheIfStale()
        if case .loading = selectedAccountChartsAvailability {
            return
        }
        if !needsEquityChartOverlayFetch() {
            return
        }
        scheduleChartHydrationWithRetryIfNeeded()
    }

    /// Clears client-premium gate terminal state after TraxPro unlocks so chart RPCs may run again.
    func refreshPremiumChartOverlayEntitlementIfNeeded() {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        guard let profileID else { return }
        guard DashboardPremiumChartsRemotePolicy.mayFetchPremiumChartsRemotely(profileID: profileID) else {
            return
        }
        guard case .failedNonRetryable = selectedAccountChartsAvailability else { return }
        resetChartOverlayFetchSettlement()
        switch accountFilter {
        case .all:
            DashboardAnalyticsAggregateChartsStore.shared.dropCharts(revision: analyticsV3Revision)
        case .account(let id):
            DashboardAnalyticsAccountChartsStore.shared.dropCharts(
                accountID: id,
                revision: analyticsV3Revision
            )
        case .copyTradingAll, .copyTradingGroup:
            break
        }
        ensureEquityChartOverlayIfNeeded()
    }

    func refresh() async {
        if loadsTraxsProPreviewSampleOnly, let profileID {
            applyTraxsProPreviewCanonicalSample(
                viewerProfileID: profileID,
                resetScope: false
            )
            return
        }
        loadTask?.cancel()
        secondaryTask?.cancel()
        isRefreshing = true
        coldLoadFinished = false
        coldLoadAttemptCount = 0
        contractDecodeFailed = false
        dashboardGRDBBackgroundReconcileScheduled = false
        loadGeneration &+= 1
        let generation = loadGeneration
        await UncancelledRefresh.run { [weak self] in
            guard let self else { return }
            await self.performLoad(
                forceNetwork: true,
                generation: generation,
                refreshTrigger: .pullRefresh
            )
        }
        isRefreshing = false
    }

    private func ensureAnalyticsReconciliationObserver() {
        guard analyticsReconciliationObserver == nil, profileID != nil else { return }
        analyticsReconciliationObserver = NotificationCenter.default.addObserver(
            forName: AnalyticsReconciliationUIApply.dashboardCommittedNotification,
            object: nil,
            queue: .main
        ) { [weak self] notification in
            Task { await self?.applyDashboardAnalyticsReconciliationNotification(notification) }
        }
    }

    private func applyDashboardAnalyticsReconciliationNotification(_ notification: Notification) async {
        guard usesDashboardAnalyticsV3, AnalyticsReconciliationGate.isEnabled else { return }
        guard let viewerRaw = notification.userInfo?["viewerID"] as? String,
              viewerRaw == profileID?.rawValue
        else { return }
        guard let revision = notification.userInfo?["serverRevision"] as? Int64 else { return }
        guard let cached = DashboardAnalyticsDiskCache.load(viewerID: ProfileID(viewerRaw)),
              cached.revision == revision
        else { return }
        do {
            let applied = try DashboardAnalyticsV3Applier.apply(
                cached.payload,
                expectedViewerID: viewerRaw,
                detailCache: detailCache
            )
            analyticsV3Bootstrap = applied.bootstrap
            assignAnalyticsV3Revision(applied.revision)
            recompute()
        } catch {
            DashboardAnalyticsGRDBProbe.logFallback(reason: "reconciliation_apply_error")
        }
    }

    /// Mutation observer, patch when possible; never full refetch for a single insert/update/delete.
    func handleJournalMutation() {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        switch TradeJournalMutationStore.shared.latest {
        case .created(let trade), .updated(let trade):
            if !includesTradeInDashboardScope(trade) {
                return
            }
            upsertTrade(trade)
            if usesDashboardAnalyticsV3 {
                if AnalyticsReconciliationGate.isEnabled {
                    break
                }
                scheduleAnalyticsV3RefreshAfterMutation()
            }
        case .deleted(let id, _):
            if usesDashboardAnalyticsV3 {
                if AnalyticsReconciliationGate.isEnabled {
                    break
                }
                scheduleAnalyticsV3RefreshAfterMutation()
            } else {
                removeTrade(id: id)
            }
        case .bulkImport:
            if usesDashboardAnalyticsV3, AnalyticsReconciliationGate.isEnabled {
                break
            }
            Task {
                loadTask?.cancel()
                secondaryTask?.cancel()
                loadGeneration &+= 1
                let generation = loadGeneration
                await performLoad(
                    forceNetwork: true,
                    generation: generation,
                    refreshTrigger: .journalMutation
                )
            }
        case .none:
            break
        }
    }

    func handleCopyTradingGroupsMutation() {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        reconcileDashboardAccountFilterIfNeeded()
        recompute()
        if usesDashboardAnalyticsV3, !AnalyticsReconciliationGate.isEnabled {
            scheduleAnalyticsV3RefreshAfterMutation()
        }
    }

    func handleAccountMutation() {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        switch AccountMutationStore.shared.latestKind {
        case .payoutRecorded(let accountID):
            if let cycles = WithdrawalsHistoryStore.shared.cyclesByAccount[accountID] {
                payoutCyclesByAccount[accountID] = cycles
            }
            syncAfterWithdrawalStoreMutation()
            Task { await reloadAfterPayout(accountID: accountID) }
        case .generic:
            patchAccountsFromSessionStore()
            reconcileWithdrawalLedgerHydrationAfterAccountsChange()
            invalidateChartOverlaySettlementAfterAccountVisibilityChange()
            recompute()
            attachAccountLevelPayoutsToSummary()
            recomputeTradingRulesCompliance()
            if usesDashboardAnalyticsV3, !AnalyticsReconciliationGate.isEnabled {
                scheduleAnalyticsV3RefreshAfterMutation()
            }
        }
    }

    func handleContentMutation() {
        guard case .achievement(let achievement) = ContentMutationStore.shared.latest else { return }
        guard achievement.isPublic, ProfilePayoutTotals.isPayout(achievement.kind) else { return }
        detailCache.seed(achievement)
    }

    func handleCheckInMutation() {
        recomputePsychology()
        scheduleTradingRulesComplianceRecompute()
    }

    /// Live Home dashboard only — restores owner scope after TraxsPro sample-data preview dismisses.
    func refreshAfterTraxsProPreviewDismissed(profileID: ProfileID) async {
        guard !loadsTraxsProPreviewSampleOnly, self.profileID == profileID else { return }
        previewLedgerByAccount = [:]
        await refresh()
    }

    func restoreAfterCanonicalJournalPreviewEnded() {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        guard let profileID else {
            loadIfNeeded()
            return
        }
        guard hasLoaded else {
            loadIfNeeded()
            return
        }
        accountChartHydrateTask?.cancel()
        accountChartHydrateTask = nil
        aggregateChartHydrateTask?.cancel()
        aggregateChartHydrateTask = nil
        scopeFilterTradesHydrateTask?.cancel()
        scopeFilterTradesHydrateTask = nil
        equityChartOverlayRetryScheduled = false
        accountChartSelectionToken = DashboardAnalyticsAccountChartsCoordinator.bumpSelection()
        aggregateChartSelectionToken = DashboardAnalyticsAggregateChartsCoordinator.bumpSelection()
        resetChartOverlayFetchSettlement()
        purgeCanonicalPreviewChartOverlayState()
        clearIneligibleRemoteAccountChartState()
        restoreScopeFiltersIfNeeded(profileID: profileID)
        if !tradeInputs.isEmpty {
            tradeInputs.removeAll { JournalSampleDataPolicy.isCanonicalTrade(id: $0.trade.id) }
        }
        patchAccountsFromSessionStore()
        reconcileTradeInputsWithOwnerStore(profileID: profileID)
        lastAccountScopedSummary = nil
        lastAccountScopedFilter = nil
        lastDisplayedEquityHeroChartPoints = []
        equityChartSummary = nil
        equityChartAccountFilter = nil
        isScopeFilteredMetricsLoading = false
        recomputePsychology()
        recompute()
        ensureEquityChartOverlayIfNeeded()
    }

    private func purgeCanonicalPreviewChartOverlayState() {
        let revision = analyticsV3Revision
        for accountID in JournalSampleDataPolicy.canonicalAccountIDs {
            DashboardAnalyticsAccountChartsStore.shared.dropCharts(
                accountID: accountID,
                revision: revision
            )
        }
    }

    /// Re-run unlock gate when dashboard metrics/check-ins change without a full recompute.
    func refreshPsychologyUnlockMetrics() {
        recomputePsychology()
        scheduleTradingRulesComplianceRecompute()
    }

    /// Refetch session check-ins after a save on another device or surface.
    func syncDailyCheckInsFromNetwork() async {
        guard let profileID else { return }
        await hydrateCheckIns(profileID: profileID, forceNetwork: true, reason: "explicitSync")
    }

    func setAccountFilter(_ filter: DashboardAccountFilter) {
        let filter = OwnerAccountMutationSync.reconciledAccountFilter(
            filter,
            accounts: ownerAccountSource(),
            profileID: profileID
        )
        guard accountFilter != filter else { return }
        ExperienceHaptics.play(.selection)
        accountChartHydrateTask?.cancel()
        accountChartHydrateTask = nil
        aggregateChartHydrateTask?.cancel()
        aggregateChartHydrateTask = nil
        accountChartSelectionToken = DashboardAnalyticsAccountChartsCoordinator.bumpSelection()
        aggregateChartSelectionToken = DashboardAnalyticsAggregateChartsCoordinator.bumpSelection()
        resetChartOverlayFetchSettlement()
        lastAccountScopedSummary = nil
        lastAccountScopedFilter = nil
        lastDisplayedEquityHeroChartPoints = []
        accountFilter = filter
        if let profileID {
            persistScopeFilters(profileID: profileID)
        }
        if hasCachedChartOverlayReadyForCurrentSelection() {
            // Recompute will refresh equity from the per-account cache, avoid a false empty chart.
        } else {
            equityChartSummary = nil
            equityChartAccountFilter = nil
        }
        syncPayoutCyclesFromWithdrawalsStore()
        recompute()
        kickOwnerTradesHydrationIfTradeWindowEmpty()
        ensureEquityChartOverlayIfNeeded()
        if usesDashboardAnalyticsV3, usesDashboardAnalyticsGRDB, analyticsV3Bootstrap != nil {
            DashboardAnalyticsGRDBProbe.logNetworkAvoided(reason: "account_metrics_local")
        }
    }

    func setDateRange(_ range: DashboardDateRange) {
        guard dateRange != range || customDateInterval != nil else { return }
        scopeMetricsSelectionToken &+= 1
        ExperienceHaptics.play(.selection)
        hasUserSelectedDateRangeForCurrentFilter = true
        pendingAutomaticDateRangeResolution = false
        customDateInterval = nil
        dateRange = range
        if let profileID {
            persistScopeFilters(profileID: profileID)
        }
        recompute()
        kickOwnerTradesHydrationIfTradeWindowEmpty()
        if usesDashboardAnalyticsGRDB, analyticsV3Bootstrap != nil {
            DashboardAnalyticsGRDBProbe.logNetworkAvoided(reason: "preset_local")
        }
    }

    var scopeFilterTimeLabel: String {
        DashboardScopeFilterSupport.compactTimeLabel(
            dateRange: dateRange,
            customInterval: customDateInterval
        )
    }

    var showsScopeFilterIndicator: Bool {
        accountTypeFilter != .all
            || showPublicOnly
            || customDateInterval != nil
            || hasUserSelectedDateRangeForCurrentFilter
    }

    func openScopeFilters() {
        ExperienceHaptics.play(.selection)
        draftScopeFilters = makeScopeFilterDraft()
        scopeFilterDraftBaselineWhenPresented = draftScopeFilters
        showsScopeFilterSheet = true
    }

    func resetDraftScopeFilters() {
        draftScopeFilters = .defaults
    }

    func noteScopeFilterSheetDismissed() {
        scopeFilterDraftBaselineWhenPresented = nil
    }

    /// Refresh the open filter sheet when applied scope changed, unless the user edited the draft.
    func syncScopeFilterDraftWithAppliedScopeIfUnedited() {
        guard showsScopeFilterSheet else { return }
        let applied = makeScopeFilterDraft()
        guard let baseline = scopeFilterDraftBaselineWhenPresented else {
            draftScopeFilters = applied
            scopeFilterDraftBaselineWhenPresented = applied
            return
        }
        guard draftScopeFilters == baseline else { return }
        guard draftScopeFilters != applied else { return }
        draftScopeFilters = applied
        scopeFilterDraftBaselineWhenPresented = applied
    }

    func applyDraftScopeFilters() {
        scopeMetricsSelectionToken &+= 1
        ExperienceHaptics.play(.selection)
        if let profileID {
            promoteOwnerTradesFromSessionCache(profileID: profileID)
        }
        let draft = draftScopeFilters
        if draft.timePeriod == .custom {
            let start = draft.customStart ?? Date()
            let end = draft.customEnd ?? start
            customDateInterval = DashboardScopeFilterSupport.normalizedCustomInterval(start: start, end: end)
            hasUserSelectedDateRangeForCurrentFilter = true
            pendingAutomaticDateRangeResolution = false
        } else {
            customDateInterval = nil
            if let range = draft.timePeriod.dateRange {
                hasUserSelectedDateRangeForCurrentFilter = true
                pendingAutomaticDateRangeResolution = false
                dateRange = range
            }
        }
        accountTypeFilter = draft.accountType
        showPublicOnly = draft.visibility == .publicOnly
        if let profileID {
            persistScopeFilters(profileID: profileID)
        }
        recompute()
        if let profileID {
            kickDashboardOwnerTradesHydration(profileID: profileID)
        }
        if usesDashboardAnalyticsGRDB, analyticsV3Bootstrap != nil {
            DashboardAnalyticsGRDBProbe.logNetworkAvoided(reason: "scope_filter_local")
        }
    }

    func clientScopeFilter() -> DashboardClientScopeFilter {
        DashboardClientScopeFilter(
            accountFilter: accountFilter,
            dateRange: dateRange,
            customInterval: customDateInterval,
            accountMode: accountTypeFilter,
            showPublicOnly: showPublicOnly,
            linkedAccountModes: Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.mode) }),
            copyTradingGroups: OwnerAccountFilterMenuSupport.copyGroups(for: profileID),
            accountShowInDropdowns: TradingAccountCombinedAllAccountsVisibility.map(from: accounts)
        )
    }

    /// Eastern-aligned trade sample for Trading Rules compliance (not general dashboard KPIs).
    func complianceScopedTradesForRules() -> [Trade] {
        guard profileID != nil else { return [] }
        let pool: [Trade]
        if loadsTraxsProPreviewSampleOnly {
            pool = DemoCanonicalDataset.trades()
        } else if let profileID,
                  let cached = SessionOwnerTradesStore.shared.cached(for: profileID),
                  !cached.isEmpty
        {
            pool = cached
        } else if !tradeInputs.isEmpty {
            pool = tradeInputs.map(\.trade)
        } else {
            pool = resolvedFilteredTradesForDashboard()
        }
        var filter = clientScopeFilter()
        filter.linkedAccountModes = Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.mode) })
        return PsychologyAnalyticsTradeScope.complianceScopedTrades(
            ownerTrades: pool,
            accounts: accounts,
            scope: filter
        )
    }

    /// Legacy entry point for analytics pages that pushed scope into Home (no production callers).
    func applyClientScopeFromAnalytics(_ scope: DashboardClientScopeFilter) {
        guard let profileID else { return }
        scopeMetricsSelectionToken &+= 1
        accountFilter = DashboardAccountScopePolicy.sanitizedFilter(
            scope.accountFilter,
            accounts: ownerAccountSource()
        )
        dateRange = scope.dateRange
        customDateInterval = scope.customInterval
        accountTypeFilter = scope.accountMode
        showPublicOnly = scope.showPublicOnly
        hasUserSelectedDateRangeForCurrentFilter = true
        pendingAutomaticDateRangeResolution = false
        persistScopeFilters(profileID: profileID)
        syncScopeFilterDraftWithAppliedScopeIfUnedited()
        recompute()
    }

    func openCalendar() {
        ExperienceHaptics.play(.selection)
        stageDestinationAccountFilterForLinkedNavigation()
        navigationCoordinator.open(.home(.calendar))
    }

    func openManageAccounts() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.pushHome(.settings(.tradingAccounts))
    }

    func openManageCopyTradingGroups() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.pushHome(.settings(.copyTradingAccounts))
    }

    func openTradesList() {
        ExperienceHaptics.play(.selection)
        stageDestinationAccountFilterForLinkedNavigation()
        navigationCoordinator.open(.home(.trades))
    }

    func openReports() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.open(.home(.reports))
    }

    /// Merged V3 + client insights for the active account and date range.
    var insightsPresentation: DashboardInsightsPresentation {
        let trades = resolvedFilteredTradesForDashboard()
        let count = max(summary?.tradeCount ?? 0, trades.count)
        let includesPremium = ProMonetizationPolicy.includesPremiumDashboardAnalytics(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: ownerAccountsProfileID
        )
        return DashboardInsightsComposer.build(
            serverInsights: summary?.insights ?? [],
            trades: trades,
            strategyHighlights: summary?.strategyHighlights,
            isLoading: isDashboardInsightsLoading,
            tradeCount: count,
            preferences: preferenceContext,
            includesPremiumAnalytics: includesPremium
        )
    }

    /// Psychology cards from the strict comparison engine. Early matched-day cards are not merged in.
    var dashboardPsychologyInsightCards: [PsychologyInsightCard] {
        psychologyReport?.dashboardCards ?? []
    }

    /// True while V3 chart overlay (insights source) has not resolved for the current selection.
    var isDashboardInsightsLoading: Bool {
        guard usesDashboardAnalyticsV3, analyticsV3Bootstrap != nil else { return false }
        guard (summary?.tradeCount ?? 0) > 0 else { return false }
        return isEquityChartOverlayLoading
    }

    /// Filtered trades for insights/psychology, falls back to session owner cache when V3 metrics load before trade window.
    func resolvedFilteredTradesForDashboard() -> [Trade] {
        let scope = clientScopeFilter()
        return DashboardChartMetrics.filteredTrades(
            from: tradeInputsForScopeFiltering(),
            scope: scope
        )
    }

    private var dashboardLinkedAccountTypeStrings: [TradingAccountID: String] {
        Dictionary(
            uniqueKeysWithValues: accounts.map {
                ($0.id, ProfileStatisticsMetrics.accountTypeString(for: $0.mode))
            }
        )
    }

    /// Trade rows for web-style dashboard filters, hydrates session cache when V3 cleared ``tradeInputs``.
    private func tradeInputsForScopeFiltering() -> [DashboardChartMetrics.Input] {
        if loadsTraxsProPreviewSampleOnly, !tradeInputs.isEmpty {
            return tradeInputs
        }
        if !tradeInputs.isEmpty { return tradeInputs }
        if loadsTraxsProPreviewSampleOnly {
            return []
        }
        if let profileID {
            promoteOwnerTradesFromSessionCache(profileID: profileID)
        }
        if !tradeInputs.isEmpty { return tradeInputs }
        guard let profileID,
              let cached = SessionOwnerTradesStore.shared.cached(for: profileID)
        else { return [] }
        let accountTypes = dashboardLinkedAccountTypeStrings
        return cached.compactMap { trade -> DashboardChartMetrics.Input? in
            guard includesTradeInDashboardScope(trade) else { return nil }
            let linked = trade.accountID.flatMap { accountTypes[$0] }
            return DashboardScopeFilterSupport.makeChartInput(
                trade: trade,
                linkedAccountType: linked
            )
        }
    }

    /// Rebuild chart inputs after accounts arrive so wire rows match the latest account list.
    private func reconcileTradeInputsWithOwnerStore(profileID: ProfileID) {
        guard !accounts.isEmpty else { return }
        SessionOwnerTradesStore.shared.hydrateFromDiskIfNeeded(
            for: profileID,
            detailCache: detailCache
        )
        guard let cached = SessionOwnerTradesStore.shared.cached(for: profileID),
              !cached.isEmpty
        else { return }
        apply(trades: cached, accounts: accounts, profileID: profileID)
    }

    /// V3 bootstrap does not ship trade rows, hydrate session/disk owner trades for client insights + psych.
    private func promoteOwnerTradesFromSessionCache(profileID: ProfileID) {
        guard tradeInputs.isEmpty else { return }
        let result = SessionOwnerTradesStore.shared.hydrateFromDiskIfNeeded(
            for: profileID,
            detailCache: detailCache
        )
        guard result.tradeCount > 0,
              let cached = SessionOwnerTradesStore.shared.cached(for: profileID)
        else { return }
        apply(trades: cached, accounts: accounts, profileID: profileID)
    }

    /// Filtered trade row count for psych gate, matches web `filteredTrades.length`.
    private func filteredDashboardTradeCountForPsychologyGate(trades: [Trade]) -> Int {
        trades.count
    }

    private func psychologyCheckInsForUnlockGate() -> [TraderDailyCheckIn] {
        if loadsTraxsProPreviewSampleOnly,
           let preview = TraxsProPreviewSession.shared.activePreviewEnvironment,
           preview.viewer == profileID
        {
            return preview.checkIns
        }
        var merged = SessionDailyCheckInsStore.shared.checkIns
        let historyCheckIns = CheckInHistorySessionStore.shared.checkIns
        if !historyCheckIns.isEmpty {
            merged = TraderDailyCheckInMerge.preferNewer(primary: merged, secondary: historyCheckIns)
        }
        guard let profileID else { return merged }
        if let today = TraderDailyCheckInStore.shared.todayCheckIn,
           today.ownerProfileID == profileID
        {
            merged = TraderDailyCheckInMerge.preferNewer(primary: merged, secondary: [today])
        }
        return merged
    }

    private func ownerTradesCoverActiveAnalyticsScope() -> Bool {
        guard let profileID else { return tradeInputs.isEmpty }
        let cached = SessionOwnerTradesStore.shared.cached(for: profileID) ?? tradeInputs.map(\.trade)
        return DashboardScopeFilterSupport.cachedOwnerTradesCoverAnalyticsScope(
            trades: cached,
            scope: clientScopeFilter(),
            historyComplete: SessionOwnerTradesStore.shared.isCompleteSnapshot(for: profileID)
        )
    }

    private func ensureOwnerTradesForInsights(
        profileID: ProfileID,
        forceNetwork: Bool,
        requireCompleteSnapshot: Bool = false,
        scopeSelectionToken: UInt64? = nil
    ) async {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        await SessionNetworkGate.shared.awaitReady()
        if let scopeSelectionToken, scopeSelectionToken != scopeMetricsSelectionToken {
            return
        }
        promoteOwnerTradesFromSessionCache(profileID: profileID)
        let needsCompleteJournal = requireCompleteSnapshot
            && clientScopeFilter().needsClientScopedTradeMetrics
            && !ownerTradesCoverActiveAnalyticsScope()
        if needsCompleteJournal {
            do {
                let rows = try await SessionOwnerTradesStore.shared.ensureCompleteAnalyticsSnapshot(
                    for: profileID,
                    detailCache: detailCache,
                    repository: trades
                )
                guard scopeSelectionToken == nil || scopeSelectionToken == scopeMetricsSelectionToken else {
                    return
                }
                let accountList = accounts.isEmpty
                    ? (try? await bootstrapAccounts(profileID: profileID, forceNetwork: false)) ?? accounts
                    : accounts
                apply(trades: rows, accounts: accountList, profileID: profileID)
                isScopeFilteredMetricsLoading = false
                recompute()
            } catch {
                guard scopeSelectionToken == nil || scopeSelectionToken == scopeMetricsSelectionToken else {
                    return
                }
                isScopeFilteredMetricsLoading = false
                if usesDashboardAnalyticsV3, analyticsV3Bootstrap != nil, !clientScopeFilter().needsClientScopedTradeMetrics {
                    recomputeFromAnalyticsV3(bootstrap: analyticsV3Bootstrap!)
                }
            }
            return
        }
        if !forceNetwork, !tradeInputs.isEmpty {
            guard scopeSelectionToken == nil || scopeSelectionToken == scopeMetricsSelectionToken else {
                return
            }
            isScopeFilteredMetricsLoading = false
            recompute()
            return
        }
        do {
            let page = try await bootstrapTrades(profileID: profileID, forceNetwork: forceNetwork)
            guard scopeSelectionToken == nil || scopeSelectionToken == scopeMetricsSelectionToken else {
                return
            }
            guard !page.items.isEmpty else {
                isScopeFilteredMetricsLoading = false
                if !tradeInputs.isEmpty { recompute() }
                return
            }
            let accountList: [TradingAccount]
            if accounts.isEmpty {
                accountList = try await bootstrapAccounts(profileID: profileID, forceNetwork: false)
            } else {
                accountList = accounts
            }
            guard scopeSelectionToken == nil || scopeSelectionToken == scopeMetricsSelectionToken else {
                return
            }
            apply(trades: page.items, accounts: accountList, profileID: profileID)
            isScopeFilteredMetricsLoading = false
            recompute()
        } catch {
            guard scopeSelectionToken == nil || scopeSelectionToken == scopeMetricsSelectionToken else {
                return
            }
            isScopeFilteredMetricsLoading = false
            if !tradeInputs.isEmpty { recompute() }
        }
    }

    func openWithdrawalsHistory() {
        ExperienceHaptics.play(.selection)
        stageDestinationAccountFilterForLinkedNavigation()
        navigationCoordinator.open(.home(.payouts))
    }

    private func stageDestinationAccountFilterForLinkedNavigation() {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        DashboardDestinationAccountFilterSeed.stage(accountFilter)
    }

    // MARK: - Chart browse (presentation handoff → Trade History)

    func browseWins() {
        seedAndOpenTrades { filters in
            filters.result = .wins
        }
    }

    func browseLosses() {
        seedAndOpenTrades { filters in
            filters.result = .losses
        }
    }

    func browseSession(_ label: String) {
        seedAndOpenTrades(sessionLabel: label) { _ in }
    }

    func browseWeekday(label: String) {
        guard let weekday = TradeHistoryLaunchSeed.calendarWeekday(forHeatmapLabel: label) else {
            openTradesList()
            return
        }
        seedAndOpenTrades(weekday: weekday) { _ in }
    }

    func browseHour(label: String) {
        guard let hour = Int(label) else {
            openTradesList()
            return
        }
        seedAndOpenTrades(hour: hour) { _ in }
    }

    func browseLong() {
        seedAndOpenTrades { filters in
            filters.direction = .long
        }
    }

    func browseShort() {
        seedAndOpenTrades { filters in
            filters.direction = .short
        }
    }

    func browseHoldBucket(label: String) {
        seedAndOpenTrades { filters in
            filters.holdDurationBucket = label
        }
    }

    func browseSymbol(ticker: String) {
        let trimmed = ticker.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        seedAndOpenTrades { filters in
            filters.symbolTicker = trimmed
        }
    }

    func browseSetup(strategy: String) {
        let trimmed = strategy.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        seedAndOpenTrades { filters in
            filters.setupStrategy = trimmed
        }
    }

    private func seedAndOpenTrades(
        weekday: Int? = nil,
        hour: Int? = nil,
        sessionLabel: String? = nil,
        mutate: (inout TradeHistoryFilters) -> Void
    ) {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        ExperienceHaptics.play(.selection)
        var filters = tradeHistoryFiltersPreservingDashboardContext()
        mutate(&filters)
        TradeHistoryLaunchSeed.set(
            .init(
                filters: filters,
                searchText: "",
                weekday: weekday,
                hour: hour,
                sessionLabel: sessionLabel
            )
        )
        navigationCoordinator.open(.home(.trades))
    }

    /// Maps Dashboard account + date range into existing Trade History filters.
    private func tradeHistoryFiltersPreservingDashboardContext() -> TradeHistoryFilters {
        var filters = TradeHistoryFilters()
        filters.account = accountFilter
        let calendar = Calendar.current
        let now = Date()
        switch dateRange {
        case .all:
            filters.dateRange = .allTime
        case .sevenDays:
            filters.dateRange = .custom
            filters.customStart = calendar.date(byAdding: .day, value: -7, to: now)
            filters.customEnd = now
        case .thirtyDays:
            filters.dateRange = .last30Days
        case .ninetyDays:
            filters.dateRange = .custom
            filters.customStart = calendar.date(byAdding: .day, value: -90, to: now)
            filters.customEnd = now
        case .oneYear:
            filters.dateRange = .custom
            filters.customStart = calendar.date(byAdding: .day, value: -365, to: now)
            filters.customEnd = now
        case .ytd:
            filters.dateRange = .custom
            var comps = DateComponents()
            comps.year = calendar.component(.year, from: now)
            comps.month = 1
            comps.day = 1
            filters.customStart = calendar.date(from: comps)
            filters.customEnd = now
        }
        return filters
    }

    func onDisappear() {
        Task { await stopRealtime() }
    }

    // MARK: - Load

    private func performLoad(
        forceNetwork: Bool = false,
        generation: UInt64? = nil,
        isAuthoritativeFollowUp: Bool = false,
        refreshTrigger: DashboardAuthoritativeRefreshTrigger? = nil
    ) async {
        let activeGeneration = generation ?? loadGeneration
        var blockColdFinish = false
        if !forceNetwork, !isAuthoritativeFollowUp {
            DashboardLoadProbe.beginSession()
            DashboardLoadProbe.recordColdAttempt()
        } else {
            DashboardLoadProbe.beginSession(label: "dashboard.refresh")
        }
        defer {
            loadTask = nil
            if !blockColdFinish, !forceNetwork, !isAuthoritativeFollowUp {
                if hasLoaded {
                    coldLoadFinished = true
                    coldLoadAttemptCount = 0
                } else {
                    coldLoadAttemptCount += 1
                }
            }
        }

        let userID = await session.currentUserID
        let demoActive = AppLaunchController.shared.isDemoExperienceActive
        guard case .viewer(let profileID) = SessionViewerIdentity.resolve(
            userID: userID,
            demoExperienceActive: demoActive
        ) else {
            blockColdFinish = true
            return
        }
        guard canCommit(profileID: profileID, generation: activeGeneration) else {
            blockColdFinish = true
            return
        }
        self.profileID = profileID
        restoreScopeFiltersIfNeeded(profileID: profileID)

        if loadsTraxsProPreviewSampleOnly {
            var committed = false
            await DashboardLoadProbe.measure(
                "dashboard.traxspro.preview",
                kind: .local,
                blocksFirstUsefulRender: true
            ) {
                guard canCommit(profileID: profileID, generation: activeGeneration) else { return }
                applyTraxsProPreviewCanonicalSample(
                    viewerProfileID: profileID,
                    resetScope: true
                )
                committed = true
            }
            guard committed, canCommit(profileID: profileID, generation: activeGeneration) else {
                blockColdFinish = true
                return
            }
            hasLoaded = true
            phase = .loaded
            DashboardLoadProbe.markFirstUsefulRender()
            DashboardLoadProbe.markFullHydration()
            loadTask = nil
            return
        }

        if demoActive {
            SessionViewerGate.shared.bind(profileID.rawValue)
        }
        ensureAnalyticsReconciliationObserver()

        if ProfileSectionSupport.isLocalDevelopmentProfile(profileID) {
            let latestUserID = await session.currentUserID
            guard SessionViewerIdentity.shouldCommit(
                resolved: profileID,
                userID: latestUserID,
                demoExperienceActive: AppLaunchController.shared.isDemoExperienceActive
            ), canCommit(profileID: profileID, generation: activeGeneration) else {
                blockColdFinish = true
                return
            }
            if !DemoExperienceSupport.usesLocalBundledData(profileID) {
                await SessionNetworkGate.shared.awaitReady()
            }
            var committedFixtures = false
            await DashboardLoadProbe.measure(
                "dashboard.fixtures",
                kind: .local,
                blocksFirstUsefulRender: true
            ) {
                let latestUserID = await session.currentUserID
                guard SessionViewerIdentity.shouldCommit(
                    resolved: profileID,
                    userID: latestUserID,
                    demoExperienceActive: AppLaunchController.shared.isDemoExperienceActive
                ), canCommit(profileID: profileID, generation: activeGeneration) else {
                    return
                }
                applyFixtures(profileID: profileID)
                committedFixtures = true
            }
            guard committedFixtures, canCommit(profileID: profileID, generation: activeGeneration) else {
                blockColdFinish = true
                return
            }
            hasLoaded = true
            phase = .loaded
            DashboardLoadProbe.markFirstUsefulRender()
            DashboardLoadProbe.markFullHydration()
            AuthenticatedLaunchPhasing.markCriticalVisibleSurfaceReady(tab: .home)
            if !DemoExperienceSupport.usesLocalBundledData(profileID) {
                await startRealtime(profileID: profileID)
            }
            loadTask = nil
            return
        }

        if !forceNetwork, !isAuthoritativeFollowUp, summary == nil {
            if await tryPaintFromDiskCache(profileID: profileID, generation: activeGeneration) {
                loadTask = nil
                return
            }
        }

        await SessionNetworkGate.shared.awaitReady()

        if summary == nil { phase = .loading }

        do {
            if usesDashboardAnalyticsV3, BackendV2FeatureFlags.isEnabled(.dashboard), let rpc {
                if try await loadDashboardAnalyticsV3(
                    profileID: profileID,
                    rpc: rpc,
                    forceNetwork: forceNetwork,
                    generation: activeGeneration,
                    refreshTrigger: refreshTrigger
                ) {
                    loadTask = nil
                    return
                }
            }

            if BackendV2FeatureFlags.isEnabled(.dashboard), let rpc {
                if let loadResult = try await BootstrapTransportTimeout.run({ [self] in
                    try await loadDashboardV2(
                        profileID: profileID,
                        rpc: rpc,
                        forceNetwork: forceNetwork,
                        trigger: dashboardLoadTrigger(
                            forceNetwork: forceNetwork,
                            isAuthoritativeFollowUp: isAuthoritativeFollowUp,
                            explicit: refreshTrigger
                        ),
                        generation: activeGeneration
                    )
                }) {
                    guard canCommit(profileID: profileID, generation: activeGeneration) else {
                        blockColdFinish = true
                        loadTask = nil
                        return
                    }
                    let v2 = loadResult.applied
                    apply(
                        trades: v2.trades,
                        accounts: v2.accounts,
                        profileID: profileID,
                        withdrawalHydrateForceNetwork: forceNetwork
                    )
                    await reconcileCanonicalOwnerAccountsAfterPullRefresh(
                        profileID: profileID,
                        refreshTrigger: refreshTrigger
                    )
                    noteTradeHistoryApplied(
                        totalTradeCount: v2.totalTradeCount,
                        historyComplete: v2.tradeHistoryComplete
                    )
                    if let payout = v2.payoutTotal {
                        payoutTotal = payout
                    }
                    hasLoaded = true
                    scheduleDashboardPsychologyCheckInsHydration(
                        profileID: profileID,
                        forceNetwork: forceNetwork
                    )
                    recompute()
                    phase = .loaded
                    #if DEBUG
                    let source: String = switch loadResult.path {
                    case .cache_fresh, .cache_stale_revalidate, .cache_display_only, .error_preserved_cache: "disk"
                    case .v2_rpc: "network"
                    default: "unknown"
                    }
                    ColdLaunchSummaryProbe.markDashboardFirstRender(source: source)
                    #endif
                    DashboardLoadProbe.markFirstUsefulRender()
                    if !AuthenticatedLaunchPhasing.allowsDeferredStartupNetworking {
                        AuthenticatedLaunchPhasing.markCriticalVisibleSurfaceReady(tab: .home)
                    }
                    if v2.payoutTotal != nil {
                        DashboardLoadProbe.markFullHydration()
                    }
                    noteDeferredHistoryBackfillIfNeeded(
                        profileID: profileID,
                        generation: activeGeneration,
                        tradeHistoryComplete: v2.tradeHistoryComplete
                    )
                    secondaryTask?.cancel()
                    secondaryTask = Task { [weak self] in
                        await AuthenticatedLaunchPhasing.waitUntilDeferredStartupNetworkingAllowed()
                        await self?.runSecondaryHydration(
                            profileID: profileID,
                            forceNetwork: forceNetwork,
                        )
                        if v2.payoutTotal == nil {
                            DashboardLoadProbe.markFullHydration()
                        }
                    }
                    await startRealtime(profileID: profileID)
                    loadTask = nil
                    return
                }
            }

            // Legacy REST bootstrap (flag OFF or controlled RPC fallback).
            // or navigation return while this ViewModel is alive.
            if !forceNetwork, hasLoaded, !tradeInputs.isEmpty {
                SessionNetworkProbe.record(.cacheHit, resource: "dashboard.session")
                await DashboardLoadProbe.measure(
                    "dashboard.sessionCache.recompute",
                    kind: .cache,
                    blocksFirstUsefulRender: true
                ) {
                    if !accounts.isEmpty {
                        scheduleOwnerWithdrawalsHydration(profileID: profileID, forceNetwork: false)
                    } else {
                        primeOwnerWithdrawalsStoreForDashboard(profileID: profileID)
                    }
                    recompute()
                }
                phase = .loaded
                DashboardLoadProbe.markFirstUsefulRender()
                DashboardLoadProbe.markFullHydration()
                AuthenticatedLaunchPhasing.markCriticalVisibleSurfaceReady(tab: .home)
                loadTask = nil
                return
            }

            // Accounts + trades in parallel, both needed for first useful render,
            // but serializing them doubles wall-clock latency on cold load.
            async let accountsTask = bootstrapAccounts(
                profileID: profileID,
                forceNetwork: forceNetwork
            )
            async let tradesTask = bootstrapTrades(profileID: profileID, forceNetwork: forceNetwork)
            let fetchedAccounts = try await accountsTask
            let page = try await tradesTask
            guard canCommit(profileID: profileID, generation: activeGeneration) else {
                blockColdFinish = true
                return
            }
            detailCache.seed(trades: page.items)

            // Seed payouts from cache immediately when available so first paint is complete.
            if payoutTotal == nil, let stats = detailCache.stats(for: profileID) {
                payoutTotal = stats.payoutTotal
            }

            apply(trades: page.items, accounts: fetchedAccounts, profileID: profileID)
            await reconcileCanonicalOwnerAccountsAfterPullRefresh(
                profileID: profileID,
                refreshTrigger: refreshTrigger,
                prefetchedCanonical: fetchedAccounts
            )
            noteTradeHistoryApplied(
                totalTradeCount: page.items.count,
                historyComplete: forceNetwork || !page.items.isEmpty
            )
            guard !Task.isCancelled else {
                loadTask = nil
                return
            }
            hasLoaded = true
            scheduleDashboardPsychologyCheckInsHydration(
                profileID: profileID,
                forceNetwork: forceNetwork
            )
            recompute()
            phase = .loaded
            DashboardLoadProbe.markFirstUsefulRender()
            AuthenticatedLaunchPhasing.markCriticalVisibleSurfaceReady(tab: .home)

            noteDeferredHistoryBackfillIfNeeded(
                profileID: profileID,
                generation: activeGeneration,
                tradeHistoryComplete: forceNetwork || !page.items.isEmpty
            )

            await startRealtime(profileID: profileID)

            // Deferred: achievements only feed the Payouts chip, never block first useful render.
            secondaryTask?.cancel()
            secondaryTask = Task { [weak self] in
                await AuthenticatedLaunchPhasing.waitUntilDeferredStartupNetworkingAllowed()
                await self?.runSecondaryHydration(
                    profileID: profileID,
                    forceNetwork: forceNetwork
                )
                DashboardLoadProbe.markFullHydration()
            }
        } catch is CancellationError {
            if summary == nil { phase = .idle }
        } catch {
            guard !Task.isCancelled else { return }
            if isContractDecodeFailure(error) {
                contractDecodeFailed = true
            }
            if summary == nil {
                phase = .failed(ProfileSectionSupport.message(for: error))
            }
        }
    }

    private func isContractDecodeFailure(_ error: Error) -> Bool {
        if error is DecodingError { return true }
        if let rpc = error as? BackendV2RPCError, case .decode = rpc { return true }
        return false
    }

    /// Returns nil to fall through to legacy REST bootstrap.
    @discardableResult
    private func tryPaintFromDiskCache(profileID: ProfileID, generation: UInt64) async -> Bool {
        guard BackendV2FeatureFlags.isEnabled(.dashboard), rpc != nil else { return false }
        if usesDashboardAnalyticsV3 {
            return await tryPaintFromAnalyticsV3DiskCache(profileID: profileID, generation: generation)
        }
        guard let cached = BackendV2BootstrapDiskCache.loadDashboard(viewerID: profileID.rawValue) else {
            return false
        }
        guard canCommit(profileID: profileID, generation: generation) else { return false }
        do {
            let v2 = try await DashboardBootstrapApplier.apply(
                cached.bootstrap,
                expectedViewerID: profileID.rawValue,
                detailCache: detailCache
            )
            guard canCommit(profileID: profileID, generation: generation) else { return false }
            apply(trades: v2.trades, accounts: v2.accounts, profileID: profileID)
            noteTradeHistoryApplied(
                totalTradeCount: v2.totalTradeCount,
                historyComplete: v2.tradeHistoryComplete
            )
            if let payout = v2.payoutTotal {
                payoutTotal = payout
            }
            hasLoaded = true
            recompute()
            phase = .loaded
            #if DEBUG
            ColdLaunchSummaryProbe.markDashboardFirstRender(source: "disk")
            #endif
            DashboardLoadProbe.markFirstUsefulRender()
            if v2.payoutTotal != nil {
                DashboardLoadProbe.markFullHydration()
            }
            AuthenticatedLaunchPhasing.markCriticalVisibleSurfaceReady(tab: .home)
            noteDeferredHistoryBackfillIfNeeded(
                profileID: profileID,
                generation: generation,
                tradeHistoryComplete: v2.tradeHistoryComplete
            )
            if cached.freshness != .fresh {
                scheduleAuthoritativeDashboardRefresh(generation: generation)
            }
            secondaryTask?.cancel()
            secondaryTask = Task { [weak self] in
                await AuthenticatedLaunchPhasing.waitUntilDeferredStartupNetworkingAllowed()
                await self?.runSecondaryHydration(
                    profileID: profileID,
                    forceNetwork: false
                )
                if v2.payoutTotal == nil {
                    DashboardLoadProbe.markFullHydration()
                }
            }
            await SessionNetworkGate.shared.awaitReady()
            await startRealtime(profileID: profileID)
            return true
        } catch {
            return false
        }
    }

    private func scheduleAuthoritativeDashboardRefresh(generation: UInt64) {
        let request = DashboardHomeSurfaceGate.DeferredViewModelRefresh(
            generation: generation,
            forceNetwork: true,
            isAuthoritativeFollowUp: true,
            refreshTrigger: .displayOnlyRevalidate
        )
        guard DashboardHomeSurfaceGate.isHomeTabActive else {
            DashboardHomeSurfaceGate.enqueueViewModelRefresh(request)
            return
        }
        launchDeferredViewModelRefresh(request)
    }

    private func launchDeferredViewModelRefresh(_ request: DashboardHomeSurfaceGate.DeferredViewModelRefresh) {
        Task { [weak self] in
            await SessionNetworkGate.shared.awaitReady()
            await self?.performLoad(
                forceNetwork: request.forceNetwork,
                generation: request.generation,
                isAuthoritativeFollowUp: request.isAuthoritativeFollowUp,
                refreshTrigger: request.refreshTrigger
            )
        }
    }

    private func flushDeferredHomeSurfaceWork() {
        guard DashboardHomeSurfaceGate.isHomeTabActive else { return }
        if let coordinator = DashboardHomeSurfaceGate.takeDeferredCoordinatorRefresh(),
           coordinator.viewerID == profileID,
           let rpc
        {
            DashboardAuthoritativeRefreshCoordinator.shared.scheduleAuthoritativeRefresh(
                viewerID: coordinator.viewerID,
                rpc: rpc,
                detailCache: detailCache,
                trigger: coordinator.trigger,
                loadGeneration: coordinator.loadGeneration,
                currentGeneration: { [weak self] in self?.loadGeneration ?? 0 }
            )
        }
        if let request = DashboardHomeSurfaceGate.takeDeferredViewModelRefresh() {
            launchDeferredViewModelRefresh(request)
        }
    }

    private func dashboardLoadTrigger(
        forceNetwork: Bool,
        isAuthoritativeFollowUp: Bool,
        explicit: DashboardAuthoritativeRefreshTrigger?
    ) -> DashboardAuthoritativeRefreshTrigger {
        if let explicit { return explicit }
        if isAuthoritativeFollowUp { return .staleAuthoritative }
        if forceNetwork { return .pullRefresh }
        return .cold
    }

    private func noteDeferredHistoryBackfillIfNeeded(
        profileID: ProfileID,
        generation: UInt64,
        tradeHistoryComplete: Bool
    ) {
        if usesDashboardAnalyticsV3 {
#if DEBUG
            SupabaseEfficiencyProbe.dashboardTradeSource(.v3)
#endif
            return
        }
        guard pendingAutomaticDateRangeResolution else { return }

        if tradeHistoryComplete {
            return
        }

        if let last = DashboardAuthoritativeRefreshCoordinator.shared.lastSuccessfulNetworkRefresh(
            viewerID: profileID
        ), last.tradeHistoryComplete {
            return
        }

        pendingHistoryBackfill = true
        scheduleDeferredOwnerTradesBackfill(profileID: profileID, generation: generation)
    }

    private func scheduleDeferredOwnerTradesBackfill(profileID: ProfileID, generation: UInt64) {
        Task { [weak self] in
            await AuthenticatedLaunchPhasing.waitUntilDeferredStartupNetworkingAllowed()
            await DashboardAuthoritativeRefreshCoordinator.shared.awaitInFlightIfNeeded(
                viewerID: profileID
            )
            guard let self, self.pendingHistoryBackfill, generation == self.loadGeneration else { return }
            await self.refreshExtendedOwnerTradesIfNeeded(profileID: profileID, generation: generation)
            self.pendingHistoryBackfill = false
        }
    }

    private func loadDashboardV2(
        profileID: ProfileID,
        rpc: any RPCClient,
        forceNetwork: Bool,
        trigger: DashboardAuthoritativeRefreshTrigger,
        generation: UInt64
    ) async throws -> DashboardBootstrapLoadResult? {
        do {
            return try await DashboardBootstrapLoader.load(
                viewerID: profileID,
                rpc: rpc,
                detailCache: detailCache,
                forceNetwork: forceNetwork,
                trigger: trigger,
                loadGeneration: generation,
                currentGeneration: { [weak self] in self?.loadGeneration ?? 0 }
            )
        } catch DashboardBootstrapLoaderError.flagOff, DashboardBootstrapLoaderError.rpcUnavailable {
            return nil
        }
    }

    private func bootstrapAccounts(
        profileID: ProfileID,
        forceNetwork: Bool
    ) async throws -> [TradingAccount] {
        if !forceNetwork,
           let cachedAccounts = SessionAccountsStore.shared.cached(for: profileID)
            ?? detailCache.accounts(for: profileID),
           !cachedAccounts.isEmpty
        {
            SessionAccountsStore.shared.seed(
                cachedAccounts,
                for: profileID,
                detailCache: detailCache,
                kind: nil
            )
            SessionNetworkProbe.record(.cacheHit, resource: "dashboard.accounts")
            return await DashboardLoadProbe.measure(
                "dashboard.accounts.cacheHit",
                kind: .cache,
                blocksFirstUsefulRender: true,
                rowCount: cachedAccounts.count
            ) { cachedAccounts }
        }
        let fetched = try await SessionAccountsStore.shared.accounts(
            for: profileID,
            detailCache: detailCache,
            repository: trades,
            forceNetwork: forceNetwork,
            requiresFullOwnerSnapshot: true
        )
        return await DashboardLoadProbe.measure(
            "dashboard.accounts",
            kind: .network,
            blocksFirstUsefulRender: true,
            rowCount: fetched.count,
            note: "accounts for profile"
        ) { fetched }
    }

    private func bootstrapTrades(
        profileID: ProfileID,
        forceNetwork: Bool
    ) async throws -> CursorPage<Trade> {
        // Disk → session owner-trades cache → one bounded SELECT.
        if !forceNetwork,
           let disk = SessionDiskCache.loadOwnerTrades(for: profileID),
           SessionOwnerTradesStore.shared.cached(for: profileID) == nil
        {
            SessionOwnerTradesStore.shared.seed(
                disk.trades,
                for: profileID,
                detailCache: detailCache,
                historyComplete: disk.historyComplete,
                totalTradeCount: disk.totalTradeCount
            )
        }
        let usesNetwork = forceNetwork || !SessionOwnerTradesStore.shared.isFresh(for: profileID)
        if usesNetwork {
#if DEBUG
            SupabaseEfficiencyProbe.dashboardTradeSource(.legacyRawTrades)
#endif
        }
        let items = try await DashboardLoadProbe.measure(
            "dashboard.trades",
            kind: usesNetwork ? .network : .cache,
            blocksFirstUsefulRender: true,
            note: "session owner trades ≤500"
        ) {
            try await SessionOwnerTradesStore.shared.trades(
                for: profileID,
                detailCache: detailCache,
                repository: trades,
                limit: 500,
                forceNetwork: forceNetwork
            )
        }
        return CursorPage(items: items, nextCursor: nil)
    }

    private func refreshAuthoritativePayoutTotal() {
        let store = WithdrawalsHistoryStore.shared
        _ = payoutsCardDisplay(withdrawalsHistory: store)
    }

    private func applyV3BootstrapPayoutTotal(_ payout: Decimal?) {
        if let payout {
            v3BootstrapPayoutTotal = payout
            payoutTotal = payout
        } else {
            v3BootstrapPayoutTotal = nil
        }
    }

    private func primeOwnerWithdrawalsStoreForDashboard(profileID: ProfileID) {
        let store = WithdrawalsHistoryStore.shared
        store.bindProfile(profileID)
        store.hydrateFromSessionCaches(profileID: profileID)
        let fundedIDs = fundedPropAccountIDs()
        if !fundedIDs.isEmpty {
            store.hydrateCyclesFromSessionStore(profileID: profileID, accountIDs: fundedIDs)
        }
        syncPayoutCyclesFromWithdrawalsStore()
    }

    private func scheduleOwnerWithdrawalsHydration(profileID: ProfileID, forceNetwork: Bool = false) {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        primeOwnerWithdrawalsStoreForDashboard(profileID: profileID)
        Task { [weak self] in
            guard let self else { return }
            await SessionNetworkGate.shared.awaitReady()
            await WithdrawalsOwnerHydration.hydrate(
                profileID: profileID,
                accounts: self.accounts,
                trades: self.trades,
                achievements: self.achievements,
                forceNetwork: forceNetwork,
                loadAchievementLinks: false,
                demoModeActive: ExploreModeSupport.isActive
            )
            self.syncPayoutCyclesFromWithdrawalsStore()
            self.refreshAuthoritativePayoutTotal()
            self.attachAccountLevelPayoutsToSummary()
            self.recompute()
        }
    }

    private func syncPayoutCyclesFromWithdrawalsStore() {
        for (accountID, cycles) in WithdrawalsHistoryStore.shared.cyclesByAccount {
            payoutCyclesByAccount[accountID] = cycles
        }
    }

    private func applyFixtures(profileID: ProfileID) {
        if profileID == DemoExperienceSupport.profileID {
            applyDemoCanonicalDashboardFixtures(
                viewerProfileID: profileID,
                seedDetailCacheTrades: true
            )
        } else {
            let samples = ProfileTradeFixtures.samples(owner: profileID)
            let modes = ProfileTradeFixtures.accountModes()
            let seededAccounts = PropFirmFixtures.accounts(owner: profileID)
            applyDashboardFixtureTrades(
                samples: samples,
                modes: modes,
                seededAccounts: seededAccounts,
                viewerProfileID: profileID,
                payoutEntriesForAccount: { _ in [] },
                seedDetailCacheTrades: true
            )
        }
    }

    private func applyTraxsProPreviewCanonicalSample(
        viewerProfileID: ProfileID,
        resetScope: Bool = false
    ) {
        if resetScope || !traxsProPreviewAppliedInitialScope {
            applyTraxsProPreviewScopeDefaults()
            traxsProPreviewAppliedInitialScope = true
        }
        analyticsV3Bootstrap = nil
        if let preview = TraxsProPreviewSession.shared.activePreviewEnvironment,
           preview.viewer == viewerProfileID
        {
            preferenceContext = preview.preferenceContext
        } else {
            preferenceContext = DemoCanonicalDataset.previewPreferenceContext(for: viewerProfileID)
        }
        psychologyUnlockMetricsReady = true
        applyDemoCanonicalDashboardFixtures(
            viewerProfileID: viewerProfileID,
            seedDetailCacheTrades: false
        )
        reconcileDashboardAccountFilterIfNeeded()
        recomputePsychology()
        recomputeTradingRulesCompliance()
        refreshDashboardReadinessProbes()
    }

    private func clearIneligibleRemoteAccountChartState() {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        guard let profileID, !JournalSampleDataPolicy.usesCanonicalJournalData(for: profileID) else { return }
        accountChartHydrateTask?.cancel()
        accountChartHydrateTask = nil
        equityChartOverlayRetryScheduled = false
        resetChartOverlayFetchSettlement()
        guard case .account(let id) = accountFilter else { return }
        let accountMissing = !accounts.contains(where: { $0.id == id })
        let canonicalOrNonUUID = JournalSampleDataPolicy.isCanonicalAccount(id: id)
            || UUID(uuidString: id.rawValue) == nil
        guard accountMissing || canonicalOrNonUUID else { return }
        accountFilter = .all
        DashboardAnalyticsAccountChartsStore.shared.markNotRequested(
            accountID: id,
            revision: analyticsV3Revision
        )
    }

    private func applyTraxsProPreviewScopeDefaults() {
        accountFilter = .all
        dateRange = .oneYear
        customDateInterval = nil
        accountTypeFilter = .all
        showPublicOnly = false
        hasUserSelectedDateRangeForCurrentFilter = false
        pendingAutomaticDateRangeResolution = false
        effectiveEquityChartRange = dateRange
        isScopeFilteredMetricsLoading = false
    }

    private func applyDemoCanonicalDashboardFixtures(
        viewerProfileID: ProfileID,
        seedDetailCacheTrades: Bool
    ) {
        applyDashboardFixtureTrades(
            samples: DemoCanonicalDataset.trades(),
            modes: DemoCanonicalDataset.accountModes(),
            seededAccounts: DemoCanonicalDataset.accounts(owner: viewerProfileID),
            viewerProfileID: viewerProfileID,
            payoutEntriesForAccount: { DemoCanonicalDataset.payoutEntries(for: $0) },
            seedDetailCacheTrades: seedDetailCacheTrades
        )
    }

    private func applyDashboardFixtureTrades(
        samples: [Trade],
        modes: [TradingAccountID: TradingAccountMode],
        seededAccounts: [TradingAccount],
        viewerProfileID: ProfileID,
        payoutEntriesForAccount: (TradingAccountID) -> [AccountPayoutEntry],
        seedDetailCacheTrades: Bool
    ) {
        accounts = seededAccounts
            .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
        accountNames = Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.name) })
        if seedDetailCacheTrades {
            detailCache.seed(accounts: accounts, for: viewerProfileID)
        }
        var entriesByAccount: [TradingAccountID: [AccountPayoutEntry]] = [:]
        for account in seededAccounts {
            let entries = payoutEntriesForAccount(account.id)
            if !entries.isEmpty {
                entriesByAccount[account.id] = entries
            }
        }
        if loadsTraxsProPreviewSampleOnly {
            previewLedgerByAccount = entriesByAccount
        } else {
            previewLedgerByAccount = [:]
            WithdrawalsHistoryStore.shared.bindProfile(viewerProfileID)
            WithdrawalsHistoryStore.shared.applyLedgerSnapshot(entriesByAccount, profileID: viewerProfileID)
            WithdrawalsOwnerHydration.markNetworkPhasesSatisfiedForLocalData(profileID: viewerProfileID)
        }
        refreshAuthoritativePayoutTotal()
        tradeInputs = samples.map { trade in
            DashboardChartMetrics.Input(
                trade: trade,
                accountType: trade.accountID.flatMap {
                    modes[$0].map(ProfileStatisticsMetrics.accountTypeString(for:))
                }
            )
        }
        if seedDetailCacheTrades {
            detailCache.seed(trades: samples)
        }
        noteTradeHistoryApplied(
            totalTradeCount: samples.count,
            historyComplete: true
        )
        recompute()
    }

    private static func compactSize(_ amount: Decimal) -> String {
        let value = NSDecimalNumber(decimal: amount).doubleValue
        if value >= 1_000 {
            let k = value / 1_000
            if k.rounded() == k {
                return "\(NumberDisplay.integer(Int(k)))K"
            }
            return "\(NumberDisplay.decimal(k, minimumFractionDigits: 1, maximumFractionDigits: 1))K"
        }
        return DashboardViewModel.money(amount)
    }

    private func apply(
        trades list: [Trade],
        accounts: [TradingAccount],
        profileID: ProfileID,
        withdrawalHydrateForceNetwork: Bool = false
    ) {
        MainThreadWorkProbe.measure("dashboard.applyHydration", surface: "dashboard") {
            self.profileID = profileID
            self.accounts = accounts.sorted {
                $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending
            }
            accountNames = Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.name) })
            reconcileDashboardAccountFilterIfNeeded()
            clearIneligibleRemoteAccountChartState()
            let accountTypes = Dictionary(
                uniqueKeysWithValues: accounts.map {
                    ($0.id, ProfileStatisticsMetrics.accountTypeString(for: $0.mode))
                }
            )
            let accountModes = Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.mode) })
            tradeInputs = list.compactMap { trade -> DashboardChartMetrics.Input? in
                let accountMode = trade.accountID.flatMap { accountModes[$0] }
                guard DashboardAccountScopePolicy.includesTradeInDashboardStatistics(
                    trade: trade,
                    accountMode: accountMode
                ) else { return nil }
                let linked = trade.accountID.flatMap { accountTypes[$0] }
                return DashboardScopeFilterSupport.makeChartInput(
                    trade: trade,
                    linkedAccountType: linked
                )
            }
            if !accounts.isEmpty {
                scheduleOwnerWithdrawalsHydration(
                    profileID: profileID,
                    forceNetwork: withdrawalHydrateForceNetwork
                )
            } else {
                primeOwnerWithdrawalsStoreForDashboard(profileID: profileID)
            }
            refreshAuthoritativePayoutTotal()
        }
    }

    private func upsertTrade(_ trade: Trade) {
        guard hasLoaded else { return }
        guard includesTradeInDashboardScope(trade) else { return }
        SessionNetworkProbe.record(.localMutation, resource: "dashboard.trades", detail: trade.id.rawValue)
        let linkedAccount = trade.accountID.flatMap { id in accounts.first(where: { $0.id == id }) }
        let accountType = linkedAccount.map {
            ProfileStatisticsMetrics.accountTypeString(for: $0.mode)
        }
        tradeInputs.removeAll { $0.trade.id == trade.id }
        tradeInputs.insert(
            DashboardScopeFilterSupport.makeChartInput(
                trade: trade,
                linkedAccountType: accountType
            ),
            at: 0
        )
        recompute()
        recomputeTradingRulesCompliance()
    }

    private func removeTrade(id: TradeID) {
        guard hasLoaded else { return }
        SessionNetworkProbe.record(.localMutation, resource: "dashboard.trades.remove", detail: id.rawValue)
        tradeInputs.removeAll { $0.trade.id == id }
        recompute()
        recomputeTradingRulesCompliance()
    }

    func handleTradingRulesOwnerTradesChangedNotification(_ notification: Notification) {
        guard let profileID,
              let raw = notification.userInfo?["profileID"] as? String,
              raw == profileID.rawValue
        else { return }
        recomputeTradingRulesCompliance()
    }

    private func patchAccountsFromSessionStore() {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        guard let profileID else { return }
        guard let loaded = OwnerAccountMutationSync.sessionAccounts(
            profileID: profileID,
            detailCache: detailCache
        ) else {
            Task { await reloadAccountsOnly() }
            return
        }
        accounts = loaded
        accountNames = OwnerAccountMutationSync.accountNamesMap(from: loaded)
        OwnerAccountMutationSync.seedDetailCacheIfNeeded(loaded, profileID: profileID, detailCache: detailCache)
        reconcileDashboardAccountFilterIfNeeded()
        reconcileTradeInputsWithOwnerStore(profileID: profileID)
        recompute()
    }

    private func ownerAccountSource() -> [TradingAccount] {
        OwnerAccountDropdownSupport.resolvedAccounts(
            profileID: profileID,
            fallback: accounts,
            detailCache: detailCache
        )
    }

    private func reconcileDashboardAccountFilterIfNeeded() {
        let accountsForFilter = accounts.isEmpty ? ownerAccountSource() : accounts
        let sanitized = OwnerAccountMutationSync.reconciledAccountFilter(
            accountFilter,
            accounts: accountsForFilter,
            profileID: profileID
        )
        guard sanitized != accountFilter else { return }
        accountChartHydrateTask?.cancel()
        accountChartHydrateTask = nil
        aggregateChartHydrateTask?.cancel()
        aggregateChartHydrateTask = nil
        accountChartSelectionToken = DashboardAnalyticsAccountChartsCoordinator.bumpSelection()
        aggregateChartSelectionToken = DashboardAnalyticsAggregateChartsCoordinator.bumpSelection()
        resetChartOverlayFetchSettlement()
        accountFilter = sanitized
        lastAccountScopedSummary = nil
        lastAccountScopedFilter = nil
        equityChartSummary = nil
        equityChartAccountFilter = nil
        ensureEquityChartOverlayIfNeeded()
    }

    private func includesTradeInDashboardScope(_ trade: Trade) -> Bool {
        let accountMode = trade.accountID.flatMap { id in
            accounts.first(where: { $0.id == id })?.mode
        }
        return DashboardAccountScopePolicy.includesTradeInDashboardStatistics(
            trade: trade,
            accountMode: accountMode
        )
    }

    private func reloadAccountsOnly() async {
        guard let profileID else { return }
        SessionAccountsStore.shared.invalidate(profileID: profileID)
        await ensureFullOwnerAccounts(profileID: profileID, forceNetwork: true)
    }

    private func reconcileCanonicalOwnerAccountsAfterPullRefresh(
        profileID: ProfileID,
        refreshTrigger: DashboardAuthoritativeRefreshTrigger?,
        prefetchedCanonical: [TradingAccount]? = nil
    ) async {
        guard refreshTrigger == .pullRefresh else { return }
        let canonical: [TradingAccount]
        if let prefetchedCanonical {
            canonical = OwnerAccountAuthoritativeSync.sorted(prefetchedCanonical)
            OwnerAccountAuthoritativeSync.publishAuthoritativeSnapshot(
                canonical,
                profileID: profileID,
                detailCache: detailCache
            )
        } else {
            do {
                canonical = try await OwnerAccountAuthoritativeSync.fetchCanonicalOwnerAccounts(
                    profileID: profileID,
                    detailCache: detailCache,
                    repository: trades,
                    forceNetwork: true
                )
                AccountMutationStore.shared.syncAuthoritativeOwnerAccounts(canonical, viewerID: profileID)
            } catch {
                return
            }
        }
        adoptCanonicalOwnerAccountsOnDashboard(canonical)
    }

    private func adoptCanonicalOwnerAccountsOnDashboard(_ canonical: [TradingAccount]) {
        accounts = canonical
        accountNames = OwnerAccountMutationSync.accountNamesMap(from: canonical)
        let accountTypes = Dictionary(
            uniqueKeysWithValues: canonical.map {
                ($0.id, ProfileStatisticsMetrics.accountTypeString(for: $0.mode))
            }
        )
        tradeInputs = tradeInputs.compactMap { input in
            guard includesTradeInDashboardScope(input.trade) else { return nil }
            return DashboardChartMetrics.Input(
                trade: input.trade,
                accountType: input.trade.accountID.flatMap { accountTypes[$0] } ?? input.accountType
            )
        }
        reconcileDashboardAccountFilterIfNeeded()
        clearIneligibleRemoteAccountChartState()
        reconcileWithdrawalLedgerHydrationAfterAccountsChange()
        recompute()
    }

    private func reloadAfterPayout(accountID: TradingAccountID) async {
        guard let profileID else { return }
        SessionAccountsStore.shared.invalidate(profileID: profileID)
        SessionPayoutCyclesStore.shared.invalidate(accountID: accountID, profileID: profileID)
        SessionPayoutEntriesStore.shared.invalidate(profileID: profileID)
        WithdrawalsOwnerHydration.invalidateNetworkPhases(profileID: profileID)
        await ensureFullOwnerAccounts(profileID: profileID, forceNetwork: true)
        await SessionNetworkGate.shared.awaitReady()
        await WithdrawalsOwnerHydration.hydrate(
            profileID: profileID,
            accounts: accounts,
            trades: trades,
            achievements: achievements,
            forceNetwork: true,
            loadAchievementLinks: false,
            demoModeActive: ExploreModeSupport.isActive
        )
        syncPayoutCyclesFromWithdrawalsStore()
        refreshAuthoritativePayoutTotal()
        attachAccountLevelPayoutsToSummary()
        #if DEBUG
        if let snapshot = propFirmStatus {
            PayoutCycleRefreshProbe.logDashboardReload(
                accountID: accountID,
                cycles: payoutCyclesByAccount[accountID] ?? [],
                snapshot: snapshot
            )
        }
        #endif
    }

    private func ensureFullOwnerAccounts(profileID: ProfileID?, forceNetwork: Bool = false) async {
        guard let profileID else { return }
        do {
            let loaded = try await SessionAccountsStore.shared.accounts(
                for: profileID,
                detailCache: detailCache,
                repository: trades,
                forceNetwork: forceNetwork,
                requiresFullOwnerSnapshot: true
            )
            let canonical = OwnerAccountAuthoritativeSync.sorted(loaded)
            AccountMutationStore.shared.syncAuthoritativeOwnerAccounts(canonical, viewerID: profileID)
            adoptCanonicalOwnerAccountsOnDashboard(canonical)
        } catch {
            // keep existing accounts
        }
    }

    private func canCommit(profileID: ProfileID, generation: UInt64) -> Bool {
        generation == loadGeneration
            && !Task.isCancelled
            && SessionViewerGate.shared.allowsDisplay(owner: profileID.rawValue)
    }

    private func tradingAnalyticsRecomputeFingerprint() -> UInt64 {
        var hasher = Hasher()
        hasher.combine(ContentMutationStore.shared.revision)
        hasher.combine(AccountMutationStore.shared.revision)
        hasher.combine(analyticsV3Revision)
        hasher.combine(scopeMetricsSelectionToken)
        hasher.combine(accountFilter)
        hasher.combine(dateRange)
        hasher.combine(customDateInterval?.start)
        hasher.combine(customDateInterval?.end)
        hasher.combine(accountTypeFilter)
        hasher.combine(showPublicOnly)
        hasher.combine(tradeInputs.count)
        hasher.combine(payoutTotal)
        hasher.combine(WithdrawalsHistoryStore.shared.mutationRevision)
        hasher.combine(usesDashboardAnalyticsV3)
        hasher.combine(analyticsV3Bootstrap != nil)
        hasher.combine(isScopeFilteredMetricsLoading)
        return UInt64(bitPattern: Int64(hasher.finalize()))
    }

    private func psychologyRecomputeFingerprint() -> UInt64 {
        var hasher = Hasher()
        hasher.combine(ContentMutationStore.shared.revision)
        hasher.combine(SessionDailyCheckInsStore.shared.dataRevision)
        hasher.combine(TraderDailyCheckInStore.shared.todayCheckIn?.updatedAt)
        hasher.combine(tradeInputs.count)
        hasher.combine(scopeMetricsSelectionToken)
        hasher.combine(accountFilter)
        hasher.combine(dateRange)
        hasher.combine(customDateInterval?.start)
        hasher.combine(customDateInterval?.end)
        hasher.combine(accountTypeFilter)
        hasher.combine(showPublicOnly)
        hasher.combine(PreferenceComplianceEngine.fingerprint(preferenceContext))
        return UInt64(bitPattern: Int64(hasher.finalize()))
    }

    private func recompute(bypassCoalesce: Bool = false) {
        if let profileID, !SessionViewerGate.shared.allowsDisplay(owner: profileID.rawValue) {
            summary = nil
            hasLoaded = false
            phase = .idle
            isScopeFilteredMetricsLoading = false
            return
        }
        if loadsTraxsProPreviewSampleOnly {
            recomputeTraxsProPreviewSample()
            return
        }
        resolveAutomaticDateRangeIfNeeded()
        refreshAuthoritativePayoutTotal()
        let analyticsFingerprint = tradingAnalyticsRecomputeFingerprint()
        if !bypassCoalesce,
           summary != nil,
           analyticsFingerprint == lastTradingAnalyticsRecomputeFingerprint
        {
            attachAccountLevelPayoutsToSummary()
            return
        }
        lastTradingAnalyticsRecomputeFingerprint = analyticsFingerprint
        let scope = clientScopeFilter()
        let scopedTradeInputs = tradeInputsForScopeFiltering()

        if scope.needsClientScopedTradeMetrics, !ownerTradesCoverActiveAnalyticsScope() {
            isScopeFilteredMetricsLoading = true
            scheduleTradingRulesComplianceRecompute()
            if let profileID {
                kickDashboardOwnerTradesHydration(
                    profileID: profileID,
                    requireCompleteSnapshot: true
                )
            }
            return
        }

        if !scopedTradeInputs.isEmpty, scope.needsClientScopedTradeMetrics || !usesDashboardAnalyticsV3 {
            if ownerTradeInputsNeedWireRefresh(scopedTradeInputs, scope: scope),
               let profileID,
               !ownerTradesWireNetworkRefreshAttempted
            {
                ownerTradesWireNetworkRefreshAttempted = true
                isScopeFilteredMetricsLoading = true
                kickDashboardOwnerTradesHydration(profileID: profileID, forceNetwork: true)
                return
            }
            isScopeFilteredMetricsLoading = false
            applyClientTradeScopeMetrics(scope)
            scheduleTradingRulesComplianceRecompute()
            refreshDashboardReadinessProbes()
            return
        }

        if scope.needsClientScopedTradeMetrics {
            if scopedTradeInputs.isEmpty, ownerTradesCoverActiveAnalyticsScope() {
                isScopeFilteredMetricsLoading = false
                applyClientTradeScopeMetrics(scope)
                scheduleTradingRulesComplianceRecompute()
                refreshDashboardReadinessProbes()
                return
            }
            isScopeFilteredMetricsLoading = true
            scheduleTradingRulesComplianceRecompute()
            if let profileID {
                kickDashboardOwnerTradesHydration(
                    profileID: profileID,
                    requireCompleteSnapshot: true
                )
            }
            return
        }

        isScopeFilteredMetricsLoading = false

        if usesDashboardAnalyticsV3, let bootstrap = analyticsV3Bootstrap {
            recomputeFromAnalyticsV3(bootstrap: bootstrap)
            attachAccountLevelPayoutsToSummary()
            scheduleTradingRulesComplianceRecompute()
            refreshDashboardReadinessProbes()
            return
        }

        let result = DashboardChartMetrics.compute(
            from: scopedTradeInputs,
            scope: scope,
            payoutTotal: payoutTotal
        )
        summary = assigningAccountLevelPayouts(to: result)
        refreshEquityChartPresentation()
        scheduleRecomputePsychologyCoalesced()
        scheduleTradingRulesComplianceRecompute()
        refreshDashboardReadinessProbes()
    }

    /// TraxsPro Dashboard preview, always derive premium KPIs from the isolated rolling sample; never V3 / owner stores.
    private func recomputeTraxsProPreviewSample() {
        isScopeFilteredMetricsLoading = false
        refreshAuthoritativePayoutTotal()
        let scope = clientScopeFilter()
        var inputs = tradeInputsForScopeFiltering()
        if inputs.isEmpty, let profileID {
            applyTraxsProPreviewCanonicalSample(
                viewerProfileID: profileID,
                resetScope: false
            )
            inputs = tradeInputs
        }
        guard !inputs.isEmpty else {
            summary = nil
            refreshDashboardReadinessProbes()
            return
        }
        let result = DashboardChartMetrics.compute(
            from: inputs,
            scope: scope,
            payoutTotal: payoutTotal
        )
        summary = assigningAccountLevelPayouts(to: result)
        refreshEquityChartPresentation()
        scheduleRecomputePsychologyCoalesced()
        scheduleTradingRulesComplianceRecompute()
        refreshDashboardReadinessProbes()
    }

    /// Cached rows missing `mode` / `account_type` cannot satisfy Live/Funded/Eval filters (web uses row columns).
    private func ownerTradeInputsNeedWireRefresh(
        _ inputs: [DashboardChartMetrics.Input],
        scope: DashboardClientScopeFilter
    ) -> Bool {
        guard scope.accountMode != DashboardClientScopeFilter.defaultAccountMode else { return false }
        if !scope.linkedAccountModes.isEmpty { return false }
        return !inputs.contains {
            ProfileStatisticsMetrics.resolveAccountMode(
                trade: $0.trade,
                accountModes: scope.linkedAccountModes
            ) != nil
        }
    }

    /// Recorded withdrawals, scoped to the active account + date filters (ledger + prop cycles).
    private func assigningAccountLevelPayouts(
        to summary: DashboardChartMetrics.Summary
    ) -> DashboardChartMetrics.Summary {
        var next = summary
        next.payouts = payoutTotal
        next.maxDrawdown = computeEquityAlignedMaxDrawdown()
        return next
    }

    /// Peak-to-trough on trade-level balance equity (same family as hero chart); respects account + date scope.
    private func computeEquityAlignedMaxDrawdown() -> Decimal {
        let scope = clientScopeFilter()
        let period = DashboardAccountEquityChartEngine.PeriodContext(
            dateRange: scope.dateRange,
            customInterval: scope.customInterval
        )
        let lifetimeTrades: [Trade] = {
            switch accountFilter {
            case .account(let id):
                return accountScopedTrades(for: id)
            case .all, .copyTradingAll, .copyTradingGroup:
                var tradeScope = scope
                if accountFilter.isCopyTradingScoped {
                    tradeScope.dateRange = .all
                    tradeScope.customInterval = nil
                }
                return DashboardChartMetrics.filteredTrades(from: tradeInputsForScopeFiltering(), scope: tradeScope)
            }
        }()
        let ledgerEntries = ledgerEntriesForMaxDrawdown(scope: scope)
        let payoutCycles = payoutCyclesForMaxDrawdown(scope: scope)
        let samples = DashboardAccountEquityChartEngine.computeTradeLevelEquityForMaxDrawdown(
            accountFilter: accountFilter,
            accounts: accounts,
            lifetimeTrades: lifetimeTrades,
            ledgerEntries: ledgerEntries,
            payoutCycles: payoutCycles,
            period: period
        )
        guard !lifetimeTrades.isEmpty || !ledgerEntries.isEmpty || !payoutCycles.isEmpty else {
            return 0
        }
        return DashboardAccountEquityChartEngine.peakToTroughDecline(from: samples)
    }

    private func ledgerEntriesForMaxDrawdown(
        scope: DashboardClientScopeFilter
    ) -> [AccountPayoutEntry] {
        switch accountFilter {
        case .account(let id):
            return manualPayoutEntries(for: id)
        case .all:
            var seen = Set<AccountPayoutEntryID>()
            return accounts
                .filter {
                    TradingAccountCombinedAllAccountsVisibility.contributes(
                        tradeAccountID: $0.id,
                        visibilityByAccountID: scope.accountShowInDropdowns
                    )
                }
                .flatMap { account in
                    manualPayoutEntries(for: account.id).filter { seen.insert($0.id).inserted }
                }
        case .copyTradingAll, .copyTradingGroup:
            let scopedAccounts = copyFilterLinkedAccounts()
            var seen = Set<AccountPayoutEntryID>()
            return scopedAccounts.flatMap { account in
                manualPayoutEntries(for: account.id).filter { seen.insert($0.id).inserted }
            }
        }
    }

    private func payoutCyclesForMaxDrawdown(
        scope: DashboardClientScopeFilter
    ) -> [AccountPayoutCycle] {
        switch accountFilter {
        case .account(let id):
            return resolvedPayoutCycles(for: id)
        case .all:
            var seen = Set<String>()
            return accounts
                .filter {
                    TradingAccountCombinedAllAccountsVisibility.contributes(
                        tradeAccountID: $0.id,
                        visibilityByAccountID: scope.accountShowInDropdowns
                    )
                }
                .flatMap { account in
                    resolvedPayoutCycles(for: account.id).filter { seen.insert($0.id).inserted }
                }
        case .copyTradingAll, .copyTradingGroup:
            let scopedAccounts = copyFilterLinkedAccounts()
            var seen = Set<String>()
            return scopedAccounts.flatMap { account in
                resolvedPayoutCycles(for: account.id).filter { seen.insert($0.id).inserted }
            }
        }
    }

    private func copyFilterLinkedAccounts() -> [TradingAccount] {
        let groups = OwnerAccountFilterMenuSupport.copyGroups(for: profileID)
        let linked = DashboardAccountFilterCopyTradingSupport.linkedAccountIDs(from: groups)
        let scoped: Set<String> = switch accountFilter {
        case .copyTradingGroup(let groupID):
            DashboardAccountFilterCopyTradingSupport.accountIDs(forGroupID: groupID, groups: groups)
        case .copyTradingAll:
            linked
        default:
            linked
        }
        return accounts.filter { scoped.contains($0.id.rawValue) }
    }

    private func attachAccountLevelPayoutsToSummary() {
        guard let current = summary else { return }
        summary = assigningAccountLevelPayouts(to: current)
    }

    private func kickOwnerTradesHydrationIfTradeWindowEmpty() {
        guard let profileID else { return }
        guard tradeInputsForScopeFiltering().isEmpty else { return }
        kickDashboardOwnerTradesHydration(profileID: profileID)
    }

    /// Session owner-trades cache / single coalesced RPC, not a refetch per filter tap.
    private func kickDashboardOwnerTradesHydration(
        profileID: ProfileID,
        forceNetwork: Bool = false,
        requireCompleteSnapshot: Bool = false
    ) {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        promoteOwnerTradesFromSessionCache(profileID: profileID)
        if !requireCompleteSnapshot, !forceNetwork, !tradeInputsForScopeFiltering().isEmpty {
            isScopeFilteredMetricsLoading = false
            recompute()
            return
        }

        let selectionToken = scopeMetricsSelectionToken
        scopeFilterTradesHydrateTask?.cancel()
        scopeFilterTradesHydrateTask = Task { [weak self] in
            guard let self else { return }
            await self.ensureOwnerTradesForInsights(
                profileID: profileID,
                forceNetwork: forceNetwork,
                requireCompleteSnapshot: requireCompleteSnapshot,
                scopeSelectionToken: selectionToken
            )
        }
    }

    /// Web `useDashboardAnalytics`, filter owner trades client-side (V3 presets skip account type / public).
    private func applyClientTradeScopeMetrics(_ scope: DashboardClientScopeFilter) {
        let inputs = tradeInputsForScopeFiltering()
        let scoped = DashboardChartMetrics.compute(
            from: inputs,
            scope: scope,
            payoutTotal: payoutTotal
        )
        summary = assigningAccountLevelPayouts(to: scoped)
        effectiveEquityChartRange = scope.dateRange
        equityChartSummary = summary
        equityChartAccountFilter = accountFilter
        recomputePsychology()
    }

    private func chartOverlayForFilter() -> [String: AnalyticsDashboardChartsPresetV1]? {
        guard selectedChartOverlayLoaded else { return nil }
        return rawChartOverlayForFilter()
    }

    private func rawChartOverlayForFilter() -> [String: AnalyticsDashboardChartsPresetV1]? {
        switch accountFilter {
        case .all:
            return DashboardAnalyticsAggregateChartsStore.shared.charts(revision: analyticsV3Revision)
        case .account(let id):
            return DashboardAnalyticsAccountChartsStore.shared.charts(
                accountID: id,
                revision: analyticsV3Revision
            )
        case .copyTradingAll, .copyTradingGroup:
            return nil
        }
    }

    private func currentChartOverlaySelectionKey() -> String {
        let accountScope = DashboardAccountFilterCopyTradingSupport.persistenceKey(for: accountFilter)
        return "\(analyticsV3Revision)|\(accountScope)"
    }

    private func resetChartOverlayFetchSettlement() {
        chartOverlayFetchSettledSelectionKey = nil
    }

    private func assignAnalyticsV3Revision(_ revision: Int64) {
        if analyticsV3Revision != revision {
            resetChartOverlayFetchSettlement()
        }
        analyticsV3Revision = revision
    }

    private func markChartOverlayFetchSettledForCurrentSelection() {
        chartOverlayFetchSettledSelectionKey = currentChartOverlaySelectionKey()
        refreshDashboardReadinessProbes()
    }

    private func needsEquityChartOverlayFetch(ignoreSettlement: Bool = false) -> Bool {
        guard usesDashboardAnalyticsV3, analyticsV3Bootstrap != nil else { return false }
        if !ignoreSettlement,
           chartOverlayFetchSettledSelectionKey == currentChartOverlaySelectionKey(),
           selectedAccountChartsAvailability != .failed
        {
            return false
        }
        switch selectedAccountChartsAvailability {
        case .notRequested:
            return true
        case .failedNonRetryable:
            return false
        case .failed:
            return true
        case .loading:
            return true
        case .loaded:
            guard let overlay = rawChartOverlayForFilter() else { return true }
            return !DashboardAnalyticsChartsSupport.chartsReadyForPresentation(overlay)
        }
    }

    private func reconcileStaleChartLoadingStateIfNeeded() {
        guard case .loading = selectedAccountChartsAvailability else { return }
        guard accountChartHydrateTask == nil, aggregateChartHydrateTask == nil else { return }
        resetChartOverlayFetchSettlement()
        switch accountFilter {
        case .all:
            DashboardAnalyticsAggregateChartsStore.shared.dropCharts(revision: analyticsV3Revision)
        case .account(let id):
            DashboardAnalyticsAccountChartsStore.shared.markNotRequested(
                accountID: id,
                revision: analyticsV3Revision
            )
        case .copyTradingAll, .copyTradingGroup:
            break
        }
    }

    private func dropSelectedChartOverlayCacheIfStale() {
        guard let overlay = rawChartOverlayForFilter() else { return }
        guard !DashboardAnalyticsChartsSupport.chartsReadyForPresentation(overlay) else { return }
        resetChartOverlayFetchSettlement()
        switch accountFilter {
        case .all:
            DashboardAnalyticsAggregateChartsStore.shared.dropCharts(revision: analyticsV3Revision)
        case .account(let id):
            DashboardAnalyticsAccountChartsStore.shared.dropCharts(
                accountID: id,
                revision: analyticsV3Revision
            )
        case .copyTradingAll, .copyTradingGroup:
            break
        }
    }

    /// Chart overlay settlement only — no full-store invalidation when accounts visibility changes.
    private func invalidateChartOverlaySettlementAfterAccountVisibilityChange() {
        guard usesDashboardAnalyticsV3 else { return }
        resetChartOverlayFetchSettlement()
        dropSelectedChartOverlayCacheIfStale()
        ensureEquityChartOverlayIfNeeded()
    }

    private func scheduleChartHydrationWithRetryIfNeeded() {
        guard needsEquityChartOverlayFetch() else { return }
        if equityCurveScopeMetricsAuthoritative, scopeTradeCountBelowEquityCurveMinimum {
            return
        }
        if case .loading = selectedAccountChartsAvailability { return }
        scheduleChartHydration()
        guard !equityChartOverlayRetryScheduled else { return }
        let revision = analyticsV3Revision
        let filter = accountFilter
        equityChartOverlayRetryScheduled = true
        Task { [weak self] in
            try? await Task.sleep(nanoseconds: 2_500_000_000)
            guard let self else { return }
            self.equityChartOverlayRetryScheduled = false
            guard self.analyticsV3Revision == revision, self.accountFilter == filter else { return }
            guard self.usesDashboardAnalyticsV3, self.analyticsV3Bootstrap != nil else { return }
            guard self.needsEquityChartOverlayFetch(ignoreSettlement: true) else { return }
            self.resetChartOverlayFetchSettlement()
            self.scheduleChartHydration()
        }
    }

    private func scheduleChartHydration() {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        guard isHomeTabActive else {
            if needsEquityChartOverlayFetch(ignoreSettlement: true) {
                pendingChartOverlayRefreshAfterInactive = true
            }
            return
        }
        if case .loading = selectedAccountChartsAvailability { return }
        scheduleAccountChartHydration()
        scheduleAggregateChartHydration()
    }

    private func scheduleAccountChartHydration() {
        guard case .account = accountFilter else { return }
        if case .loading = selectedAccountChartsAvailability { return }
        accountChartHydrateTask?.cancel()
        let token = accountChartSelectionToken
        accountChartHydrateTask = Task(priority: .userInitiated) { [weak self] in
            await self?.hydrateAccountChartsIfNeeded(selectionToken: token)
        }
    }

    private func scheduleAggregateChartHydration() {
        guard accountFilter == .all else { return }
        if case .loading = selectedAccountChartsAvailability { return }
        aggregateChartHydrateTask?.cancel()
        let token = aggregateChartSelectionToken
        aggregateChartHydrateTask = Task(priority: .userInitiated) { [weak self] in
            await self?.hydrateAggregateChartsIfNeeded(selectionToken: token)
        }
    }

    private func hydrateAccountChartsIfNeeded(selectionToken: UInt64) async {
        guard usesDashboardAnalyticsV3, let rpc, let profileID, case .account(let id) = accountFilter else {
            return
        }
        guard selectionToken == accountChartSelectionToken else { return }

        guard DashboardAnalyticsRemoteAccountPolicy.shouldFetchAccountChartsRemotely(
            accountID: id,
            profileID: profileID
        ) else {
            let store = DashboardAnalyticsAccountChartsStore.shared
            if JournalSampleDataPolicy.usesCanonicalJournalData(for: profileID) {
                store.markNotRequested(accountID: id, revision: analyticsV3Revision)
            } else {
                store.markFailed(
                    accountID: id,
                    revision: analyticsV3Revision,
                    nonRetryable: true
                )
            }
            if shouldMarkChartOverlayFetchSettled(forAccountID: id) {
                markChartOverlayFetchSettledForCurrentSelection()
            }
            return
        }

        if await trySeedAccountChartsFromGRDB(
            accountID: id,
            profileID: profileID,
            selectionToken: selectionToken
        ) {
            recompute()
            return
        }

        guard DashboardPremiumChartsRemotePolicy.mayFetchPremiumChartsRemotely(profileID: profileID) else {
            DashboardAnalyticsAccountChartsStore.shared.markFailed(
                accountID: id,
                revision: analyticsV3Revision,
                nonRetryable: true
            )
            if shouldMarkChartOverlayFetchSettled(forAccountID: id) {
                markChartOverlayFetchSettledForCurrentSelection()
            }
            return
        }

        let applied = await DashboardAnalyticsAccountChartsCoordinator.loadIfNeeded(
            selectedAccountID: id,
            selectionToken: selectionToken,
            revision: analyticsV3Revision,
            viewerID: profileID,
            rpc: rpc
        )
        defer {
            if selectionToken == accountChartSelectionToken,
               case .account(let current) = accountFilter,
               current == id,
               shouldMarkChartOverlayFetchSettled(forAccountID: id)
            {
                markChartOverlayFetchSettledForCurrentSelection()
            }
        }
        guard applied else {
            if selectionToken == accountChartSelectionToken,
               case .account(let current) = accountFilter,
               current == id,
               DashboardAnalyticsAccountChartsStore.shared.availability(
                accountID: id,
                revision: analyticsV3Revision
               ) == .failed
            {
                scheduleChartHydrationWithRetryIfNeeded()
            }
            return
        }
        guard selectionToken == accountChartSelectionToken else { return }
        guard case .account(let current) = accountFilter, current == id else { return }
        markChartOverlayFetchSettledIfHydrationComplete(
            selectionToken: selectionToken,
            aggregateSelectionToken: nil,
            accountID: id
        )
        recompute()
    }

    private func hydrateAggregateChartsIfNeeded(selectionToken: UInt64) async {
        guard usesDashboardAnalyticsV3, let rpc, let profileID, accountFilter == .all else {
            return
        }
        guard selectionToken == aggregateChartSelectionToken else { return }

        if await trySeedAggregateChartsFromGRDB(
            profileID: profileID,
            selectionToken: selectionToken
        ) {
            recompute()
            return
        }

        guard DashboardPremiumChartsRemotePolicy.mayFetchPremiumChartsRemotely(profileID: profileID) else {
            DashboardAnalyticsAggregateChartsStore.shared.markFailed(
                revision: analyticsV3Revision,
                nonRetryable: true
            )
            if shouldMarkChartOverlayFetchSettled(forAccountID: nil) {
                markChartOverlayFetchSettledForCurrentSelection()
            }
            return
        }

        let applied = await DashboardAnalyticsAggregateChartsCoordinator.loadIfNeeded(
            selectionToken: selectionToken,
            revision: analyticsV3Revision,
            viewerID: profileID,
            rpc: rpc
        )
        defer {
            if selectionToken == aggregateChartSelectionToken,
               accountFilter == .all,
               shouldMarkChartOverlayFetchSettled(forAccountID: nil)
            {
                markChartOverlayFetchSettledForCurrentSelection()
            }
        }
        guard applied else {
            if selectionToken == aggregateChartSelectionToken,
               accountFilter == .all,
               DashboardAnalyticsAggregateChartsStore.shared.availability(revision: analyticsV3Revision) == .failed
            {
                scheduleChartHydrationWithRetryIfNeeded()
            }
            return
        }
        guard selectionToken == aggregateChartSelectionToken else { return }
        guard accountFilter == .all else { return }
        markChartOverlayFetchSettledIfHydrationComplete(
            selectionToken: nil,
            aggregateSelectionToken: selectionToken,
            accountID: nil
        )
        recompute()
    }

    private func markChartOverlayFetchSettledIfHydrationComplete(
        selectionToken: UInt64?,
        aggregateSelectionToken: UInt64?,
        accountID: TradingAccountID?
    ) {
        if let aggregateSelectionToken,
           aggregateSelectionToken == aggregateChartSelectionToken,
           accountFilter == .all,
           shouldMarkChartOverlayFetchSettled(forAccountID: nil)
        {
            markChartOverlayFetchSettledForCurrentSelection()
            return
        }
        if let selectionToken,
           let accountID,
           selectionToken == accountChartSelectionToken,
           case .account(let current) = accountFilter,
           current == accountID,
           shouldMarkChartOverlayFetchSettled(forAccountID: accountID)
        {
            markChartOverlayFetchSettledForCurrentSelection()
        }
    }

    /// V3 may omit per-account preset rows (e.g. zero-trade accounts). Keep dashboard chrome stable via client scope metrics.
    private func applyClientFallbackSummaryForMissingV3Metrics() {
        let scope = clientScopeFilter()
        let inputs = tradeInputsForScopeFiltering()
        let computed = DashboardChartMetrics.compute(
            from: inputs,
            scope: scope,
            payoutTotal: payoutTotal
        )
        let next = assigningAccountLevelPayouts(to: computed)
        summary = next
        if case .account = accountFilter {
            lastAccountScopedSummary = next
            lastAccountScopedFilter = accountFilter
        } else {
            lastAccountScopedSummary = nil
            lastAccountScopedFilter = nil
        }
    }

    private func recomputeFromAnalyticsV3(bootstrap: AnalyticsDashboardBootstrapV3) {
        defer { overlayClientRrJournalMetrics() }
        let resolution = DashboardAnalyticsMapper.resolve(
            in: bootstrap,
            accountFilter: accountFilter,
            dateRange: dateRange,
            accountCharts: chartOverlayForFilter()
        )
        lastV3MetricsLookup = resolution

        switch resolution {
        case .aggregate(let bundle):
            lastAccountScopedSummary = nil
            lastAccountScopedFilter = nil
            summary = assigningAccountLevelPayouts(
                to: DashboardAnalyticsMapper.summary(from: bundle, payoutTotal: payoutTotal)
            )
        case .account(let bundle, _):
            let next = assigningAccountLevelPayouts(
                to: DashboardAnalyticsMapper.summary(from: bundle, payoutTotal: payoutTotal)
            )
            summary = next
            lastAccountScopedSummary = next
            lastAccountScopedFilter = accountFilter
        case .accountMetricsMissing:
            applyClientFallbackSummaryForMissingV3Metrics()
        }

        refreshEquityChartPresentation(bootstrap: bootstrap)
        ensureEquityChartOverlayIfNeeded()

        let chartsOverlay = chartOverlayForFilter()
        #if DEBUG
        if let summary {
            let bundleForProbe = DashboardAnalyticsMapper.bundle(
                in: bootstrap,
                accountFilter: accountFilter,
                dateRange: dateRange,
                accountCharts: chartsOverlay
            )
            DashboardVisualExpansionDebug.logPipeline(
                path: usesDashboardAnalyticsGRDB ? "v3+grdb" : "v3",
                v3: usesDashboardAnalyticsV3,
                grdb: usesDashboardAnalyticsGRDB,
                chartOverlayLoaded: selectedChartOverlayLoaded,
                revision: analyticsV3Revision,
                preset: DashboardAnalyticsMapper.presetKey(for: dateRange),
                distributions: bundleForProbe?.distributions,
                summary: summary
            )
        }
        #endif

        guard DashboardAnalyticsMapper.bundle(
            in: bootstrap,
            accountFilter: accountFilter,
            dateRange: dateRange,
            accountCharts: chartsOverlay
        ) != nil else {
            scheduleRecomputePsychologyCoalesced()
            return
        }
        let equityCount = selectedChartOverlayLoaded
            ? (DashboardAnalyticsMapper.bundle(
                in: bootstrap,
                accountFilter: accountFilter,
                dateRange: effectiveEquityChartRange,
                accountCharts: chartOverlayForFilter()
            )?.equity.points.count ?? 0)
            : 0
        DashboardAnalyticsV3Probe.log(
            source: "local",
            reason: "recompute",
            range: DashboardAnalyticsMapper.presetKey(for: dateRange),
            account: accountFilterTitle,
            mode: "all_non_backtest",
            revision: analyticsV3Revision,
            payloadBytes: nil,
            summaryCount: bootstrap.data.aggregatePresets.count,
            dailyRows: 0,
            equityPoints: equityCount,
            elapsedMs: nil
        )
        #if DEBUG
        if case .account = accountFilter {
            print(
                "[DashboardV3] chartsAvailability=\(selectedAccountChartsAvailability) " +
                    "equityAuthoritative=\(selectedAccountChartsLoaded)"
            )
        }
        #endif
        #if DEBUG
        runV3ParityAgainstLegacyDiskCacheIfPresent(bootstrap: bootstrap)
        #endif
        scheduleRecomputePsychologyCoalesced()
    }

    /// V3 SQL aggregates targeted `rr`; journal overlay uses filtered owner trades (web parity).
    private func overlayClientRrJournalMetrics() {
        guard var current = summary else { return }
        let scope = clientScopeFilter()
        let inputs = tradeInputsForScopeFiltering()
        guard !inputs.isEmpty else {
            current.averageRR = nil
            current.averageMaxRrReached = nil
            summary = current
            return
        }
        let clientMetrics = DashboardChartMetrics.compute(
            from: inputs,
            scope: scope,
            payoutTotal: nil
        )
        current.averageRR = clientMetrics.averageRR
        current.averageMaxRrReached = clientMetrics.averageMaxRrReached
        current.rrTargetAnalysis = clientMetrics.rrTargetAnalysis
        current.symbolPerformance = clientMetrics.symbolPerformance
        current.longShortComparison = clientMetrics.longShortComparison
        let histogramEmpty = current.holdTimeHistogram.isEmpty
            || current.holdTimeHistogram.allSatisfy { $0.count == 0 }
        if histogramEmpty,
           clientMetrics.holdTimeHistogram.contains(where: { $0.count > 0 })
        {
            current.holdTimeHistogram = clientMetrics.holdTimeHistogram
        } else if !clientMetrics.holdTimeHistogram.isEmpty {
            let pnlByLabel = Dictionary(
                uniqueKeysWithValues: clientMetrics.holdTimeHistogram.map { ($0.label, $0.totalNetPnL) }
            )
            current.holdTimeHistogram = current.holdTimeHistogram.map { bucket in
                var copy = bucket
                if let total = pnlByLabel[bucket.label] {
                    copy.totalNetPnL = total
                }
                return copy
            }
        }
        if current.holdTime.isEmpty, !clientMetrics.holdTime.isEmpty {
            current.holdTime = clientMetrics.holdTime
        }
        if current.holdExtremes.isEmpty, !clientMetrics.holdExtremes.isEmpty {
            current.holdExtremes = clientMetrics.holdExtremes
        }
        overlayClientSessionAndWeekdayMetrics(into: &current, clientMetrics: clientMetrics)
        summary = current
    }

    /// Sessions / weekdays live in premium chart distributions; mirror web `useDashboardAnalytics` when overlay is absent.
    private func overlayClientSessionAndWeekdayMetrics(
        into summary: inout DashboardChartMetrics.Summary,
        clientMetrics: DashboardChartMetrics.Summary
    ) {
        guard !selectedChartOverlayLoaded else { return }
        guard !isScopeFilteredMetricsLoading else { return }
        summary.sessions = clientMetrics.sessions
        summary.sessionPerformance = clientMetrics.sessionPerformance
        summary.weekdays = clientMetrics.weekdays
        summary.weekdayHeatmap = clientMetrics.weekdayHeatmap
    }

    #if DEBUG
    private func runV3ParityAgainstLegacyDiskCacheIfPresent(bootstrap: AnalyticsDashboardBootstrapV3) {
        guard let profileID else { return }
        guard let cached = BackendV2BootstrapDiskCache.loadDashboard(viewerID: profileID.rawValue) else {
            return
        }
        guard let v3Summary = summary else { return }
        let accounts = DashboardBootstrapApplier.mappedAccounts(from: cached.bootstrap, ownerID: profileID)
        var inputs: [DashboardChartMetrics.Input] = []
        for row in cached.bootstrap.data.trade_window {
            let dto = row.asTradeDTO(ownerID: profileID.rawValue)
            if let trade = try? TradeMapper.mapToDomain(dto) {
                let accountType = accounts.first(where: { $0.id == trade.accountID })?.mode.rawValue
                inputs.append(DashboardChartMetrics.Input(trade: trade, accountType: accountType))
            }
        }
        let legacy = DashboardChartMetrics.compute(
            from: inputs,
            accountFilter: accountFilter,
            dateRange: dateRange,
            payoutTotal: payoutTotal
        )
        _ = DashboardAnalyticsV3Parity.compare(
            legacy: legacy,
            v3: v3Summary,
            preset: dateRange,
            account: accountFilter,
            historyComplete: cached.bootstrap.data.trade_window_meta.history_complete,
            v3Lookup: lastV3MetricsLookup,
            chartsAvailability: selectedAccountChartsAvailability
        )
        _ = bootstrap
    }
    #endif

    @discardableResult
    private func loadDashboardAnalyticsV3(
        profileID: ProfileID,
        rpc: any RPCClient,
        forceNetwork: Bool,
        generation: UInt64,
        refreshTrigger: DashboardAuthoritativeRefreshTrigger? = nil
    ) async throws -> Bool {
        if !forceNetwork, await tryPaintFromAnalyticsV3DiskCache(profileID: profileID, generation: generation) {
            return true
        }

        if summary == nil {
            DashboardAnalyticsGRDBProbe.logFallback(reason: "cold_miss_visible_network")
        }

        let loadResult = try await DashboardAnalyticsV3Loader.load(
            viewerID: profileID,
            rpc: rpc,
            forceNetwork: forceNetwork
        )
        guard canCommit(profileID: profileID, generation: generation) else { return true }

        let applied = try DashboardAnalyticsV3Applier.apply(
            loadResult.bootstrap,
            expectedViewerID: profileID.rawValue,
            detailCache: detailCache
        )
        analyticsV3Bootstrap = applied.bootstrap
        assignAnalyticsV3Revision(applied.revision)
        apply(
            trades: [],
            accounts: applied.accounts,
            profileID: profileID,
            withdrawalHydrateForceNetwork: forceNetwork
        )
        await reconcileCanonicalOwnerAccountsAfterPullRefresh(
            profileID: profileID,
            refreshTrigger: refreshTrigger
        )
        promoteOwnerTradesFromSessionCache(profileID: profileID)
        applyV3BootstrapPayoutTotal(applied.payoutTotal)
        noteTradeHistoryApplied(
            totalTradeCount: applied.bootstrap.data.aggregatePresets["all"]?.metrics.trade_count,
            historyComplete: true
        )
            hasLoaded = true
            recompute()
            kickDashboardOwnerTradesHydration(profileID: profileID)
            phase = .loaded
        DashboardAnalyticsGRDBProbe.logRender(
            source: "network",
            revision: analyticsV3Revision,
            scope: accountFilterTitle,
            preset: DashboardAnalyticsMapper.presetKey(for: dateRange),
            elapsedMs: 0
        )
        #if DEBUG
        ColdLaunchSummaryProbe.markDashboardFirstRender(source: loadResult.source)
        #endif
        DashboardLoadProbe.markFirstUsefulRender()
        AuthenticatedLaunchPhasing.markCriticalVisibleSurfaceReady(tab: .home)
        if applied.payoutTotal != nil {
            DashboardLoadProbe.markFullHydration()
        }
        scheduleDashboardPsychologyCheckInsHydration(
            profileID: profileID,
            forceNetwork: forceNetwork
        )
        secondaryTask?.cancel()
        secondaryTask = Task { [weak self] in
            await AuthenticatedLaunchPhasing.waitUntilDeferredStartupNetworkingAllowed()
            await self?.runSecondaryHydration(
                profileID: profileID,
                forceNetwork: forceNetwork
            )
            if applied.payoutTotal == nil {
                DashboardLoadProbe.markFullHydration()
            }
        }
        await startRealtime(profileID: profileID)
        return true
    }

    @discardableResult
    private func tryPaintFromAnalyticsV3DiskCache(profileID: ProfileID, generation: UInt64) async -> Bool {
        if await tryPaintFromGRDBCache(profileID: profileID, generation: generation) {
            return true
        }
        guard let cached = DashboardAnalyticsDiskCache.load(viewerID: profileID) else { return false }
        guard canCommit(profileID: profileID, generation: generation) else { return false }
        do {
            let applied = try DashboardAnalyticsV3Applier.apply(
                cached.payload,
                expectedViewerID: profileID.rawValue,
                detailCache: detailCache
            )
            guard canCommit(profileID: profileID, generation: generation) else { return false }
            analyticsV3Bootstrap = applied.bootstrap
            assignAnalyticsV3Revision(applied.revision)
            apply(trades: [], accounts: applied.accounts, profileID: profileID)
            promoteOwnerTradesFromSessionCache(profileID: profileID)
            applyV3BootstrapPayoutTotal(applied.payoutTotal)
            noteTradeHistoryApplied(
                totalTradeCount: applied.bootstrap.data.aggregatePresets["all"]?.metrics.trade_count,
                historyComplete: true
            )
            hasLoaded = true
            recompute()
            kickDashboardOwnerTradesHydration(profileID: profileID)
            phase = .loaded
            DashboardAnalyticsGRDBProbe.logRender(
                source: "json",
                revision: analyticsV3Revision,
                scope: accountFilterTitle,
                preset: DashboardAnalyticsMapper.presetKey(for: dateRange),
                elapsedMs: 0
            )
            #if DEBUG
            let breakdown = DashboardAnalyticsV3PayloadProbe.measure(applied.bootstrap)
            DashboardAnalyticsV3PayloadProbe.log(breakdown)
            DashboardAnalyticsV3Probe.log(
                source: "disk",
                reason: "prime",
                range: DashboardAnalyticsMapper.presetKey(for: dateRange),
                account: accountFilterTitle,
                mode: "all_non_backtest",
                revision: analyticsV3Revision,
                payloadBytes: breakdown.totalBytes,
                summaryCount: applied.bootstrap.data.aggregatePresets.count,
                dailyRows: 0,
                equityPoints: nil,
                elapsedMs: nil
            )
            #else
            DashboardAnalyticsV3Probe.log(
                source: "disk",
                reason: "prime",
                range: DashboardAnalyticsMapper.presetKey(for: dateRange),
                account: accountFilterTitle,
                mode: "all_non_backtest",
                revision: analyticsV3Revision,
                payloadBytes: nil,
                summaryCount: applied.bootstrap.data.aggregatePresets.count,
                dailyRows: 0,
                equityPoints: nil,
                elapsedMs: nil
            )
            #endif
            #if DEBUG
            ColdLaunchSummaryProbe.markDashboardFirstRender(source: "disk")
            #endif
            DashboardLoadProbe.markFirstUsefulRender()
            if applied.payoutTotal != nil {
                DashboardLoadProbe.markFullHydration()
            }
            AuthenticatedLaunchPhasing.markCriticalVisibleSurfaceReady(tab: .home)
            #if DEBUG
            AnalyticsShadowReadCoordinator.scheduleColdStartProbeIfNeeded(viewerID: profileID)
            #endif
            scheduleDashboardPsychologyCheckInsHydration(
                profileID: profileID,
                forceNetwork: false
            )
            secondaryTask?.cancel()
            secondaryTask = Task { [weak self] in
                await AuthenticatedLaunchPhasing.waitUntilDeferredStartupNetworkingAllowed()
                await self?.runSecondaryHydration(
                    profileID: profileID,
                    forceNetwork: false
                )
            }
            await SessionNetworkGate.shared.awaitReady()
            if usesDashboardAnalyticsGRDB {
                scheduleDashboardGRDBBackgroundReconcile(profileID: profileID, generation: generation)
            } else if cached.revision != applied.revision {
                scheduleAnalyticsV3AuthoritativeRefresh(generation: generation)
            }
            if case .account(let id) = accountFilter {
                if await trySeedAccountChartsFromGRDB(
                    accountID: id,
                    profileID: profileID,
                    selectionToken: accountChartSelectionToken
                ) {
                    recompute()
                }
            } else if accountFilter == .all {
                if await trySeedAggregateChartsFromGRDB(
                    profileID: profileID,
                    selectionToken: aggregateChartSelectionToken
                ) {
                    recompute()
                }
            }
            await startRealtime(profileID: profileID)
            return true
        } catch {
            DashboardAnalyticsGRDBProbe.logFallback(reason: "decode_error")
            return false
        }
    }

    private func scheduleAnalyticsV3AuthoritativeRefresh(generation: UInt64) {
        let request = DashboardHomeSurfaceGate.DeferredViewModelRefresh(
            generation: generation,
            forceNetwork: true,
            isAuthoritativeFollowUp: true,
            refreshTrigger: .staleAuthoritative
        )
        guard DashboardHomeSurfaceGate.isHomeTabActive else {
            DashboardHomeSurfaceGate.enqueueViewModelRefresh(request)
            return
        }
        launchDeferredViewModelRefresh(request)
    }

    private func scheduleAnalyticsV3RefreshAfterMutation() {
        dashboardGRDBBackgroundReconcileScheduled = false
        resetChartOverlayFetchSettlement()
        DashboardAnalyticsAccountChartsStore.shared.invalidate()
        DashboardAnalyticsAggregateChartsStore.shared.invalidate()
        loadTask?.cancel()
        secondaryTask?.cancel()
        loadGeneration &+= 1
        let generation = loadGeneration
        let request = DashboardHomeSurfaceGate.DeferredViewModelRefresh(
            generation: generation,
            forceNetwork: true,
            isAuthoritativeFollowUp: false,
            refreshTrigger: .journalMutation
        )
        guard DashboardHomeSurfaceGate.isHomeTabActive else {
            DashboardHomeSurfaceGate.enqueueViewModelRefresh(request)
            return
        }
        Task { [weak self] in
            await self?.performLoad(
                forceNetwork: request.forceNetwork,
                generation: request.generation,
                isAuthoritativeFollowUp: request.isAuthoritativeFollowUp,
                refreshTrigger: request.refreshTrigger
            )
        }
    }

    /// Aligns ``dateRange`` (dropdown + V3 preset) with automatic widen/fallback when the user has not overridden the preset.
    private func resolveAutomaticDateRangeIfNeeded() {
        let scope = clientScopeFilter()
        if customDateInterval != nil || scope.needsClientScopedTradeMetrics {
            effectiveEquityChartRange = dateRange
            return
        }
        guard !hasUserSelectedDateRangeForCurrentFilter else {
            effectiveEquityChartRange = dateRange
            return
        }

        let scopedInputs = tradeInputsForScopeFiltering()
        if scopedInputs.isEmpty, analyticsV3Bootstrap == nil, !initialTradeHistoryReady {
            if authoritativeTotalTradeCount == 0 {
                pendingAutomaticDateRangeResolution = false
            }
            return
        }

        let resolved = DashboardDateRangeFallback.initialEffectiveRange(
            accountFilter: accountFilter,
            tradeInputs: scopedInputs,
            analyticsBootstrap: analyticsV3Bootstrap
        )
        pendingAutomaticDateRangeResolution = false
        if dateRange != resolved {
            dateRange = resolved
        }
        effectiveEquityChartRange = dateRange
    }

    private func hasCachedChartOverlayReadyForCurrentSelection() -> Bool {
        guard usesDashboardAnalyticsV3 else { return false }
        guard let overlay = rawChartOverlayForFilter(),
              DashboardAnalyticsChartsSupport.chartsReadyForPresentation(overlay)
        else { return false }
        return true
    }

    private func resolvedEquityHeroChartPoints() -> [ProfileStatisticsMetrics.EquityPoint]? {
        guard equityChartAccountFilter == accountFilter else { return nil }
        if let chartSummary = equityChartSummary {
            let points = DashboardEquityHeroPresentation.chartPoints(
                chartSummary.equityData,
                propStartingBalance: equityHeroAccountStartingBalance
            )
            if !points.isEmpty { return points }
        }
        if usesDashboardAnalyticsV3,
           let bootstrap = analyticsV3Bootstrap,
           let overlay = rawChartOverlayForFilter(),
           DashboardAnalyticsChartsSupport.chartsReadyForPresentation(overlay),
           let bundle = DashboardAnalyticsMapper.bundle(
               in: bootstrap,
               accountFilter: accountFilter,
               dateRange: effectiveEquityChartRange,
               accountCharts: overlay
           )
        {
            let chartSummary = DashboardAnalyticsMapper.summary(from: bundle, payoutTotal: payoutTotal)
            let points = DashboardEquityHeroPresentation.chartPoints(
                chartSummary.equityData,
                propStartingBalance: equityHeroAccountStartingBalance
            )
            if !points.isEmpty { return points }
        }
        if usesDashboardAnalyticsV3,
           !selectedChartOverlayLoaded || selectedAccountChartsAvailability.isTerminalFailure
        {
            return localTradeHistoryEquityHeroChartPoints()
        }
        return nil
    }

    /// Client-built equity series when V3 chart overlay is missing or failed, preserves trade-history curve.
    private func localTradeHistoryEquityHeroChartPoints() -> [ProfileStatisticsMetrics.EquityPoint]? {
        guard !tradeInputs.isEmpty else { return nil }
        let chartSummary = DashboardChartMetrics.compute(
            from: tradeInputs,
            accountFilter: accountFilter,
            dateRange: effectiveEquityChartRange,
            payoutTotal: payoutTotal
        )
        let points = DashboardEquityHeroPresentation.chartPoints(
            chartSummary.equityData,
            propStartingBalance: equityHeroAccountStartingBalance
        )
        guard points.count >= DashboardEquityChartRangeResolver.minimumTradeCountForEquityCurve else { return nil }
        return points
    }

    private func shouldMarkChartOverlayFetchSettled(forAccountID accountID: TradingAccountID?) -> Bool {
        if let accountID {
            guard case .account(let current) = accountFilter, current == accountID else { return false }
            guard accountChartSelectionToken == DashboardAnalyticsAccountChartsCoordinator.currentSelectionToken()
            else { return false }
            switch DashboardAnalyticsAccountChartsStore.shared.availability(
                accountID: accountID,
                revision: analyticsV3Revision
            ) {
            case .loaded:
                return selectedChartOverlayLoaded
            case .failed, .failedNonRetryable:
                return true
            case .loading, .notRequested:
                return false
            }
        }
        guard accountFilter == .all else { return false }
        guard aggregateChartSelectionToken == DashboardAnalyticsAggregateChartsCoordinator.currentSelectionToken()
        else { return false }
        switch DashboardAnalyticsAggregateChartsStore.shared.availability(revision: analyticsV3Revision) {
        case .loaded:
            return selectedChartOverlayLoaded
        case .failed, .failedNonRetryable:
            return true
        case .loading, .notRequested:
            return false
        }
    }

    private func refreshEquityChartPresentation(bootstrap: AnalyticsDashboardBootstrapV3? = nil) {
        let scope = clientScopeFilter()
        if scope.needsClientScopedTradeMetrics {
            effectiveEquityChartRange = scope.dateRange
            if let summary {
                equityChartSummary = summary
                equityChartAccountFilter = accountFilter
            }
            return
        }
        let charts = chartOverlayForFilter()
        let honorUserSelectedRange = hasUserSelectedDateRangeForCurrentFilter
        let allowAutomaticWiden = !honorUserSelectedRange
        if let bootstrap {
            if honorUserSelectedRange {
                effectiveEquityChartRange = DashboardEquityChartRangeResolver.effectiveRange(
                    requested: dateRange,
                    analyticsBootstrap: bootstrap,
                    accountFilter: accountFilter,
                    accountCharts: charts,
                    allowAutomaticWiden: false
                )
            } else {
                effectiveEquityChartRange = dateRange
            }
            if let bundle = DashboardAnalyticsMapper.bundle(
                in: bootstrap,
                accountFilter: accountFilter,
                dateRange: effectiveEquityChartRange,
                accountCharts: charts
            ) {
                var chartSummary = DashboardAnalyticsMapper.summary(from: bundle, payoutTotal: payoutTotal)
                if honorUserSelectedRange {
                    chartSummary = DashboardEquityChartSeries.carryForwardFlatIfNeeded(
                        summary: chartSummary,
                        presetBundle: bundle,
                        analyticsBootstrap: bootstrap,
                        accountFilter: accountFilter,
                        accountCharts: charts
                    )
                }
                equityChartSummary = chartSummary
            } else {
                equityChartSummary = nil
            }
            if allowAutomaticWiden,
               equityChartSummary?.equityData.isEmpty != false,
               effectiveEquityChartRange != dateRange,
               let fallbackBundle = DashboardAnalyticsMapper.bundle(
                   in: bootstrap,
                   accountFilter: accountFilter,
                   dateRange: dateRange,
                   accountCharts: charts
               )
            {
                let fallback = DashboardAnalyticsMapper.summary(from: fallbackBundle, payoutTotal: payoutTotal)
                if !fallback.equityData.isEmpty {
                    equityChartSummary = fallback
                }
            }
            equityChartAccountFilter = accountFilter
            return
        }

        if honorUserSelectedRange {
            effectiveEquityChartRange = DashboardEquityChartRangeResolver.effectiveRange(
                requested: dateRange,
                tradeInputs: tradeInputs,
                accountFilter: accountFilter,
                allowAutomaticWiden: false
            )
        } else {
            effectiveEquityChartRange = dateRange
        }
        var chartSummary = DashboardChartMetrics.compute(
            from: tradeInputs,
            accountFilter: accountFilter,
            dateRange: effectiveEquityChartRange,
            payoutTotal: payoutTotal
        )
        if honorUserSelectedRange {
            chartSummary = DashboardEquityChartSeries.carryForwardFlatIfNeeded(
                summary: chartSummary,
                dateRange: dateRange,
                tradeInputs: tradeInputs,
                accountFilter: accountFilter
            )
        }
        equityChartSummary = chartSummary
        equityChartAccountFilter = accountFilter
    }

    private func noteTradeHistoryApplied(totalTradeCount: Int?, historyComplete: Bool) {
        authoritativeTotalTradeCount = totalTradeCount
        initialTradeHistoryReady = historyComplete
    }

    /// Extends owner trade history via the dedicated trades path, never a second full dashboard bootstrap.
    private func refreshExtendedOwnerTradesIfNeeded(profileID: ProfileID, generation: UInt64) async {
        guard !usesDashboardAnalyticsV3 else {
#if DEBUG
            SupabaseEfficiencyProbe.dashboardTradeSource(.v3)
#endif
            return
        }
        guard generation == loadGeneration, pendingAutomaticDateRangeResolution else { return }
        guard !initialTradeHistoryReady else { return }

        do {
            let page = try await bootstrapTrades(profileID: profileID, forceNetwork: true)
            guard generation == loadGeneration, !Task.isCancelled, pendingAutomaticDateRangeResolution else {
                return
            }
            let fetchedAccounts = try await bootstrapAccounts(profileID: profileID, forceNetwork: false)
            apply(trades: page.items, accounts: fetchedAccounts, profileID: profileID)
            let complete = SessionOwnerTradesStore.shared.isCompleteSnapshot(for: profileID)
            noteTradeHistoryApplied(
                totalTradeCount: authoritativeTotalTradeCount ?? page.items.count,
                historyComplete: complete
            )
            recompute()
        } catch {
            // Preserve current presentation, non-fatal.
        }
    }

    private func makeScopeFilterDraft() -> DashboardScopeFilterDraft {
        DashboardScopeFilterDraft(
            timePeriod: DashboardTimePeriodPicker(
                dateRange: dateRange,
                usesCustomRange: customDateInterval != nil
            ),
            customStart: customDateInterval?.start ?? Date(),
            customEnd: customDateInterval?.end ?? Date(),
            accountType: accountTypeFilter,
            visibility: showPublicOnly ? .publicOnly : .allTrades
        )
    }

    private func restoreScopeFiltersIfNeeded(profileID: ProfileID) {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        guard let stored = DashboardScopeFilterPersistence.load(profileID: profileID) else { return }
        if let raw = stored.dateRangeRaw {
            if raw == DashboardDateRange.ytd.rawValue {
                dateRange = .oneYear
            } else if let range = DashboardDateRange(rawValue: raw) {
                dateRange = range
            }
        }
        if let start = stored.customStart, let end = stored.customEnd {
            customDateInterval = DashboardScopeFilterSupport.normalizedCustomInterval(start: start, end: end)
        } else {
            customDateInterval = nil
        }
        if let modeRaw = stored.accountModeRaw,
           DashboardScopeFilterSupport.dashboardAccountTypeCases.contains(where: { $0.rawValue == modeRaw }),
           let mode = ProfileStatisticsMetrics.Mode(rawValue: modeRaw)
        {
            accountTypeFilter = mode
        }
        if let publicOnly = stored.showPublicOnly {
            showPublicOnly = publicOnly
        }
        accountFilter = DashboardScopeFilterPersistence.accountFilter(from: stored.accountFilterKey)
        if stored.hasUserSelectedDateRange == true {
            hasUserSelectedDateRangeForCurrentFilter = true
            pendingAutomaticDateRangeResolution = false
        }
    }

    private func persistScopeFilters(profileID: ProfileID) {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        DashboardScopeFilterPersistence.save(
            profileID: profileID,
            stored: DashboardScopeFilterPersistence.Stored(
                dateRangeRaw: dateRange.rawValue,
                customStart: customDateInterval?.start,
                customEnd: customDateInterval?.end,
                accountModeRaw: accountTypeFilter.rawValue,
                showPublicOnly: showPublicOnly,
                hasUserSelectedDateRange: hasUserSelectedDateRangeForCurrentFilter,
                accountFilterKey: DashboardScopeFilterPersistence.accountFilterKey(for: accountFilter)
            )
        )
    }

    private func scheduleRecomputePsychologyCoalesced() {
        psychologyRecomputeSequence &+= 1
        let sequence = psychologyRecomputeSequence
        psychologyRecomputeTask?.cancel()
        psychologyRecomputeTask = Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 48_000_000)
            guard let self, !Task.isCancelled, sequence == self.psychologyRecomputeSequence else { return }
            self.recomputePsychology()
        }
    }

    private func recomputePsychology(bypassCoalesce: Bool = false) {
        let fingerprint = psychologyRecomputeFingerprint()
        if !bypassCoalesce, fingerprint == lastPsychologyRecomputeFingerprint {
            return
        }
        lastPsychologyRecomputeFingerprint = fingerprint
        let trades = resolvedFilteredTradesForDashboard()
        let gateCheckIns = psychologyCheckInsForUnlockGate()
        let report = TraderPsychologyAnalyticsEngine.buildReport(
            trades: trades,
            checkIns: gateCheckIns,
            preferences: preferenceContext
        )
        psychologyReport = report
        psychologyInsightsUnlockProgress = PsychologyInsightsUnlockProgress(
            tradingDayCheckInCount: PsychologyCheckInHistoryGate.countPsychologyCheckInHistoryDays(
                gateCheckIns
            ),
            tradeCount: filteredDashboardTradeCountForPsychologyGate(trades: trades)
        )

        let facts = PsychologyCoachFactsBuilder.build(
            report: report,
            trades: trades,
            checkIns: gateCheckIns,
            preferences: preferenceContext
        )
        if !loadsTraxsProPreviewSampleOnly {
            if let profileID {
                let scope = PsychologyAnalyticsScopeResolver.resolve(
                    filter: clientScopeFilter(),
                    profileID: profileID
                )
                PsychologyAnalyticsReportComposer.publish(
                    report: report,
                    scopedTrades: trades,
                    checkIns: gateCheckIns,
                    profileID: profileID,
                    scope: scope,
                    preferences: preferenceContext,
                    accounts: accounts
                )
            }
        }

        let todayKey = TraderPsychologyAnalyticsFoundation.todayCheckInDateKey()
        let todayCheckIn = gateCheckIns.first { $0.checkInDate == todayKey }
            ?? TraderDailyCheckInStore.shared.todayCheckIn
        let todayTrades = enrichedTodayTrades(from: trades, checkIns: gateCheckIns)
        let dismissed = Set(PsychologyGuardrailDismissStore.shared.dismissedKeysForToday(tradingDay: todayKey))
        psychologyGuardrailNotices = PsychologyGuardrailEngine.activeNotices(
            facts: facts,
            todayCheckIn: todayCheckIn,
            enrichedTradesToday: todayTrades,
            dismissedKeys: dismissed,
            tradingDay: todayKey
        )
        recomputeTradingScorecard()
        psychologyInsightsReady = true
        refreshDashboardReadinessProbes()
    }

    private func scheduleTradingRulesComplianceRecompute() {
        if loadsTraxsProPreviewSampleOnly {
            recomputeTradingRulesCompliance()
            refreshDashboardReadinessProbes()
            return
        }
        tradingRulesRecomputeSequence &+= 1
        let sequence = tradingRulesRecomputeSequence
        tradingRulesRecomputeTask?.cancel()
        tradingRulesRecomputeTask = Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 48_000_000)
            guard let self, !Task.isCancelled, sequence == self.tradingRulesRecomputeSequence else { return }
            self.recomputeTradingRulesCompliance()
            self.refreshDashboardReadinessProbes()
        }
    }

    private func refreshDashboardReadinessProbes() {
        guard summary != nil else { return }
        bootstrapTradingRulesPresentationAfterColdPaintIfNeeded()
        let equityReady = !isEquityChartOverlayLoading
            || selectedChartOverlayLoaded
            || !usesDashboardAnalyticsV3
        if equityReady {
            DashboardLoadProbe.markSectionReady(.equityChart)
        }
        if psychologyInsightsReady {
            DashboardLoadProbe.markSectionReady(.psychologyInsights)
            DashboardLoadProbe.markSectionReady(.psychology)
        }
        if psychologyUnlockMetricsReady {
            DashboardLoadProbe.markSectionReady(.psychologyUnlock)
        }
        let rulesStore = rulesPresentationStore
        let rulesUIReady = rulesStore.profileID == profileID
            && rulesStore.ready
            && (
                rulesStore.result != nil
                    || !rulesStore.hasConfiguredRules
                    || rulesStore.insufficientScope
            )
        if loadsTraxsProPreviewSampleOnly {
            RulesPreviewDebugLog.log(
                "refreshDashboardReadinessProbes rulesUIReady=\(rulesUIReady) \(RulesPreviewDebugLog.describe(session: rulesStore)) branchWouldBe=\(RulesPreviewDebugLog.dashboardSectionBranch(compliancePresentation: .unrestricted, session: rulesStore))"
            )
        }
        if rulesUIReady {
            DashboardLoadProbe.markSectionReady(.tradingRulesUI)
            DashboardLoadProbe.markSectionReady(.tradingRules)
        }
        if rulesStore.profileID == profileID,
           rulesStore.ready,
           rulesStore.isAuthoritative,
           rulesStore.result != nil
        {
            DashboardLoadProbe.markSectionReady(.tradingRulesAuthoritative)
        }
        let checkInsReady = profileID.map { profileID in
            let window = PsychologyDashboardCheckInsLoader.dashboardWindow()
            return SessionDailyCheckInsStore.shared.hasSatisfiedWindow(
                for: profileID,
                startDate: window.start,
                endDate: window.end
            )
        } ?? false
        if checkInsReady {
            DashboardLoadProbe.markSectionReady(.checkIns)
        }
        DashboardLoadProbe.markDashboardInteractiveIfReady(
            summaryReady: summary != nil,
            equityReady: equityReady,
            rulesUIReady: rulesUIReady,
            psychologyInsightsReady: psychologyInsightsReady,
            checkInsReady: checkInsReady
        )
    }

    private func enrichedTodayTrades(
        from trades: [Trade],
        checkIns: [TraderDailyCheckIn]
    ) -> [PsychologyEnrichedTrade] {
        let todayKey = TraderPsychologyAnalyticsFoundation.todayCheckInDateKey()
        let todayOnly = trades.filter {
            TraderPsychologyAnalyticsFoundation.tradeDateKey(for: $0) == todayKey
        }
        return TraderPsychologyAnalyticsEngine.enrich(trades: todayOnly, checkIns: checkIns)
    }

    func dismissPsychologyGuardrail(_ notice: PsychologyGuardrailNotice) {
        let todayKey = TraderPsychologyAnalyticsFoundation.todayCheckInDateKey()
        PsychologyGuardrailDismissStore.shared.dismiss(
            PsychologyGuardrailEngine.dedupeKey(for: notice, tradingDay: todayKey)
        )
        psychologyGuardrailNotices.removeAll { $0.id == notice.id }
    }

    private func runSecondaryHydration(
        profileID: ProfileID,
        forceNetwork: Bool
    ) async {
        if let hydrateTask = psychologyCheckInsHydrateTask {
            await hydrateTask.value
        } else {
            let window = PsychologyDashboardCheckInsLoader.dashboardWindow()
            if SessionDailyCheckInsStore.shared.needsLoad(
                for: profileID,
                startDate: window.start,
                endDate: window.end
            ), !PsychologyDashboardCheckInsCoordinator.hasInFlight(profileID: profileID)
            {
                await hydrateCheckIns(profileID: profileID, forceNetwork: forceNetwork, reason: "secondary")
            }
        }
        if TradingRulesComplianceSupport.hasConfiguredRules(context: preferenceContext),
           !SessionOwnerTradesStore.shared.isCompleteSnapshot(for: profileID)
        {
            await awaitPrioritizedOwnerTradesForTradingRules(profileID: profileID)
        } else {
            await ensureOwnerTradesForInsights(profileID: profileID, forceNetwork: forceNetwork)
        }
        scheduleTradingRulesComplianceRecompute()
    }

    private func fundedPropAccountIDs() -> [TradingAccountID] {
        accounts.filter { PropFirmPayoutPolicy.supportsRecordPayout(for: $0) }.map(\.id)
    }

    private func primePsychologyCheckInsForDashboard(profileID: ProfileID, forceNetwork: Bool) async {
        await SessionNetworkGate.shared.awaitReady()
        await hydrateCheckIns(profileID: profileID, forceNetwork: forceNetwork)
    }

    private func scheduleDashboardPsychologyCheckInsHydration(
        profileID: ProfileID,
        forceNetwork: Bool
    ) {
        guard psychologyCheckInsHydrateTask == nil,
              !PsychologyDashboardCheckInsCoordinator.hasInFlight(profileID: profileID)
        else { return }
        psychologyCheckInsHydrateTask = Task { [weak self] in
            guard let self else { return }
            defer { self.psychologyCheckInsHydrateTask = nil }
            await AuthenticatedLaunchPhasing.waitUntilDeferredStartupNetworkingAllowed()
            await self.primePsychologyCheckInsForDashboard(
                profileID: profileID,
                forceNetwork: forceNetwork
            )
        }
    }

    private func hydrateCheckIns(
        profileID: ProfileID,
        forceNetwork: Bool,
        reason: String = "dashboard"
    ) async {
        let range = PsychologyDashboardCheckInsLoader.dashboardWindow()
        if !forceNetwork,
           !SessionDailyCheckInsStore.shared.needsLoad(
               for: profileID,
               startDate: range.start,
               endDate: range.end
           )
        {
            psychologyUnlockMetricsReady = true
            scheduleRecomputePsychologyCoalesced()
            refreshDashboardReadinessProbes()
            return
        }

        if psychologyCheckInsHydrationInFlight {
            _ = try? await PsychologyDashboardCheckInsCoordinator.load(
                profileID: profileID,
                dailyCheckIns: dailyCheckIns,
                rpc: rpc,
                forceNetwork: forceNetwork
            )
            psychologyUnlockMetricsReady = true
            scheduleRecomputePsychologyCoalesced()
            refreshDashboardReadinessProbes()
            return
        }

        psychologyCheckInsHydrationInFlight = true
        defer { psychologyCheckInsHydrationInFlight = false }

        do {
            let items = try await DashboardLoadProbe.measure(
                "dashboard.psychologyCheckIns",
                kind: .network,
                blocksFirstUsefulRender: false,
                note: reason
            ) {
                try await PsychologyDashboardCheckInsCoordinator.load(
                    profileID: profileID,
                    dailyCheckIns: dailyCheckIns,
                    rpc: rpc,
                    forceNetwork: forceNetwork
                )
            }
            guard !Task.isCancelled else { return }
            commitPsychologyCheckInsForGate(items, profileID: profileID, window: range)
            psychologyUnlockMetricsReady = true
            recomputePsychology(bypassCoalesce: true)
            scheduleTradingRulesComplianceRecompute()
            refreshDashboardReadinessProbes()
        } catch {
            await loadPsychologyCheckInsHistoryFallback(profileID: profileID, range: range)
            commitEmptyPsychologyCheckInWindowIfNeeded(profileID: profileID, window: range)
            psychologyUnlockMetricsReady = true
            recomputePsychology(bypassCoalesce: true)
            refreshDashboardReadinessProbes()
        }
    }

    /// Marks the dashboard window satisfied so failed hydrates do not retry on every recompute.
    private func commitEmptyPsychologyCheckInWindowIfNeeded(
        profileID: ProfileID,
        window range: (start: String, end: String)
    ) {
        guard SessionDailyCheckInsStore.shared.needsLoad(
            for: profileID,
            startDate: range.start,
            endDate: range.end
        ) else { return }
        SessionDailyCheckInsStore.shared.seed([], for: profileID, range: range)
    }

    private func commitPsychologyCheckInsForGate(
        _ items: [TraderDailyCheckIn],
        profileID: ProfileID,
        window range: (start: String, end: String)
    ) {
        var merged = items
        if let today = TraderDailyCheckInStore.shared.todayCheckIn,
           today.ownerProfileID == profileID
        {
            merged = TraderDailyCheckInMerge.preferNewer(primary: merged, secondary: [today])
        }
        let seededRange: (start: String, end: String)
        if merged.isEmpty {
            seededRange = range
        } else {
            let dates = merged.map(\.checkInDate)
            seededRange = (dates.min() ?? range.start, dates.max() ?? range.end)
        }
        SessionDailyCheckInsStore.shared.seed(merged, for: profileID, range: seededRange)
        syncCheckInHistorySessionStore(checkIns: merged)
    }

    private func syncCheckInHistorySessionStore(checkIns: [TraderDailyCheckIn]) {
        let eligible = resolvedFilteredTradesForDashboard().filter { $0.mode != .backtest }
        CheckInHistorySessionStore.shared.update(
            summaries: CheckInHistoryAggregator.buildSummaries(checkIns: checkIns, trades: eligible),
            checkIns: checkIns,
            trades: eligible
        )
    }

    /// Check-In History uses PostgREST 90d, same source when combined loader fails.
    private func loadPsychologyCheckInsHistoryFallback(
        profileID: ProfileID,
        range: (start: String, end: String)
    ) async {
        if let rows = try? await PsychologyDashboardCheckInsLoader.loadHistoryWindow(
            profileID: profileID,
            dailyCheckIns: dailyCheckIns
        ) {
            commitPsychologyCheckInsForGate(rows, profileID: profileID, window: range)
            return
        }
    }


    private func startRealtime(profileID: ProfileID) async {
        _ = profileID
    }

    private func stopRealtime() async {}

    // MARK: - Dashboard GRDB-first (Phase 5F)

    @discardableResult
    private func tryPaintFromGRDBCache(profileID: ProfileID, generation: UInt64) async -> Bool {
        guard usesDashboardAnalyticsGRDB else { return false }
        let diskBlob = DashboardAnalyticsDiskCache.load(viewerID: profileID)
        let sessionAccounts =
            SessionAccountsStore.shared.cached(for: profileID)
            ?? detailCache.accounts(for: profileID)
            ?? []
        let presentation = await DashboardAnalyticsGRDBLoader.loadPresentation(
            viewerID: profileID,
            diskEnvelope: diskBlob?.payload,
            sessionAccounts: sessionAccounts
        )
        guard presentation.canRender, let bootstrap = presentation.bootstrap else {
            let reason: String = switch presentation.readState {
            case .missing: "missing"
            case .partial: "partial"
            case .stale: "stale"
            case .available: "other"
            }
            DashboardAnalyticsGRDBProbe.logFallback(reason: reason)
            return false
        }
        guard canCommit(profileID: profileID, generation: generation) else { return false }
        do {
            let applied = try DashboardAnalyticsV3Applier.apply(
                bootstrap,
                expectedViewerID: profileID.rawValue,
                detailCache: detailCache
            )
            guard canCommit(profileID: profileID, generation: generation) else { return false }
            analyticsV3Bootstrap = applied.bootstrap
            assignAnalyticsV3Revision(applied.revision)
            apply(trades: [], accounts: applied.accounts, profileID: profileID)
            promoteOwnerTradesFromSessionCache(profileID: profileID)
            applyV3BootstrapPayoutTotal(applied.payoutTotal)
            noteTradeHistoryApplied(
                totalTradeCount: applied.bootstrap.data.aggregatePresets["all"]?.metrics.trade_count,
                historyComplete: true
            )
            hasLoaded = true
            recompute()
            phase = .loaded
            DashboardAnalyticsGRDBProbe.logRender(
                source: "grdb",
                revision: analyticsV3Revision,
                scope: accountFilterTitle,
                preset: DashboardAnalyticsMapper.presetKey(for: dateRange),
                elapsedMs: presentation.elapsedMs
            )
            DashboardLoadProbe.markFirstUsefulRender()
            if applied.payoutTotal != nil {
                DashboardLoadProbe.markFullHydration()
            }
            AuthenticatedLaunchPhasing.markCriticalVisibleSurfaceReady(tab: .home)
            #if DEBUG
            ColdLaunchSummaryProbe.markDashboardFirstRender(source: "grdb")
            #endif
            scheduleDashboardPsychologyCheckInsHydration(
                profileID: profileID,
                forceNetwork: false
            )
            secondaryTask?.cancel()
            secondaryTask = Task { [weak self] in
                await AuthenticatedLaunchPhasing.waitUntilDeferredStartupNetworkingAllowed()
                await self?.runSecondaryHydration(
                    profileID: profileID,
                    forceNetwork: false
                )
            }
            if case .account(let id) = accountFilter {
                _ = await trySeedAccountChartsFromGRDB(
                    accountID: id,
                    profileID: profileID,
                    selectionToken: accountChartSelectionToken
                )
                recompute()
            } else if accountFilter == .all {
                _ = await trySeedAggregateChartsFromGRDB(
                    profileID: profileID,
                    selectionToken: aggregateChartSelectionToken
                )
                recompute()
            }
            scheduleDashboardGRDBBackgroundReconcile(profileID: profileID, generation: generation)
            await startRealtime(profileID: profileID)
            return true
        } catch {
            DashboardAnalyticsGRDBProbe.logFallback(reason: "decode_error")
            return false
        }
    }

    @discardableResult
    private func trySeedAccountChartsFromGRDB(
        accountID: TradingAccountID,
        profileID: ProfileID,
        selectionToken: UInt64
    ) async -> Bool {
        guard usesDashboardAnalyticsGRDB else { return false }
        guard selectionToken == accountChartSelectionToken else { return false }
        guard let read = await DashboardAnalyticsGRDBLoader.loadAccountCharts(
            viewerID: profileID,
            accountID: accountID,
            revision: analyticsV3Revision
        ) else {
            DashboardAnalyticsGRDBProbe.logFallback(reason: "database_error")
            return false
        }
        let stateLabel: String = switch read.state {
        case .available: "available"
        case .stale: "stale"
        case .partial: "partial"
        case .missing: "missing"
        }
        DashboardAnalyticsGRDBProbe.logAccountCharts(
            account: accountID.rawValue,
            state: stateLabel,
            revision: read.requiredRevision
        )
        guard read.state == .available, !read.presets.isEmpty else { return false }
        guard DashboardAnalyticsChartsSupport.chartsReadyForPresentation(read.presets) else {
            #if DEBUG
            if DashboardAnalyticsChartsSupport.hasEquityPoints(read.presets),
               !DashboardAnalyticsChartsSupport.hasVisualExpansionContract(read.presets)
            {
                DashboardVisualExpansionDebug.logStaleChartsCache(
                    scope: "grdb-account:\(accountID.rawValue)",
                    revision: analyticsV3Revision
                )
            }
            #endif
            return false
        }
        DashboardAnalyticsAccountChartsStore.shared.seed(
            accountID: accountID,
            revision: analyticsV3Revision,
            presets: read.presets,
            viewerID: profileID.rawValue
        )
        DashboardAnalyticsGRDBProbe.logNetworkAvoided(reason: "account_charts_local")
        return true
    }

    @discardableResult
    private func trySeedAggregateChartsFromGRDB(
        profileID: ProfileID,
        selectionToken: UInt64
    ) async -> Bool {
        guard usesDashboardAnalyticsGRDB else { return false }
        guard selectionToken == aggregateChartSelectionToken else { return false }
        guard let read = await DashboardAnalyticsGRDBLoader.loadAggregateCharts(
            viewerID: profileID,
            revision: analyticsV3Revision
        ) else {
            DashboardAnalyticsGRDBProbe.logFallback(reason: "database_error")
            return false
        }
        guard read.state == .available,
              DashboardAnalyticsChartsSupport.chartsReadyForPresentation(read.presets)
        else {
            #if DEBUG
            if read.state == .available,
               DashboardAnalyticsChartsSupport.hasEquityPoints(read.presets),
               !DashboardAnalyticsChartsSupport.hasVisualExpansionContract(read.presets)
            {
                DashboardVisualExpansionDebug.logStaleChartsCache(
                    scope: "grdb-aggregate",
                    revision: analyticsV3Revision
                )
            }
            #endif
            return false
        }
        DashboardAnalyticsAggregateChartsStore.shared.seed(
            revision: analyticsV3Revision,
            presets: read.presets,
            viewerID: profileID.rawValue
        )
        DashboardAnalyticsGRDBProbe.logNetworkAvoided(reason: "aggregate_charts_local")
        return true
    }

    private func scheduleDashboardGRDBBackgroundReconcile(profileID: ProfileID, generation: UInt64) {
        guard usesDashboardAnalyticsGRDB, !dashboardGRDBBackgroundReconcileScheduled else { return }
        dashboardGRDBBackgroundReconcileScheduled = true
        Task {
            await reconcileDashboardAnalyticsV3Background(profileID: profileID, generation: generation)
        }
    }

    private func reconcileDashboardAnalyticsV3Background(
        profileID: ProfileID,
        generation: UInt64
    ) async {
        await AuthenticatedLaunchPhasing.waitUntilDeferredStartupNetworkingAllowed()
        guard usesDashboardAnalyticsV3, let rpc else { return }
        guard generation == loadGeneration, !Task.isCancelled else { return }
        if DashboardAuthoritativeRefreshCoordinator.shared.hasInFlight(viewerID: profileID) {
            await DashboardAuthoritativeRefreshCoordinator.shared.awaitInFlightIfNeeded(viewerID: profileID)
            return
        }
        let localRevision = analyticsV3Revision
        if localRevision > 0,
           let remoteRevision = await DashboardAnalyticsV3AuthoritativeFetch.fetchRemoteRevision(
               viewerID: profileID,
               rpc: rpc
           ),
           remoteRevision <= localRevision
        {
            DashboardAnalyticsGRDBProbe.logReconcile(
                localRevision: localRevision,
                serverRevision: remoteRevision,
                changed: false
            )
            await AnalyticsReconciliationCoordinator.shared.noteAuthoritativeDashboardRevision(
                remoteRevision,
                viewerID: profileID
            )
            return
        }
        do {
            let loadResult = try await DashboardAnalyticsV3Loader.load(
                viewerID: profileID,
                rpc: rpc,
                forceNetwork: true
            )
            guard generation == loadGeneration, !Task.isCancelled else { return }
            let serverRevision = loadResult.bootstrap.data.revisionInt
            let changed = serverRevision != localRevision
            DashboardAnalyticsGRDBProbe.logReconcile(
                localRevision: localRevision,
                serverRevision: serverRevision,
                changed: changed
            )
            guard changed else { return }
            let applied = try DashboardAnalyticsV3Applier.apply(
                loadResult.bootstrap,
                expectedViewerID: profileID.rawValue,
                detailCache: detailCache
            )
            analyticsV3Bootstrap = applied.bootstrap
            assignAnalyticsV3Revision(applied.revision)
            applyV3BootstrapPayoutTotal(applied.payoutTotal)
            recompute()
        } catch {
            // Preserve GRDB/JSON presentation when background reconcile fails.
        }
    }

    // MARK: - Trading Scorecard

    func openTradingScorecard() {
        navigationCoordinator.pushHome(.tradingScorecard)
    }

    func recomputeTradingScorecard() {
        let trades = resolvedFilteredTradesForDashboard()
        let checkIns = psychologyCheckInsForUnlockGate()
        let ready = !isScopeFilteredMetricsLoading && profileID != nil

        guard ready, !trades.isEmpty, let summary else {
            scorecardPresentationStore.publish(
                ready: ready,
                result: nil,
                highlights: .init(strengths: [], weaknesses: []),
                psychologyInsightCards: []
            )
            return
        }

        let scorecardTrades = ScorecardTradeMapper.mapChronological(trades: trades)
        let periodDays = ScorecardTradeMapper.periodTradingDayCount(from: scorecardTrades)
        let postLossWinRate = ScorecardTradeMapper.postTripleLossWinRate(trades: scorecardTrades)
        let scopedTradeCount = scorecardTrades.count

        let avgWin = summary.avgWin.map { NSDecimalNumber(decimal: $0).doubleValue } ?? 0
        let avgLoss = summary.avgLoss.map { NSDecimalNumber(decimal: $0).doubleValue } ?? 0
        let maxDrawdown = NSDecimalNumber(decimal: summary.maxDrawdown).doubleValue

        let analytics = ScorecardAnalyticsContext(
            periodTradingDayCount: periodDays,
            maxDrawdown: maxDrawdown,
            avgWin: avgWin,
            avgLoss: avgLoss,
            totalTrades: scopedTradeCount,
            postTripleLossWinRate: postLossWinRate,
            rrTargetAnalysis: summary.rrTargetAnalysis
        )

        let result = TradingScorecardBuilder.build(
            input: ScorecardBuildInput(
                scopeLabel: tradingScorecardScopeLabel,
                trades: scorecardTrades,
                checkIns: checkIns,
                analytics: analytics,
                preferenceContext: preferenceContext
            ),
            domainTrades: trades
        )
        let highlights = TradingScorecardBuilder.collectTopStrengthsAndWeaknesses(result: result)
        let psychCards = EarlyPsychologyInsightsBuilder.build(trades: trades, checkIns: checkIns)

        scorecardPresentationStore.publish(
            ready: true,
            result: result,
            highlights: highlights,
            psychologyInsightCards: psychCards
        )
    }

    private func bootstrapTradingRulesPresentationAfterColdPaintIfNeeded() {
        guard let profileID, hasLoaded, !tradingRulesColdPresentationBootstrapped else { return }
        tradingRulesColdPresentationBootstrapped = true
        restoreTradingRulesPresentationIfNeeded()
        kickPrioritizedOwnerTradesForTradingRules(profileID: profileID)
    }

    private func kickPrioritizedOwnerTradesForTradingRules(profileID: ProfileID) {
        guard !loadsTraxsProPreviewSampleOnly else { return }
        let isFreeTier = ProMonetizationPolicy.shouldRestrictTradingRulesComplianceAnalytics(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: profileID
        )
        guard TradingRulesPlanTier.hasConfiguredRules(context: preferenceContext, isFreeTier: isFreeTier) else { return }
        guard !SessionOwnerTradesStore.shared.isCompleteSnapshot(for: profileID) else { return }
        guard prioritizedOwnerTradesForRulesTask == nil else { return }
        guard tradingRulesHydrationTask == nil else { return }
        prioritizedOwnerTradesForRulesTask = Task { @MainActor [weak self] in
            defer { self?.prioritizedOwnerTradesForRulesTask = nil }
            guard let self, !Task.isCancelled else { return }
            await SessionNetworkGate.shared.awaitReady()
            guard !Task.isCancelled else { return }
            do {
                let rows = try await SessionOwnerTradesStore.shared.ensureCompleteAnalyticsSnapshot(
                    for: profileID,
                    detailCache: self.detailCache,
                    repository: self.trades
                )
                guard !Task.isCancelled, self.profileID == profileID else { return }
                self.promoteOwnerTradesFromSessionCache(profileID: profileID)
                if !rows.isEmpty, self.tradeInputs.isEmpty {
                    let accountList = self.accounts.isEmpty
                        ? (self.detailCache.accounts(for: profileID) ?? [])
                        : self.accounts
                    self.apply(trades: rows, accounts: accountList, profileID: profileID)
                } else {
                    self.recompute()
                }
                self.scheduleTradingRulesComplianceRecompute()
            } catch {
                guard !Task.isCancelled else { return }
            }
        }
    }

    private func awaitPrioritizedOwnerTradesForTradingRules(profileID: ProfileID) async {
        kickPrioritizedOwnerTradesForTradingRules(profileID: profileID)
        await prioritizedOwnerTradesForRulesTask?.value
        if !SessionOwnerTradesStore.shared.isCompleteSnapshot(for: profileID) {
            await ensureOwnerTradesForInsights(profileID: profileID, forceNetwork: false)
        }
    }

    /// Reuses the on-screen rules snapshot when it still matches this dashboard.
    /// Rebuilds from memory when the store is missing or says no rules while preferences are cached.
    func restoreTradingRulesPresentationIfNeeded() {
        guard let profileID else { return }
        if loadsTraxsProPreviewSampleOnly {
            recomputeTradingRulesCompliance()
            return
        }
        rulesPresentationStore.clearIfProfileMismatch(profileID)
        adoptCachedTradingRulesPreferencesIfNeeded()
        let scope = PsychologyAnalyticsScopeResolver.resolve(
            filter: clientScopeFilter(),
            profileID: profileID
        )
        let store = rulesPresentationStore
        let isFreeRulesTier = ProMonetizationPolicy.shouldRestrictTradingRulesComplianceAnalytics(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: profileID
        )
        let preferencesConfigured = TradingRulesPlanTier.hasConfiguredRules(
            context: preferenceContext,
            isFreeTier: isFreeRulesTier
        )
        if TradingRulesCompliancePresentationBridge.revealCachedSnapshotIfPossible(
            profileID: profileID,
            detailCache: detailCache
        ) {
            refreshDashboardReadinessProbes()
            scheduleTradingRulesComplianceRecompute()
            return
        }
        if store.ready, store.matchesCachedPresentation(profileID: profileID, scopeFingerprint: scope.fingerprint) {
            if store.hasConfiguredRules || !preferencesConfigured {
                return
            }
        }
        guard preferencesConfigured else { return }
        recomputeTradingRulesCompliance()
    }

    func recomputeTradingRulesCompliance() {
        guard let profileID else {
            TradingRulesComplianceRecomputeCoordinator.resetForSessionBoundary()
            return
        }

        if !loadsTraxsProPreviewSampleOnly {
            guard ProMonetizationPolicy.shouldComputeTradingRulesCompliance(
                demoModeActive: ExploreModeSupport.isActive,
                profileID: profileID
            ) else {
                return
            }
        }

        adoptCachedTradingRulesPreferencesIfNeeded()

        let scope = PsychologyAnalyticsScopeResolver.resolve(
            filter: clientScopeFilter(),
            profileID: profileID,
            accounts: accounts
        )

        let scopedTrades = complianceScopedTradesForRules()
        let ready: Bool = {
            if loadsTraxsProPreviewSampleOnly { return true }
            if isScopeFilteredMetricsLoading, scopedTrades.isEmpty { return false }
            return true
        }()

        let isFreeRulesTier = loadsTraxsProPreviewSampleOnly
            ? false
            : ProMonetizationPolicy.shouldRestrictTradingRulesComplianceAnalytics(
                demoModeActive: ExploreModeSupport.isActive,
                profileID: profileID
            )
        let hasRulesConfigured = TradingRulesPlanTier.hasConfiguredRules(
            context: preferenceContext,
            isFreeTier: isFreeRulesTier
        )
        let complianceRuleFilter: Set<TradingRulesComplianceAnalytics.RuleID>? =
            loadsTraxsProPreviewSampleOnly
                ? nil
                : ProMonetizationPolicy.tradingRulesComplianceRuleFilter(
                    demoModeActive: ExploreModeSupport.isActive,
                    profileID: profileID
                )
        let preferencesUnavailable = preferenceContext == nil
        if preferencesUnavailable, !hasRulesConfigured {
            if rulesPresentationStore.retainsConfiguredRules(for: profileID) {
                return
            }
            let store = rulesPresentationStore
            let alreadyWaiting = !store.ready
                && store.profileID == profileID
                && store.scopeFingerprint == scope.fingerprint
            if !alreadyWaiting {
                let token = TradingRulesComplianceRecomputeCoordinator.beginPublish()
                store.publish(
                    ready: false,
                    profileID: profileID,
                    scopeFingerprint: scope.fingerprint,
                    scopeLabel: scope.label,
                    hasConfiguredRules: false,
                    result: nil,
                    error: nil,
                    generation: token
                )
            }
            scheduleTradingRulesFullHydrationIfNeeded(
                output: TradingRulesComplianceSnapshotBuilder.Output(
                    result: nil,
                    hasConfiguredRules: false,
                    scopedTradeCount: scopedTrades.count,
                    ownerTradeCount: scopedTrades.count,
                    preferencesContext: nil,
                    preferencesError: nil,
                    tradesError: nil,
                    insufficientScope: false,
                    historyComplete: false,
                    eligibility: nil
                ),
                profileID: profileID
            )
            return
        }

        let historyComplete = loadsTraxsProPreviewSampleOnly
            ? true
            : SessionOwnerTradesStore.shared.isCompleteSnapshot(for: profileID)
        if hasRulesConfigured, scopedTrades.isEmpty {
            let fingerprint = tradingRulesInputFingerprint(
                scope: scope,
                trades: scopedTrades,
                psychologyHistoryTrades: [],
                historyComplete: historyComplete
            )
            let emptyOutput = TradingRulesComplianceSnapshotBuilder.Output(
                result: nil,
                hasConfiguredRules: true,
                scopedTradeCount: 0,
                ownerTradeCount: SessionOwnerTradesStore.shared.cached(for: profileID)?.count ?? 0,
                preferencesContext: preferenceContext,
                preferencesError: nil,
                tradesError: nil,
                insufficientScope: true,
                historyComplete: historyComplete,
                eligibility: nil
            )
            commitTradingRulesSnapshot(
                output: emptyOutput,
                profileID: profileID,
                scope: scope,
                ready: ready,
                inputFingerprint: fingerprint,
                preferencesUnavailable: false
            )
            scheduleTradingRulesFullHydrationIfNeeded(output: emptyOutput, profileID: profileID)
            return
        }

        guard hasRulesConfigured, !scopedTrades.isEmpty else {
            let fingerprint = tradingRulesInputFingerprint(
                scope: scope,
                trades: scopedTrades,
                psychologyHistoryTrades: [],
                historyComplete: false
            )
            let output = TradingRulesComplianceSnapshotBuilder.Output(
                result: nil,
                hasConfiguredRules: hasRulesConfigured,
                scopedTradeCount: scopedTrades.count,
                ownerTradeCount: scopedTrades.count,
                preferencesContext: preferenceContext,
                preferencesError: nil,
                tradesError: nil,
                insufficientScope: false,
                historyComplete: false,
                eligibility: nil
            )
            commitTradingRulesSnapshot(
                output: output,
                profileID: profileID,
                scope: scope,
                ready: ready,
                inputFingerprint: fingerprint,
                preferencesUnavailable: preferencesUnavailable
            )
            scheduleTradingRulesFullHydrationIfNeeded(output: output, profileID: profileID)
            return
        }

        let ownerTrades = loadsTraxsProPreviewSampleOnly
            ? DemoCanonicalDataset.trades()
            : (SessionOwnerTradesStore.shared.cached(for: profileID) ?? scopedTrades)
        let prepared = TradingRulesComplianceDisciplineContextBuilder.prepare(
            ownerTrades: ownerTrades,
            accounts: accounts,
            scopeFilter: clientScopeFilter(),
            preferences: preferenceContext,
            historyComplete: historyComplete
        )

        let complianceAuthoritative = historyComplete || !prepared.requiresCompleteHistoryForPsychology

        let fingerprint = tradingRulesInputFingerprint(
            scope: scope,
            trades: scopedTrades,
            psychologyHistoryTrades: prepared.psychologyContextTrades,
            historyComplete: historyComplete
        )

        let preferences = preferenceContext
        let insights = insightsPresentation
        let preferDashboardInsightsCache = !isDashboardInsightsLoading
        let tradesForCompute = scopedTrades
        let discipline = prepared.discipline
        let ownerCount = prepared.ownerTradeCount

        if loadsTraxsProPreviewSampleOnly {
            let rulesPreferences = preferenceContext
                ?? DemoCanonicalDataset.previewPreferenceContext(for: profileID)
            let generation = TraxsProPreviewSession.shared.activePreviewEnvironment?.generation ?? 0
            _ = TradingRulesAnalyticsPreviewSupport.publishBundledSampleSnapshotSynchronously(
                profileID: profileID,
                presentationStore: rulesPresentationStore,
                preferenceContext: rulesPreferences,
                accounts: accounts,
                ownerTrades: ownerTrades.filter { $0.mode != .backtest },
                generation: generation,
                dashboardScopeFilter: clientScopeFilter()
            )
            refreshDashboardReadinessProbes()
            return
        }

        TradingRulesComplianceRecomputeCoordinator.request(
            profileID: profileID,
            scopeFingerprint: scope.fingerprint,
            fingerprint: fingerprint
        ) {
            await TradingRulesComplianceCompute.computeScoped(
                trades: tradesForCompute,
                context: preferences,
                dashboardInsights: insights,
                preferDashboardInsightsCache: preferDashboardInsightsCache,
                discipline: discipline,
                allowedRuleIDs: complianceRuleFilter
            )
        } onComplete: { [weak self] payload in
            guard let self else { return }
            TradingRulesComplianceDiagnostics.logTimings(payload.timings, source: "dashboard_publish")
            var output = TradingRulesComplianceSnapshotBuilder.outputFromComputedPayload(
                payload: payload,
                preferences: preferences,
                scopedTradeCount: tradesForCompute.count,
                ownerTradeCount: ownerCount,
                historyComplete: historyComplete,
                isAuthoritative: complianceAuthoritative
            )
            if !complianceAuthoritative {
                output.isAuthoritative = false
            }
            self.refreshDashboardReadinessProbes()
            rulesPresentationStore.commit(
                output: output,
                profileID: profileID,
                scope: scope,
                ready: ready,
                inputFingerprint: fingerprint,
                generation: TradingRulesComplianceRecomputeCoordinator.currentGeneration,
                preferencesUnavailable: false
            )
            self.scheduleTradingRulesFullHydrationIfNeeded(output: output, profileID: profileID)
            if !complianceAuthoritative {
                self.kickPrioritizedOwnerTradesForTradingRules(profileID: profileID)
            }
        }
    }

    /// Installs in-memory dashboard inputs so rules can recompute without a network load.
    func seedLocalDashboardForTradingRules(
        profileID: ProfileID,
        preferences: PreferenceRuleContext?,
        trades: [Trade],
        accounts: [TradingAccount] = []
    ) {
        self.profileID = profileID
        preferenceContext = preferences
        self.accounts = accounts
        hasLoaded = true
        phase = .loaded
        isScopeFilteredMetricsLoading = false
        let accountTypes = Dictionary(
            uniqueKeysWithValues: accounts.map {
                ($0.id, ProfileStatisticsMetrics.accountTypeString(for: $0.mode))
            }
        )
        tradeInputs = trades.map { trade in
            DashboardScopeFilterSupport.makeChartInput(
                trade: trade,
                linkedAccountType: trade.accountID.flatMap { accountTypes[$0] }
            )
        }
        if let preferences {
            TradingRulesCompliancePreferencesCache.store(preferences, for: profileID)
        }
    }

    /// Drops the view-model copy only. The preference cache and session snapshot stay put.
    func forgetInMemoryTradingRulesPreferences() {
        preferenceContext = nil
    }

    private func adoptCachedTradingRulesPreferencesIfNeeded() {
        guard preferenceContext == nil, let profileID else { return }
        guard let cached = TradingRulesCompliancePreferencesCache.cachedContext(for: profileID) else { return }
        preferenceContext = cached
    }

    private func tradingRulesInputFingerprint(
        scope: PsychologyAnalyticsScopeResolver.Resolved,
        trades: [Trade],
        psychologyHistoryTrades: [Trade],
        historyComplete: Bool
    ) -> String {
        TradingRulesComplianceInputFingerprint.make(
            scopeFingerprint: scope.fingerprint,
            preferencesFingerprint: PreferenceComplianceEngine.fingerprint(preferenceContext),
            trades: trades,
            psychologyHistoryTrades: psychologyHistoryTrades,
            ownerHistoryComplete: historyComplete,
            preferCachedInsights: !isDashboardInsightsLoading
        )
    }

    private func commitTradingRulesSnapshot(
        output: TradingRulesComplianceSnapshotBuilder.Output,
        profileID: ProfileID,
        scope: PsychologyAnalyticsScopeResolver.Resolved,
        ready: Bool,
        inputFingerprint: String?,
        preferencesUnavailable: Bool
    ) {
        if preferencesUnavailable,
           !output.hasConfiguredRules,
           rulesPresentationStore.retainsConfiguredRules(for: profileID)
        {
            RulesPreviewDebugLog.log("commitTradingRulesSnapshot skip retain configured rules")
            return
        }
        if let inputFingerprint,
           TradingRulesComplianceRecomputeCoordinator.shouldSkip(
               profileID: profileID,
               scopeFingerprint: scope.fingerprint,
               inputFingerprint: inputFingerprint
           )
        {
            RulesPreviewDebugLog.log("commitTradingRulesSnapshot skip fingerprint unchanged")
            return
        }
        if loadsTraxsProPreviewSampleOnly {
            RulesPreviewDebugLog.log(
                "commitTradingRulesSnapshot publishing \(RulesPreviewDebugLog.describe(output: output)) store=\(RulesPreviewDebugLog.storeID(rulesPresentationStore))"
            )
        }
        let token = TradingRulesComplianceRecomputeCoordinator.beginPublish()
        let committed = rulesPresentationStore.commit(
            output: output,
            profileID: profileID,
            scope: scope,
            ready: ready,
            inputFingerprint: inputFingerprint,
            generation: token,
            preferencesUnavailable: preferencesUnavailable
        )
        if loadsTraxsProPreviewSampleOnly {
            RulesPreviewDebugLog.log("commitTradingRulesSnapshot commit returned \(committed)")
        }
    }

    private func scheduleTradingRulesFullHydrationIfNeeded(
        output: TradingRulesComplianceSnapshotBuilder.Output,
        profileID: ProfileID
    ) {
        let ownerCount = SessionOwnerTradesStore.shared.cached(for: profileID)?.count ?? 0
        let historyComplete = SessionOwnerTradesStore.shared.isCompleteSnapshot(for: profileID)
        let shouldHydrateFullSnapshot = !isScopeFilteredMetricsLoading
            && !output.insufficientScope
            && preferenceContext == nil
            && (ownerCount == 0 || !historyComplete)
            && !rulesPresentationStore.retainsConfiguredRules(for: profileID)

        guard shouldHydrateFullSnapshot,
              tradingRulesHydrationTask == nil,
              prioritizedOwnerTradesForRulesTask == nil
        else { return }
        let deps = TradingRulesComplianceLoadDependencies(
            detailCache: detailCache,
            tradesRepository: trades,
            tradingPreferences: tradingPreferences
        )
        let baseline = TradingRulesComplianceRecomputeCoordinator.currentGeneration
        let ticket = TradingRulesHydrationTicket()
        let task = Task { [weak self] in
            await self?.ensureTradingRulesComplianceForPresentation(
                dependencies: deps,
                discardIfOlderThan: baseline
            )
            guard let self else { return }
            if self.tradingRulesHydrationTask == ticket.task {
                self.tradingRulesHydrationTask = nil
            }
        }
        ticket.task = task
        tradingRulesHydrationTask = task
    }

    var tradingScorecardScopeLabel: String {
        var parts: [String] = [dateRange.title]
        parts.append(
            OwnerAccountFilterMenuSupport.menuTitle(
                filter: accountFilter,
                accounts: accounts,
                profileID: profileID
            )
        )
        if accountTypeFilter != .all {
            parts.append(accountTypeFilter.title)
        }
        return parts.joined(separator: " · ")
    }

    // MARK: - Format

    static func money(_ value: Decimal) -> String {
        ProfileDisplay.formatMoney(value)
    }

    static func signedMoney(_ value: Decimal) -> String {
        NumberDisplay.signedMoney(value)
    }

    static func factor(_ value: Decimal?) -> String {
        NumberDisplay.factor(value)
    }
}
