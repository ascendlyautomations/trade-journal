import Foundation

/// Shared linked-trade field resolution for clip detail cards and feed clip overlays.
nonisolated enum ClipLinkedTradePresentation {
    struct Fields: Sendable, Equatable {
        let ticker: String
        let sideTitle: String
        let pnlText: String
        let tradeDate: String
        let executionTimeRange: String
        let dateAndExecutionLine: String
        let accountCaption: String?
        /// Eval / Funded / badge — feed-style account type for clip detail headline (not provider name).
        let accountTypeLabel: String?
        /// Same segments as feed trade cards (`PublicTradeSocialInlineMetrics`).
        let inlineMetricTitles: [String]
    }

    static func fields(for trade: Trade) -> Fields {
        let tradeDate = TradeDisplay.dateText(trade.entryAt)
        let executionTimeRange = TradeDisplay.socialSharedExecutionTimeRangeText(
            entryAt: trade.entryAt,
            exitAt: trade.exitAt
        )
        let inlineSegments = PublicTradeSocialInlineMetrics.segments(for: trade)
        return Fields(
            ticker: TradeDisplay.tickerText(trade.symbol),
            sideTitle: TradeDisplay.sideTitle(trade.side),
            pnlText: TradeDisplay.pnlText(trade.realizedPnL),
            tradeDate: tradeDate,
            executionTimeRange: executionTimeRange,
            dateAndExecutionLine: "\(tradeDate) · \(executionTimeRange)",
            accountCaption: trade.mode == .copyTraded
                ? nil
                : TradeDisplay.publicPostedAccountCaption(
                    providerName: nil,
                    accountMode: trade.accountMode,
                    publicAccountBadge: trade.publicAccountBadge
                ),
            accountTypeLabel: accountTypeLabel(for: trade),
            inlineMetricTitles: inlineSegments.map(\.title)
        )
    }

    static func accessibilitySummary(for trade: Trade, description: String?) -> String {
        let fields = fields(for: trade)
        var parts = [
            "Linked trade",
            fields.pnlText,
            fields.ticker,
            fields.dateAndExecutionLine,
        ]
        parts.append(contentsOf: fields.inlineMetricTitles)
        if let account = fields.accountTypeLabel ?? fields.accountCaption {
            parts.append(account)
        }
        if let description {
            parts.append(description)
        }
        return parts.joined(separator: ", ")
    }

    private static func accountTypeLabel(for trade: Trade) -> String? {
        guard trade.mode != .copyTraded else { return nil }
        if let badge = trade.publicAccountBadge?
            .trimmingCharacters(in: .whitespacesAndNewlines),
            !badge.isEmpty
        {
            return badge
        }
        if let accountMode = trade.accountMode {
            return TradeDisplay.accountModeCompactTitle(accountMode)
        }
        return nil
    }
}