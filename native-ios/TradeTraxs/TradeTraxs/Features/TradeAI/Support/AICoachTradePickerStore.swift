import Foundation
import Observation

/// Picker-local trade history (search, date window, pagination). Does not affect coach portfolio scope lock.
@MainActor
@Observable
final class AICoachTradePickerStore {
    private let trades: any TradeRepository
    private let rpc: (any RPCClient)?
    private let detailCache: DetailPresentationCache?
    private let session: (any SessionProviding)?
    let profileID: ProfileID
    /// Trades that already have an Individual Trade AI thread (badge only, not excluded from list).
    var conversationTradeIDs: Set<TradeID> = []

    private(set) var accounts: [TradingAccount] = []
    var filters = TradeHistoryFilters()

    private(set) var tradesList: [Trade] = []
    private(set) var isLoading = false
    private(set) var isLoadingMore = false
    private(set) var didFailLoad = false
    private(set) var lastLoadErrorMessage: String?
    private(set) var hasCompletedLoad = false

    var searchText = ""
    var selectedIDs: Set<TradeID> = []
    private var selectedTradeByID: [TradeID: Trade] = [:]

    var appliedTimePeriod: DashboardTimePeriodPicker = .all
    var appliedCustomStart: Date?
    var appliedCustomEnd: Date?

    var draftTimePeriod: DashboardTimePeriodPicker = .all
    var draftCustomStart: Date?
    var draftCustomEnd: Date?

    var showsTimePeriodSheet = false

    private var nextCursor: String?
    private var loadGeneration: UInt64 = 0
    private var searchDebounceTask: Task<Void, Never>?

    private let pageSize = 40

    init(
        trades: any TradeRepository,
        rpc: (any RPCClient)?,
        detailCache: DetailPresentationCache?,
        session: (any SessionProviding)?,
        profileID: ProfileID
    ) {
        self.trades = trades
        self.rpc = rpc
        self.detailCache = detailCache
        self.session = session
        self.profileID = profileID
    }

    func matchesInfrastructure(
        rpc: (any RPCClient)?,
        detailCache: DetailPresentationCache?,
        session: (any SessionProviding)?
    ) -> Bool {
        let hasRPCPath = rpc != nil && detailCache != nil
        let existingHasRPC = self.rpc != nil && self.detailCache != nil
        return hasRPCPath == existingHasRPC && (session != nil) == (self.session != nil)
    }

    var canLoadMore: Bool { nextCursor != nil && !isLoadingMore }

    var timePeriodLabel: String {
        if appliedTimePeriod == .custom,
           let start = appliedCustomStart,
           let end = appliedCustomEnd
        {
            let interval = DashboardScopeFilterSupport.normalizedCustomInterval(start: start, end: end)
            return DashboardScopeFilterSupport.compactTimeLabel(dateRange: .all, customInterval: interval)
        }
        if let range = appliedTimePeriod.dateRange {
            return DashboardScopeFilterSupport.compactTimeLabel(dateRange: range, customInterval: nil)
        }
        return DashboardTimePeriodPicker.all.title
    }

    var showsTimePeriodFilterIndicator: Bool {
        appliedTimePeriod != .all
    }

    func openTimePeriodSheet() {
        draftTimePeriod = appliedTimePeriod
        draftCustomStart = appliedCustomStart
        draftCustomEnd = appliedCustomEnd
        showsTimePeriodSheet = true
    }

    func applyTimePeriodFromDraft() {
        appliedTimePeriod = draftTimePeriod
        appliedCustomStart = draftCustomStart
        appliedCustomEnd = draftCustomEnd
        showsTimePeriodSheet = false
        Task { await reload() }
    }

    func resetTimePeriodDraftToAllTime() {
        draftTimePeriod = .all
        draftCustomStart = nil
        draftCustomEnd = nil
    }

    var emptyStateMessage: String {
        if didFailLoad {
            return lastLoadErrorMessage ?? "Couldn't load trades. Check your connection and try again."
        }
        if !searchText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || appliedTimePeriod != .all {
            return "No trades match your search or date filters."
        }
        return "Log a trade first, then attach it here."
    }

    func prepareForPresentation() async {
        hydrateAccounts()
        await reload()
    }

    func hydrateAccounts() {
        guard let detailCache else { return }
        accounts = detailCache.accounts(for: profileID) ?? []
    }

    var accountMenuTitle: String {
        OwnerAccountFilterMenuSupport.menuTitle(
            filter: filters.account,
            accounts: accounts,
            profileID: profileID
        )
    }

