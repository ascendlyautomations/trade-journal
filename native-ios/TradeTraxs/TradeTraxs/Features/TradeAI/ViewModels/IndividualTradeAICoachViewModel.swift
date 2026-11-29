import Foundation
import Observation

@MainActor
@Observable
final class IndividualTradeAICoachViewModel {
    enum Phase: Equatable {
        case idle
        case loading
        case ready
        case failed(String)
    }

    private(set) var phase: Phase = .idle
    private(set) var conversations: [TradeAIConversationInboxItem] = []
    private(set) var tradeSummariesByID: [TradeID: TradeSummary] = [:]

    var isConversationSelectMode = false
    var selectedConversationIDs: Set<AIConversationID> = []
    var pendingDeleteConversationID: AIConversationID?
    var showsDeleteConversationConfirmation = false
    var isDeletingConversation = false
    var deleteConversationErrorMessage: String?
    var showsBulkDeleteConfirmation = false
    var pendingBulkDeleteIDs: Set<AIConversationID> = []
    var isBulkDeletingConversations = false
    var bulkDeleteResultMessage: String?

    private let ai: any AIRepository
    private let trades: any TradeRepository
    private let detailCache: DetailPresentationCache

    init(ai: any AIRepository, trades: any TradeRepository, detailCache: DetailPresentationCache) {
        self.ai = ai
        self.trades = trades
        self.detailCache = detailCache
    }

    var sortedTradeConversations: [TradeAIConversationInboxItem] {
        conversations
            .filter { $0.kind == "trade" && $0.tradeID != nil }
            .sorted { ($0.lastMessageAt ?? .distantPast) > ($1.lastMessageAt ?? .distantPast) }
    }

    var tradeIDsWithConversations: Set<TradeID> {
        Set(sortedTradeConversations.compactMap(\.tradeID))
    }

    func conversation(for tradeID: TradeID) -> TradeAIConversationInboxItem? {
        sortedTradeConversations.first { $0.tradeID == tradeID }
    }

    func tradeSummary(for item: TradeAIConversationInboxItem) -> TradeSummary? {
        guard let tradeID = item.tradeID else { return nil }
        if let cached = tradeSummariesByID[tradeID] { return cached }
        return detailCache.tradeSummary(id: tradeID)
    }

    func bootstrap() async {
        phase = .loading
        await refreshConversations()
    }

    func refreshConversations() async {
        do {
            let inbox = try await ai.loadConversationInbox(limit: 200)
            conversations = inbox
            await hydrateTradeSummaries()
            phase = .ready
        } catch {
            if conversations.isEmpty {
                phase = .failed(UserFacingError.message(for: error))
            } else {
                phase = .ready
            }
        }
    }

    func openRoute(for trade: Trade) -> HomeRoute {
        let existing = conversation(for: trade.id)
        return .tradeAIConversation(tradeID: trade.id, conversationID: existing?.id)
    }

    func openRoute(for item: TradeAIConversationInboxItem) -> HomeRoute? {
        guard let tradeID = item.tradeID else { return nil }
        return .tradeAIConversation(tradeID: tradeID, conversationID: item.id)
    }

    func requestDeleteConversation(_ id: AIConversationID) {
        pendingDeleteConversationID = id
        showsDeleteConversationConfirmation = true
    }

    func cancelDeleteConversation() {
        pendingDeleteConversationID = nil
        showsDeleteConversationConfirmation = false
    }

    func enterSelectMode(selecting id: AIConversationID) {
        isConversationSelectMode = true
        selectedConversationIDs = [id]
    }

    func toggleConversationListSelection(_ id: AIConversationID) {
        if selectedConversationIDs.contains(id) {
            selectedConversationIDs.remove(id)
        } else {
            selectedConversationIDs.insert(id)
        }
    }

    func selectAllListedConversations(_ items: [TradeAIConversationInboxItem]) {
        selectedConversationIDs = Set(items.map(\.id))
    }

    func deselectAllConversations() {
        selectedConversationIDs = []
    }

    func requestBulkDeleteSelectedConversations() {
        guard !selectedConversationIDs.isEmpty else { return }
        pendingBulkDeleteIDs = selectedConversationIDs
        showsBulkDeleteConfirmation = true
    }

    func cancelBulkDeleteConversations() {
        showsBulkDeleteConfirmation = false
        pendingBulkDeleteIDs = []
    }

    func confirmBulkDeleteSelectedConversations() async {
        let ids = pendingBulkDeleteIDs
        guard !ids.isEmpty else { return }
        isBulkDeletingConversations = true
        defer { isBulkDeletingConversations = false }
        showsBulkDeleteConfirmation = false
        let result = await AICoachConversationDeletionSupport.deleteConversations(
            ids: ids,
            ai: ai,
            activeConversationID: nil,
            onDeleted: { id in
                conversations.removeAll { $0.id == id }
                selectedConversationIDs.remove(id)
            },
            onActiveConversationDeleted: {}
        )
        pendingBulkDeleteIDs = []
        if !result.failedIDs.isEmpty {
            let deletedCount = result.deletedIDs.count
            let failedCount = result.failedIDs.count
            var parts: [String] = []
            if deletedCount > 0 {
                parts.append("Deleted \(deletedCount) conversation\(deletedCount == 1 ? "" : "s").")
            }
            parts.append("\(failedCount) could not be deleted.")
            if let detail = result.lastErrorMessage {
                parts.append(detail)
            }
            bulkDeleteResultMessage = parts.joined(separator: " ")
        } else {
            isConversationSelectMode = false
            selectedConversationIDs = []
        }
        await refreshConversations()
    }

    func confirmDeleteConversation() async {
        guard let id = pendingDeleteConversationID else { return }
        isDeletingConversation = true
        defer { isDeletingConversation = false }
        showsDeleteConversationConfirmation = false
        defer { pendingDeleteConversationID = nil }
        do {
            try await ai.deleteAICoachConversation(id: id)
            conversations.removeAll { $0.id == id }
            selectedConversationIDs.remove(id)
        } catch {
            deleteConversationErrorMessage = UserFacingError.message(for: error)
        }
        await refreshConversations()
    }

    private func hydrateTradeSummaries() async {
        var updated = tradeSummariesByID
        var missing: [TradeID] = []

        for item in sortedTradeConversations {
            guard let tradeID = item.tradeID else { continue }
            if let summary = detailCache.tradeSummary(id: tradeID) {
                updated[tradeID] = summary
                continue
            }
            if let trade = detailCache.trade(id: tradeID) {
                detailCache.seedPresentationSeed(TradeSummaryMapper.presentationSeed(fromListTrade: trade))
                if let summary = detailCache.tradeSummary(id: tradeID) {
                    updated[tradeID] = summary
                }
                continue
            }
            missing.append(tradeID)
        }

        await withTaskGroup(of: (TradeID, Trade?).self) { group in
            for tradeID in missing {
                group.addTask { [trades] in
                    let trade = try? await trades.trade(id: tradeID)
                    return (tradeID, trade)
                }
            }
            for await (tradeID, trade) in group {
                guard let trade else { continue }
                detailCache.seedPresentationSeed(TradeSummaryMapper.presentationSeed(fromListTrade: trade))
                updated[tradeID] =
                    detailCache.tradeSummary(id: tradeID)
                    ?? TradeSummaryMapper.summary(fromPartialListTrade: trade)
            }
        }

        tradeSummariesByID = updated
    }
}