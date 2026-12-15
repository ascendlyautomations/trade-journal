"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import { calendarAnalyticsV2Eligible } from "@/lib/analytics/dashboardAnalyticsV3Eligibility"
import { loadAnalyticsDailyRangeBootstrap } from "@/lib/backendV2/analyticsDailyRangeBootstrapRepository"
import { loadAnalyticsCalendarDayTrades } from "@/lib/backendV2/analyticsCalendarDayTradesRepository"
import {
  calendarDaySummariesFromRows,
  calendarV2DailyDataForMonth,
  filterAnalyticsDailyRows,
  monthBoundsIso,
  resolveCalendarV2RpcAccountId,
  resolveCalendarV2RpcMode,
  type AnalyticsDailyStatRowV1,
} from "@/lib/analytics/calendarAnalyticsAggregator"
import type { CalendarDayCellSummary } from "@/lib/calendarTradeAggregation"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { periodTradeStatsFromAnalyticsDailyRows } from "@/lib/calendar/calendarYearPeriodStats"
import type { PeriodTradeStats } from "@/lib/periodTradeStats"

export function useCalendarV2MonthData(input: {
  userId?: string | null
  year: number
  monthZeroBased: number
  accountFilter: string
  selectedMode: string
  accountShowInDropdowns: Record<string, boolean>
  copyGroups: readonly CopyTradingGroup[]
  enabled: boolean
}): {
  v2Active: boolean
  v2Loading: boolean
  v2Error: string | null
  dailyData: Record<number, CalendarDayCellSummary> | null
  monthlyStats: PeriodTradeStats | null
  loadDayTrades: (calendarDayKey: string, signal?: AbortSignal) => Promise<any[]>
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
    () => monthBoundsIso(input.year, input.monthZeroBased),
    [input.year, input.monthZeroBased]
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
        setError(err instanceof Error ? err.message : "Calendar V2 failed")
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

  const dailyData = useMemo(() => {
    if (!eligible || error) return null
    const summaries = calendarDaySummariesFromRows(rows)
    const cells = calendarV2DailyDataForMonth(
      summaries,
      input.year,
      input.monthZeroBased
    )
    return cells as Record<number, CalendarDayCellSummary>
  }, [eligible, error, rows, input.year, input.monthZeroBased])

  const monthlyStats = useMemo(() => {
    if (!eligible || error || loading) return null
    const prefix = `${input.year}-${String(input.monthZeroBased + 1).padStart(2, "0")}-`
    return periodTradeStatsFromAnalyticsDailyRows(rows, { monthPrefix: prefix })
  }, [eligible, error, loading, rows, input.year, input.monthZeroBased])

  const loadDayTrades = async (calendarDayKey: string, signal?: AbortSignal) => {
    const trades = await loadAnalyticsCalendarDayTrades(supabase, {
      calendarDay: calendarDayKey,
      accountId: rpcAccountId,
      mode: rpcMode,
      signal,
    })
    return trades as any[]
  }

  return {
    v2Active: eligible && !error && dailyData != null,
    v2Loading: eligible && loading,
    v2Error: eligible ? error : null,
    dailyData,
    monthlyStats,
    loadDayTrades,
  }
}