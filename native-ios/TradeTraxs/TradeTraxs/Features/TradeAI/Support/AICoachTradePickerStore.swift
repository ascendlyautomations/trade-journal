import Foundation
import Observation

/// Picker-local trade history (search, date window, pagination). Does not affect coach portfolio scope lock.
@MainActor
@Observable
final class AICoachTradePickerStore {
    private let trades: any TradeRepository
    let profileID: ProfileID
    var excludedTradeIDs: Set<TradeID> = []

    private(set) var tradesList: [Trade] = []
    private(set) var isLoading = false
    private(set) var isLoadingMore = false
    private(set) var didFailLoad = false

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

    init(trades: any TradeRepository, profileID: ProfileID) {
        self.trades = trades
        self.profileID = profileID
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

    func loadIfNeeded() async {
        guard tradesList.isEmpty, !isLoading else { return }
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
        do {
            let query = currentQuery
            let page = try await trades.tradeHistory(
                ownedBy: profileID,
                query: query,
                page: PageRequest(limit: pageSize)
            )
            guard generation == loadGeneration else { return }
            tradesList = filteredItems(page.items)
            nextCursor = page.nextCursor
        } catch {
            guard generation == loadGeneration else { return }
            tradesList = []
            nextCursor = nil
            didFailLoad = true
        }
    }

    func loadMoreIfNeeded() async {
        guard canLoadMore, let cursor = nextCursor else { return }
        let generation = loadGeneration
        isLoadingMore = true
        defer { isLoadingMore = false }
        do {
            let page = try await trades.tradeHistory(
                ownedBy: profileID,
                query: currentQuery,
                page: PageRequest(cursor: cursor, limit: pageSize)
            )
            guard generation == loadGeneration else { return }
            let incoming = filteredItems(page.items)
            let existing = Set(tradesList.map(\.id))
            tradesList.append(contentsOf: incoming.filter { !existing.contains($0.id) })
            nextCursor = page.nextCursor
        } catch {
            // Keep existing rows; user can scroll again to retry.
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
            searchText: searchText
        )
    }

    private func filteredItems(_ items: [Trade]) -> [Trade] {
        guard !excludedTradeIDs.isEmpty else { return items }
        return items.filter { !excludedTradeIDs.contains($0.id) }
    }
}