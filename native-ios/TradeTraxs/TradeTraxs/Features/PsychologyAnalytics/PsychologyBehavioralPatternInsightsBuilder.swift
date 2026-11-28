import Foundation

/// Behavioral pattern cards for Psychology Analytics (conviction, execution, emotion, mistakes, streaks).
nonisolated enum PsychologyBehavioralPatternInsightsBuilder {
    private static let minSide = PsychologyComparisonBuilder.advancedMinimumTrades
    private static let minMistakeTrades = 3

    static func build(trades: [Trade], checkIns: [TraderDailyCheckIn]) -> [PsychologyInsightCard] {
        var cards: [PsychologyInsightCard] = []
        let enriched = TraderPsychologyAnalyticsEngine.enrich(trades: trades, checkIns: checkIns)

        let lowConv = trades.filter { ($0.confidence ?? 0) <= 2 && $0.confidence != nil }
        let highConv = trades.filter { ($0.confidence ?? 0) >= 4 }
        if lowConv.count >= minSide, highConv.count >= minSide {
            cards.append(
                comparisonCard(
                    id: "behavioral.conviction",
                    sectionTitle: "Conviction vs. performance",
                    headline: "Conviction bands compared",
                    leftLabel: "Low (1–2)",
                    left: lowConv,
                    rightLabel: "High (4–5)",
                    right: highConv,
                    ranking: 0.55
                )
            )
        }

        let lowExec = trades.filter { ($0.executionRating ?? 0) <= 2 && $0.executionRating != nil }
        let highExec = trades.filter { ($0.executionRating ?? 0) >= 4 }
        if lowExec.count >= minSide, highExec.count >= minSide {
            cards.append(
                comparisonCard(
                    id: "behavioral.execution",
                    sectionTitle: "Execution rating vs. performance",
                    headline: "Execution bands compared",
                    leftLabel: "Low (1–2)",
                    left: lowExec,
                    rightLabel: "High (4–5)",
                    right: highExec,
                    ranking: 0.52
                )
            )
        }

        var byEmotion: [String: [Trade]] = [:]
        for trade in trades {
            let tag = trade.emotion?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            guard !tag.isEmpty else { continue }
            byEmotion[tag, default: []].append(trade)
        }
        let emotionBuckets = byEmotion.filter { $0.value.count >= minSide }
        if emotionBuckets.count >= 2 {
            if let pair = bestAndWorstEmotionPair(from: emotionBuckets) {
                cards.append(emotionComparisonCard(best: pair.best, worst: pair.worst))
            }
        }

        var byMistake: [String: [Trade]] = [:]
        for trade in trades {
            let tag = trade.mistakeType?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            guard !tag.isEmpty else { continue }
            byMistake[tag, default: []].append(trade)
        }
        if let worstMistake = worstMistakeTag(from: byMistake) {
            cards.append(
                insight(
                    id: "behavioral.mistakes",
                    sectionTitle: "Recurring mistakes",
                    headline: "“\(worstMistake.label)” cost the most",
                    detail: "\(TraderPsychologyAnalyticsEngine.optionalMoney(worstMistake.loss) ?? "$0") combined loss · \(worstMistake.count) tagged trades",
                    sampleSize: worstMistake.count,
                    ranking: 0.45
                )
            )
        }

        let afterLosses = enriched.filter { $0.consecutiveLossesBefore >= 2 }.map(\.trade)
        let afterWins = enriched.filter { $0.consecutiveWinsBefore >= 2 }.map(\.trade)
        let neutral = enriched.filter { $0.consecutiveLossesBefore == 0 && $0.consecutiveWinsBefore < 2 }.map(\.trade)

        if afterLosses.count >= minSide, neutral.count >= minSide {
            cards.append(
                comparisonCard(
                    id: "behavioral.afterLossStreak",
                    sectionTitle: "After losing streaks",
                    headline: "Trading after 2+ consecutive losses",
                    leftLabel: "After 2+ losses",
                    left: afterLosses,
                    rightLabel: "Neutral entry",
                    right: neutral,
                    ranking: 0.42
                )
            )
        }
        if afterWins.count >= minSide, neutral.count >= minSide {
            cards.append(
                comparisonCard(
                    id: "behavioral.afterWinStreak",
                    sectionTitle: "After winning streaks",
                    headline: "Trading after 2+ consecutive wins",
                    leftLabel: "After 2+ wins",
                    left: afterWins,
                    rightLabel: "Neutral entry",
                    right: neutral,
                    ranking: 0.4
                )
            )
        }

        return cards.sorted { $0.rankingScore > $1.rankingScore }
    }

  static func coachInsights(from cards: [PsychologyInsightCard]) -> [PsychologyCoachFactInsight] {
        cards.map { card in
            PsychologyCoachFactInsight(
                id: card.id,
                category: card.category.rawValue,
                headline: card.headline,
                detail: card.detail,
                sampleSize: card.sampleSize,
                reliability: card.reliability.rawValue,
                expectancy: nil,
                winRate: nil,
                averagePnL: nil
            )
        }
    }

    private struct EmotionRankRow {
        let emotion: String
        let metrics: PsychologyGroupMetrics
        let averagePnLAmount: Decimal
    }

    private struct EmotionComparisonPair {
        let best: EmotionRankRow
        let worst: EmotionRankRow
    }

    private struct MistakeTagSummary {
        let label: String
        let loss: Decimal
        let count: Int
    }

    private static func rankedEmotionRows(_ buckets: [String: [Trade]]) -> [EmotionRankRow] {
        buckets.map { key, bucket in
            let metrics = TraderPsychologyAnalyticsEngine.metrics(for: bucket)
            let amount: Decimal = metrics.averagePnL ?? 0
            return EmotionRankRow(emotion: key, metrics: metrics, averagePnLAmount: amount)
        }
        .sorted { $0.averagePnLAmount > $1.averagePnLAmount }
    }

    private static func bestAndWorstEmotionPair(from buckets: [String: [Trade]]) -> EmotionComparisonPair? {
        let ranked = rankedEmotionRows(buckets)
        guard let best = ranked.first, let worst = ranked.last, best.emotion != worst.emotion else {
            return nil
        }
        return EmotionComparisonPair(best: best, worst: worst)
    }

    private static func emotionComparisonCard(best: EmotionRankRow, worst: EmotionRankRow) -> PsychologyInsightCard {
        insight(
            id: "behavioral.emotion",
            sectionTitle: "Emotional state vs. performance",
            headline: "“\(best.emotion)” vs “\(worst.emotion)”",
            detail: detailPair(
                leftLabel: best.emotion,
                left: best.metrics,
                rightLabel: worst.emotion,
                right: worst.metrics
            ),
            sampleSize: best.metrics.tradeCount + worst.metrics.tradeCount,
            ranking: 0.48
        )
    }

    private static func worstMistakeTag(from byMistake: [String: [Trade]]) -> MistakeTagSummary? {
        var worst: MistakeTagSummary?
        for (label, bucket) in byMistake where bucket.count >= minMistakeTrades {
            let losses: [Decimal] = bucket.compactMap(\.realizedPnL?.amount).filter { $0 < 0 }
            let loss: Decimal = losses.reduce(into: Decimal.zero) { $0 += $1 }
            guard loss < 0 else { continue }
            if let current = worst {
                if loss < current.loss {
                    worst = MistakeTagSummary(label: label, loss: loss, count: bucket.count)
                }
            } else {
                worst = MistakeTagSummary(label: label, loss: loss, count: bucket.count)
            }
        }
        return worst
    }

    private static func comparisonCard(
        id: String,
        sectionTitle: String,
        headline: String,
        leftLabel: String,
        left: [Trade],
        rightLabel: String,
        right: [Trade],
        ranking: Double
    ) -> PsychologyInsightCard {
        let leftM = TraderPsychologyAnalyticsEngine.metrics(for: left)
        let rightM = TraderPsychologyAnalyticsEngine.metrics(for: right)
        return insight(
            id: id,
            sectionTitle: sectionTitle,
            headline: headline,
            detail: detailPair(leftLabel: leftLabel, left: leftM, rightLabel: rightLabel, right: rightM),
            sampleSize: leftM.tradeCount + rightM.tradeCount,
            ranking: ranking
        )
    }

    private static func detailPair(
        leftLabel: String,
        left: PsychologyGroupMetrics,
        rightLabel: String,
        right: PsychologyGroupMetrics
    ) -> String {
        let leftPnL = TraderPsychologyAnalyticsEngine.optionalMoney(left.averagePnL) ?? "n/a"
        let rightPnL = TraderPsychologyAnalyticsEngine.optionalMoney(right.averagePnL) ?? "n/a"
        let leftWr = TraderPsychologyAnalyticsEngine.formatWinRate(left.winRate)
        let rightWr = TraderPsychologyAnalyticsEngine.formatWinRate(right.winRate)
        return "\(leftLabel): \(leftPnL) avg · \(leftWr) WR (\(left.tradeCount) trades) vs \(rightLabel): \(rightPnL) avg · \(rightWr) WR (\(right.tradeCount) trades)"
    }

    private static func insight(
        id: String,
        sectionTitle: String,
        headline: String,
        detail: String,
        sampleSize: Int,
        ranking: Double
    ) -> PsychologyInsightCard {
        PsychologyInsightCard(
            id: id,
            category: .mentalState,
            sectionTitle: sectionTitle,
            headline: headline,
            detail: detail,
            sampleSize: sampleSize,
            reliability: PsychologySampleReliability.resolve(tradeCount: sampleSize),
            rankingScore: ranking
        )
    }
}