import type { AnalyticsDailyStatRowV1 } from "@/lib/analytics/calendarAnalyticsAggregator.ts"
import type { CalendarDaySummaryV2 } from "@/lib/analytics/calendarAnalyticsAggregator.ts"
import { flexNum } from "@/lib/backendV2/analyticsDashboardV3Contracts"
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

function dec(v: unknown): number {
  const n = flexNum(v as Parameters<typeof flexNum>[0])
  return n ?? 0
}

function streaksFromDailyPnls(
  dayPnls: ReadonlyArray<{ dayKey: string; pnl: number }>
): { longestWinStreak: number; longestLossStreak: number } {
  const sorted = [...dayPnls].sort((a, b) => a.dayKey.localeCompare(b.dayKey))
  let longestWin = 0
  let longestLoss = 0
  let runWin = 0
  let runLoss = 0
  for (const { pnl } of sorted) {
    if (pnl > 0) {
      runWin += 1
      runLoss = 0
      longestWin = Math.max(longestWin, runWin)
    } else if (pnl < 0) {
      runLoss += 1
      runWin = 0
      longestLoss = Math.max(longestLoss, runLoss)
    } else {
      runWin = 0
      runLoss = 0
    }
  }
  return { longestWinStreak: longestWin, longestLossStreak: longestLoss }
}

/**
 * Period stats from analytics daily_stat rows (Calendar V2 RPC).
 * Same scope as the calendar grid — no per-trade row fetch.
 */
export function periodTradeStatsFromAnalyticsDailyRows(
  rows: readonly AnalyticsDailyStatRowV1[],
  options?: { monthPrefix?: string }
): PeriodTradeStats {
  const prefix = options?.monthPrefix
  const scoped = prefix
    ? rows.filter((r) => r.calendar_day?.startsWith(prefix))
    : rows

  let totalTrades = 0
  let winningTrades = 0
  let losingTrades = 0
  let breakEvenTrades = 0
  let totalPnl = 0
  let grossProfit = 0
  let grossLoss = 0
  let sumRr = 0
  let rrCount = 0
  let sumHoldSeconds = 0
  let holdCount = 0
  let longTrades = 0
  let shortTrades = 0
  let bestTrade: number | null = null
  let worstTrade: number | null = null
  let largestWin: number | null = null
  let largestLoss: number | null = null

  const dayPnls: { dayKey: string; pnl: number }[] = []
  const dayBuckets = new Map<string, number>()

  for (const row of scoped) {
    const dayKey = row.calendar_day
    if (!dayKey) continue

    const tradeCount = row.trade_count ?? 0
    const net = dec(row.net_pnl)
    totalTrades += tradeCount
    winningTrades += row.win_count ?? 0
    losingTrades += row.loss_count ?? 0
    breakEvenTrades += row.breakeven_count ?? 0
    totalPnl += net
    grossProfit += dec(row.gross_profit)
    grossLoss += dec(row.gross_loss)
    sumRr += dec(row.sum_rr)
    rrCount += row.rr_count ?? 0
    sumHoldSeconds += dec(row.sum_hold_seconds)
    holdCount += row.hold_count ?? 0
    longTrades += row.long_count ?? 0
    shortTrades += row.short_count ?? 0

    const dayWin = dec(row.largest_win)
    const dayLoss = dec(row.largest_loss)
    if (dayWin > 0) {
      largestWin = largestWin == null ? dayWin : Math.max(largestWin, dayWin)
      bestTrade = bestTrade == null ? dayWin : Math.max(bestTrade, dayWin)
    }
    if (dayLoss < 0) {
      largestLoss = largestLoss == null ? dayLoss : Math.min(largestLoss, dayLoss)
      worstTrade = worstTrade == null ? dayLoss : Math.min(worstTrade, dayLoss)
    }

    const prev = dayBuckets.get(dayKey) ?? 0
    dayBuckets.set(dayKey, prev + net)
  }

  for (const [dayKey, pnl] of dayBuckets) {
    if (pnl !== 0 || scoped.some((r) => r.calendar_day === dayKey && (r.trade_count ?? 0) > 0)) {
      dayPnls.push({ dayKey, pnl })
    }
  }

  const dailyPnls = dayPnls.map((d) => d.pnl)
  const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : null

  const absGrossLoss = Math.abs(grossLoss)
  const profitFactorInfinite = grossProfit > 0 && absGrossLoss === 0
  const profitFactor =
    totalTrades === 0
      ? null
      : profitFactorInfinite
        ? null
        : absGrossLoss > 0
          ? grossProfit / absGrossLoss
          : null

  const totalRR = rrCount > 0 ? sumRr : null
  const avgRR = rrCount > 0 ? sumRr / rrCount : null
  const avgWin =
    winningTrades > 0 && grossProfit > 0 ? grossProfit / winningTrades : null
  const avgLoss =
    losingTrades > 0 && absGrossLoss > 0 ? -absGrossLoss / losingTrades : null

  const hasDirectionData = longTrades > 0 || shortTrades > 0
  const avgHoldSeconds = holdCount > 0 ? sumHoldSeconds / holdCount : null
  const streaks = streaksFromDailyPnls(dayPnls)

  return {
    totalTrades,
    winningTrades,
    losingTrades,
    breakEvenTrades,
    winRate,
    totalPnl,
    avgTradePnl: totalTrades > 0 ? totalPnl / totalTrades : null,
    bestTrade,
    worstTrade,
    profitFactor,
    profitFactorInfinite,
    avgRR,
    totalRR,
    avgWin,
    avgLoss,
    largestWin,
    largestLoss,
    longTrades,
    shortTrades,
    hasDirectionData,
    avgHoldSeconds,
    holdTime: holdCount > 0
      ? { ...EMPTY_HOLD, tradesWithDuration: holdCount, avgHoldSeconds, hasDurationData: true }
      : EMPTY_HOLD,
    avgContracts: null,
    totalContracts: null,
    hasContractData: false,
    consistency: computeDailyConsistency(dailyPnls),
    longestWinStreak: streaks.longestWinStreak,
    longestLossStreak: streaks.longestLossStreak,
  }
}

export function periodTradeStatsFromDailySummaries(
  summaries: Record<string, CalendarDaySummaryV2>
): PeriodTradeStats {
  const rows: AnalyticsDailyStatRowV1[] = Object.values(summaries).map((s) => ({
    calendar_day: s.dayKey,
    trade_count: s.tradeCount,
    win_count: s.winCount,
    loss_count: s.lossCount,
    breakeven_count: s.breakevenCount,
    net_pnl: s.netPnL,
  }))
  return periodTradeStatsFromAnalyticsDailyRows(rows)
}