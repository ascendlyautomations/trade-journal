"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import { calendarAnalyticsV2Eligible } from "@/lib/analytics/dashboardAnalyticsV3Eligibility"
import { loadAnalyticsDailyRangeBootstrap } from "@/lib/backendV2/analyticsDailyRangeBootstrapRepository"
import {
  calendarDaySummariesFromRows,
  filterAnalyticsDailyRows,
  resolveCalendarV2RpcAccountId,
  resolveCalendarV2RpcMode,
  type AnalyticsDailyStatRowV1,
} from "@/lib/analytics/calendarAnalyticsAggregator"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import {
  MOBILE_WEB_CALENDAR_MONTH_ABBREV,
  type MobileWebCalendarYearOverview,
} from "@/lib/mobileWebCalendarYear"
import { periodTradeStatsFromAnalyticsDailyRows } from "@/lib/calendar/calendarYearPeriodStats"
import type { PeriodTradeStats } from "@/lib/periodTradeStats"

export function useCalendarV2YearData(input: {
  userId?: string | null
  year: number
  accountFilter: string
  selectedMode: string
  accountShowInDropdowns: Record<string, boolean>
  copyGroups: readonly CopyTradingGroup[]
  enabled: boolean
}): {
  v2YearActive: boolean
  v2YearLoading: boolean
  v2YearError: string | null
  yearOverview: MobileWebCalendarYearOverview | null
  yearlyStats: PeriodTradeStats | null
} {
  const eligible =
    input.enabled &&
    calendarAnalyticsV2Eligible({
      userId: input.userId,
      accountFilter: input.accountFilter,
      isDemo: isDemoModeActive(),
    })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<AnalyticsDailyStatRowV1[]>([])
  const requestGen = useRef(0)

  const bounds = useMemo(
    () => ({
      start: `${input.year}-01-01`,
      end: `${input.year}-12-31`,
    }),
    [input.year]
  )

  const rpcAccountId = resolveCalendarV2RpcAccountId(input.accountFilter)
  const rpcMode = resolveCalendarV2RpcMode(input.selectedMode)

  useEffect(() => {
    if (!eligible || !input.userId) {
      setRows([])
      setError(null)
      setLoading(false)
      return
    }

    const gen = ++requestGen.current
    setLoading(true)
    setError(null)

    void loadAnalyticsDailyRangeBootstrap(supabase, input.userId, {
      start: bounds.start,
      end: bounds.end,
      accountId: rpcAccountId,
      mode: rpcMode,
    })
      .then((payload) => {
        if (requestGen.current !== gen) return
        const scoped = filterAnalyticsDailyRows(
          payload.days as AnalyticsDailyStatRowV1[],
          {
            accountFilter: input.accountFilter,
            selectedMode: input.selectedMode,
            accountShowInDropdowns: input.accountShowInDropdowns,
            copyGroups: input.copyGroups,
          }
        )
        setRows(scoped)
      })
      .catch((err) => {
        if (requestGen.current !== gen) return
        setError(err instanceof Error ? err.message : "Calendar year V2 failed")
        setRows([])
      })
      .finally(() => {
        if (requestGen.current === gen) setLoading(false)
      })
  }, [
    eligible,
    input.userId,
    bounds.start,
    bounds.end,
    rpcAccountId,
    rpcMode,
    input.accountFilter,
    input.selectedMode,
    input.accountShowInDropdowns,
    input.copyGroups,
  ])

  const summaries = useMemo(
    () => (eligible && !error ? calendarDaySummariesFromRows(rows) : null),
    [eligible, error, rows]
  )

  const yearOverview = useMemo(() => {
    if (!summaries) return null
  return buildCalendarYearOverviewFromDailySummaries(summaries, input.year)
  }, [summaries, input.year])

  const yearlyStats = useMemo(() => {
    if (!eligible || error || loading) return null
    return periodTradeStatsFromAnalyticsDailyRows(rows)
  }, [eligible, error, loading, rows])

  return {
    v2YearActive: eligible && !error && yearOverview != null,
    v2YearLoading: eligible && loading,
    v2YearError: eligible ? error : null,
    yearOverview,
    yearlyStats,
  }
}

/** Civil-year month rollup from analytics daily summaries (Calendar V2 semantics). */
export function buildCalendarYearOverviewFromDailySummaries(
  summaries: Record<
    string,
    { dayKey: string; netPnL: number; tradeCount: number; winCount: number }
  >,
  year: number
): MobileWebCalendarYearOverview {
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = i + 1
    const prefix = `${year}-${String(month).padStart(2, "0")}-`
    let netPnl = 0
    let tradeCount = 0
    let tradingDayCount = 0
  for (const [key, row] of Object.entries(summaries)) {
      if (!key.startsWith(prefix)) continue
      if (row.tradeCount > 0 || row.netPnL !== 0) tradingDayCount += 1
      netPnl += row.netPnL
      tradeCount += row.tradeCount
    }
    return {
      month,
      abbreviation: MOBILE_WEB_CALENDAR_MONTH_ABBREV[i] ?? "",
      netPnl,
      tradeCount,
      tradingDayCount,
      isFuture: false,
    }
  })

  const netPnl = months.reduce((s, m) => s + m.netPnl, 0)
  const tradeCount = months.reduce((s, m) => s + m.tradeCount, 0)
  const tradingDayCount = months.reduce((s, m) => s + m.tradingDayCount, 0)
  const winDays = Object.values(summaries).filter((d) => d.netPnL > 0).length
  const lossDays = Object.values(summaries).filter((d) => d.netPnL < 0).length
  const winRate =
    winDays + lossDays > 0 ? winDays / (winDays + lossDays) : null

  let bestMonth: number | null = null
  let bestMonthPnl: number | null = null
  months.forEach((m) => {
    if (bestMonthPnl == null || m.netPnl > bestMonthPnl) {
      bestMonthPnl = m.netPnl
      bestMonth = m.month
    }
  })

  return {
    year,
    netPnl,
    tradeCount,
    tradingDayCount,
    winRate,
    bestMonth,
    bestMonthPnl,
    months,
  }
}