    var accountsForMenu: [TradingAccount] {
        let selectedID: TradingAccountID? = {
            if case .account(let id) = filters.account { return id }
            return nil
        }()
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

    func setAccountFilter(_ filter: DashboardAccountFilter) {
        let resolved = OwnerAccountMutationSync.reconciledAccountFilter(
            filter,
            accounts: accounts,
            profileID: profileID
        )
        guard filters.account != resolved else { return }
        ExperienceHaptics.play(.selection)
        filters.account = resolved
        Task { await reload() }
    }

    func setSort(_ sort: TradeHistorySort) {
        guard filters.sort != sort else { return }
        ExperienceHaptics.play(.selection)
        filters.sort = sort
        Task { await reload() }
    }

    func displayAccountTitle(for trade: Trade) -> String? {
        guard let accountID = trade.accountID else { return nil }
        if let account = accounts.first(where: { $0.id == accountID }) {
            return TradingAccountDisplay.optionalTitle(
                name: account.name,
                accountNumber: account.accountNumber,
                audience: .owner
            )
        }
        if let name = detailCache?.accountName(for: accountID) {
            return TradingAccountDisplay.optionalTitle(name: name, audience: .owner)
        }
        return nil
    }

    func loadIfNeeded() async {
        guard !hasCompletedLoad, !isLoading else { return }
        await reload()
    }

    func scheduleSearchReload() {
        searchDebounceTask?.cancel()
        searchDebounceTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 280_000_000)
            guard !Task.isCancelled, let self else { return }
            await self.reload()
        }
    }

    func clearSelection() {
        selectedIDs = []
        selectedTradeByID = [:]
    }

    func reload() async {
        loadGeneration &+= 1
        let generation = loadGeneration
        let showBlockingSpinner = tradesList.isEmpty
        if showBlockingSpinner {
            isLoading = true
        }
        didFailLoad = false
        defer {
            if generation == loadGeneration, showBlockingSpinner {
                isLoading = false
            }
        }
        nextCursor = nil

        guard let activeProfileID = await resolvedProfileID() else {
            guard generation == loadGeneration else { return }
            tradesList = []
            nextCursor = nil
            didFailLoad = true
            lastLoadErrorMessage = SessionViewerIdentity.sessionUnavailableMessage
            hasCompletedLoad = true
            #if DEBUG
            AICoachTradePickerTrace.profileUnavailable(reason: "reload")
            #endif
            return
        }

        do {
            let query = currentQuery
            let page = try await AICoachTradePickerHistoryLoader.loadPage(
                profileID: activeProfileID,
                query: query,
                cursor: nil,
                limit: pageSize,
                trades: trades,
                rpc: rpc,
                detailCache: detailCache
            )
            guard generation == loadGeneration else { return }
            tradesList = page.items
            nextCursor = page.nextCursor
            didFailLoad = false
            lastLoadErrorMessage = nil
            hasCompletedLoad = true
            detailCache?.seed(
                journalSummaries: page.items.map(TradeSummaryMapper.ownerJournal(fromListTrade:))
            )
        } catch {
            guard generation == loadGeneration else { return }
            tradesList = []
            nextCursor = nil
            didFailLoad = true
            lastLoadErrorMessage = UserFacingError.message(for: error)
            hasCompletedLoad = true
        }
    }

    func loadMoreIfNeeded() async {
        guard canLoadMore, let cursor = nextCursor else { return }
        let generation = loadGeneration
        isLoadingMore = true
        defer { isLoadingMore = false }

        guard let activeProfileID = await resolvedProfileID() else { return }

        do {
            let page = try await AICoachTradePickerHistoryLoader.loadPage(
                profileID: activeProfileID,
                query: currentQuery,
                cursor: cursor,
                limit: pageSize,
                trades: trades,
                rpc: rpc,
                detailCache: detailCache
            )
            guard generation == loadGeneration else { return }
            let incoming = page.items
            let existing = Set(tradesList.map(\.id))
            tradesList.append(contentsOf: incoming.filter { !existing.contains($0.id) })
            nextCursor = page.nextCursor
        } catch {
            guard generation == loadGeneration else { return }
            lastLoadErrorMessage = UserFacingError.message(for: error)
            #if DEBUG
            AICoachTradePickerTrace.loadFailed(operation: "trades.history.page", error: error)
            #endif
        }
    }

    @discardableResult
    func toggleSelection(for trade: Trade, selectionCap: Int, disabledIDs: Set<TradeID>) -> Bool {
        guard !disabledIDs.contains(trade.id) else { return false }
        if selectedIDs.contains(trade.id) {
            selectedIDs.remove(trade.id)
            selectedTradeByID.removeValue(forKey: trade.id)
            return true
        }
        let newSelectableCount = selectedIDs.subtracting(disabledIDs).count
        guard newSelectableCount < selectionCap else { return false }
        selectedIDs.insert(trade.id)
        selectedTradeByID[trade.id] = trade
        return true
    }

    func isTradeSelected(_ trade: Trade, disabledIDs: Set<TradeID>) -> Bool {
        disabledIDs.contains(trade.id) || selectedIDs.contains(trade.id)
    }

    func resolvedSelectedTrades() -> [Trade] {
        selectedIDs.compactMap { selectedTradeByID[$0] }
    }

    private var currentQuery: TradeHistoryQuery {
        AICoachTradePickerQuerySupport.tradeHistoryQuery(
            timePeriod: appliedTimePeriod,
            customStart: appliedCustomStart,
            customEnd: appliedCustomEnd,
            searchText: searchText,
            baseFilters: filters
        )
    }

    private func resolvedProfileID() async -> ProfileID? {
        await AICoachTradePickerBootstrap.resolveProfileID(stored: profileID, session: session)
    }
}