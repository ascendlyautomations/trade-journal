import Foundation

/// Psychology-oriented scope trade metrics for Analytics overview and Coach facts.
nonisolated enum PsychologyScopeTradeMetrics {
    struct ScopeMetrics: Hashable, Sendable {
        var tradeCount: Int
        var winRate: Decimal?
        var averagePnL: Decimal?
        var averageConviction: Decimal?
        var averageExecutionRating: Decimal?
        var planAdherencePercent: Int?
        var psychologyCoveragePercent: Int
    }

    static func compute(for trades: [Trade]) -> ScopeMetrics {
        guard !trades.isEmpty else {
            return ScopeMetrics(
                tradeCount: 0,
                winRate: nil,
                averagePnL: nil,
                averageConviction: nil,
                averageExecutionRating: nil,
                planAdherencePercent: nil,
                psychologyCoveragePercent: 0
            )
        }

        let pnls = trades.compactMap(\.realizedPnL?.amount)
        let wins = pnls.filter { $0 > 0 }.count
        let pricedCount = pnls.count
        let winRate: Decimal? = pricedCount == 0 ? nil : Decimal(wins) / Decimal(pricedCount)
        let averagePnL: Decimal? = {
            guard pricedCount > 0 else { return nil }
            let sum = pnls.reduce(into: Decimal.zero) { $0 += $1 }
            return sum / Decimal(pricedCount)
        }()

        let convictions = trades.compactMap(\.confidence).map { Decimal($0) }
        let executions = trades.compactMap(\.executionRating).map { Decimal($0) }

        let planTagged = trades.filter { $0.followedPlan != nil }
        let planAdherence: Int? = {
            guard !planTagged.isEmpty else { return nil }
            let followed = planTagged.filter { $0.followedPlan == true }.count
            return percentRoundedInt(numerator: followed, denominator: planTagged.count)
        }()

        let covered = trades.filter(hasPsychologyCoverage).count
        let coverage = percentRoundedInt(numerator: covered, denominator: trades.count)

        return ScopeMetrics(
            tradeCount: trades.count,
            winRate: winRate,
            averagePnL: averagePnL,
            averageConviction: average(convictions),
            averageExecutionRating: average(executions),
            planAdherencePercent: planAdherence,
            psychologyCoveragePercent: coverage
        )
    }

    static func coachFacts(from metrics: ScopeMetrics) -> PsychologyCoachScopeTradePsychologyFacts {
        PsychologyCoachScopeTradePsychologyFacts(
            averageConviction: decimalDouble(metrics.averageConviction),
            averageExecutionRating: decimalDouble(metrics.averageExecutionRating),
            planAdherencePercent: metrics.planAdherencePercent.map(Double.init),
            psychologyCoveragePercent: Double(metrics.psychologyCoveragePercent)
        )
    }

    private static func hasPsychologyCoverage(_ trade: Trade) -> Bool {
        if trade.confidence != nil { return true }
        if let emotion = trade.emotion?.trimmingCharacters(in: .whitespacesAndNewlines), !emotion.isEmpty {
            return true
        }
        if trade.followedPlan != nil { return true }
        if trade.executionRating != nil { return true }
        return false
    }

    private static let percentScale = Decimal(100)

    private static func percentRoundedInt(numerator: Int, denominator: Int) -> Int {
        guard denominator > 0 else { return 0 }
        let scaled = (Decimal(numerator) / Decimal(denominator)) * percentScale
        var rounded = Decimal.zero
        var input = scaled
        NSDecimalRound(&rounded, &input, 0, .plain)
        return NSDecimalNumber(decimal: rounded).intValue
    }

    private static func average(_ values: [Decimal]) -> Decimal? {
        guard !values.isEmpty else { return nil }
        let sum = values.reduce(into: Decimal.zero) { $0 += $1 }
        return sum / Decimal(values.count)
    }

    private static func decimalDouble(_ value: Decimal?) -> Double? {
        guard let value else { return nil }
        return NSDecimalNumber(decimal: value).doubleValue
    }
}