import Foundation
import Observation
import OSLog

@Observable
@MainActor
final class TradeHistoryViewModel {
    enum Phase: Equatable {
        case idle
        case loading
        case loaded
        case failed(String)
    }

    private let trades: any TradeRepository
    private let session: any SessionProviding
    private let detailCache: DetailPresentationCache
    private let tradeDetailRepository: any TradeDetailRepository
    private let navigationCoordinator: NavigationCoordinator
    private let rpc: (any RPCClient)?

    private(set) var phase: Phase = .idle
    private(set) var items: [TradeOwnerJournalSummary] = []
    private(set) var nextCursor: String?
    private(set) var accounts: [TradingAccount] = []
    private(set) var accountNames: [TradingAccountID: String] = [:]
    private(set) var isRefreshing = false
    private(set) var isLoadingMore = false
    private(set) var paginationErrorMessage: String?
    var searchText = ""
    var filters = TradeHistoryFilters()
    var draftFilters = TradeHistoryFilters()
    var showsFilterSheet = false
    var pendingDelete: TradeOwnerJournalSummary?
    var deleteErrorMessage: String?
    var journalSharePresentation: JournalTradeShareSupport.Presentation?

    /// Local-only constraints seeded from Dashboard chart taps (not server filter fields).
    private var localWeekday: Int?
    private var localHour: Int?
    private var localSessionLabel: String?
    /// Dashboard chart drilldown — same authoritative path as weekday/hour/session browse.
    private var launchSeedRequiresAuthoritativeLoad = false

    private var profileID: ProfileID?
    private var loadTask: Task<Void, Never>?
    private var searchTask: Task<Void, Never>?
    private var hasLoaded = false
    private var lastQueryKey: String?
    private var loadGeneration: UInt64 = 0
    private var coldLoadFinished = false
    /// Bumps when copy-trading groups finish loading so list headers can show group names.
    private var copyGroupsDisplayRevision = 0
    #if DEBUG
    private var stageCorrelation: String?
    private var cacheProbeStart: Date?
    #endif

    init(
        trades: any TradeRepository,
        session: any SessionProviding,
        detailCache: DetailPresentationCache,
        tradeDetailRepository: any TradeDetailRepository,
        navigationCoordinator: NavigationCoordinator,
        rpc: (any RPCClient)? = nil
    ) {
        self.trades = trades
        self.session = session
        self.detailCache = detailCache
        self.tradeDetailRepository = tradeDetailRepository
        self.navigationCoordinator = navigationCoordinator
        self.rpc = rpc
    }

    var summary: TradeHistorySummary {
        if DashboardAccountFilterCopyTradingSupport.shouldDedupeCopyMetrics(for: filters.account) {
            _ = copyGroupsDisplayRevision
            return TradeHistorySummary.from(summaries: displayItems.map(\.representative))
        }
        return TradeHistorySummary.from(summaries: items)
    }

    /// Presentation-only grouping, one card per copy action.
    var displayItems: [TradeHistoryDisplayItem] {
        _ = copyGroupsDisplayRevision
        return CopyTradeJournalGrouping.group(
            items,
            accounts: accounts,
            copyGroups: OwnerAccountFilterMenuSupport.copyGroups(for: profileID)
        )
    }

    /// Grid layout, screenshot trades only (independent of the list filter toggle except both require media).
    var gridItems: [TradeOwnerJournalSummary] {
        items.filter { ProfileCardMediaPresence.tradeMedia(in: $0.summary) != nil }
    }

    var gridResultCountLabel: String {
        let count = gridItems.count
        return count == 1 ? "1 trade" : "\(count) trades"
    }

    private var usesJournalSummaryV2: Bool {
        BackendV2FeatureFlags.isEnabled(.tradeJournalSummaryV2)
            && BackendV2FeatureFlags.isEnabled(.tradesList)
    }

    var activeChips: [TradeHistoryFilterChip] {
        var chips = filters.activeChips { displayAccountTitle(for: $0) ?? accountNames[$0] }
        chips.append(contentsOf: dashboardBrowseChips)
        return chips
    }

    private var dashboardBrowseChips: [TradeHistoryFilterChip] {
        var chips: [TradeHistoryFilterChip] = []
        if let weekday = localWeekday, let label = weekdayHeatmapLabel(for: weekday) {
            chips.append(.init(id: "browseWeekday", title: label))
        }
        if let hour = localHour {
            chips.append(.init(id: "browseHour", title: "Hour \(String(format: "%02d", hour))"))
        }
        if let session = localSessionLabel?.trimmingCharacters(in: .whitespacesAndNewlines), !session.isEmpty {
            chips.append(.init(id: "browseSession", title: session))
        }
        return chips
    }

    var showsClearAllChips: Bool {
        activeChips.count >= 2
    }

    var showsFilterIndicator: Bool {
        filters.hasActiveFilterConstraints
    }

    var resultCountLabel: String {
        let count = resolvedResultTradeCount
        return count == 1 ? "1 trade" : "\(count) trades"
    }

    /// Total trades for the current query, not limited to the loaded page.
    private var resolvedResultTradeCount: Int {
        if hasActiveQuery || hasLocalBrowseConstraints {
            if let count = matchingTradeCountFromCompleteOwnerCache() {
                return count
            }
        } else if let profileID,
                  let meta = SessionOwnerTradesStore.shared.snapshotMetadata(for: profileID)
        {
            return meta.totalTradeCount
        } else if let count = matchingTradeCountFromCompleteOwnerCache() {
            return count
        }

        return items.count
    }

