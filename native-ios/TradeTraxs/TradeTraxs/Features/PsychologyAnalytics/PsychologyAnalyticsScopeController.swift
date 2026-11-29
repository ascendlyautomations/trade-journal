import Foundation
import Observation

/// Client scope for Psychology Analytics — persisted separately from the dashboard.
@MainActor
@Observable
final class PsychologyAnalyticsScopeController {
    private var traxsProPreviewInitialScopeApplied = false
    private(set) var profileID: ProfileID?
    private(set) var accounts: [TradingAccount] = []

    var accountFilter: DashboardAccountFilter = .all
    var dateRange: DashboardDateRange = .thirtyDays
    var customDateInterval: DateInterval?
    var accountTypeFilter: ProfileStatisticsMetrics.Mode = .all
    var showPublicOnly = false
    var hasUserSelectedDateRange = false

    var draftScopeFilters = DashboardScopeFilterDraft.defaults
    var showsFiltersSheet = false
    var showsTimePeriodSheet = false

    private var recomputeTask: Task<Void, Never>?
    private var recomputeGeneration: UInt64 = 0

    var scopeFilterTimeLabel: String {
        DashboardScopeFilterSupport.compactTimeLabel(
            dateRange: dateRange,
            customInterval: customDateInterval
        )
    }

    var showsTimePeriodFilterIndicator: Bool {
        customDateInterval != nil || hasUserSelectedDateRange
    }

    var showsAdvancedFilterIndicator: Bool {
        accountTypeFilter != .all || showPublicOnly
    }

    var selectedTimePeriodPicker: DashboardTimePeriodPicker {
        DashboardTimePeriodPicker(dateRange: dateRange, usesCustomRange: customDateInterval != nil)
    }

    func hydrate(profileID: ProfileID, accounts: [TradingAccount]) {
        self.profileID = profileID
        self.accounts = accounts
        if TraxsProPreviewSession.shared.isAnyPreviewActive {
            if !traxsProPreviewInitialScopeApplied {
                applyTraxsProPreviewScopeDefaults()
                traxsProPreviewInitialScopeApplied = true
            }
            return
        }
        if let stored = PsychologyAnalyticsScopePersistence.load(profileID: profileID) {
            loadPersistedScope(profileID: profileID, accounts: accounts, stored: stored)
        } else if let dashboard = PsychologyAnalyticsPresentationBridge.dashboardViewModel,
                  dashboard.isPsychologyAnalyticsDashboardSource(profileID: profileID)
        {
            importScope(from: dashboard.clientScopeFilter())
            resetAdvancedScopeFilters()
            persistScope(profileID: profileID)
        } else {
            loadPersistedScope(
                profileID: profileID,
                accounts: accounts,
                stored: DashboardScopeFilterPersistence.load(profileID: profileID)
            )
        }
    }

    func applyTraxsProPreviewScopeDefaults() {
        accountFilter = .all
        dateRange = .oneYear
        customDateInterval = nil
        accountTypeFilter = .all
        showPublicOnly = false
        hasUserSelectedDateRange = false
    }

    func applyTraxsProPreviewScopeDefaultsIfNeeded() {
        guard !traxsProPreviewInitialScopeApplied else { return }
        applyTraxsProPreviewScopeDefaults()
        traxsProPreviewInitialScopeApplied = true
    }

    func resetTraxsProPreviewScopeState() {
        traxsProPreviewInitialScopeApplied = false
    }

    var accountMenuTitle: String {
        OwnerAccountFilterMenuSupport.menuTitle(
            filter: accountFilter,
            accounts: accounts,
            profileID: profileID
        )
    }

