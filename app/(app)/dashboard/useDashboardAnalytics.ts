"use client"

import { useEffect, useMemo, useState } from "react"
import {
  buildDashboardClientInsights,
  type DashboardClientInsightsResult,
} from "@/lib/analytics/dashboardClientInsights"
import { COMPARATIVE_MIN_PER_SIDE, knownPnl, qualifiedExtreme } from "@/lib/analytics/knownPnl"
import { supabase } from "@/lib/supabaseClient"
import type { PreferenceRuleContext } from "@/lib/analytics/preferenceCompliance"
import {
  loadTradingPreferenceBundle,
} from "@/lib/analytics/tradingPreferencesStore"
import { applyPublicVisibilityFilter } from "@/lib/analytics/publicTradeFilter"
import { tradeMatchesAccountFilter } from "@/lib/tradeAccountDisplay"
import { devLog } from "@/lib/devLog"
import {
  getTradingSession,
  getTradingWeekday,
} from "@/lib/formatDate"
import {
  computeLongShortPerformance,
  type LongShortPerformance,
} from "@/lib/dashboardLongShortStats"
import {
  computeDashboardRrTargetAnalysis,
  type DashboardRrTargetAnalysis,
} from "@/lib/dashboardRrTargetAnalysis"
import { averageMaxRrReachedFromTrades } from "@/lib/tradeRr"
import {
  averageRealizedRrFromTrades,
  averageTargetedRrFromTrades,
  resolveRealizedRr,
} from "@/lib/tradePointsAndRealizedRr"
import {
  computeHoldTimeStats,
  type HoldTimeStats,
} from "@/lib/dashboardHoldTimeStats"
import { computeMaxDrawdown } from "@/lib/dashboardMaxDrawdown"
import {
  compareDashboardTradesChronological,
  getDashboardTradingDayKey,
  resolveDashboardTradeTimeSource,
  tradeMatchesDashboardSelectedDate,
  tradeMatchesDashboardTimeFilter,
} from "@/lib/dashboardTradeDate"
import {
  aggregateHourHeatmap,
  aggregateWeekdayHeatmap,
  tradingHoursSummaryAdapter,
  weekdayLineSeriesFromHeatmap,
  type TradingHoursChartSummary,
  type TradingHoursHeatmapSummary,
  type WeekdayHeatmapSummary,
} from "@/lib/analytics/dashboardChartBuckets"
import { formatDashboardEquityCurvePointDate } from "@/lib/dashboardLiveAccountValue"
import {
  DASHBOARD_SESSION_DISPLAY_ORDER,
  normalizeSessionBucket,
  type DashboardSessionBucket,
} from "@/lib/dashboardSessionBuckets"
import type {
  DashboardAccountRow,
  DashboardTradeRow,
} from "@/app/components/dashboard/dashboardTypes"

function calculateExpectancy(trades: DashboardTradeRow[]) {
  const priced = trades.flatMap((trade) => {
    const pnl = knownPnl(trade.pnl)
    return pnl == null ? [] : [pnl]
  })
  if (priced.length === 0) return null

  const wins = priced.filter((pnl) => pnl > 0)
  const losses = priced.filter((pnl) => pnl < 0)
  const winRate = wins.length / priced.length
  const lossRate = losses.length / priced.length
  const avgWin = wins.length
    ? wins.reduce((sum, pnl) => sum + pnl, 0) / wins.length
    : 0
  const avgLoss = losses.length
    ? Math.abs(losses.reduce((sum, pnl) => sum + pnl, 0) / losses.length)
    : 0

  return {
    expectancy: winRate * avgWin - lossRate * avgLoss,
    winRate,
    avgWin,
    avgLoss,
  }
}

function calculateStreaks(trades: DashboardTradeRow[]) {
  if (!trades || trades.length === 0) return null

  let currentStreak = 0
  let currentType: "win" | "loss" | "even" | null = null

  let maxWinStreak = 0
  let maxLossStreak = 0

  let tempStreak = 0
  let tempType: "win" | "loss" | "even" | null = null

  trades.forEach((trade) => {
    const pnl = knownPnl(trade.pnl)
    if (pnl == null) return
    const type: "win" | "loss" | "even" =
      pnl > 0 ? "win" : pnl < 0 ? "loss" : "even"

    if (type === tempType) {
      tempStreak++
    } else {
      tempStreak = 1
      tempType = type
    }

    if (type === "win" && tempStreak > maxWinStreak) {
      maxWinStreak = tempStreak
    }

    if (type === "loss" && tempStreak > maxLossStreak) {
      maxLossStreak = tempStreak
    }

    currentStreak = tempStreak
    currentType = tempType
  })

  return {
    currentStreak,
    currentType,
    maxWinStreak,
    maxLossStreak,
  }
}

