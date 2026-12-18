/**
 * Dashboard trade insights — shared web analytics aligned with native
 * `DashboardClientInsights.swift` / `useDashboardAnalytics` narratives.
 */


import { COMPARATIVE_MIN_PER_SIDE, knownPnl } from "./knownPnl.ts"
import {
  dashboardSessionDisplayName,
  normalizeSessionBucket,
} from "../dashboardSessionBuckets.ts"
import { parsePositiveTargetedRr } from "../tradePointsAndRealizedRr.ts"
import type { DashboardTradeRow } from "../../app/components/dashboard/dashboardTypes.ts"

export type DashboardInsightTone = "positive" | "negative" | "warning" | "neutral"

export type DashboardInsightItem = {
  id: string
  title: string
  body: string
  metric?: string
  tone: DashboardInsightTone
}

export type DashboardBestStrategyInsight = {
  strategy: string
  trades: number
  winRate: number
  totalPnL: number
}

export type DashboardClientInsightsResult = {
  performanceItems: DashboardInsightItem[]
  bestSetup: DashboardBestStrategyInsight | null
  advancedEdgeItems: DashboardInsightItem[]
  riskItems: DashboardInsightItem[]
  behaviorWarningItems: DashboardInsightItem[]
  /** Legacy string bullets for mobile helpers / tests */
  insights: string[]
  combinedInsights: string[]
  worstInsight: string | null
  warnings: string[]
  insightBestSymbol: string | null
  insightBestSymbolAvg: number
  insightBestWeekday: string | null
  insightBestWeekdayAvg: number
}

type SetupGroupResult = {
  type: string
  value: string
  totalPnL: number
  trades: number
  wins: number
  avgPnL: number
  winRate: number
}

type CombinedSetupResult = {
  key: string
  totalPnL: number
  trades: number
  wins: number
  avgPnL: number
  winRate: number
}