    private func matchingTradeCountFromCompleteOwnerCache() -> Int? {
        guard let profileID else { return nil }
        guard SessionOwnerTradesStore.shared.isCompleteSnapshot(for: profileID),
              let ownerTrades = SessionOwnerTradesStore.shared.cached(for: profileID)
        else { return nil }

        if hasLocalBrowseConstraints {
            return TradeHistoryOwnerSeed.page(
                from: ownerTrades,
                query: currentQuery,
                limit: .max,
                context: matchContext,
                tradeFilter: localBrowseTradeFilter()
            )
            .items
            .count
        }
        return TradeHistoryOwnerSeed.matchingCount(
            from: ownerTrades,
            query: currentQuery,
            context: matchContext
        )
    }

    var accountMenuTitle: String {
        OwnerAccountFilterMenuSupport.menuTitle(
            filter: filters.account,
            accounts: accounts,
            profileID: profileID
        )
    }

    var accountsForMenu: [TradingAccount] {
        let selectedID = tradesJournalEligibleSelectedAccountID()
        let visible = OwnerAccountDropdownSupport.menuAccounts(
            profileID: profileID,
            fallback: accounts,
            preservingSelection: selectedID
        )
        return DashboardAccountScopePolicy.menuAccounts(
            from: visible,
            preservingSelection: selectedID
        )
    }

    var ownerAccountsProfileID: ProfileID? { profileID }

    /// Owner journal / filter labels, `Name • Number`.
    func displayAccountTitle(for accountID: TradingAccountID?) -> String? {
        guard let accountID else { return nil }
        if let account = accounts.first(where: { $0.id == accountID }) {
            return TradingAccountDisplay.optionalTitle(
                name: account.name,
                accountNumber: account.accountNumber,
                audience: .owner
            )
        }
        return TradingAccountDisplay.optionalTitle(
            name: accountNames[accountID],
            audience: .owner
        )
    }

    var isEmptyJournal: Bool {
        phase == .loaded && items.isEmpty && !hasActiveQuery && !hasLocalBrowseConstraints
    }

    var isEmptyFiltered: Bool {
        phase == .loaded && items.isEmpty && (hasActiveQuery || hasLocalBrowseConstraints)
    }

    var hasActiveQuery: Bool {
        !searchText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            || filters.hasActiveFilterConstraints
    }

