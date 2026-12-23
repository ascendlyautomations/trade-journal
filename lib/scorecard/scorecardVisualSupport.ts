import { MIN_POST_LOSS_PLAN_TAGGED } from "./planAdherence.ts"
import type { ScorecardCategoryResult, ScorecardResult } from "./types.ts"
import {
  SCORECARD_MIN_TRADES_OVERALL,
  SCORECARD_MIN_TRADING_DAYS_OVERALL,
} from "./types.ts"

const MIN_PLAN_TAGGED_FOR_SCORE = 3

export function scorecardBuildingProgress(
  tradeCount: number,
  tradingDayCount: number
): number {
  const tradeGate = Math.min(tradeCount / SCORECARD_MIN_TRADES_OVERALL, 1)
  const dayGate = Math.min(tradingDayCount / SCORECARD_MIN_TRADING_DAYS_OVERALL, 1)
  return Math.min(tradeGate, dayGate)
}

function scoredCategories(result: ScorecardResult): ScorecardCategoryResult[] {
  return result.categories.filter(
    (c) => c.score != null && c.eligible && c.reliability !== "insufficient"
  )
}

export function postLossScorePoolCount(
  category: ScorecardCategoryResult | null | undefined
): number {
  if (!category?.subMetrics?.length) return 0
  const scored = category.subMetrics.find((m) => m.id === "consistency.scored_pool")
  if (scored) return scored.sampleSize
  const postLoss = category.subMetrics.find((m) => m.id === "consistency.plan_after_loss")
  if (postLoss) return postLoss.sampleSize
  const window = category.subMetrics.find((m) => m.id === "consistency.plan_after_three_losses")
  if (window) return window.sampleSize
  return 0
}

export function planTaggedTradeCount(
  category: ScorecardCategoryResult | null | undefined
): number {
  return (
    category?.subMetrics?.find((m) => m.id === "discipline.plan_coverage")?.sampleSize ?? 0
  )
}

export function scorecardCategoryBarFillFraction(category: ScorecardCategoryResult): number {
  if (category.score != null) return category.score / 100
  switch (category.id) {
    case "consistency": {
      const pool = postLossScorePoolCount(category)
      return Math.min(pool / MIN_POST_LOSS_PLAN_TAGGED, 1)
    }
    case "discipline": {
      const tagged = planTaggedTradeCount(category)
      return Math.min(tagged / MIN_PLAN_TAGGED_FOR_SCORE, 1)
    }
    case "risk":
    case "psychology":
      return 0
    default:
      return 0
  }
}

export function scorecardOverallBuildingRingProgress(result: ScorecardResult): number {
  const { tradeCount, tradingDayCount } = result.overall
  const historyProgress = scorecardBuildingProgress(tradeCount, tradingDayCount)
  const historyMet =
    tradeCount >= SCORECARD_MIN_TRADES_OVERALL &&
    tradingDayCount >= SCORECARD_MIN_TRADING_DAYS_OVERALL
  if (!historyMet) return historyProgress

  if (scoredCategories(result).length > 0) return 1

  const tagProgress = result.categories
    .filter((c) => c.id === "consistency" || c.id === "discipline")
    .map((c) => scorecardCategoryBarFillFraction(c))
    .reduce((max, v) => Math.max(max, v), 0)
  return tagProgress
}

export type ScorecardGateChip = {
  id: string
  label: string
  isMet: boolean
}

export function scorecardOverallBuildingGateChips(result: ScorecardResult): ScorecardGateChip[] {
  const { tradeCount, tradingDayCount } = result.overall
  const chips: ScorecardGateChip[] = [
    {
      id: "trades",
      label: `${tradeCount}/${SCORECARD_MIN_TRADES_OVERALL} trades`,
      isMet: tradeCount >= SCORECARD_MIN_TRADES_OVERALL,
    },
    {
      id: "days",
      label: `${tradingDayCount}/${SCORECARD_MIN_TRADING_DAYS_OVERALL} days`,
      isMet: tradingDayCount >= SCORECARD_MIN_TRADING_DAYS_OVERALL,
    },
  ]

  const consistency = result.categories.find((c) => c.id === "consistency")
  if (consistency != null && consistency.score == null) {
    const postLossTagged = postLossScorePoolCount(consistency)
    chips.push({
      id: "post_loss_tags",
      label: `${postLossTagged}/${MIN_POST_LOSS_PLAN_TAGGED} post-loss tags`,
      isMet: postLossTagged >= MIN_POST_LOSS_PLAN_TAGGED,
    })
  }

  const discipline = result.categories.find((c) => c.id === "discipline")
  if (discipline != null && discipline.score == null) {
    const tagged = planTaggedTradeCount(discipline)
    chips.push({
      id: "plan_tags",
      label: `${tagged}/${MIN_PLAN_TAGGED_FOR_SCORE} plan tags`,
      isMet: tagged >= MIN_PLAN_TAGGED_FOR_SCORE,
    })
  }

  return chips
}