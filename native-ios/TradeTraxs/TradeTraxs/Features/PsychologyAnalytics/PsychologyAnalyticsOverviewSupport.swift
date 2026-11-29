import Foundation

/// Matched-day check-in trends and journal tag coverage for Psychology Analytics overview.
nonisolated enum PsychologyAnalyticsOverviewSupport {
    struct TagCoverage: Hashable, Sendable {
        var convictionPercent: Int
        var emotionPercent: Int
        var planPercent: Int
        var executionPercent: Int
    }

    struct CheckInTrends: Hashable, Sendable {
        var matchedDayCount: Int
        var averageSleepHours: Decimal?
        var averageSleepQuality: Decimal?
        var averageMorningRating: Decimal?
        var averageStress: Decimal?
        var averageEnergy: Decimal?
        var averageFocus: Decimal?
    }

    static func tagCoverage(for trades: [Trade]) -> TagCoverage {
        guard !trades.isEmpty else {
            return TagCoverage(convictionPercent: 0, emotionPercent: 0, planPercent: 0, executionPercent: 0)
        }
        let tradeCount = trades.count
        func percent(_ count: Int) -> Int {
            percentRoundedInt(numerator: count, denominator: tradeCount)
        }
        let conviction = trades.filter { $0.confidence != nil }.count
        let emotion = trades.filter { trade in
            let tag = trade.emotion?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return !tag.isEmpty
        }.count
        let plan = trades.filter { $0.followedPlan != nil }.count
        let execution = trades.filter { $0.executionRating != nil }.count
        return TagCoverage(
            convictionPercent: percent(conviction),
            emotionPercent: percent(emotion),
            planPercent: percent(plan),
            executionPercent: percent(execution)
        )
    }

    static func checkInTrends(trades: [Trade], checkIns: [TraderDailyCheckIn]) -> CheckInTrends? {
        let complete = checkIns.filter(\.isComplete)
        let matchedDays = EarlyPsychologyInsightsBuilder.buildMatchedTradingDays(
            trades: trades,
            checkIns: complete
        )
        guard !matchedDays.isEmpty else { return nil }

        var sleepHours: [Decimal] = []
        var sleepQuality: [Decimal] = []
        var morning: [Decimal] = []
        var stress: [Decimal] = []
        var energy: [Decimal] = []
        var focus: [Decimal] = []

        for day in matchedDays {
            let row = day.checkIn
            if let value = row.sleepHours { sleepHours.append(value) }
            if let value = row.sleepQuality { sleepQuality.append(Decimal(value)) }
            if let value = row.morningRating {
                morning.append(Decimal(value))
            }
            if let value = row.stressLevel { stress.append(Decimal(value)) }
            if let value = row.energyLevel { energy.append(Decimal(value)) }
            if let value = row.focusLevel { focus.append(Decimal(value)) }
        }

        return CheckInTrends(
            matchedDayCount: matchedDays.count,
            averageSleepHours: average(sleepHours),
            averageSleepQuality: average(sleepQuality),
            averageMorningRating: average(morning),
            averageStress: average(stress),
            averageEnergy: average(energy),
            averageFocus: average(focus)
        )
    }

    static func behavioralPatternCards(
        trades: [Trade],
        checkIns: [TraderDailyCheckIn],
        excluding reportCards: [PsychologyInsightCard]
    ) -> [PsychologyInsightCard] {
        _ = reportCards
        return PsychologyBehavioralPatternInsightsBuilder.build(trades: trades, checkIns: checkIns)
    }

    static func scopeTradeMetrics(for trades: [Trade]) -> PsychologyScopeTradeMetrics.ScopeMetrics {
        PsychologyScopeTradeMetrics.compute(for: trades)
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
}