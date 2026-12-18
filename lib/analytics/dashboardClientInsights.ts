/**
 * Dashboard trade insights — shared web analytics aligned with native
 * `DashboardClientInsights.swift` / `useDashboardAnalytics` narratives.
 */

export * from "./dashboardClientInsightsCore.ts"

import {
  COMPARATIVE_MIN_PER_SIDE,
  knownPnl,
} from "./knownPnl.ts"
import {
  complianceTradeFromRow,
  currentPsychologyRules,
  evaluatePreferenceCompliance,
  preferenceComplianceLines,
  type PreferenceRuleContext,
} from "./preferenceCompliance.ts"
import { compareDashboardTradesChronological } from "../dashboardTradeDate.ts"
import type { DashboardTradeRow } from "../../app/components/dashboard/dashboardTypes.ts"
import {
  analyzeBestSetups,
  analyzeCombinedSetups,
  detectLossStreakWinRate,
  detectRRThresholdInsight,
  generateCombinedInsightStrings,
  generatePerformanceInsightStrings,
  generateWorstCombinedInsightString,
  shouldPublishLossStreakWarning,
  type DashboardBestStrategyInsight,
  type DashboardClientInsightsResult,
  type DashboardInsightItem,
} from "./dashboardClientInsightsCore.ts"

function formatPerformanceInsightMoney(v: number) {
  const abs = Math.abs(v)
  const formatted = abs.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return v < 0 ? `-$${formatted}` : `$${formatted}`
}

function performanceItemsFromStrings(strings: string[]): DashboardInsightItem[] {
  return strings.map((body, index) => {
    let title = "Performance"
    const lower = body.toLowerCase()
    if (lower.includes("session")) title = "Strongest session"
    else if (lower.includes("market")) title = "Best market"
    else if (lower.includes("going ")) title = "Direction edge"
    return {
      id: `performance.${index}`,
      title,
      body,
      tone: "positive" as const,
    }
  })
}

function warningItemsFromStrings(strings: string[]): DashboardInsightItem[] {
  return strings.map((body, index) => {
    let title = "Behavior warning"
    const lower = body.toLowerCase()
    if (lower.includes("consecutive losses") || lower.includes("pause of"))
      title = "After losing streaks"
    else if (lower.includes("win rate is higher on trades with r"))
      title = "Risk-to-reward"
    else if (lower.includes("rule") || lower.includes("daily")) title = "Personal rules"
    return {
      id: `warning.${index}`,
      title,
      body,
      tone: "warning" as const,
    }
  })
}

