import type { PsychologyReportTrade } from "./reports/types.ts"

export type PsychologyTagCoverage = {
  convictionPercent: number
  emotionPercent: number
  planPercent: number
  executionPercent: number
}

export function computePsychologyTagCoverage(
  trades: readonly PsychologyReportTrade[]
): PsychologyTagCoverage {
  if (trades.length === 0) {
    return {
      convictionPercent: 0,
      emotionPercent: 0,
      planPercent: 0,
      executionPercent: 0,
    }
  }
  const percent = (count: number) => Math.round((count / trades.length) * 100)
  return {
    convictionPercent: percent(trades.filter((t) => t.confidence != null).length),
    emotionPercent: percent(
      trades.filter((t) => String(t.emotion ?? "").trim().length > 0).length
    ),
    planPercent: percent(trades.filter((t) => t.followedPlan != null).length),
    executionPercent: percent(trades.filter((t) => t.executionRating != null).length),
  }
}