export type { TradingHoursHeatmapSummary, WeekdayHeatmapSummary }
export type TradingHoursSummary = TradingHoursChartSummary

export type DashboardSymbolPerformanceRow = {
  ticker: string
  totalTrades: number
  wins: number
  winRate: number
  totalPnL: number
  avgRR: number | null
}

export type DashboardBestSetup = {
  strategy: string
  trades: number
  winRate: number
  totalPnL: number
}

export type DashboardExpectancyData = {
  expectancy: number
  winRate: number
  avgWin: number
  avgLoss: number
}

export type DashboardStreakData = {
  currentStreak: number
  currentType: "win" | "loss" | "even" | null
  maxWinStreak: number
  maxLossStreak: number
}

export type DashboardEquityPoint = {
  date: string
  equity: number
}

export type UseDashboardAnalyticsParams = {
  deferredTradesExcludingBacktest: DashboardTradeRow[]
  showPublicOnly: boolean
  accountFilter: string
  accountTypeFilter: string
  timeFilter: string
  selectedDate: string
  customRangeStart: string
  customRangeEnd: string
  accountById: Record<string, DashboardAccountRow>
  copyGroupAccountIds: string[] | null
  userId?: string | null
  copyGroups?: readonly import("@/lib/copyTradingGroups").CopyTradingGroup[]
  accountShowInDropdowns?: Record<string, boolean>
}

