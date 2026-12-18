import type { DashboardSymbolPerformanceRow } from "@/app/(app)/dashboard/useDashboardAnalytics"
import {
  aggregatePresets,
  flexNum,
  type AnalyticsDashboardBootstrapV3,
  type AnalyticsDashboardMetricsWireV1,
  type AnalyticsDashboardPresetBundleV1,
} from "@/lib/backendV2/analyticsDashboardV3Contracts"
import { dashboardTimeFilterToV3Preset } from "@/lib/analytics/dashboardTimeFilterToV3Preset"
import {
  composeAverageLoser,
  composeAverageRr,
  composeAverageWinner,
  composeProfitFactor,
  composeWinRate,
  type DailyStatsIngredients,
} from "@/lib/analytics/tradeDailyStatsMetrics"
import {
  DASHBOARD_SESSION_DISPLAY_ORDER,
  normalizeSessionBucket,
  type DashboardSessionBucket,
} from "@/lib/dashboardSessionBuckets"
import type { HoldTimeStats } from "@/lib/dashboardHoldTimeStats"
import type { LongShortPerformance } from "@/lib/dashboardLongShortStats"
import type { DashboardRrTargetAnalysis } from "@/lib/dashboardRrTargetAnalysis"
import type {
  DashboardChartBarPoint,
  TradingHoursChartSummary,
  WeekdayHeatmapSummary,
} from "@/lib/analytics/dashboardChartBuckets"
import type { DashboardStreakData } from "@/app/(app)/dashboard/useDashboardAnalytics"

export type AnalyticsDashboardChartsPresetMap = Record<
  string,
  {
    equity?: AnalyticsDashboardPresetBundleV1["equity"]
    distributions?: AnalyticsDashboardPresetBundleV1["distributions"]
    insights?: unknown[]
  }
>

function metricsToIngredients(m: AnalyticsDashboardMetricsWireV1): DailyStatsIngredients {
  return {
    trade_count: m.trade_count,
    win_count: m.win_count,
    loss_count: m.loss_count,
    breakeven_count: m.breakeven_count,
    net_pnl: flexNum(m.net_pnl) ?? 0,
    gross_profit: flexNum(m.gross_profit) ?? 0,
    gross_loss: flexNum(m.gross_loss) ?? 0,
    long_count: m.long_count,
    long_pnl: flexNum(m.long_pnl) ?? 0,
    short_count: m.short_count,
    short_pnl: flexNum(m.short_pnl) ?? 0,
    sum_rr: flexNum(m.sum_rr) ?? 0,
    rr_count: m.rr_count,
    sum_hold_seconds: flexNum(m.sum_hold_seconds) ?? 0,
    hold_count: m.hold_count,
    largest_win: flexNum(m.largest_win ?? null),
    largest_loss: flexNum(m.largest_loss ?? null),
  }
}

function composeAccountBundle(
  metrics: AnalyticsDashboardPresetBundleV1,
  charts?: AnalyticsDashboardChartsPresetMap[string]
): AnalyticsDashboardPresetBundleV1 {
  if (!charts) return metrics
  return {
    ...metrics,
    equity: charts.equity ?? metrics.equity,
    distributions: (charts.distributions as AnalyticsDashboardPresetBundleV1["distributions"]) ?? metrics.distributions,
    insights: (charts.insights as AnalyticsDashboardPresetBundleV1["insights"]) ?? metrics.insights,
  }
}

export function resolveDashboardV3Bundle(
  bootstrap: AnalyticsDashboardBootstrapV3,
  accountFilter: string,
  timeFilter: string,
  accountCharts?: AnalyticsDashboardChartsPresetMap | null
): AnalyticsDashboardPresetBundleV1 | null {
  const preset = dashboardTimeFilterToV3Preset(timeFilter)
  const presets = aggregatePresets(bootstrap)

  if (accountFilter === "all") {
    const base = presets[preset]
    if (!base) return null
    const charts = accountCharts?.[preset]
    return composeAccountBundle(base, charts)
  }

  const row = bootstrap.data.account_preset_metrics?.find(
    (r) => r.account_id === accountFilter
  )
  const metricsPreset = row?.presets?.[preset]
  if (!metricsPreset) return null

  const asBundle: AnalyticsDashboardPresetBundleV1 = {
    preset: metricsPreset.preset,
    start: metricsPreset.start,
    end: metricsPreset.end,
    metrics: metricsPreset.metrics,
    equity: { points: [], max_drawdown: 0, current_equity: 0 },
    distributions: {},
    insights: [],
  }
  const charts = accountCharts?.[preset]
  return composeAccountBundle(asBundle, charts)
}

type BarWire = { label?: string; value?: unknown }
type SessionWire = {
  label?: string
  trade_count?: number
  count?: number
  net_pnl?: unknown
  wins?: number
  losses?: number
  win_rate?: unknown
  pct?: unknown
}

