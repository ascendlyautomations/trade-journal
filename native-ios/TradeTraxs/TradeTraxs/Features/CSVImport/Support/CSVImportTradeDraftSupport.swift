import Foundation

/// In-memory overlay for a CSV row edited in Add Trade before bulk import.
struct CSVImportTradeDraftOverlay: Hashable, Sendable {
    var draft: TradeDraft
    var pendingScreenshotData: Data?
    var wasManuallyEdited: Bool
}

enum CSVImportTradeDraftSupport {
  /// Base draft for preview editor — overlay, else parsed row + destination account.
    static func resolvedDraft(
        for trade: CSVParsedTrade,
        account: TradingAccount,
        overlay: CSVImportTradeDraftOverlay?
    ) -> TradeDraft {
        if let overlay {
            var draft = overlay.draft
            draft.accountID = account.id
            draft.accountName = account.name
            draft.accountSizeLabel = account.size.map { NSDecimalNumber(decimal: $0.amount).stringValue }
            draft.accountModeLabel = account.mode.rawValue
            draft.accountCategoryLabel = account.category.rawValue
            draft.ownerAccountNumber = account.accountNumber
            draft.ownerAccountCategory = account.category
            draft.ownerAccountMode = account.mode
            draft.importSource = .csv
            return draft
        }
        return CSVImportViewModel.draft(from: trade, account: account)
    }

    static func pendingScreenshotData(
        tradeID: String,
        overlay: CSVImportTradeDraftOverlay?
    ) -> Data? {
        overlay?.pendingScreenshotData
    }

    /// Keeps preview list metrics in sync after a manual edit.
    static func syncParsedTrade(_ trade: inout CSVParsedTrade, from draft: TradeDraft) {
        trade.symbol = draft.symbol.ticker
        trade.side = draft.side
        trade.quantity = draft.quantity
        trade.entryPrice = draft.entryPrice
        trade.exitPrice = draft.exitPrice
        trade.entryAt = draft.entryAt
        trade.exitAt = draft.exitAt
        trade.realizedPnL = draft.realizedPnL?.amount ?? 0
        trade.riskReward = draft.riskReward
        trade.points = draft.points
        trade.sessionLabel = draft.sessionLabel
        trade.notes = draft.noteBody ?? ""
        trade.strategy = draft.strategy
        trade.wasManuallyEdited = true
        if trade.symbol.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            trade.status = .invalid
        } else if !trade.warningMessages.isEmpty {
            trade.status = .needsReview
        } else {
            trade.status = .ready
        }
    }
}