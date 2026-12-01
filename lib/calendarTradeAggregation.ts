import {
  getTradingDayKey,
  resolveTradingTimeSourceForKey,
} from "./formatDate"
import { dedupeCopyTradedTradesForMetrics } from "./copyTradePresentation"
import { isBacktestTradeRow } from "./tradeMode"
import { tradeVisibleInCalendarFilters } from "./calendarTradeVisibility"
import type { AccountRowForDisplay } from "./tradeAccountDisplay"
import { shouldDedupeCopyTradedMetricsForAccountFilter } from "./tradeAccountSelection"

export type CalendarDayCellSummary = {
  pnl: number
  trades: unknown[]
  tradeCount: number
  outcome: "win" | "loss" | "breakeven" | null
}

export type CalendarAggregationInput = {
  accountFilter: string
  selectedMode: string
  accountById: Record<string, AccountRowForDisplay>
  copyGroupAccountIds?: readonly string[] | null
  copyTradingAllAccountIds?: readonly string[] | null
}

function dayOutcome(pnl: number): CalendarDayCellSummary["outcome"] {
  if (pnl > 0) return "win"
  if (pnl < 0) return "loss"
  if (pnl === 0) return "breakeven"
  return null
}

/** Filter + optional copy dedupe before bucketing into trading days (native calendar aggregator). */
export function prepareTradesForCalendarAggregation<T extends Record<string, unknown>>(
  trades: readonly T[],
  input: CalendarAggregationInput
): T[] {
  let scoped = trades.filter((trade) => {
    if (isBacktestTradeRow(trade)) return false
    const id = String(trade.account_id ?? "").trim()
    return tradeVisibleInCalendarFilters(trade, {
      accountFilter: input.accountFilter,
      accountRow: id ? input.accountById[id] : null,
      selectedMode: input.selectedMode,
      copyGroupAccountIds: input.copyGroupAccountIds,
      copyTradingAllAccountIds: input.copyTradingAllAccountIds,
    })
  })

  if (shouldDedupeCopyTradedMetricsForAccountFilter(input.accountFilter)) {
    scoped = dedupeCopyTradedTradesForMetrics(scoped)
  }

  return scoped
}

type CalendarTimeTrade = {
  pnl?: unknown
  created_at?: string | null
  date?: string | null
  entry_time?: string | null
  exit_time?: string | null
}

export function buildCalendarDailyDataForMonth<T extends CalendarTimeTrade>(
  trades: readonly T[],
  year: number,
  monthZeroBased: number
): Record<number, CalendarDayCellSummary> {
  const dailyData: Record<number, CalendarDayCellSummary> = {}

  for (const trade of trades) {
    const resolved = resolveTradingTimeSourceForKey(trade)
    if (!resolved) continue
    const tradeKey = getTradingDayKey(resolved)
    if (!tradeKey) continue

    const [yk, mk, dk] = tradeKey.split("-").map(Number)
    if (yk !== year || mk !== monthZeroBased + 1) continue

    const day = dk
    const pnl = Number(trade.pnl) || 0
    if (!dailyData[day]) {
      dailyData[day] = {
        pnl: 0,
        trades: [],
        tradeCount: 0,
        outcome: null,
      }
    }
    dailyData[day].pnl += pnl
    dailyData[day].trades.push(trade)
    dailyData[day].tradeCount = dailyData[day].trades.length
    dailyData[day].outcome = dayOutcome(dailyData[day].pnl)
  }

  return dailyData
}

/** Trades and per–trading-day P&L totals for a civil year (for annual period stats). */
export function collectCalendarTradesForYear<T extends CalendarTimeTrade>(
  trades: readonly T[],
  year: number
): { trades: T[]; dailyPnls: number[] } {
  const yearTrades: T[] = []
  const dailyTotals = new Map<string, number>()

  for (const trade of trades) {
    const resolved = resolveTradingTimeSourceForKey(trade)
    if (!resolved) continue
    const tradeKey = getTradingDayKey(resolved)
    if (!tradeKey) continue
    const yk = Number(tradeKey.slice(0, 4))
    if (yk !== year) continue
    yearTrades.push(trade)
    const pnl = Number(trade.pnl) || 0
    dailyTotals.set(tradeKey, (dailyTotals.get(tradeKey) ?? 0) + pnl)
  }

  return {
    trades: yearTrades,
    dailyPnls: [...dailyTotals.values()],
  }
}