export function buildDashboardClientInsights(input: {
  trades: DashboardTradeRow[]
  preferences?: PreferenceRuleContext | null
  insightBestSymbol?: string | null
  insightBestSymbolAvg?: number
  insightBestWeekday?: string | null
  insightBestWeekdayAvg?: number
}): DashboardClientInsightsResult {
  const trades = input.trades
  const preferences = input.preferences ?? null
  const setupResults = analyzeBestSetups(trades)
  const insights = generatePerformanceInsightStrings(setupResults)

  const combinedResults = analyzeCombinedSetups(trades)
  const combinedInsights = generateCombinedInsightStrings(combinedResults)
  const worstInsight = generateWorstCombinedInsightString(combinedResults)

  const chronological = [...trades].sort(compareDashboardTradesChronological)
  const pause = currentPsychologyRules(preferences).consecutiveLossPause
  const lossStreakRate = detectLossStreakWinRate(chronological, pause ?? 3)
  const rrInsight = detectRRThresholdInsight(trades)

  const warnings: string[] = []
  if (shouldPublishLossStreakWarning(lossStreakRate, pause)) {
    const rate = `${(lossStreakRate! * 100).toFixed(0)}%`
    warnings.push(
      pause != null
        ? `After your pause of ${pause} consecutive losses, win rate on the next priced trades was ${rate}, below the rest of this sample.`
        : `After 3 consecutive losses, your win rate drops to ${rate} in the next few trades.`
    )
  }
  if (rrInsight) warnings.push(rrInsight)

  const preferenceRows = trades.flatMap((trade) => {
    const row = complianceTradeFromRow(trade)
    return row ? [row] : []
  })
  warnings.push(
    ...preferenceComplianceLines(evaluatePreferenceCompliance(preferenceRows, preferences))
  )

  const qualifiedStrategies = Object.entries(
    trades.reduce<Record<string, { totalPnL: number; wins: number; totalTrades: number }>>(
      (acc, t) => {
        const strategy = (t.strategy && String(t.strategy).trim()) || ""
        if (!strategy) return acc
        const pnl = knownPnl(t.pnl)
        if (pnl == null) return acc
        if (!acc[strategy]) acc[strategy] = { totalPnL: 0, wins: 0, totalTrades: 0 }
        acc[strategy].totalPnL += pnl
        acc[strategy].totalTrades += 1
        if (pnl > 0) acc[strategy].wins += 1
        return acc
      },
      {}
    )
  )
    .map(([strategy, s]) => ({
      strategy,
      totalTrades: s.totalTrades,
      winRate: s.totalTrades ? (s.wins / s.totalTrades) * 100 : 0,
      totalPnL: s.totalPnL,
    }))
    .filter((row) => row.totalTrades >= COMPARATIVE_MIN_PER_SIDE && row.totalPnL > 0)
    .sort((a, b) => b.totalPnL - a.totalPnL)

  const bestSetup: DashboardBestStrategyInsight | null =
    qualifiedStrategies.length >= 2
      ? {
          strategy: qualifiedStrategies[0].strategy,
          trades: qualifiedStrategies[0].totalTrades,
          winRate: qualifiedStrategies[0].winRate,
          totalPnL: qualifiedStrategies[0].totalPnL,
        }
      : null

  const performanceItems = performanceItemsFromStrings(insights)

  const insightBestSymbol = input.insightBestSymbol ?? null
  const insightBestSymbolAvg = input.insightBestSymbolAvg ?? 0
  const insightBestWeekday = input.insightBestWeekday ?? null
  const insightBestWeekdayAvg = input.insightBestWeekdayAvg ?? 0

  const mentioned = insights.join(" ").toLowerCase()
  if (
    insightBestSymbol &&
    !mentioned.includes(insightBestSymbol.toLowerCase())
  ) {
    performanceItems.push({
      id: "performance.symbol",
      title: "Best symbol",
      body: `${insightBestSymbol} has the strongest average result in this filter scope.`,
      metric: `${formatPerformanceInsightMoney(insightBestSymbolAvg)} avg`,
      tone: insightBestSymbolAvg >= 0 ? "positive" : "negative",
    })
  }
  if (
    insightBestWeekday &&
    !mentioned.includes(insightBestWeekday.toLowerCase())
  ) {
    performanceItems.push({
      id: "performance.weekday",
      title: "Best weekday",
      body: `${insightBestWeekday} is the strongest day in this filter scope.`,
      metric: `${formatPerformanceInsightMoney(insightBestWeekdayAvg)} avg`,
      tone: insightBestWeekdayAvg >= 0 ? "positive" : "negative",
    })
  }

  const advancedEdgeItems: DashboardInsightItem[] = combinedInsights.map((body, index) => ({
    id: `advanced.${index}`,
    title: "Combined edge",
    body,
    tone: "positive",
  }))

  const riskItems: DashboardInsightItem[] = worstInsight
    ? [
        {
          id: "risk.worst_combo",
          title: "Weakest setup",
          body: worstInsight,
          tone: "negative",
        },
      ]
    : []

  const behaviorWarningItems = warningItemsFromStrings(warnings)

  return {
    performanceItems,
    bestSetup,
    advancedEdgeItems,
    riskItems,
    behaviorWarningItems,
    insights,
    combinedInsights,
    worstInsight,
    warnings,
    insightBestSymbol,
    insightBestSymbolAvg,
    insightBestWeekday,
    insightBestWeekdayAvg,
  }
}