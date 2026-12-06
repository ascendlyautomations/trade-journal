import { tradeContributesToCombinedAllAccounts } from "@/lib/tradeAccountVisibility"
import {
  resolveCopyGroupAccountIdsForFilter,
  resolveCopyTradingAllAccountIds,
} from "@/lib/tradeAccountSelection"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import { flexNum } from "@/lib/backendV2/analyticsDashboardV3Contracts"

export type AnalyticsDailyStatRowV1 = {
  calendar_day: string
  account_id?: string | null
  mode_effective?: string | null
  trade_count?: number
  win_count?: number
  loss_count?: number
  breakeven_count?: number
  net_pnl?: unknown
  gross_profit?: unknown
  gross_loss?: unknown
  long_count?: number
  long_pnl?: unknown
  short_count?: number
  short_pnl?: unknown
  sum_rr?: unknown
  rr_count?: number
  sum_hold_seconds?: unknown
  hold_count?: number
  largest_win?: unknown
  largest_loss?: unknown
}

function dec(v: unknown): number {
  const n = flexNum(v as Parameters<typeof flexNum>[0])
  return n ?? 0
}

export function filterAnalyticsDailyRows(
  rows: readonly AnalyticsDailyStatRowV1[],
  input: {
    accountFilter: string
    selectedMode: string
    accountShowInDropdowns?: Record<string, boolean>
    copyGroups?: readonly CopyTradingGroup[]
  }
): AnalyticsDailyStatRowV1[] {
  const modeFilter =
    input.selectedMode !== "all" ? input.selectedMode.toLowerCase() : null
  const copyGroupIds = resolveCopyGroupAccountIdsForFilter(
    input.accountFilter,
    input.copyGroups ?? []
  )
  const copyAllIds = resolveCopyTradingAllAccountIds(input.copyGroups ?? [])

  return rows.filter((row) => {
    const mode = String(row.mode_effective ?? "").toLowerCase()
    if (modeFilter && mode !== modeFilter) return false
    if (!modeFilter && mode === "backtest") return false

    if (input.accountFilter === "all") {
      const raw = String(row.account_id ?? "").trim()
      if (!raw) return true
      const vis = input.accountShowInDropdowns?.[raw]
      return tradeContributesToCombinedAllAccounts(
        { account_id: raw },
        vis === undefined ? null : { show_in_account_dropdowns: vis }
      )
    }
    if (input.accountFilter.startsWith("copy:")) {
      const id = String(row.account_id ?? "")
      return copyGroupIds?.includes(id) ?? false
    }
    if (input.accountFilter === "copy_all") {
      const id = String(row.account_id ?? "")
      return copyAllIds.includes(id)
    }
    return String(row.account_id ?? "") === input.accountFilter
  })
}

export type CalendarDaySummaryV2 = {
  dayKey: string
  netPnL: number
  tradeCount: number
  winCount: number
  lossCount: number
  breakevenCount: number
}

export function calendarDaySummariesFromRows(
  rows: readonly AnalyticsDailyStatRowV1[]
): Record<string, CalendarDaySummaryV2> {
  const buckets: Record<string, CalendarDaySummaryV2> = {}
  for (const row of rows) {
    const key = row.calendar_day
    if (!key) continue
    const cur =
      buckets[key] ??
      ({
        dayKey: key,
        netPnL: 0,
        tradeCount: 0,
        winCount: 0,
        lossCount: 0,
        breakevenCount: 0,
      } satisfies CalendarDaySummaryV2)
    cur.netPnL += dec(row.net_pnl)
    cur.tradeCount += row.trade_count ?? 0
    cur.winCount += row.win_count ?? 0
    cur.lossCount += row.loss_count ?? 0
    cur.breakevenCount += row.breakeven_count ?? 0
    buckets[key] = cur
  }
  return buckets
}

/** Map civil day summaries → month grid cells (day-of-month keys). */
export function calendarV2DailyDataForMonth(
  summaries: Record<string, CalendarDaySummaryV2>,
  year: number,
  monthZeroBased: number
): Record<
  number,
  {
    pnl: number
    trades: never[]
    tradeCount: number
    outcome: "win" | "loss" | "breakeven" | null
  }
> {
  const prefix = `${year}-${String(monthZeroBased + 1).padStart(2, "0")}-`
  const out: Record<
    number,
    {
      pnl: number
      trades: never[]
      tradeCount: number
      outcome: "win" | "loss" | "breakeven" | null
    }
  > = {}

  for (const [dayKey, summary] of Object.entries(summaries)) {
    if (!dayKey.startsWith(prefix)) continue
    const dayNum = Number(dayKey.slice(prefix.length))
    if (!Number.isFinite(dayNum)) continue
    const pnl = summary.netPnL
    let outcome: "win" | "loss" | "breakeven" | null = null
    if (pnl > 0) outcome = "win"
    else if (pnl < 0) outcome = "loss"
    else if (pnl === 0 && summary.tradeCount > 0) outcome = "breakeven"
    out[dayNum] = {
      pnl,
      trades: [],
      tradeCount: summary.tradeCount,
      outcome,
    }
  }
  return out
}

export function monthBoundsIso(year: number, monthZeroBased: number): {
  start: string
  end: string
} {
  const start = `${year}-${String(monthZeroBased + 1).padStart(2, "0")}-01`
  const lastDay = new Date(year, monthZeroBased + 1, 0).getDate()
  const end = `${year}-${String(monthZeroBased + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`
  return { start, end }
}

export function resolveCalendarV2RpcAccountId(
  accountFilter: string
): string | undefined {
  if (accountFilter === "all") return undefined
  if (
    accountFilter.startsWith("copy:") ||
    accountFilter === "copy_all" ||
    accountFilter.startsWith("copy_group:")
  ) {
    return undefined
  }
  return accountFilter
}

export function resolveCalendarV2RpcMode(
  selectedMode: string
): string | undefined {
  if (selectedMode === "all") return undefined
  const m = selectedMode.toLowerCase().trim()
  if (m === "eval") return "evaluation"
  if (m === "replay") return "sim"
  return m
}