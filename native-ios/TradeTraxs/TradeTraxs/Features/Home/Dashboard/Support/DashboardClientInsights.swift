import Foundation

/// Client-side dashboard insights, mirrors web `useDashboardAnalytics` narratives.
nonisolated enum DashboardClientInsights {
    struct CombinedSetup: Sendable, Equatable {
        var key: String
        var totalPnL: Decimal
        var trades: Int
        var wins: Int
        var avgPnL: Decimal
        var winRate: Double
    }

    static func performanceNarratives(from trades: [Trade]) -> [DashboardInsightItem] {
        guard !trades.isEmpty else { return [] }
        var items: [DashboardInsightItem] = []
        let groups = analyzeBestSetups(trades)

        if let bestSession = groups.first(where: { $0.type == "session" && $0.avgPnL > 0 }),
           bestSession.value != "–",
           groups.filter({ $0.type == "session" && $0.trades >= 5 }).count >= 2
        {
            items.append(
                DashboardInsightItem(
                    id: "client.performance.session",
                    title: "Strongest session",
                    body: "You perform best trading \(bestSession.value) session (\(money(bestSession.avgPnL)) avg, \(percent(bestSession.winRate)) win rate).",
                    kind: .session,
                    tone: .positive,
                    section: .performance
                )
            )
        }

        if let bestTicker = groups.first(where: { $0.type == "ticker" && $0.avgPnL > 0 }),
           bestTicker.value != "–",
           groups.filter({ $0.type == "ticker" && $0.trades >= 5 }).count >= 2
        {
            items.append(
                DashboardInsightItem(
                    id: "client.performance.ticker",
                    title: "Best market",
                    body: "\(bestTicker.value) is your most profitable market (\(money(bestTicker.avgPnL)) avg per trade).",
                    kind: .symbol,
                    tone: .positive,
                    section: .performance
                )
            )
        }

        if let bestDirection = groups.first(where: { $0.type == "direction" && $0.avgPnL > 0 }),
           bestDirection.value != "–",
           groups.filter({ $0.type == "direction" && $0.trades >= 5 }).count >= 2
        {
            items.append(
                DashboardInsightItem(
                    id: "client.performance.direction",
                    title: "Direction edge",
                    body: "You are more profitable going \(bestDirection.value.lowercased()) (\(money(bestDirection.avgPnL)) avg).",
                    kind: .direction,
                    tone: .positive,
                    section: .performance
                )
            )
        }

        return items
    }

    /// Web `BestSetupCard` / `bestSetup`, first tagged strategy with ≥3 trades in the filtered set.
    static func bestPerformingStrategyInsight(
        from trades: [Trade],
        highlights: DashboardStrategyHighlights?
    ) -> DashboardInsightItem? {
        let best = qualifiedBestStrategy(from: trades, highlights: highlights)
        guard let best else { return nil }
        let winRatePart = best.winRate.map { winRatePercentLabel($0) } ?? "–"
        let pnl = money(Decimal(best.netPnL))
        return DashboardInsightItem(
            id: "client.advanced.best_strategy",
            title: "Best Performing Strategy",
            body: "\(best.strategy) is the strongest tagged strategy.",
            kind: .session,
            tone: best.netPnL >= 0 ? .positive : .negative,
            section: .advancedEdge,
            metric: "\(winRatePart) win rate · \(pnl) · \(best.trades) trades"
        )
    }

    static func advancedEdge(from trades: [Trade]) -> [DashboardInsightItem] {
        let results = analyzeCombinedSetups(trades)
        let meaningful = results.filter { !$0.key.contains("–") && $0.trades >= 5 }
        guard meaningful.count >= 2, let best = meaningful.first, best.avgPnL > 0 else { return [] }
        return [
            DashboardInsightItem(
                id: "client.advanced.combo",
                title: "Combined edge",
                body: "Your strongest setup is trading \(formatCombo(best.key)) (\(money(best.avgPnL)) avg, \(percent(best.winRate)) win rate over \(best.trades) trades).",
                kind: .session,
                tone: .positive,
                section: .advancedEdge
            ),
        ]
    }

    static func worstCombinedSetup(from trades: [Trade]) -> DashboardInsightItem? {
        let results = analyzeCombinedSetups(trades)
            .filter { !$0.key.contains("–") && $0.trades >= 5 }
        guard results.count >= 2,
              let worst = results.min(by: { $0.avgPnL < $1.avgPnL }),
              worst.avgPnL < 0
        else { return nil }
        return DashboardInsightItem(
            id: "client.risk.worst_combo",
            title: "Risk",
            body: "You struggle most trading \(formatCombo(worst.key)) (\(money(worst.avgPnL)) avg, \(percent(worst.winRate)) win rate over \(worst.trades) trades).",
            kind: .direction,
            tone: .negative,
            section: .riskBehavior
        )
    }

    static func behaviorWarnings(
        from trades: [Trade],
        preferences: PreferenceRuleContext? = nil
    ) -> [DashboardInsightItem] {
        var items: [DashboardInsightItem] = []
        let chronological = trades.sorted { lhs, rhs in
            if lhs.entryAt != rhs.entryAt { return lhs.entryAt < rhs.entryAt }
            return lhs.id.rawValue < rhs.id.rawValue
        }

        let pause = PreferenceComplianceEngine.currentPsychologyRules(in: preferences).consecutiveLossPause
        if let lossStreakRate = detectLossStreak(chronological, streakLength: pause ?? 3) {
            let show = pause != nil || lossStreakRate < 0.45
            if show {
                let rate = percent(lossStreakRate)
                let body = pause != nil
                    ? "After your pause of \(pause!) consecutive losses, win rate on the next priced trades was \(rate), below the rest of this sample."
                    : "After 3 consecutive losses, your win rate drops to \(rate) in the next few trades."
                items.append(
                    DashboardInsightItem(
                        id: "client.risk.loss_streak",
                        title: "After losing streaks",
                        body: body,
                        kind: .direction,
                        tone: .warning,
                        section: .riskBehavior
                    )
                )
            }
        }

        if let rr = detectRRThreshold(trades) {
            items.append(
                DashboardInsightItem(
                    id: "client.risk.rr_threshold",
                    title: "Behavior warning",
                    body: rr,
                    kind: .direction,
                    tone: .warning,
                    section: .riskBehavior
                )
            )
        }

        let summary = PreferenceComplianceEngine.evaluate(
            trades.map(PreferenceComplianceEngine.input(from:)),
            context: preferences
        )
        for (index, line) in PreferenceComplianceEngine.lines(for: summary).enumerated() {
            items.append(
                DashboardInsightItem(
                    id: "client.risk.preference.\(index)",
                    title: "Personal rules",
                    body: line,
                    kind: .direction,
                    tone: .warning,
                    section: .riskBehavior
                )
            )
        }

        return items
    }

    // MARK: - Setup analytics

    private struct SetupGroup: Sendable {
        var type: String
        var value: String
        var totalPnL: Decimal
        var trades: Int
        var wins: Int
        var avgPnL: Decimal
        var winRate: Double
    }

    private static func analyzeBestSetups(_ trades: [Trade]) -> [SetupGroup] {
        var groupStats: [String: (type: String, value: String, totalPnL: Decimal, trades: Int, wins: Int)] = [:]

        for trade in trades {
            let pnl = trade.realizedPnL?.amount
            guard let pnl else { continue }
            let session = normalizedSession(trade.sessionLabel) ?? "–"
            let ticker = trade.symbol.ticker.isEmpty ? "–" : trade.symbol.ticker
            let direction = trade.side == .long ? "Long" : "Short"

            for group in [
                ("session", session),
                ("ticker", ticker),
                ("direction", direction),
            ] {
                let key = "\(group.0):\(group.1)"
                var row = groupStats[key] ?? (group.0, group.1, 0, 0, 0)
                row.totalPnL += pnl
                row.trades += 1
                if pnl > 0 { row.wins += 1 }
                groupStats[key] = row
            }
        }

        return groupStats.values
            .map { row in
                SetupGroup(
                    type: row.type,
                    value: row.value,
                    totalPnL: row.totalPnL,
                    trades: row.trades,
                    wins: row.wins,
                    avgPnL: row.trades > 0 ? row.totalPnL / Decimal(row.trades) : 0,
                    winRate: row.trades > 0 ? Double(row.wins) / Double(row.trades) : 0
                )
            }
            .filter { $0.trades >= 5 }
            .sorted { $0.avgPnL > $1.avgPnL }
    }

    static func analyzeCombinedSetups(_ trades: [Trade]) -> [CombinedSetup] {
        var stats: [String: (key: String, totalPnL: Decimal, trades: Int, wins: Int)] = [:]

        for trade in trades {
            let pnl = trade.realizedPnL?.amount
            guard let pnl else { continue }
            let session = normalizedSession(trade.sessionLabel) ?? "–"
            let ticker = trade.symbol.ticker.isEmpty ? "–" : trade.symbol.ticker
            let direction = trade.side == .long ? "Long" : "Short"

            let combos = [
                "session:\(session)|ticker:\(ticker)",
                "session:\(session)|direction:\(direction)",
                "ticker:\(ticker)|direction:\(direction)",
                "session:\(session)|ticker:\(ticker)|direction:\(direction)",
            ]

            for key in combos {
                var row = stats[key] ?? (key, 0, 0, 0)
                row.totalPnL += pnl
                row.trades += 1
                if pnl > 0 { row.wins += 1 }
                stats[key] = row
            }
        }

        return stats.values
            .map { row in
                CombinedSetup(
                    key: row.key,
                    totalPnL: row.totalPnL,
                    trades: row.trades,
                    wins: row.wins,
                    avgPnL: row.trades > 0 ? row.totalPnL / Decimal(row.trades) : 0,
                    winRate: row.trades > 0 ? Double(row.wins) / Double(row.trades) : 0
                )
            }
            .filter { $0.trades >= 5 }
            .sorted { $0.avgPnL > $1.avgPnL }
    }

    private static func formatCombo(_ key: String) -> String {
        let parts = key.split(separator: "|").map { part -> String in
            guard let idx = part.firstIndex(of: ":") else { return String(part) }
            return String(part[part.index(after: idx)...])
        }
        if parts.count == 2 {
            return "\(parts[1]) during \(parts[0])"
        }
        if parts.count == 3 {
            return "\(parts[1]) during \(parts[0]) going \(parts[2].lowercased())"
        }
        return parts.joined(separator: " ")
    }

    private static func detectLossStreak(_ trades: [Trade], streakLength: Int = 3) -> Double? {
        let priced = trades.compactMap { $0.realizedPnL?.amount }
        guard priced.count >= 5 + streakLength else { return nil }
        let baseline = Double(priced.filter { $0 > 0 }.count) / Double(priced.count)
        guard priced.count >= streakLength else { return nil }
        for index in 0...(priced.count - streakLength) {
            let streak = priced[index..<(index + streakLength)]
            guard streak.allSatisfy({ $0 < 0 }) else { continue }
            let end = min(index + streakLength + 5, priced.count)
            let next = Array(priced[(index + streakLength)..<end])
            guard next.count >= 5 else { return nil }
            let nextRate = Double(next.filter { $0 > 0 }.count) / Double(next.count)
            if nextRate <= baseline - 0.08 { return nextRate }
            return nil
        }
        return nil
    }

    private static func detectRRThreshold(_ trades: [Trade]) -> String? {
        func priced(_ rows: [Trade]) -> [Decimal] {
            rows.compactMap(\.realizedPnL?.amount)
        }
        let lowRR = priced(trades.filter {
            guard let rr = TradePointsAndRealizedRr.positiveTargetedRr($0.riskReward) else { return false }
            return rr < 1
        })
        let highRR = priced(trades.filter {
            guard let rr = TradePointsAndRealizedRr.positiveTargetedRr($0.riskReward) else { return false }
            return rr >= 1
        })
        guard lowRR.count >= 5, highRR.count >= 5 else { return nil }
        let lowWin = Double(lowRR.filter { $0 > 0 }.count) / Double(lowRR.count)
        let highWin = Double(highRR.filter { $0 > 0 }.count) / Double(highRR.count)
        if highWin > lowWin + 0.2 {
            return "Win rate is higher on trades with R at least 1 than on trades below 1"
        }
        return nil
    }

    private static func qualifiedBestStrategy(
        from trades: [Trade],
        highlights: DashboardStrategyHighlights?
    ) -> DashboardStrategyHighlight? {
        if let best = highlights?.best, best.trades >= 5, best.netPnL > 0 {
            return best
        }
        return bestStrategyHighlight(from: trades)
    }

    private static func bestStrategyHighlight(from trades: [Trade]) -> DashboardStrategyHighlight? {
        var map: [String: (pnl: Decimal, trades: Int, wins: Int)] = [:]
        for trade in trades {
            let key = (trade.strategy ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard !key.isEmpty else { continue }
            var row = map[key] ?? (0, 0, 0)
            let pnl = trade.realizedPnL?.amount
            guard let pnl else { continue }
            row.pnl += pnl
            row.trades += 1
            if pnl > 0 { row.wins += 1 }
            map[key] = row
        }
        let qualified = map.filter { $0.value.trades >= 5 }
        guard qualified.count >= 2,
              let best = qualified.max(by: { $0.value.pnl < $1.value.pnl }),
              best.value.pnl > 0
        else { return nil }
        return DashboardStrategyHighlight(
            strategy: best.key,
            trades: best.value.trades,
            netPnL: NSDecimalNumber(decimal: best.value.pnl).doubleValue,
            winRate: Double(best.value.wins) / Double(best.value.trades) * 100
        )
    }

    private static func normalizedSession(_ raw: String?) -> String? {
        TradingSessionLabel.canonicalLabel(fromStored: raw)
    }

    private static func money(_ value: Decimal) -> String {
        NumberDisplay.currency(value, minimumFractionDigits: 2, maximumFractionDigits: 2)
    }

    /// Win rate from a 0–1 fraction for insight copy.
    private static func percent(_ fraction0to1: Double) -> String {
        "\(Int((fraction0to1 * 100).rounded()))%"
    }

    /// Win rate already expressed 0–100 (strategy highlights).
    private static func winRatePercentLabel(_ points0to100: Double) -> String {
        "\(Int(points0to100.rounded()))%"
    }
}
