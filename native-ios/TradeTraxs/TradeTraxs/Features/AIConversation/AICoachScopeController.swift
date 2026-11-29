import Foundation
import Observation

/// Client scope for General Trade AI and Psychology Coach — never syncs to the dashboard.
@MainActor
@Observable
final class AICoachScopeController {
    let kind: AICoachScopePersistence.CoachKind

    private var traxsProPreviewInitialScopeApplied = false
    private var scopeFiltersLoadedForProfile: ProfileID?
    private(set) var scopeUserEditGeneration: UInt64 = 0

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

    init(kind: AICoachScopePersistence.CoachKind) {
        self.kind = kind
    }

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

    var showsCombinedScopeFilterIndicator: Bool {
        showsTimePeriodFilterIndicator || showsAdvancedFilterIndicator
    }

    /// Load coach-local scope once per profile; does not read live dashboard filters.
    func hydrate(profileID: ProfileID, accounts: [TradingAccount]) {
        self.accounts = accounts
        let needsInitialLoad = self.profileID != profileID || scopeFiltersLoadedForProfile != profileID
        self.profileID = profileID

        if TraxsProPreviewSession.shared.isAnyPreviewActive {
            if !traxsProPreviewInitialScopeApplied {
                applyTraxsProPreviewScopeDefaults()
                traxsProPreviewInitialScopeApplied = true
            }
            return
        }

        if needsInitialLoad {
            loadCoachScopeIfNeeded(profileID: profileID, accounts: accounts)
            scopeFiltersLoadedForProfile = profileID
        } else {
            reconcileAccountFilter(accounts: accounts)
        }
    }

    /// One-shot copy of current dashboard filters for a new chat (independent persisted coach scope).
    func seedScopeFromDashboard() {
        guard let profileID else { return }
        guard !TraxsProPreviewSession.shared.isAnyPreviewActive else { return }
        guard let dashboard = TradingRulesCompliancePresentationBridge.dashboardViewModel,
              dashboard.isTradingRulesComplianceDashboardSource(profileID: profileID)
        else {
            reconcileAccountFilter(accounts: accounts)
            return
        }

        importScope(from: dashboard.clientScopeFilter())
        if let stored = DashboardScopeFilterPersistence.load(profileID: profileID) {
            hasUserSelectedDateRange = stored.hasUserSelectedDateRange == true
        } else {
            hasUserSelectedDateRange = customDateInterval != nil
        }
        reconcileAccountFilter(accounts: accounts)
        persistScope(profileID: profileID)
    }

    func applyTraxsProPreviewScopeDefaults() {
        accountFilter = .all
        dateRange = .oneYear
        customDateInterval = nil
        accountTypeFilter = .all
        showPublicOnly = false
        hasUserSelectedDateRange = false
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
        noteScopeUserEdit()
        publishScopeChange()
    }

    func openManageCopyTradingGroups() {
        ExperienceHaptics.play(.selection)
        TradingRulesCompliancePresentationBridge.dashboardViewModel?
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
        noteScopeUserEdit()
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
        noteScopeUserEdit()
        publishScopeChange()
    }

    func resetDraftScopeFilters() {
        draftScopeFilters = .defaults
    }

    func applyAllFiltersFromDraft() {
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
        accountTypeFilter = draft.accountType
        showPublicOnly = draft.visibility == .publicOnly
        showsFiltersSheet = false
        noteScopeUserEdit()
        publishScopeChange()
    }

    private func noteScopeUserEdit() {
        scopeUserEditGeneration &+= 1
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

    private func loadCoachScopeIfNeeded(profileID: ProfileID, accounts: [TradingAccount]) {
        if let stored = AICoachScopePersistence.load(kind: kind, profileID: profileID) {
            loadPersistedScope(profileID: profileID, accounts: accounts, stored: stored)
            return
        }

        if let dashboard = TradingRulesCompliancePresentationBridge.dashboardViewModel,
           dashboard.isTradingRulesComplianceDashboardSource(profileID: profileID)
        {
            importScope(from: dashboard.clientScopeFilter())
            if let dashStored = DashboardScopeFilterPersistence.load(profileID: profileID) {
                hasUserSelectedDateRange = dashStored.hasUserSelectedDateRange == true
            }
            reconcileAccountFilter(accounts: accounts)
            persistScope(profileID: profileID)
            return
        }

        let resolved = PsychologyAnalyticsScopeResolver.resolve(
            profileID: profileID,
            linkedAccountModes: Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.mode) })
        )
        importScope(from: resolved.filter)
        reconcileAccountFilter(accounts: accounts)
        persistScope(profileID: profileID)
    }

    private func reconcileAccountFilter(accounts: [TradingAccount]) {
        accountFilter = DashboardAccountScopePolicy.sanitizedFilter(accountFilter, accounts: accounts)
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
        stored: DashboardScopeFilterPersistence.Stored
    ) {
        let resolved = PsychologyAnalyticsScopeResolver.resolve(
            profileID: profileID,
            stored: stored,
            linkedAccountModes: Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.mode) })
        )
        importScope(from: resolved.filter)
        if stored.hasUserSelectedDateRange == true {
            hasUserSelectedDateRange = true
        }
        reconcileAccountFilter(accounts: accounts)
    }

    private func persistScope(profileID: ProfileID) {
        AICoachScopePersistence.save(
            kind: kind,
            profileID: profileID,
            stored: DashboardScopeFilterPersistence.Stored(
                dateRangeRaw: dateRange.rawValue,
                customStart: customDateInterval?.start,
                customEnd: customDateInterval?.end,
                accountModeRaw: accountTypeFilter.rawValue,
                showPublicOnly: showPublicOnly,
                hasUserSelectedDateRange: hasUserSelectedDateRange,
                accountFilterKey: DashboardScopeFilterPersistence.accountFilterKey(for: accountFilter)
            )
        )
    }
}