export type DashboardAnalyticsResult = {
  filteredTrades: DashboardTradeRow[]
  totalTrades: number
  winRate: number
  totalPnL: number
  avgRR: number | null
  avgMaxRrReached: number | null
  rrTargetAnalysis: DashboardRrTargetAnalysis
  biggestLoss: number
  bestTrade: number
  avgWin: number
  avgLoss: number
  winCount: number
  lossCount: number
  bestDay: number
  worstDay: number
  /** Distinct futures trading days in the filtered period (same keys as daily P&L). */
  periodTradingDayCount: number
  symbolPerformanceRows: DashboardSymbolPerformanceRow[]
  longShortPerformance: LongShortPerformance
  holdTimeStats: HoldTimeStats
  maxDrawdown: number
  sessionBuckets: Record<
    DashboardSessionBucket,
    { totalTrades: number; wins: number; totalPnL: number }
  >
  bestSetup: DashboardBestSetup | null
  insights: string[]
  combinedInsights: string[]
  worstInsight: string | null
  warnings: string[]
  equityDrawdownChartData: DashboardEquityPoint[]
  expectancyData: DashboardExpectancyData | null
  streakData: DashboardStreakData | null
  hourData: TradingHoursSummary | null
  weekdayHeatmap: WeekdayHeatmapSummary
  weekdayData: { day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri"; pnl: number }[]
  sessionPieData: { name: DashboardSessionBucket; value: number }[]
  insightBestSymbol: string | null
  insightBestSymbolAvg: number
  insightBestWeekday: string | null
  insightBestWeekdayAvg: number
  hasTradingDayTimeSource: boolean
  clientInsights: DashboardClientInsightsResult
}

export function useDashboardAnalytics({
  deferredTradesExcludingBacktest,
  showPublicOnly,
  accountFilter,
  accountTypeFilter,
  timeFilter,
  selectedDate,
  customRangeStart,
  customRangeEnd,
  accountById,
  copyGroupAccountIds,
  userId,
}: UseDashboardAnalyticsParams): DashboardAnalyticsResult {
  const [preferences, setPreferences] = useState<PreferenceRuleContext | null>(null)
  useEffect(() => {
    if (!userId) {
      setPreferences(null)
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const bundle = await loadTradingPreferenceBundle(supabase, userId)
        if (!cancelled) setPreferences(bundle)
      } catch {
        if (!cancelled) setPreferences(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId])

  return useMemo(() => {
    if (process.env.NODE_ENV === "development") {
      devLog("Trades:", deferredTradesExcludingBacktest)
      if (deferredTradesExcludingBacktest.length)
        devLog("Sample trade:", deferredTradesExcludingBacktest[0])
    }

    /** Public trades: DB flag and/or non-empty public note (matches InputTradeForm / feed). */
    function tradeIsPublic(t: DashboardTradeRow) {
      if (t?.is_public === true) return true
      const desc = t?.public_description
      return typeof desc === "string" && desc.trim().length > 0
    }

    const now = new Date()

    const withoutPublicFilter = deferredTradesExcludingBacktest.filter((trade) => {
      if (
        selectedDate &&
        !tradeMatchesDashboardSelectedDate(trade, selectedDate)
      ) {
        return false
      }

      if (
        !tradeMatchesDashboardTimeFilter(
          trade,
          timeFilter,
          now,
          customRangeStart,
          customRangeEnd
        )
      ) {
        return false
      }

      if (
        !tradeMatchesAccountFilter(
          trade,
          accountFilter,
          accountById[String(trade.account_id ?? "").trim()],
          { copyGroupAccountIds: copyGroupAccountIds ?? undefined }
        )
      ) {
        return false
      }

      const tradeAcct = String(trade.mode ?? trade.account_type ?? "")
        .toLowerCase()
        .trim()
      const selectedAcct = accountTypeFilter.toLowerCase().trim()
      if (accountTypeFilter !== "all") {
        if (tradeAcct !== selectedAcct) {
          return false
        }
      }

      return true
    })

    const filteredTrades = applyPublicVisibilityFilter(
      withoutPublicFilter,
      showPublicOnly,
      tradeIsPublic
    ).sort(compareDashboardTradesChronological)

    const pricedPnls = filteredTrades.flatMap((trade) => {
      const pnl = knownPnl(trade.pnl)
      return pnl == null ? [] : [pnl]
    })
    const totalTrades = filteredTrades.length
    const wins = pricedPnls.filter((pnl) => pnl > 0)
    const winRate = pricedPnls.length ? (wins.length / pricedPnls.length) * 100 : 0
    const totalPnL = pricedPnls.reduce((sum, pnl) => sum + pnl, 0)

    const avgRR = averageTargetedRrFromTrades(filteredTrades)
    const avgMaxRrReached = averageMaxRrReachedFromTrades(filteredTrades)
    const rrTargetAnalysis = computeDashboardRrTargetAnalysis(filteredTrades)

    const losses = pricedPnls.filter((pnl) => pnl < 0)

    const biggestLoss = losses.length > 0 ? Math.min(...losses) : 0

    const bestTrade = pricedPnls.length ? Math.max(...pricedPnls) : 0

    const symbolStats: Record<
      string,
      { pnl: number; trades: number; wins: number }
    > = {}

    filteredTrades.forEach((t) => {
      const ticker = String(t.ticker)
      const pnl = knownPnl(t.pnl)
      if (!ticker || ticker === "undefined" || pnl == null) return
      if (!symbolStats[ticker]) {
        symbolStats[ticker] = { pnl: 0, trades: 0, wins: 0 }
      }
      symbolStats[ticker].pnl += pnl
      symbolStats[ticker].trades += 1
      if (pnl > 0) symbolStats[ticker].wins += 1
    })

    const symbolLead = qualifiedExtreme(
      Object.entries(symbolStats).map(([symbol, data]) => ({
        symbol,
        avgPnL: data.trades ? data.pnl / data.trades : 0,
        trades: data.trades,
      })),
      "best"
    )
    const insightBestSymbol = symbolLead?.symbol ?? null
    const insightBestSymbolAvg = symbolLead?.avgPnL ?? 0

    const tickerAgg: Record<
      string,
      { totalPnL: number; wins: number; totalTrades: number; rrSum: number; rrCount: number }
    > = {}

    filteredTrades.forEach((t) => {
      const ticker = t.ticker || "—"
      const pnl = knownPnl(t.pnl)
      if (pnl == null) return
      if (!tickerAgg[ticker]) {
        tickerAgg[ticker] = { totalPnL: 0, wins: 0, totalTrades: 0, rrSum: 0, rrCount: 0 }
      }
      tickerAgg[ticker].totalPnL += pnl
      tickerAgg[ticker].totalTrades += 1
      if (pnl > 0) tickerAgg[ticker].wins += 1
      const realized = resolveRealizedRr(t)
      if (realized != null) {
        tickerAgg[ticker].rrSum += realized
        tickerAgg[ticker].rrCount += 1
      }
    })

    const symbolPerformanceRows = Object.entries(tickerAgg)
      .map(([ticker, s]) => ({
        ticker,
        totalTrades: s.totalTrades,
        wins: s.wins,
        winRate: s.totalTrades ? (s.wins / s.totalTrades) * 100 : 0,
        totalPnL: s.totalPnL,
        avgRR: s.rrCount ? s.rrSum / s.rrCount : null,
      }))
      .sort((a, b) => b.totalPnL - a.totalPnL)

    const strategyAgg: Record<
      string,
      { totalPnL: number; wins: number; totalTrades: number; rrSum: number; rrCount: number }
    > = {}

    filteredTrades.forEach((t) => {
      const strategy = (t.strategy && String(t.strategy).trim()) || ""
      if (!strategy) return
      const pnl = knownPnl(t.pnl)
      if (pnl == null) return
      if (!strategyAgg[strategy]) {
        strategyAgg[strategy] = { totalPnL: 0, wins: 0, totalTrades: 0, rrSum: 0, rrCount: 0 }
      }
      strategyAgg[strategy].totalPnL += pnl
      strategyAgg[strategy].totalTrades += 1
      if (pnl > 0) strategyAgg[strategy].wins += 1
      const realized = resolveRealizedRr(t)
      if (realized != null) {
        strategyAgg[strategy].rrSum += realized
        strategyAgg[strategy].rrCount += 1
      }
    })

    const strategyPerformanceRows = Object.entries(strategyAgg)
      .map(([strategy, s]) => ({
        strategy,
        totalTrades: s.totalTrades,
        wins: s.wins,
        winRate: s.totalTrades ? (s.wins / s.totalTrades) * 100 : 0,
        totalPnL: s.totalPnL,
        avgRR: s.rrCount ? s.rrSum / s.rrCount : null,
      }))
      .sort((a, b) => b.totalPnL - a.totalPnL)

    const sessionBuckets = Object.fromEntries(
      DASHBOARD_SESSION_DISPLAY_ORDER.map((name) => [
        name,
        { totalTrades: 0, wins: 0, totalPnL: 0 },
      ])
    ) as Record<
      DashboardSessionBucket,
      { totalTrades: number; wins: number; totalPnL: number }
    >

    filteredTrades.forEach((t) => {
      const b = normalizeSessionBucket(t.session)
      if (!b) return
      sessionBuckets[b].totalTrades += 1
      const pnl = knownPnl(t.pnl)
      if (pnl == null) return
      sessionBuckets[b].totalPnL += pnl
      if (pnl > 0) sessionBuckets[b].wins += 1
    })

    const sessionPieData = DASHBOARD_SESSION_DISPLAY_ORDER.map((name) => ({
      name,
      value: sessionBuckets[name].totalTrades,
    }))

    const weekdayHeatmap = aggregateWeekdayHeatmap(filteredTrades)
    const weekdayData = weekdayLineSeriesFromHeatmap(weekdayHeatmap) as {
      day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri"
      pnl: number
    }[]

    const weekdayInsightStats: Record<string, { pnl: number; trades: number }> = {}
    filteredTrades.forEach((trade) => {
      const resolved = resolveDashboardTradeTimeSource(trade)
      if (!resolved) return
      const day = getTradingWeekday(resolved)
      if (!day) return
      const pnl = knownPnl(trade.pnl)
      if (pnl == null) return
      if (!weekdayInsightStats[day]) {
        weekdayInsightStats[day] = { pnl: 0, trades: 0 }
      }
      weekdayInsightStats[day].pnl += pnl
      weekdayInsightStats[day].trades += 1
    })

    const weekdayLead = qualifiedExtreme(
      Object.entries(weekdayInsightStats).map(([day, data]) => ({
        day,
        avgPnL: data.trades ? data.pnl / data.trades : 0,
        trades: data.trades,
      })),
      "best"
    )
    const insightBestWeekday = weekdayLead?.day ?? null
    const insightBestWeekdayAvg = weekdayLead?.avgPnL ?? 0

    const clientInsights = buildDashboardClientInsights({
      trades: filteredTrades,
      preferences,
      insightBestSymbol,
      insightBestSymbolAvg,
      insightBestWeekday,
      insightBestWeekdayAvg,
    })
    const {
      insights,
      combinedInsights,
      worstInsight,
      warnings,
      bestSetup,
    } = clientInsights

    const chronologicalTrades = [...filteredTrades].sort(
      compareDashboardTradesChronological
    )

    const longShortPerformance = computeLongShortPerformance(filteredTrades)
    const holdTimeStats = computeHoldTimeStats(filteredTrades)
    const maxDrawdown = computeMaxDrawdown(filteredTrades)
    const streakData = calculateStreaks(chronologicalTrades)
    const expectancyData = calculateExpectancy(filteredTrades)
    const hourData = tradingHoursSummaryAdapter(
      filteredTrades.length > 0 ? aggregateHourHeatmap(filteredTrades) : null
    )
    const equityDrawdownChartData = chronologicalTrades.reduce<
      DashboardEquityPoint[]
    >((points, trade, index) => {
      const pnl = knownPnl(trade.pnl)
      if (pnl == null) return points
      const runningEquity =
        (points.length > 0 ? points[points.length - 1].equity : 0) + pnl

      if (process.env.NODE_ENV === "development" && index < 5) {
        devLog({
          equity: runningEquity,
        })
      }

      points.push({
        date: formatDashboardEquityCurvePointDate(trade),
        equity: runningEquity,
      })
      return points
    }, [])
    const dailyMap: Record<string, number> = {}

    filteredTrades.forEach((t) => {
      const dateKey = getDashboardTradingDayKey(t)
      if (!dateKey) return
      const pnl = knownPnl(t.pnl)
      if (pnl == null) return
      dailyMap[dateKey] = (dailyMap[dateKey] || 0) + pnl
    })

    const dailyPnLs = Object.values(dailyMap)
    const periodTradingDayCount = Object.keys(dailyMap).length

    const bestDay = dailyPnLs.length > 0
  ? Math.max(...dailyPnLs)
  : 0

    const worstDay = dailyPnLs.length > 0
      ? Math.min(...dailyPnLs)
      : 0

    const winsOnly = pricedPnls.filter((pnl) => pnl > 0)
    const lossesOnly = pricedPnls.filter((pnl) => pnl < 0)

    const avgWin = winsOnly.length
      ? winsOnly.reduce((sum, pnl) => sum + pnl, 0) / winsOnly.length
      : 0

    const avgLoss = lossesOnly.length
      ? lossesOnly.reduce((sum, pnl) => sum + pnl, 0) / lossesOnly.length
      : 0

    const hasTradingDayTimeSource = filteredTrades.some(
      (t) => resolveDashboardTradeTimeSource(t) != null
    )

    if (process.env.NODE_ENV === "development") {
      devLog(
        filteredTrades.map((t) => ({
          pnl: t.pnl,
          session: getTradingSession(t.entry_time || t.exit_time),
        }))
      )
    }

    return {
      filteredTrades,
      totalTrades,
      winRate,
      totalPnL,
      avgRR,
      avgMaxRrReached,
      rrTargetAnalysis,
      biggestLoss,
      bestTrade,
      avgWin,
      avgLoss,
      winCount: winsOnly.length,
      lossCount: lossesOnly.length,
      bestDay,
      worstDay,
      periodTradingDayCount,
      symbolPerformanceRows,
      longShortPerformance,
      holdTimeStats,
      maxDrawdown,
      sessionBuckets,
      bestSetup,
      insights,
      combinedInsights,
      worstInsight,
      warnings,
      equityDrawdownChartData,
      expectancyData,
      streakData,
      hourData,
      weekdayHeatmap,
      weekdayData,
      sessionPieData,
      insightBestSymbol,
      insightBestSymbolAvg,
      insightBestWeekday,
      insightBestWeekdayAvg,
      hasTradingDayTimeSource,
      clientInsights,
    }

  }, [
    deferredTradesExcludingBacktest,
    showPublicOnly,
    accountFilter,
    accountTypeFilter,
    timeFilter,
    selectedDate,
    customRangeStart,
    customRangeEnd,
    accountById,
    copyGroupAccountIds,
    preferences,
  ])
}
