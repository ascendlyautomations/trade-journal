import Foundation

/// Builds structured facts from a psychology report for AI explanation.
nonisolated enum PsychologyReportFactsBuilder {
    static func build(from report: PsychologyReport) -> PsychologyCoachFacts {
        var topInsights: [PsychologyCoachFactInsight] = []
        topInsights.reserveCapacity(4)

        for (index, headline) in report.doingWell.prefix(2).enumerated() {
            topInsights.append(
                insight(
                    id: "doingWell.\(index)",
                    category: "strength",
                    headline: headline,
                    report: report
                )
            )
        }
        for (index, headline) in report.watchItems.prefix(2).enumerated() {
            topInsights.append(
                insight(
                    id: "watch.\(index)",
                    category: "watch",
                    headline: headline,
                    report: report
                )
            )
        }
        if topInsights.count < 4 {
            for comparison in report.comparisons.prefix(4 - topInsights.count) {
                topInsights.append(
                    PsychologyCoachFactInsight(
                        id: "comparison.\(comparison.headline)",
                        category: "trend",
                        headline: comparison.headline,
                        detail: comparison.detail,
                        sampleSize: report.performance.tradeCount,
                        reliability: comparison.reliability,
                        expectancy: nil,
                        winRate: nil,
                        averagePnL: nil
                    )
                )
            }
        }

        let baseline = PsychologyCoachFactMetric(
            tradeCount: report.performance.tradeCount,
            winRate: report.performance.winRate.map { NSDecimalNumber(decimal: $0).doubleValue },
            expectancy: report.performance.expectancy.map { NSDecimalNumber(decimal: $0).doubleValue },
            averagePnL: report.performance.averagePnL.map { NSDecimalNumber(decimal: $0).doubleValue },
            reliability: report.performance.reliability.rawValue
        )

        let guardrails = PsychologyCoachGuardrailFacts(
            consecutiveLossCheckpoint: nil,
            consecutiveLossWinRateAfter: report.behavior.afterTwoLossesWinRate,
            consecutiveLossBaselineWinRate: report.behavior.afterTwoLossesBaselineWinRate,
            lowSleepHoursThreshold: nil,
            lowSleepExpectancy: nil,
            maxTradesDaySoftLimit: nil,
            lateTradeAveragePnL: report.behavior.lateTradeAvgPnL,
            earlyTradeAveragePnL: report.behavior.earlyTradeAvgPnL
        )

        return PsychologyCoachFacts(
            generatedAt: Date(timeIntervalSince1970: report.generatedAt / 1000),
            factsHash: report.factsHash,
            scope: PsychologyCoachScopeFacts(label: report.dateRangeLabel, fingerprint: report.factsHash),
            reportMeta: PsychologyCoachReportMetaFacts(
                enrichedTradeCount: report.performance.tradeCount,
                checkInMatchedTradeCount: report.checkInMatchedTradeCount,
                matchedDayCount: report.matchedDayCount
            ),
            baseline: baseline,
            comparisons: [],
            topInsights: Array(topInsights.prefix(4)),
            combinedPatterns: [],
            trends: report.comparisons.prefix(2).map {
                PsychologyCoachTrendFact(
                    id: $0.headline,
                    headline: $0.headline,
                    detail: $0.detail,
                    recentSampleSize: report.performance.tradeCount,
                    priorSampleSize: 0,
                    reliability: $0.reliability
                )
            },
            checkInAggregates: PsychologyCoachCheckInAggregates(
                matchedDayCount: report.matchedDayCount,
                averageSleepHours: report.checkInSummary.averageSleepHours,
                averageStress: report.checkInSummary.averageStress,
                averageMood: report.checkInSummary.averageMorningRating,
                averageConfidence: report.checkInSummary.averageSleepQuality.map { Double($0) },
                averageEnergy: nil,
                averageFocus: nil
            ),
            tradingRulesCompliance: nil,
            deterministicCoach: PsychologyCoachDeterministicFacts(
                overview: report.doingWell.first ?? report.title,
                doingWell: report.doingWell,
                watchItems: report.watchItems,
                recommendations: []
            ),
            guardrailFacts: guardrails,
            dataGaps: report.performance.tradeCount < 5 ? ["Log more trades in this period."] : [],
            hasMinimumData: report.performance.tradeCount >= 5,
            scopeTradePsychology: .init(
                averageConviction: nil,
                averageExecutionRating: nil,
                planAdherencePercent: nil,
                psychologyCoveragePercent: 0
            ),
            behavioralPatterns: []
        )
    }

    private static func insight(
        id: String,
        category: String,
        headline: String,
        report: PsychologyReport
    ) -> PsychologyCoachFactInsight {
        PsychologyCoachFactInsight(
            id: id,
            category: category,
            headline: headline,
            detail: report.dateRangeLabel,
            sampleSize: report.performance.tradeCount,
            reliability: report.performance.reliability.rawValue,
            expectancy: report.performance.expectancy.map { NSDecimalNumber(decimal: $0).doubleValue },
            winRate: report.performance.winRate.map { NSDecimalNumber(decimal: $0).doubleValue },
            averagePnL: report.performance.averagePnL.map { NSDecimalNumber(decimal: $0).doubleValue }
        )
    }
}