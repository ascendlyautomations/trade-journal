import { isCompleteCheckIn } from "../dailyCheckIn/validation.ts"
import type { TraderDailyCheckIn } from "../dailyCheckIn/types.ts"
import { countMatchedCheckInTradingDays } from "../psychology/correlate.ts"
import { psychologyTradeDateKey } from "../psychology/tradeDateKey.ts"
import { resolveScorecardReliability } from "./reliability.ts"
import type { ScorecardCategoryResult, ScorecardTrade } from "./types.ts"
import { SCORECARD_CATEGORY_WEIGHTS } from "./types.ts"

export function countEasternCalendarTradingDays(trades: readonly ScorecardTrade[]): number {
  const keys = new Set<string>()
  for (const trade of trades) {
    const key =
      trade.psychologyDayKey ??
      psychologyTradeDateKey({
        entry_time: new Date(trade.entryTimeMs).toISOString(),
        created_at: new Date(trade.entryTimeMs).toISOString(),
      })
    if (key) keys.add(key)
  }
  return keys.size
}

/**
 * Psychology is not scored on the scorecard. Check-in coverage is a readout.
 * Emotion stays on the trade so other psychology features can use the same row.
 */
export function scorePsychologyCategory(
  trades: readonly ScorecardTrade[],
  checkIns: readonly TraderDailyCheckIn[],
  _dashboardTradingDayCount: number
): ScorecardCategoryResult {
  const psychTrades = trades.map((trade) => ({
    entry_time: new Date(trade.entryTimeMs).toISOString(),
    created_at: new Date(trade.entryTimeMs).toISOString(),
  }))
  const { matchedTradingDays: matchedDayCount, tradingDays: easternTradingDays } =
    countMatchedCheckInTradingDays(psychTrades, checkIns)
  const completeCheckInCount = checkIns.filter(isCompleteCheckIn).length

  const coveragePercent =
    easternTradingDays > 0 ? Math.round((matchedDayCount / easternTradingDays) * 100) : 0

  return {
    id: "psychology",
    title: "Psychology",
    weight: SCORECARD_CATEGORY_WEIGHTS.psychology,
    score: null,
    coveragePercent,
    reliability: resolveScorecardReliability(matchedDayCount),
    eligible: false,
    subMetrics: [
      {
        id: "psych.checkin_coverage",
        label: "Check-ins on trading days",
        value:
          easternTradingDays > 0
            ? `${matchedDayCount} of ${easternTradingDays} trading days`
            : "No trading days in this scope",
        explanation:
          "Futures trading days (6 PM ET rollover) with a complete check-in matched via trading-day or entry calendar date. " +
          `${completeCheckInCount} journal check-in record${completeCheckInCount === 1 ? "" : "s"} in scope.`,
        sampleSize: easternTradingDays,
        sampleLabel: "trading days",
      },
    ],
    strengths: [],
    weaknesses: [],
    dataGaps: [],
  }
}