function normalizeInsightDirection(raw: unknown): string {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase()
  if (s === "long" || s === "buy") return "Long"
  if (s === "short" || s === "sell") return "Short"
  if (!s) return "—"
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function sessionInsightValue(trade: DashboardTradeRow): string {
  const bucket = normalizeSessionBucket(trade.session)
  return bucket ? dashboardSessionDisplayName(bucket) : "—"
}

export function analyzeBestSetups(trades: DashboardTradeRow[]): SetupGroupResult[] {
  const groupStats: Record<
    string,
    { type: string; value: string; totalPnL: number; trades: number; wins: number }
  > = {}

  trades.forEach((trade) => {
    const pnl = knownPnl(trade.pnl)
    if (pnl == null) return

    const groups = [
      { type: "session", value: sessionInsightValue(trade) },
      { type: "ticker", value: trade.ticker ? String(trade.ticker) : "—" },
      { type: "direction", value: normalizeInsightDirection(trade.direction) },
    ]

    groups.forEach(({ type, value }) => {
      const key = `${type}:${value}`
      if (!groupStats[key]) {
        groupStats[key] = { type, value: String(value), totalPnL: 0, trades: 0, wins: 0 }
      }
      groupStats[key].totalPnL += pnl
      groupStats[key].trades += 1
      if (pnl > 0) groupStats[key].wins += 1
    })
  })

  return Object.values(groupStats)
    .map((g) => ({
      ...g,
      avgPnL: g.trades ? g.totalPnL / g.trades : 0,
      winRate: g.trades ? g.wins / g.trades : 0,
    }))
    .filter((g) => g.trades >= COMPARATIVE_MIN_PER_SIDE)
    .sort((a, b) => b.avgPnL - a.avgPnL)
}

function formatPerformanceInsightMoney(v: number) {
  const abs = Math.abs(v)
  const formatted = abs.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return v < 0 ? `-$${formatted}` : `$${formatted}`
}

function formatPct(v: number) {
  return `${(v * 100).toFixed(0)}%`
}

export function formatComboInsightKey(key: string): string {
  const parts = key.split("|").map((p) => {
    const idx = p.indexOf(":")
    return idx >= 0 ? p.slice(idx + 1) : p
  })

  if (parts.length === 2) {
    return `${parts[1]} during ${parts[0]}`
  }
  if (parts.length === 3) {
    return `${parts[1]} during ${parts[0]} going ${parts[2].toLowerCase()}`
  }
  return parts.filter(Boolean).join(" ")
}

function comparableGroupsOfType(results: SetupGroupResult[], type: string) {
  return results.filter(
    (row) => row.type === type && row.trades >= COMPARATIVE_MIN_PER_SIDE
  )
}

/** Matches native `performanceNarratives` — top positive bucket per dimension when ≥2 comparable groups exist. */
export function generatePerformanceInsightStrings(
  results: SetupGroupResult[]
): string[] {
  const insights: string[] = []

  const bestSession = results.find(
    (row) => row.type === "session" && row.avgPnL > 0 && row.value !== "—"
  )
  const bestTicker = results.find(
    (row) => row.type === "ticker" && row.avgPnL > 0 && row.value !== "—"
  )
  const bestDirection = results.find(
    (row) => row.type === "direction" && row.avgPnL > 0 && row.value !== "—"
  )

  if (bestSession && comparableGroupsOfType(results, "session").length >= 2) {
    insights.push(
      `You perform best trading ${bestSession.value} session (${formatPerformanceInsightMoney(
        bestSession.avgPnL
      )} avg, ${formatPct(bestSession.winRate)} win rate)`
    )
  }

  if (bestTicker && comparableGroupsOfType(results, "ticker").length >= 2) {
    insights.push(
      `${bestTicker.value} is your most profitable market (${formatPerformanceInsightMoney(
        bestTicker.avgPnL
      )} avg per trade)`
    )
  }

  if (bestDirection && comparableGroupsOfType(results, "direction").length >= 2) {
    insights.push(
      `You are more profitable going ${bestDirection.value.toLowerCase()} (${formatPerformanceInsightMoney(
        bestDirection.avgPnL
      )} avg)`
    )
  }

  return insights
}

export function analyzeCombinedSetups(
  trades: DashboardTradeRow[]
): CombinedSetupResult[] {
  const stats: Record<
    string,
    { key: string; totalPnL: number; trades: number; wins: number }
  > = {}

  trades.forEach((trade) => {
    const pnl = knownPnl(trade.pnl)
    if (pnl == null) return

    const session = sessionInsightValue(trade)
    const ticker = trade.ticker ? String(trade.ticker) : "—"
    const direction = normalizeInsightDirection(trade.direction)

    const combos = [
      `session:${session}|ticker:${ticker}`,
      `session:${session}|direction:${direction}`,
      `ticker:${ticker}|direction:${direction}`,
      `session:${session}|ticker:${ticker}|direction:${direction}`,
    ]

    combos.forEach((key) => {
      if (!stats[key]) {
        stats[key] = { key, totalPnL: 0, trades: 0, wins: 0 }
      }
      stats[key].totalPnL += pnl
      stats[key].trades += 1
      if (pnl > 0) stats[key].wins += 1
    })
  })

  return Object.values(stats)
    .map((row) => ({
      ...row,
      avgPnL: row.trades ? row.totalPnL / row.trades : 0,
      winRate: row.trades ? row.wins / row.trades : 0,
    }))
    .filter((row) => row.trades >= COMPARATIVE_MIN_PER_SIDE)
    .sort((a, b) => b.avgPnL - a.avgPnL)
}

function meaningfulCombinedRows(results: CombinedSetupResult[]) {
  return results.filter(
    (row) =>
      row.trades >= COMPARATIVE_MIN_PER_SIDE &&
      !row.key.includes("—") &&
      !row.key.includes("–") &&
      !row.key.includes("undefined")
  )
}

export function generateCombinedInsightStrings(
  results: CombinedSetupResult[]
): string[] {
  const meaningful = meaningfulCombinedRows(results)
  if (meaningful.length < 2) return []
  const best = meaningful[0]
  if (best.avgPnL <= 0) return []

  return [
    `Your strongest setup is trading ${formatComboInsightKey(
      best.key
    )} (${formatPerformanceInsightMoney(best.avgPnL)} avg, ${formatPct(
      best.winRate
    )} win rate over ${best.trades} trades)`,
  ]
}

export function generateWorstCombinedInsightString(
  results: CombinedSetupResult[]
): string | null {
  const meaningful = meaningfulCombinedRows(results)
  if (meaningful.length < 2) return null
  const worst = meaningful.reduce((a, b) => (a.avgPnL < b.avgPnL ? a : b))
  if (worst.avgPnL >= 0) return null

  return `You struggle most trading ${formatComboInsightKey(
    worst.key
  )} (${formatPerformanceInsightMoney(worst.avgPnL)} avg, ${formatPct(
    worst.winRate
  )} win rate over ${worst.trades} trades)`
}

/** Native parity — suppress post-streak warning unless pause rule set or next win rate below 45%. */
export function shouldPublishLossStreakWarning(
  rate: number | null,
  pause: number | null | undefined
): boolean {
  return rate != null && Number.isFinite(rate) && (pause != null || rate < 0.45)
}

export function detectLossStreakWinRate(
  trades: DashboardTradeRow[],
  streakLength = 3
): number | null {
  const priced = trades.flatMap((trade) => {
    const pnl = knownPnl(trade.pnl)
    return pnl == null ? [] : [pnl]
  })
  if (priced.length < COMPARATIVE_MIN_PER_SIDE + streakLength) return null

  const baseline = priced.filter((pnl) => pnl > 0).length / priced.length

  for (let i = 0; i <= priced.length - streakLength; i++) {
    if (!priced.slice(i, i + streakLength).every((pnl) => pnl < 0)) continue
    const next = priced.slice(i + streakLength, i + streakLength + COMPARATIVE_MIN_PER_SIDE)
    if (next.length < COMPARATIVE_MIN_PER_SIDE) return null
    const nextRate = next.filter((pnl) => pnl > 0).length / next.length
    if (nextRate <= baseline - 0.08) return nextRate
    return null
  }

  return null
}

export function detectRRThresholdInsight(trades: DashboardTradeRow[]): string | null {
  const priced = (rows: DashboardTradeRow[]) =>
    rows.flatMap((trade) => {
      const pnl = knownPnl(trade.pnl)
      return pnl == null ? [] : [pnl]
    })

  const lowRR = priced(
    trades.filter((t) => {
      const rr = parsePositiveTargetedRr(t.rr)
      return rr != null && rr < 1
    })
  )
  const highRR = priced(
    trades.filter((t) => {
      const rr = parsePositiveTargetedRr(t.rr)
      return rr != null && rr >= 1
    })
  )

  if (
    lowRR.length < COMPARATIVE_MIN_PER_SIDE ||
    highRR.length < COMPARATIVE_MIN_PER_SIDE
  ) {
    return null
  }

  const lowWin = lowRR.filter((pnl) => pnl > 0).length / lowRR.length
  const highWin = highRR.filter((pnl) => pnl > 0).length / highRR.length

  if (highWin > lowWin + 0.2 && highWin > lowWin) {
    return "Win rate is higher on trades with R at least 1 than on trades below 1"
  }

  return null
}