    private var matchContext: TradeHistoryMatchContext {
        var context = TradeHistoryMatchContext()
        context.accountTitles = accountNames
        context.accountModes = Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.mode) })
        context.copyTradingGroups = OwnerAccountFilterMenuSupport.copyGroups(for: profileID)
        context.accountShowInDropdowns = TradingAccountCombinedAllAccountsVisibility.map(from: accounts)
        return context
    }

    /// Journal rows that match the active query (filters + search), including Picture Only via ``TradeHistoryLocalMatch``.
    /// RPC list bootstrap does not yet pass `pictureOnly` server-side; this keeps every load path consistent.
    private func journalSummariesMatchingQuery(
        _ summaries: [TradeOwnerJournalSummary],
        query: TradeHistoryQuery
    ) -> [TradeOwnerJournalSummary] {
        summaries.filter { summary in
            TradeHistoryLocalMatch.matches(summary, query: query, context: matchContext)
                && matchesLocalBrowseConstraints(summary)
        }
    }

    private var hasLocalBrowseConstraints: Bool {
        localWeekday != nil || localHour != nil || localSessionLabel != nil
    }

    var canLoadMore: Bool { nextCursor != nil && !isLoadingMore }

    func loadIfNeeded() {
        if TradeHistoryLaunchSeed.hasPending {
            reloadForPendingLaunchSeed()
            return
        }
        if hasLoaded, loadTask == nil {
            #if DEBUG
            TradeHistoryLoadProbe.beginLoad()
            TradeHistoryLoadProbe.markCacheHit()
            TradeHistoryLoadProbe.markFirstUsefulRender()
            #endif
            SessionNetworkProbe.record(.cacheHit, resource: "trades.history.vm")
            return
        }
        if coldLoadFinished, !hasLoaded {
            return
        }
        guard loadTask == nil else { return }
        loadGeneration &+= 1
        let generation = loadGeneration
        loadTask = Task { await performLoad(reason: "open", preserveScroll: false, generation: generation) }
    }

    /// Dashboard opened another chart drilldown while Trade History is still mounted.
    func handleLaunchSeedFromNavigation() {
        guard TradeHistoryLaunchSeed.hasPending else { return }
        reloadForPendingLaunchSeed()
    }

    /// Dashboard account picker changed while Trade History remains on the stack.
    func handleDashboardAccountFilterSeedFromNavigation() {
        guard applyDashboardDestinationAccountFilterIfNeeded(forceReload: true) else { return }
        loadTask?.cancel()
        loadGeneration &+= 1
        let generation = loadGeneration
        loadTask = Task {
            await performLoad(reason: "account", preserveScroll: false, generation: generation)
        }
    }

    private func reloadForPendingLaunchSeed() {
        hasLoaded = false
        coldLoadFinished = false
        lastQueryKey = nil
        loadTask?.cancel()
        loadGeneration &+= 1
        let generation = loadGeneration
        loadTask = Task {
            await performLoad(reason: "open", preserveScroll: false, generation: generation)
        }
    }

    func refresh() async {
        coldLoadFinished = false
        loadGeneration &+= 1
        let generation = loadGeneration
        await UncancelledRefresh.run { [weak self] in
            guard let self else { return }
            await self.reload(reason: "refresh", preserveScroll: false, generation: generation)
        }
    }

    func searchChanged() {
        searchTask?.cancel()
        #if DEBUG
        TradeHistoryLoadProbe.markCancelled()
        #endif
        searchTask = Task {
            try? await Task.sleep(nanoseconds: 280_000_000)
            guard !Task.isCancelled else { return }
            await reload(reason: "search")
        }
    }

    func setAccountFilter(_ filter: DashboardAccountFilter) {
        let resolved = OwnerAccountMutationSync.reconciledAccountFilter(
            filter,
            accounts: accounts,
            profileID: profileID
        )
        guard filters.account != resolved else { return }
        ExperienceHaptics.play(.selection)
        filters.account = resolved
        Task { await reload(reason: "account") }
    }

    func openManageAccounts() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.pushHome(.settings(.tradingAccounts))
    }

    func openManageCopyTradingGroups() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.pushHome(.settings(.copyTradingAccounts))
    }

    func openFilters() {
        ExperienceHaptics.play(.selection)
        draftFilters = filters
        let hadLegacyNumericBounds = draftFilters.pnlMin != nil
            || draftFilters.pnlMax != nil
            || draftFilters.rrMin != nil
            || draftFilters.rrMax != nil
        draftFilters.pnlMin = nil
        draftFilters.pnlMax = nil
        draftFilters.rrMin = nil
        draftFilters.rrMax = nil
        if hadLegacyNumericBounds {
            filters = draftFilters
            Task { await reload(reason: "filters") }
        }
        showsFilterSheet = true
    }

    func openBacktestLab() {
        ExperienceHaptics.play(.selection)
        if ProAccessGate.presentFeatureIfNeeded(.backtestLab, profileID: ownerAccountsProfileID) {
            return
        }
        navigationCoordinator.pushHome(.backtest)
    }

    func openTradeAIHub() {
        ExperienceHaptics.play(.selection)
        if AICoachAccessGate.presentLockedGateIfNeeded(coach: .generalTrade) {
            return
        }
        navigationCoordinator.pushHome(.generalTradeCoach)
    }

    func applyDraftFilters() {
        ExperienceHaptics.play(.selection)
        draftFilters.pnlMin = nil
        draftFilters.pnlMax = nil
        draftFilters.rrMin = nil
        draftFilters.rrMax = nil
        filters = draftFilters
        showsFilterSheet = false
        Task { await reload(reason: "filters") }
    }

    func resetDraftFilters() {
        draftFilters.reset()
    }

    func clearAllFilters() {
        ExperienceHaptics.play(.selection)
        filters.reset()
        searchText = ""
        clearLocalBrowseConstraints()
        Task { await reload(reason: "clear") }
    }

    func removeChip(_ chip: TradeHistoryFilterChip) {
        ExperienceHaptics.play(.selection)
        switch chip.id {
        case "browseWeekday":
            localWeekday = nil
        case "browseHour":
            localHour = nil
        case "browseSession":
            localSessionLabel = nil
        default:
            filters.clearChip(id: chip.id)
        }
        Task { await reload(reason: "chip") }
    }

    private func clearLocalBrowseConstraints() {
        localWeekday = nil
        localHour = nil
        localSessionLabel = nil
    }

    @discardableResult
    private func applyDashboardDestinationAccountFilterIfNeeded(forceReload: Bool) -> Bool {
        guard !launchSeedRequiresAuthoritativeLoad else { return false }
        guard let inherited = DashboardDestinationAccountFilterSeed.consume() else { return false }
        let resolved = DashboardDestinationAccountFilterImport.reconciledFilter(
            inherited,
            accounts: accounts,
            profileID: profileID
        )
        guard filters.account != resolved else { return false }
        filters.account = resolved
        if forceReload {
            hasLoaded = false
            coldLoadFinished = false
            lastQueryKey = nil
        }
        return true
    }

    private func applyLaunchSeedIfNeeded() {
        guard let seed = TradeHistoryLaunchSeed.consume() else { return }
        launchSeedRequiresAuthoritativeLoad = true
        filters = seed.filters
        if filters.holdDurationBucket == nil, let range = seed.holdSecondsRange {
            filters.holdDurationBucket = TradeHistoryHoldDurationBuckets.dashboardLabels.first { label in
                TradeHistoryHoldDurationBuckets.range(forLabel: label) == range
            }
        }
        searchText = seed.searchText
        localWeekday = seed.weekday
        localHour = seed.hour
        localSessionLabel = {
            guard let raw = seed.sessionLabel?.trimmingCharacters(in: .whitespacesAndNewlines),
                  !raw.isEmpty
            else { return nil }
            return raw
        }()
        hasLoaded = false
        lastQueryKey = nil
    }

    private static func dashboardFuturesWeekday(for trade: Trade) -> Int? {
        guard let key = DashboardTradingDayKey.key(for: trade) else { return nil }
        let parts = key.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        let calendar = TradingReportPeriods.eastern
        guard let date = calendar.date(from: DateComponents(
            calendar: calendar,
            timeZone: calendar.timeZone,
            year: parts[0],
            month: parts[1],
            day: parts[2],
            hour: 12
        )) else { return nil }
        return calendar.component(.weekday, from: date)
    }

    private func weekdayHeatmapLabel(for weekday: Int) -> String? {
        switch weekday {
        case 1: return "Sun"
        case 2: return "Mon"
        case 3: return "Tue"
        case 4: return "Wed"
        case 5: return "Thu"
        case 6: return "Fri"
        case 7: return "Sat"
        default: return nil
        }
    }

    private func localBrowseTradeFilter() -> ((Trade) -> Bool)? {
        guard hasLocalBrowseConstraints else { return nil }
        return { [self] trade in
            matchesLocalBrowseTrade(trade)
        }
    }

    private func matchesLocalBrowseTrade(_ trade: Trade) -> Bool {
        if let weekday = localWeekday {
            if Self.dashboardFuturesWeekday(for: trade) != weekday { return false }
        }
        if let hour = localHour {
            let eastern = TradingReportPeriods.eastern
            let value = eastern.component(.hour, from: trade.entryAt)
            if value != hour { return false }
        }
        if let session = localSessionLabel {
            let label = trade.sessionLabel ?? ""
            if !label.localizedCaseInsensitiveContains(session) { return false }
        }
        return true
    }

    private func matchesLocalBrowseConstraints(_ item: TradeOwnerJournalSummary) -> Bool {
        let trade = TradeSummaryMapper.listMatchTrade(from: item)
        if let weekday = localWeekday {
            if Self.dashboardFuturesWeekday(for: trade) != weekday { return false }
        }
        if let hour = localHour {
            let eastern = TradingReportPeriods.eastern
            let value = eastern.component(.hour, from: trade.entryAt)
            if value != hour { return false }
        }
        if let session = localSessionLabel {
            let label = trade.sessionLabel ?? ""
            if !label.localizedCaseInsensitiveContains(session) { return false }
        }
        return true
    }

    func loadMoreIfNeeded(currentTradeID: TradeID?) async {
        guard hasLoaded, !isLoadingMore, let cursor = nextCursor else { return }
        guard let currentTradeID, items.last?.id == currentTradeID else { return }
        guard let profileID else { return }

        isLoadingMore = true
        defer { isLoadingMore = false }
        do {
            #if DEBUG
            TradeHistoryLoadProbe.markRequest()
            #endif

            if (!usesJournalSummaryV2 || hasLocalBrowseConstraints || filters.pictureOnly),
               OwnerTradeCacheCompleteness.canPaginateFromOwnerCache(
                   metadata: SessionOwnerTradesStore.shared.snapshotMetadata(for: profileID)
               ),
               let ownerTrades = SessionOwnerTradesStore.shared.cached(for: profileID)
            {
                let seeded = TradeHistoryOwnerSeed.page(
                    from: ownerTrades,
                    query: currentQuery,
                    limit: items.count + 40,
                    context: matchContext,
                    tradeFilter: localBrowseTradeFilter()
                )
                let newItems = Array(seeded.items.dropFirst(items.count).map(TradeSummaryMapper.ownerJournal(fromListTrade:)))
                if !newItems.isEmpty {
                    appendUnique(newItems)
                    nextCursor = seeded.nextCursor
                    paginationErrorMessage = nil
                    #if DEBUG
                    TradeHistoryLoadProbe.markPageSize(newItems.count)
                    #endif
                    return
                }
            }

            if !hasLocalBrowseConstraints,
               let rpc,
               let applied = try? await TradesListBootstrapLoader.load(
                   viewerID: profileID,
                   rpc: rpc,
                   detailCache: detailCache,
                   query: currentQuery,
                   limit: 40,
                   cursor: cursor
               )
            {
                appendUnique(journalSummariesMatchingQuery(applied.summaries, query: currentQuery))
                nextCursor = applied.nextCursor
                paginationErrorMessage = nil
                #if DEBUG
                TradeHistoryLoadProbe.markPageSize(applied.summaries.count)
                #endif
                return
            }

            let page = try await trades.tradeHistory(
                ownedBy: profileID,
                query: currentQuery,
                page: PageRequest(cursor: cursor, limit: 40)
            )
            let before = items.count
            appendUnique(
                journalSummariesMatchingQuery(
                    page.items.map(TradeSummaryMapper.ownerJournal(fromListTrade:)),
                    query: currentQuery
                )
            )
            nextCursor = page.nextCursor
            paginationErrorMessage = nil
            if items.count == before, nextCursor != nil, case .all = filters.account {
                await advancePastEmptyVisiblePages(maxPages: Self.hiddenAccountPageDrainLimit)
            }
            #if DEBUG
            TradeHistoryLoadProbe.markPageSize(page.items.count)
            #endif
        } catch {
            paginationErrorMessage = ProfileSectionSupport.message(for: error)
        }
    }

    func openTrade(_ item: TradeOwnerJournalSummary) {
        FirstTradeDetailCoachmarkStore.shared.completeIfOpeningTrade(item.id)
        ExperienceHaptics.play(.selection)
        detailCache.seedPresentationSeed(TradeSummaryMapper.presentationSeed(from: item))
        if let accountID = item.accountID, let name = accountNames[accountID] {
            detailCache.seedAccountName(name, for: accountID)
        }
        navigationCoordinator.open(.home(.tradeDetail(item.id)))
    }

    func editTrade(_ item: TradeOwnerJournalSummary) {
        ExperienceHaptics.play(.selection)
        Task {
            do {
                _ = try await tradeDetailRepository.load(tradeID: item.id, policy: .default)
                navigationCoordinator.editTrade(item.id)
            } catch {
                paginationErrorMessage = ProfileSectionSupport.message(for: error)
                ExperienceHaptics.play(.warning)
            }
        }
    }

    func shareTrade(_ item: TradeOwnerJournalSummary) {
        ExperienceHaptics.play(.selection)
        journalSharePresentation = JournalTradeShareSupport.presentation(for: item.summary)
    }

    func applyOwnerTradeVisibilityUpdate(_ trade: Trade) {
        guard journalSharePresentation?.ownerAccess.tradeID == trade.id else { return }
        journalSharePresentation = JournalTradeShareSupport.presentation(for: trade)
    }

    func requestDelete(_ item: TradeOwnerJournalSummary) {
        ExperienceHaptics.play(.warning)
        TradeDeleteConfirmationPresenter.scheduleConfirmation { [weak self] in
            self?.pendingDelete = item
        }
    }

    func confirmDelete(item explicitItem: TradeOwnerJournalSummary? = nil) async {
        let item = explicitItem ?? pendingDelete
        guard let item else { return }
        pendingDelete = nil
        deleteErrorMessage = nil
        let previous = TradeSummaryMapper.listMatchTrade(from: item)
        let owner: ProfileID
        if let profileID {
            owner = profileID
        } else if let userID = await session.currentUserID {
            owner = ProfileID(userID.rawValue)
        } else {
            deleteErrorMessage = SessionViewerIdentity.sessionUnavailableMessage
            ExperienceHaptics.play(.warning)
            return
        }
        let removedIndex = items.firstIndex { $0.id == item.id }
        items.removeAll { $0.id == item.id }
        persistSnapshot()
        do {
            try await OwnerTradeDeletionService.deleteOwnedTrade(
                tradeID: item.id,
                owner: owner,
                previous: previous,
                trades: trades,
                session: session,
                detailCache: detailCache,
                tradeDetailRepository: tradeDetailRepository
            )
            ExperienceHaptics.play(.success)
        } catch {
            if let removedIndex {
                items.insert(item, at: min(removedIndex, items.count))
            } else {
                items.append(item)
                items = TradeHistorySortSupport.sorted(items, sort: filters.sort)
            }
            persistSnapshot()
            deleteErrorMessage = ProfileSectionSupport.message(for: error)
            ExperienceHaptics.play(.warning)
        }
    }

    func addTrade() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.openCompose(.trade)
    }

    func handleJournalMutation() {
        switch TradeJournalMutationStore.shared.latest {
        case .created(let trade), .updated(let trade):
            if trade.mode == .backtest {
                items.removeAll { $0.id == trade.id }
                persistSnapshot()
                return
            }
            if let profileID,
               let snap = TradeHistorySessionStore.shared.restore(
                   profileID: profileID,
                   filters: filters,
                   searchText: searchText
               )
            {
                applySnapshot(snap)
                return
            }
            guard hasLoaded, trade.ownerProfileID == profileID else { return }
            let summary = TradeSummaryMapper.ownerJournal(fromListTrade: trade)
            if TradeHistoryLocalMatch.matches(summary, query: currentQuery, context: matchContext) {
                items.removeAll { $0.id == summary.id }
                items.insert(summary, at: 0)
                items = TradeHistorySortSupport.sorted(items, sort: filters.sort)
                detailCache.seed(journalSummaries: [summary])
                persistSnapshot()
                #if DEBUG
                TradeSummaryJournalTelemetry.recordMutationPatch(tradeID: summary.id, action: "upsert")
                #endif
            } else {
                items.removeAll { $0.id == summary.id }
                persistSnapshot()
                #if DEBUG
                TradeSummaryJournalTelemetry.recordMutationPatch(tradeID: summary.id, action: "remove")
                #endif
            }
        case .deleted(let id, let owner):
            if owner == profileID {
                items.removeAll { $0.id == id }
                persistSnapshot()
            }
        case .bulkImport:
            guard hasLoaded else { return }
            Task { await reload(reason: "mutation", preserveScroll: true) }
        case .none:
            break
        }
    }

    func handleCopyTradingGroupsMutation() {
        guard profileID != nil else { return }
        copyGroupsDisplayRevision &+= 1
        reconcileAccountFilterIfNeeded(reloadIfChanged: true)
        Task { await prefetchCopyGroupsForDisplay() }
    }

    func handleAccountMutation() {
        guard let profileID else { return }
        guard let loaded = OwnerAccountMutationSync.sessionAccounts(
            profileID: profileID,
            detailCache: detailCache
        ) else {
            guard hasLoaded else { return }
            Task { await hydrateAccountsFromSession(for: profileID) }
            return
        }
        applyAccountList(loaded)
        OwnerAccountMutationSync.seedDetailCacheIfNeeded(loaded, profileID: profileID, detailCache: detailCache)
        reconcileAccountFilterIfNeeded(reloadIfChanged: true)
        refilterLoadedItemsAfterAccountMutation()
    }

    private var lastDropdownVisibilityFingerprint: String?

    private static func dropdownVisibilityFingerprint(for accounts: [TradingAccount]) -> String {
        accounts
            .map { "\($0.id.rawValue):\($0.showInAccountDropdowns)" }
            .sorted()
            .joined(separator: "|")
    }

    private func refilterLoadedItemsAfterAccountMutation() {
        guard hasLoaded, profileID != nil else { return }
        let fingerprint = Self.dropdownVisibilityFingerprint(for: accounts)
        guard let prior = lastDropdownVisibilityFingerprint else {
            lastDropdownVisibilityFingerprint = fingerprint
            return
        }
        guard prior != fingerprint else {
            persistSnapshot()
            return
        }
        lastDropdownVisibilityFingerprint = fingerprint
        items = journalSummariesMatchingQuery(items, query: currentQuery)
        guard case .all = filters.account else {
            persistSnapshot()
            return
        }
        Task { await reload(reason: "account", preserveScroll: true) }
    }

    private static let hiddenAccountPageDrainLimit = 6

    private func advancePastEmptyVisiblePages(maxPages: Int) async {
        guard let profileID else { return }
        let generation = loadGeneration
        var pages = 0
        while items.isEmpty, let cursor = nextCursor, pages < maxPages {
            pages += 1
            do {
                let page = try await trades.tradeHistory(
                    ownedBy: profileID,
                    query: currentQuery,
                    page: PageRequest(cursor: cursor, limit: 40)
                )
                guard generation == loadGeneration else { return }
                let visible = journalSummariesMatchingQuery(
                    page.items.map(TradeSummaryMapper.ownerJournal(fromListTrade:)),
                    query: currentQuery
                )
                if !visible.isEmpty {
                    items = TradeHistorySortSupport.sorted(
                        visible,
                        sort: filters.sort
                    )
                }
                nextCursor = page.nextCursor
                if page.items.isEmpty { break }
            } catch {
                paginationErrorMessage = ProfileSectionSupport.message(for: error)
                break
            }
        }
        if !items.isEmpty || nextCursor == nil {
            phase = .loaded
            persistSnapshot()
        }
    }

    // MARK: - Private

    private var currentQuery: TradeHistoryQuery {
        TradeHistoryQuery(filters: filters, searchText: searchText)
    }

    private func reload(reason: String, preserveScroll: Bool = false, generation: UInt64? = nil) async {
        loadTask?.cancel()
        let activeGeneration = generation ?? {
            loadGeneration &+= 1
            return loadGeneration
        }()
        let task = Task { await performLoad(reason: reason, preserveScroll: preserveScroll, generation: activeGeneration) }
        loadTask = task
        await task.value
    }

    private func performLoad(reason: String, preserveScroll: Bool, generation: UInt64) async {
        // Dashboard chart taps seed filters before the first history load.
        if reason == "open" {
            applyLaunchSeedIfNeeded()
            applyDashboardDestinationAccountFilterIfNeeded(forceReload: true)
        }

        #if DEBUG
        if reason == "open" {
            TradeHistoryLoadProbe.beginSession()
            TradeHistoryLoadProbe.markFilterStrategy(
                server: [
                    "account", "visibility", "created_at", "direction", "pnl",
                    "ticker/notes/account_name/strategy ilike", "sort keyset", "exclude backtest",
                ],
                local: ["dev fixtures only", "dashboard browse seed"]
            )
            cacheProbeStart = Date()
        } else {
            TradeHistoryLoadProbe.beginLoad()
        }
        stageCorrelation = DataLoadStageProbe.begin("trades.history")
        DataLoadStageProbe.trace(correlation: stageCorrelation!, stage: "cache.lookup.started")
        #endif

        defer {
            loadTask = nil
            if reason == "open" {
                coldLoadFinished = true
                launchSeedRequiresAuthoritativeLoad = false
            }
            #if DEBUG
            if let stageCorrelation {
                DataLoadStageProbe.end(
                    correlation: stageCorrelation,
                    terminal: phase == .loaded ? "trades.history.loaded" : "trades.history.terminal"
                )
            }
            #endif
        }

        let userID = await session.currentUserID
        let demoActive = AppLaunchController.shared.isDemoExperienceActive
        guard case .viewer(let profileID) = SessionViewerIdentity.resolve(
            userID: userID,
            demoExperienceActive: demoActive
        ) else {
            if !hasLoaded {
                phase = .failed(SessionViewerIdentity.sessionUnavailableMessage)
            }
            return
        }
        guard generation == loadGeneration else { return }
        self.profileID = profileID

        // Session store survives ViewModel recreation on push/pop (profile-scoped key).
        // Snapshot only holds trades/filters, accounts live in SessionAccountsStore (Dashboard).
        // Skip restore when chart browse is active (dashboard drilldown seeds).
        let browseAuthoritative = hasLocalBrowseConstraints || launchSeedRequiresAuthoritativeLoad
        if reason == "open",
           !browseAuthoritative,
           let snap = TradeHistorySessionStore.shared.restore(
               profileID: profileID,
               filters: filters,
               searchText: searchText
           )
        {
            guard generation == loadGeneration else { return }
            #if DEBUG
            DataLoadStageProbe.trace(correlation: stageCorrelation!, stage: "cache.hit", detail: "sessionStore")
            #endif
            applySnapshot(snap)
            await hydrateAccountsFromSession(for: profileID)
            return
        }

        let query = currentQuery
        let queryKey = TradeHistorySessionStore.queryKey(
            profileID: profileID,
            filters: filters,
            searchText: searchText
        )
        let hydrate = SessionOwnerTradesStore.shared.hydrateFromDiskIfNeeded(
            for: profileID,
            detailCache: detailCache
        )

        if Self.canUseOwnerTradeSeed(reason: reason),
           TradeHistoryOwnerSeed.canSeed(
               query: query,
               hasLocalBrowseConstraints: browseAuthoritative
           ),
           let ownerTrades = SessionOwnerTradesStore.shared.cached(for: profileID)
        {
            let seeded = TradeHistoryOwnerSeed.page(
                from: ownerTrades,
                query: query,
                limit: 40,
                context: matchContext,
                tradeFilter: localBrowseTradeFilter()
            )
            let metadata = SessionOwnerTradesStore.shared.snapshotMetadata(for: profileID)
            let complete = SessionOwnerTradesStore.shared.isCompleteSnapshot(for: profileID)
            let canSeedFirstPage = OwnerTradeCacheCompleteness.canSeedTradeHistoryFirstPage(
                metadata: metadata,
                seededItemCount: seeded.items.count
            ) || (browseAuthoritative && complete)
            if (!usesJournalSummaryV2 || browseAuthoritative || query.filters.pictureOnly),
               canSeedFirstPage
            {
                #if DEBUG
                DataLoadStageProbe.trace(
                    correlation: stageCorrelation!,
                    stage: "cache.hit",
                    detail: "ownerTrades count=\(seeded.items.count) complete=true"
                )
                let probeMs = cacheProbeStart.map {
                    Int(Date().timeIntervalSince($0) * 1000)
                } ?? 0
                TradeHistoryCacheProbe.recordDiskHit(
                    complete: complete,
                    trades: seeded.items.count,
                    firstRenderMs: probeMs
                )
                #endif
                guard generation == loadGeneration else { return }
                async let accountsTask = hydrateAccountsFromSession(for: profileID)
                items = journalSummariesMatchingQuery(
                    seeded.items.map(TradeSummaryMapper.ownerJournal(fromListTrade:)),
                    query: query
                )
                nextCursor = seeded.nextCursor
                detailCache.seed(journalSummaries: items)
                hasLoaded = true
                lastQueryKey = queryKey
                phase = .loaded
                await accountsTask
                persistSnapshot()
                SessionNetworkProbe.record(
                    .cacheHit,
                    resource: "trades.history",
                    detail: "ownerTradesSeed complete hydrated=\(hydrate.hydrated)"
                )
                #if DEBUG
                TradeHistoryLoadProbe.markPageSize(items.count)
                TradeHistoryLoadProbe.markFirstUsefulRender()
                #endif
                return
            }
            #if DEBUG
            if reason == "open" {
                TradeHistoryCacheProbe.recordNetworkRequired(
                    reason: complete ? "queryCoverageUncertain" : "incompleteOwnerSnapshot"
                )
            }
            #endif
        } else if reason == "open" {
            #if DEBUG
            TradeHistoryCacheProbe.recordNetworkRequired(reason: "noOwnerCache")
            #endif
        }

        if !preserveScroll,
           !browseAuthoritative,
           queryKey == lastQueryKey,
           hasLoaded,
           !items.isEmpty,
           reason == "open"
        {
            #if DEBUG
            TradeHistoryLoadProbe.markCacheHit()
            TradeHistoryLoadProbe.markFirstUsefulRender()
            #endif
            await hydrateAccountsFromSession(for: profileID)
            return
        }

        if items.isEmpty {
            phase = .loading
        } else if reason == "refresh" {
            isRefreshing = true
        }

        if ProfileSectionSupport.isLocalDevelopmentProfile(profileID) {
            let latestUserID = await session.currentUserID
            guard generation == loadGeneration else { return }
            guard SessionViewerIdentity.shouldCommit(
                resolved: profileID,
                userID: latestUserID,
                demoExperienceActive: AppLaunchController.shared.isDemoExperienceActive
            ) else {
                if let latestUserID, ProfileID(latestUserID.rawValue) != profileID {
                    await performLoad(reason: reason, preserveScroll: preserveScroll, generation: generation)
                } else if !hasLoaded {
                    phase = .failed(SessionViewerIdentity.sessionUnavailableMessage)
                }
                return
            }
            applyFixtures(profileID: profileID)
            hasLoaded = true
            lastQueryKey = queryKey
            phase = .loaded
            paginationErrorMessage = nil
            isRefreshing = false
            return
        }

        do {
            #if DEBUG
            TradeHistoryLoadProbe.markRequest()
            if reason == "open", !TradeHistoryCacheProbe.networkRequired {
                TradeHistoryCacheProbe.recordNetworkRequired(reason: "authoritativeFetch")
            }
            #endif

            if !hasLocalBrowseConstraints,
               let rpc,
               let applied = try? await TradesListBootstrapLoader.load(
                   viewerID: profileID,
                   rpc: rpc,
                   detailCache: detailCache,
                   query: query,
                   limit: 40,
                   cursor: nil
               )
            {
                guard generation == loadGeneration, !Task.isCancelled else { return }
                applyAccountList(applied.accounts)
                items = journalSummariesMatchingQuery(applied.summaries, query: query)
                nextCursor = applied.nextCursor
                hasLoaded = true
                lastQueryKey = queryKey
                phase = .loaded
                paginationErrorMessage = nil
                persistSnapshot()
                SessionNetworkProbe.record(
                    .networkFetch,
                    resource: "trades.history.rpc",
                    detail: "reason=\(reason) count=\(applied.summaries.count)"
                )
                #if DEBUG
                TradeHistoryLoadProbe.markPageSize(items.count)
                TradeHistoryLoadProbe.markFirstUsefulRender()
                #endif
                isRefreshing = false
                return
            }

            async let accountsTask = hydrateAccountsFromSession(for: profileID)

            if ProfileSectionSupport.isLocalDevelopmentProfile(profileID) {
                await loadAccounts(for: profileID)
                applyFixtures(profileID: profileID)
                hasLoaded = true
                lastQueryKey = queryKey
                phase = .loaded
                isRefreshing = false
                persistSnapshot()
                #if DEBUG
                TradeHistoryLoadProbe.markFirstUsefulRender()
                #endif
                return
            }

            #if DEBUG
            DataLoadStageProbe.trace(correlation: stageCorrelation!, stage: "request.started")
            #endif
            async let tradesTask = trades.tradeHistory(
                ownedBy: profileID,
                query: query,
                page: PageRequest(limit: 40)
            )
            let page = try await tradesTask
            guard generation == loadGeneration, !Task.isCancelled else { return }
            await accountsTask
            if accounts.isEmpty {
                await loadAccounts(for: profileID)
            }

            items = journalSummariesMatchingQuery(
                page.items.map(TradeSummaryMapper.ownerJournal(fromListTrade:)),
                query: query
            )
            nextCursor = page.nextCursor
            detailCache.seed(journalSummaries: items)
            hasLoaded = true
            lastQueryKey = queryKey
            phase = .loaded
            paginationErrorMessage = nil
            if items.isEmpty, nextCursor != nil, case .all = filters.account {
                await advancePastEmptyVisiblePages(maxPages: Self.hiddenAccountPageDrainLimit)
            }
            persistSnapshot()
            SessionNetworkProbe.record(
                .networkFetch,
                resource: "trades.history",
                detail: "reason=\(reason) count=\(page.items.count)"
            )
            #if DEBUG
            TradeHistoryLoadProbe.markPageSize(page.items.count)
            TradeHistoryLoadProbe.markFirstUsefulRender()
            AppLog.networking.info(
                "TradeHistory loaded reason=\(reason, privacy: .public) count=\(page.items.count, privacy: .public) hasMore=\(page.nextCursor != nil, privacy: .public)"
            )
            #endif
        } catch is CancellationError {
            #if DEBUG
            TradeHistoryLoadProbe.markCancelled()
            #endif
        } catch {
            let friendly = ProfileSectionSupport.message(for: error)
            if items.isEmpty {
                phase = .failed(friendly)
            }
            paginationErrorMessage = friendly
        }
        isRefreshing = false
    }

    private func loadAccounts(for profileID: ProfileID) async {
        do {
            let loaded = try await SessionAccountsStore.shared.accounts(
                for: profileID,
                detailCache: detailCache,
                repository: trades,
                forceNetwork: false,
                requiresFullOwnerSnapshot: true
            )
            applyAccountList(loaded)
        } catch {
            // Prefer any session/detail seed over wiping the menu empty.
            if accounts.isEmpty {
                applyAccountsFromLocalSession(profileID: profileID)
            }
        }
    }

    private func loadAccountsOnly() async {
        guard let profileID else { return }
        do {
            let loaded = try await SessionAccountsStore.shared.accounts(
                for: profileID,
                detailCache: detailCache,
                repository: trades,
                forceNetwork: true,
                requiresFullOwnerSnapshot: true
            )
            applyAccountList(loaded)
        } catch {
            // keep existing
        }
    }

    /// Cache-only hydrate for snapshot / early-open paths, never forces network.
    /// Dashboard already primed ``SessionAccountsStore``; Trades must reuse it.
    private func hydrateAccountsFromSession(for profileID: ProfileID) async {
        if applyAccountsFromLocalSession(profileID: profileID) {
            return
        }
        // Miss in memory/detail, SessionAccountsStore may still serve disk without a new fetch.
        await loadAccounts(for: profileID)
    }

    @discardableResult
    private func applyAccountsFromLocalSession(profileID: ProfileID) -> Bool {
        let loaded = SessionAccountsStore.shared.cached(for: profileID)
            ?? detailCache.accounts(for: profileID)
            ?? []
        guard !loaded.isEmpty else { return false }
        applyAccountList(loaded)
        SessionNetworkProbe.record(
            .cacheHit,
            resource: "trades.history.accounts",
            detail: "count=\(loaded.count)"
        )
        return true
    }

    private func applyAccountList(_ loaded: [TradingAccount]) {
        // Match Dashboard account menu, show the full session list (no isActive filter).
        accounts = loaded.sorted {
            $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending
        }
        accountNames = OwnerAccountMutationSync.accountNamesMap(from: accounts)
        if lastDropdownVisibilityFingerprint == nil {
            lastDropdownVisibilityFingerprint = Self.dropdownVisibilityFingerprint(for: accounts)
        }
        reconcileAccountFilterIfNeeded(reloadIfChanged: true)
        Task { await prefetchCopyGroupsForDisplay() }
    }

    private func prefetchCopyGroupsForDisplay() async {
        guard let profileID,
              let repository = OwnerAccountFilterDropdownCopyTradingBridge.repositoryFactory?()
        else { return }
        await CopyTradingGroupsMenuCache.shared.loadIfNeeded(
            profileID: profileID,
            repository: repository
        )
        copyGroupsDisplayRevision &+= 1
    }

    private func tradesJournalEligibleSelectedAccountID() -> TradingAccountID? {
        guard case .account(let id) = filters.account else { return nil }
        guard let account = accounts.first(where: { $0.id == id }),
              DashboardAccountScopePolicy.includesAccountInDashboard(account)
        else { return nil }
        return id
    }

    private func reconcileAccountFilterIfNeeded(reloadIfChanged: Bool = false) {
        let sanitized = OwnerAccountMutationSync.reconciledAccountFilter(
            filters.account,
            accounts: accounts,
            profileID: profileID
        )
        guard sanitized != filters.account else { return }
        filters.account = sanitized
        if reloadIfChanged {
            Task { await reload(reason: "account") }
        }
    }

    private func applySnapshot(_ snap: TradeHistorySessionStore.Snapshot) {
        filters = snap.filters
        searchText = snap.searchText
        items = snap.items
        nextCursor = snap.nextCursor
        lastQueryKey = snap.queryKey
        hasLoaded = true
        phase = .loaded
        detailCache.seed(journalSummaries: snap.items)
        #if DEBUG
        TradeSummaryJournalTelemetry.recordCacheHit(tradeCount: snap.items.count, restoreMs: nil)
        TradeHistoryLoadProbe.markFirstUsefulRender()
        #endif
    }

    private func persistSnapshot() {
        guard let profileID else { return }
        let key = TradeHistorySessionStore.queryKey(
            profileID: profileID,
            filters: filters,
            searchText: searchText
        )
        TradeHistorySessionStore.shared.save(
            TradeHistorySessionStore.Snapshot(
                schemaVersion: TradeHistorySessionStore.snapshotSchemaVersion,
                queryKey: key,
                profileID: profileID,
                items: items,
                nextCursor: nextCursor,
                filters: filters,
                searchText: searchText,
                loadedAt: Date()
            )
        )
    }

    private func applyFixtures(profileID: ProfileID) {
        let all: [Trade]
        if profileID == DemoExperienceSupport.profileID {
            all = DemoCanonicalDataset.trades()
            accounts = DemoCanonicalDataset.accounts()
        } else {
            all = ProfileTradeFixtures.samples(owner: profileID)
            accounts = PropFirmFixtures.accounts(owner: profileID)
        }
        accountNames = Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.name) })
        detailCache.seed(accounts: accounts, for: profileID)
        let query = currentQuery
        var filtered = all.filter {
            TradeHistoryLocalMatch.matches($0, query: query, context: matchContext)
        }
        filtered = TradeHistorySortSupport.sorted(filtered, sort: filters.sort)
        items = journalSummariesMatchingQuery(
            filtered.map(TradeSummaryMapper.ownerJournal(fromListTrade:)),
            query: query
        )
        nextCursor = nil
        detailCache.seed(journalSummaries: items)
        persistSnapshot()
        #if DEBUG
        TradeHistoryLoadProbe.markPageSize(filtered.count)
        #endif
    }

    private func appendUnique(_ page: [TradeOwnerJournalSummary]) {
        var seen = Set(items.map(\.id))
        for summary in page where !seen.contains(summary.id) {
            items.append(summary)
            seen.insert(summary.id)
        }
        detailCache.seed(journalSummaries: page)
        persistSnapshot()
    }

    private static func canUseOwnerTradeSeed(reason: String) -> Bool {
        switch reason {
        case "open", "search", "filters", "chip", "account", "clear":
            return true
        default:
            return false
        }
    }
}
