import type { PsychologyReportTrade } from "./reports/types.ts"
import { formatPsychologyMoney, formatPsychologyWinRate } from "./reports/format.ts"

export type ScopePsychologyTradeMetrics = {
  tradeCount: number
  winRate: number | null
  averagePnL: number | null
  averageConviction: number | null
  averageExecutionRating: number | null
  planAdherencePercent: number | null
  psychologyCoveragePercent: number
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

function tradeHasPsychologyCoverage(trade: PsychologyReportTrade): boolean {
  if (trade.confidence != null) return true
  if (String(trade.emotion ?? "").trim().length > 0) return true
  if (trade.followedPlan != null) return true
  if (trade.executionRating != null) return true
  return false
}

export function computeScopePsychologyTradeMetrics(
  trades: readonly PsychologyReportTrade[]
): ScopePsychologyTradeMetrics {
  if (trades.length === 0) {
    return {
      tradeCount: 0,
      winRate: null,
      averagePnL: null,
      averageConviction: null,
      averageExecutionRating: null,
      planAdherencePercent: null,
      psychologyCoveragePercent: 0,
    }
  }

  const priced = trades.flatMap((t) =>
    t.pnl != null && Number.isFinite(t.pnl) ? [t.pnl] : []
  )
  const wins = priced.filter((p) => p > 0).length
  const winRate = priced.length > 0 ? wins / priced.length : null
  const averagePnL =
    priced.length > 0 ? priced.reduce((s, p) => s + p, 0) / priced.length : null

  const convictions = trades
    .map((t) => t.confidence)
    .filter((v): v is number => v != null && Number.isFinite(v))
  const executions = trades
    .map((t) => t.executionRating)
    .filter((v): v is number => v != null && Number.isFinite(v))

  const planTagged = trades.filter((t) => t.followedPlan != null)
  const planAdherencePercent =
    planTagged.length > 0
      ? Math.round(
          (planTagged.filter((t) => t.followedPlan === true).length /
            planTagged.length) *
            100
        )
      : null

  const coverageCount = trades.filter(tradeHasPsychologyCoverage).length
  const psychologyCoveragePercent = Math.round(
    (coverageCount / trades.length) * 100
  )

  return {
    tradeCount: trades.length,
    winRate,
    averagePnL,
    averageConviction: average(convictions),
    averageExecutionRating: average(executions),
    planAdherencePercent,
    psychologyCoveragePercent,
  }
}

export function formatScopePsychologyMetric(
  key:
    | "winRate"
    | "averagePnL"
    | "averageConviction"
    | "averageExecutionRating"
    | "planAdherence"
    | "psychologyCoverage",
  metrics: ScopePsychologyTradeMetrics
): string {
  switch (key) {
    case "winRate":
      return metrics.winRate != null ? formatPsychologyWinRate(metrics.winRate) : "—"
    case "averagePnL":
      return metrics.averagePnL != null
        ? formatPsychologyMoney(metrics.averagePnL)
        : "—"
    case "averageConviction":
      return metrics.averageConviction != null
        ? metrics.averageConviction.toFixed(1)
        : "—"
    case "averageExecutionRating":
      return metrics.averageExecutionRating != null
        ? metrics.averageExecutionRating.toFixed(1)
        : "—"
    case "planAdherence":
      return metrics.planAdherencePercent != null
        ? `${metrics.planAdherencePercent}%`
        : "—"
    case "psychologyCoverage":
      return `${metrics.psychologyCoveragePercent}%`
  }
}