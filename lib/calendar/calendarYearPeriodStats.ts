import type { CalendarDaySummaryV2 } from "@/lib/analytics/calendarAnalyticsAggregator.ts"
import {
  computeDailyConsistency,
  type PeriodTradeStats,
} from "@/lib/periodTradeStats.ts"
import type { HoldTimeStats } from "@/lib/dashboardHoldTimeStats.ts"

const EMPTY_HOLD: HoldTimeStats = {
  tradesWithDuration: 0,
  avgHoldSeconds: null,
  winningAvgHoldSeconds: null,
  losingAvgHoldSeconds: null,
  fastestWinner: null,
  longestWinner: null,
  fastestLoser: null,
  longestLoser: null,
  hasDurationData: false,
}

export function periodTradeStatsFromDailySummaries(
  summaries: Record<string, CalendarDaySummaryV2>
): PeriodTradeStats {
  let totalTrades = 0
  let winningTrades = 0
  let losingTrades = 0
  let breakEvenTrades = 0
  let totalPnl = 0
  const dailyPnls: number[] = []

  for (const row of Object.values(summaries)) {
    totalTrades += row.tradeCount
    winningTrades += row.winCount
    losingTrades += row.lossCount
    breakEvenTrades += row.breakevenCount
    totalPnl += row.netPnL
    if (row.tradeCount > 0 || row.netPnL !== 0) {
      dailyPnls.push(row.netPnL)
    }
  }

  const winRate =
    totalTrades > 0 ? (winningTrades / totalTrades) * 100 : null

  return {
    totalTrades,
    winningTrades,
    losingTrades,
    breakEvenTrades,
    winRate,
    totalPnl,
    avgTradePnl: totalTrades > 0 ? totalPnl / totalTrades : null,
    bestTrade: null,
    worstTrade: null,
    profitFactor: null,
    profitFactorInfinite: false,
    avgRR: null,
    totalRR: null,
    avgWin: null,
    avgLoss: null,
    largestWin: null,
    largestLoss: null,
    longTrades: 0,
    shortTrades: 0,
    hasDirectionData: false,
    avgHoldSeconds: null,
    holdTime: EMPTY_HOLD,
    avgContracts: null,
    totalContracts: null,
    hasContractData: false,
    consistency: computeDailyConsistency(dailyPnls),
    longestWinStreak: 0,
    longestLossStreak: 0,
  }
}