    func clientScopeFilter() -> DashboardClientScopeFilter {
        DashboardClientScopeFilter(
            accountFilter: accountFilter,
            dateRange: dateRange,
            customInterval: customDateInterval,
            accountMode: accountTypeFilter,
            showPublicOnly: showPublicOnly,
            linkedAccountModes: Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.mode) }),
            copyTradingGroups: OwnerAccountFilterMenuSupport.copyGroups(for: profileID)
        )
    }

    func resolvedScope(profileID: ProfileID) -> PsychologyAnalyticsScopeResolver.Resolved {
        PsychologyAnalyticsScopeResolver.resolve(
            filter: clientScopeFilter(),
            profileID: profileID,
            accounts: accounts
        )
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

    func setAccountFilter(_ filter: DashboardAccountFilter) {
        let sanitized = OwnerAccountMutationSync.reconciledAccountFilter(
            filter,
            accounts: accounts,
            profileID: profileID
        )
        guard accountFilter != sanitized else { return }
        ExperienceHaptics.play(.selection)
        accountFilter = sanitized
        publishScopeChange()
    }

    func openManageCopyTradingGroups() {
        ExperienceHaptics.play(.selection)
        PsychologyAnalyticsPresentationBridge.dashboardViewModel?
            .openManageCopyTradingGroups()
    }

    func handleCopyTradingGroupsMutation() {
        guard let profileID else { return }
        let sanitized = OwnerAccountMutationSync.reconciledAccountFilter(
            accountFilter,
            accounts: accounts,
            profileID: profileID
        )
        guard sanitized != accountFilter else { return }
        accountFilter = sanitized
        publishScopeChange()
    }

    func handleAccountMutation(detailCache: DetailPresentationCache?) {
        guard let profileID else { return }
        guard let loaded = OwnerAccountMutationSync.sessionAccounts(
            profileID: profileID,
            detailCache: detailCache
        ) else { return }
        accounts = loaded
        OwnerAccountMutationSync.seedDetailCacheIfNeeded(loaded, profileID: profileID, detailCache: detailCache)
        let sanitized = OwnerAccountMutationSync.reconciledAccountFilter(
            accountFilter,
            accounts: loaded,
            profileID: profileID
        )
        guard sanitized != accountFilter else { return }
        accountFilter = sanitized
        publishScopeChange()
    }

    func applyPresetTimePeriod(_ period: DashboardTimePeriodPicker) {
        guard period != .custom else {
            openTimePeriodFilters()
            return
        }
        ExperienceHaptics.play(.selection)
        prepareDraftScopeFilters()
        draftScopeFilters.timePeriod = period
        draftScopeFilters.customStart = nil
        draftScopeFilters.customEnd = nil
        applyTimePeriodFromDraft()
    }

    func openTimePeriodFilters() {
        ExperienceHaptics.play(.selection)
        prepareDraftScopeFilters()
        draftScopeFilters.timePeriod = .custom
        if draftScopeFilters.customStart == nil {
            draftScopeFilters.customStart = customDateInterval?.start ?? Date()
        }
        if draftScopeFilters.customEnd == nil {
            draftScopeFilters.customEnd = customDateInterval?.end ?? Date()
        }
        showsTimePeriodSheet = true
    }

    func applyTimePeriodFromDraft() {
        ExperienceHaptics.play(.selection)
        let draft = draftScopeFilters
        if draft.timePeriod == .custom {
            let start = draft.customStart ?? Date()
            let end = draft.customEnd ?? start
            customDateInterval = DashboardScopeFilterSupport.normalizedCustomInterval(start: start, end: end)
            hasUserSelectedDateRange = true
        } else {
            customDateInterval = nil
            if let range = draft.timePeriod.dateRange {
                dateRange = range
                hasUserSelectedDateRange = true
            }
        }
        showsTimePeriodSheet = false
        publishScopeChange()
    }

    func applyAdvancedFiltersFromDraft() {
        ExperienceHaptics.play(.selection)
        accountTypeFilter = draftScopeFilters.accountType
        showPublicOnly = draftScopeFilters.visibility == .publicOnly
        showsFiltersSheet = false
        publishScopeChange()
    }

    func prepareDraftScopeFilters() {
        draftScopeFilters = DashboardScopeFilterDraft(
            timePeriod: DashboardTimePeriodPicker(dateRange: dateRange, usesCustomRange: customDateInterval != nil),
            customStart: customDateInterval?.start,
            customEnd: customDateInterval?.end,
            accountType: accountTypeFilter,
            visibility: showPublicOnly ? .publicOnly : .allTrades
        )
    }

    func scheduleRecompute(dependencies: PsychologyAnalyticsLoadDependencies) {
        recomputeTask?.cancel()
        recomputeGeneration &+= 1
        let generation = recomputeGeneration
        recomputeTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 280_000_000)
            guard !Task.isCancelled, let self, generation == self.recomputeGeneration else { return }
            await self.performRecompute(dependencies: dependencies, generation: generation)
        }
    }

    func recomputeImmediately(dependencies: PsychologyAnalyticsLoadDependencies) async {
        recomputeTask?.cancel()
        recomputeGeneration &+= 1
        let generation = recomputeGeneration
        await performRecompute(dependencies: dependencies, generation: generation)
    }

    private func performRecompute(
        dependencies: PsychologyAnalyticsLoadDependencies,
        generation: UInt64
    ) async {
        guard let profileID else { return }
        if !TraxsProPreviewSession.shared.isAnyPreviewActive {
            persistScope(profileID: profileID)
        }
        let scope = resolvedScope(profileID: profileID)
        _ = await PsychologyAnalyticsSessionLoader.recompute(
            profileID: profileID,
            scope: scope,
            dependencies: dependencies
        )
        guard generation == recomputeGeneration else { return }
    }

    private func publishScopeChange() {
        guard let profileID else { return }
        if !TraxsProPreviewSession.shared.isAnyPreviewActive {
            persistScope(profileID: profileID)
        }
    }

    private func importScope(from filter: DashboardClientScopeFilter) {
        accountFilter = filter.accountFilter
        dateRange = filter.dateRange
        customDateInterval = filter.customInterval
        accountTypeFilter = filter.accountMode
        showPublicOnly = filter.showPublicOnly
    }

    private func loadPersistedScope(
        profileID: ProfileID,
        accounts: [TradingAccount],
        stored: DashboardScopeFilterPersistence.Stored?
    ) {
        let resolved = PsychologyAnalyticsScopeResolver.resolve(
            profileID: profileID,
            stored: stored,
            linkedAccountModes: Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.mode) })
        )
        importScope(from: resolved.filter)
        accountFilter = DashboardAccountScopePolicy.sanitizedFilter(
            resolved.filter.accountFilter,
            accounts: accounts
        )
        resetAdvancedScopeFilters()
        persistScope(profileID: profileID)
    }

    /// Account type / visibility filters are not exposed on Psychology Analytics; keep scope unrestricted.
    private func resetAdvancedScopeFilters() {
        accountTypeFilter = .all
        showPublicOnly = false
    }

    private func persistScope(profileID: ProfileID) {
        PsychologyAnalyticsScopePersistence.save(
            profileID: profileID,
            stored: DashboardScopeFilterPersistence.Stored(
                dateRangeRaw: dateRange.rawValue,
                customStart: customDateInterval?.start,
                customEnd: customDateInterval?.end,
                accountModeRaw: ProfileStatisticsMetrics.Mode.all.rawValue,
                showPublicOnly: false,
                hasUserSelectedDateRange: hasUserSelectedDateRange,
                accountFilterKey: DashboardScopeFilterPersistence.accountFilterKey(for: accountFilter)
            )
        )
    }
}