function mapBars(rows: BarWire[] | undefined): DashboardChartBarPoint[] {
  if (!Array.isArray(rows)) return []
  return rows.map((row, index) => ({
    id: `${row.label ?? index}`,
    label: String(row.label ?? ""),
    value: flexNum(row.value as Parameters<typeof flexNum>[0]) ?? 0,
    tradeCount: 0,
    winRate: null,
  }))
}

export type DashboardAnalyticsV3Overlay = {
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
  periodTradingDayCount: number
  symbolPerformanceRows: DashboardSymbolPerformanceRow[]
  longShortPerformance: LongShortPerformance
  holdTimeStats: HoldTimeStats
  maxDrawdown: number
  sessionBuckets: Record<
    DashboardSessionBucket,
    { totalTrades: number; wins: number; totalPnL: number }
  >
  insights: string[]
  equityDrawdownChartData: { date: string; equity: number }[]
  streakData: DashboardStreakData | null
  hourData: TradingHoursChartSummary | null
  weekdayHeatmap: WeekdayHeatmapSummary
  weekdayData: { day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri"; pnl: number }[]
  sessionPieData: { name: DashboardSessionBucket; value: number }[]
  insightBestSymbol: string | null
  insightBestSymbolAvg: number
  insightBestWeekday: string | null
  insightBestWeekdayAvg: number
}

const EMPTY_RR_ANALYSIS: DashboardRrTargetAnalysis = {
  tradeCount: 0,
  pairedCount: 0,
  pairedNonPositiveCount: 0,
  pairedPositiveCount: 0,
  avgTargetRr: null,
  avgMaxRrReached: null,
  avgTargetAttainmentRatio: null,
  sampleSummary: null,
  headline: null,
  bullets: [],
}

export function mapDashboardV3BundleToOverlay(
  bundle: AnalyticsDashboardPresetBundleV1
): DashboardAnalyticsV3Overlay {
  const ing = metricsToIngredients(bundle.metrics)
  const winRateFrac = composeWinRate(ing)
  const pf = composeProfitFactor(ing)
  const avgWin = composeAverageWinner(ing)
  const avgLossMag = composeAverageLoser(ing)
  const avgRR = composeAverageRr(ing)

  const dist = (bundle.distributions ?? {}) as Record<string, unknown>
  const sessions = (dist.sessions as SessionWire[] | undefined) ?? []
  const weekdayBars = mapBars(dist.weekday_bars as BarWire[] | undefined)
  const hourBars = mapBars(dist.hour_bars as BarWire[] | undefined)
  const symbolRows = (dist.symbols as Array<Record<string, unknown>> | undefined) ?? []

  const sessionBuckets = Object.fromEntries(
    DASHBOARD_SESSION_DISPLAY_ORDER.map((name) => [
      name,
      { totalTrades: 0, wins: 0, totalPnL: 0 },
    ])
  ) as DashboardAnalyticsV3Overlay["sessionBuckets"]

  for (const row of sessions) {
    const label = String(row.label ?? "")
    const bucket = normalizeSessionBucket(label) ?? (label as DashboardSessionBucket)
    if (!(bucket in sessionBuckets)) continue
    sessionBuckets[bucket as DashboardSessionBucket].totalTrades +=
      row.trade_count ?? row.count ?? 0
    sessionBuckets[bucket as DashboardSessionBucket].totalPnL +=
      flexNum(row.net_pnl as Parameters<typeof flexNum>[0]) ?? 0
    sessionBuckets[bucket as DashboardSessionBucket].wins += row.wins ?? 0
  }

  const sessionPieData = DASHBOARD_SESSION_DISPLAY_ORDER.map((name) => ({
    name,
    value: sessionBuckets[name].totalTrades,
  }))

  const equityPoints = bundle.equity?.points ?? []
  const equityDrawdownChartData = equityPoints.map((p) => ({
    date: typeof p.t === "string" ? p.t : "",
    equity: flexNum(p.v) ?? 0,
  }))

  const dailyWire = dist.daily as Record<string, unknown> | undefined
  const bestDay = flexNum(dailyWire?.best_day_pnl as Parameters<typeof flexNum>[0]) ?? 0
  const worstDay = flexNum(dailyWire?.worst_day_pnl as Parameters<typeof flexNum>[0]) ?? 0
  const periodTradingDayCount =
    typeof dailyWire?.trading_days === "number" ? dailyWire.trading_days : 0

  const streakWire = dist.streaks as Record<string, unknown> | undefined
  const streakData =
    streakWire &&
    typeof streakWire.max_win_streak === "number"
      ? {
          currentStreak: Number(streakWire.current_streak ?? 0),
          currentType:
            (streakWire.current_type as DashboardStreakData["currentType"]) ?? null,
          maxWinStreak: Number(streakWire.max_win_streak ?? 0),
          maxLossStreak: Number(streakWire.max_loss_streak ?? 0),
        }
      : null

  const symbolPerformanceRows: DashboardSymbolPerformanceRow[] = symbolRows
    .map((row) => ({
      ticker: String(row.ticker ?? "—"),
      totalTrades: Number(row.trades ?? 0),
      wins: Number(row.wins ?? 0),
      winRate:
        (flexNum(row.win_rate as Parameters<typeof flexNum>[0]) ?? 0) * 100,
      totalPnL: flexNum(row.net_pnl as Parameters<typeof flexNum>[0]) ?? 0,
      avgRR: flexNum(row.avg_rr as Parameters<typeof flexNum>[0]),
    }))
    .sort((a, b) => b.totalPnL - a.totalPnL)

  const insightBest = symbolPerformanceRows[0]
  const weekdayData = weekdayBars
    .filter((b) => ["Mon", "Tue", "Wed", "Thu", "Fri"].includes(b.label))
    .map((b) => ({
      day: b.label as "Mon" | "Tue" | "Wed" | "Thu" | "Fri",
      pnl: b.value,
    }))

  let insightBestWeekday: string | null = null
  let insightBestWeekdayAvg = 0
  if (weekdayData.length) {
    const best = [...weekdayData].sort((a, b) => b.pnl - a.pnl)[0]
    insightBestWeekday = best.day
    insightBestWeekdayAvg = best.pnl
  }

  const insights: string[] = Array.isArray(bundle.insights)
    ? bundle.insights.flatMap((row) => {
        if (row && typeof row === "object" && "body" in row) {
          const body = (row as { body?: string }).body
          return typeof body === "string" && body.trim() ? [body] : []
        }
        return []
      })
    : []

  const holdTimeStats: HoldTimeStats = {
    tradesWithDuration: ing.hold_count,
    avgHoldSeconds: ing.hold_count ? ing.sum_hold_seconds / ing.hold_count : null,
    winningAvgHoldSeconds: flexNum(
      dist.avg_winner_hold_seconds as Parameters<typeof flexNum>[0]
    ),
    losingAvgHoldSeconds: flexNum(
      dist.avg_loser_hold_seconds as Parameters<typeof flexNum>[0]
    ),
    fastestWinner: null,
    longestWinner: null,
    fastestLoser: null,
    longestLoser: null,
    hasDurationData: ing.hold_count > 0,
  }

  const longShortPerformance: LongShortPerformance = {
    long: null,
    short: null,
    directionEdge: {
      verdict: "insufficient",
      message: "",
      longExpectancy: null,
      shortExpectancy: null,
      longProfitFactor: null,
      shortProfitFactor: null,
      longAvgRR: null,
      shortAvgRR: null,
    },
    hasDirectionData: ing.long_count + ing.short_count > 0,
  }

  const weekdayHeatmap: WeekdayHeatmapSummary = {
    points: weekdayBars,
    hasActivity: weekdayBars.some((b) => b.value !== 0),
    bestLabel: null,
    worstLabel: null,
  }

  return {
    totalTrades: ing.trade_count,
    winRate: (winRateFrac ?? 0) * 100,
    totalPnL: ing.net_pnl,
    avgRR,
    avgMaxRrReached: null,
    rrTargetAnalysis: { ...EMPTY_RR_ANALYSIS, tradeCount: ing.trade_count },
    biggestLoss: flexNum(bundle.metrics.largest_loss ?? null) ?? 0,
    bestTrade: flexNum(bundle.metrics.largest_win ?? null) ?? 0,
    avgWin: avgWin ?? 0,
    avgLoss: avgLossMag != null ? -avgLossMag : 0,
    winCount: ing.win_count,
    lossCount: ing.loss_count,
    bestDay,
    worstDay,
    periodTradingDayCount,
    symbolPerformanceRows,
    longShortPerformance,
    holdTimeStats,
    maxDrawdown: flexNum(bundle.equity?.max_drawdown) ?? 0,
    sessionBuckets,
    insights,
    equityDrawdownChartData,
    streakData,
    hourData: null,
    weekdayHeatmap,
    weekdayData,
    sessionPieData,
    insightBestSymbol: insightBest?.ticker ?? null,
    insightBestSymbolAvg: insightBest
      ? insightBest.totalTrades
        ? insightBest.totalPnL / insightBest.totalTrades
        : 0
      : 0,
    insightBestWeekday,
    insightBestWeekdayAvg,
  }
}

export function isMetricsOnlyDashboardBundle(
  bundle: AnalyticsDashboardPresetBundleV1
): boolean {
  return (bundle.equity?.points?.length ?? 0) === 0
}

export function mergeDashboardAnalyticsWithV3Overlay(
  legacy: import("@/app/(app)/dashboard/useDashboardAnalytics").DashboardAnalyticsResult,
  overlay: DashboardAnalyticsV3Overlay
): import("@/app/(app)/dashboard/useDashboardAnalytics").DashboardAnalyticsResult {
  return {
    ...legacy,
    ...overlay,
    filteredTrades: legacy.filteredTrades,
    combinedInsights: legacy.combinedInsights,
    worstInsight: legacy.worstInsight,
    warnings: legacy.warnings,
    bestSetup: legacy.bestSetup,
    expectancyData: legacy.expectancyData,
    hasTradingDayTimeSource: legacy.hasTradingDayTimeSource,
    clientInsights: legacy.clientInsights,
  }
}