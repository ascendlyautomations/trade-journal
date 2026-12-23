import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  postLossScorePoolCount,
  planTaggedTradeCount,
  scorecardBuildingProgress,
  scorecardOverallBuildingGateChips,
  scorecardOverallBuildingRingProgress,
} from "./scorecardVisualSupport.ts"
import { buildScorecardPlaceholderResult } from "./scorecardEmptyPlaceholders.ts"
import type { ScorecardResult } from "./types.ts"

function minimalResult(
  overrides: Partial<ScorecardResult["overall"]> & {
    categories?: ScorecardResult["categories"]
  }
): ScorecardResult {
  const overall = {
    score: null as number | null,
    status: "building" as const,
    statusMessage: "Building",
    coveragePercent: 0,
    reliability: "insufficient" as const,
    tradeCount: 0,
    tradingDayCount: 0,
    contributions: [],
    nominalWeightIncluded: 0,
    ...overrides,
  }
  return {
    scopeLabel: "Test",
    generatedAtMs: 0,
    overall,
    categories: overrides.categories ?? [],
    adherence: [],
    insights: [],
  }
}

describe("scorecardBuildingProgress", () => {
  it("uses min of trade and day gates", () => {
    assert.equal(scorecardBuildingProgress(0, 0), 0)
    assert.equal(scorecardBuildingProgress(3, 0), 0)
    assert.equal(scorecardBuildingProgress(1, 1), 1 / 3)
    assert.equal(scorecardBuildingProgress(3, 1), 1)
  })
})

describe("scorecardOverallBuildingRingProgress", () => {
  it("returns history progress when gates not met", () => {
    const r = minimalResult({ tradeCount: 1, tradingDayCount: 1 })
    assert.equal(scorecardOverallBuildingRingProgress(r), 1 / 3)
  })

  it("returns 1 when scored categories exist", () => {
    const r = minimalResult({
      tradeCount: 5,
      tradingDayCount: 2,
      categories: [
        {
          id: "discipline",
          title: "Discipline",
          weight: 0.2,
          score: 80,
          coveragePercent: 100,
          reliability: "developing",
          eligible: true,
          subMetrics: [],
          strengths: [],
          weaknesses: [],
          dataGaps: [],
        },
      ],
    })
    assert.equal(scorecardOverallBuildingRingProgress(r), 1)
  })
})

describe("scorecardOverallBuildingGateChips", () => {
  it("does not throw when categories array is empty", () => {
    const r = minimalResult({ tradeCount: 1, tradingDayCount: 1 })
    const chips = scorecardOverallBuildingGateChips(r)
    assert.equal(chips.length, 2)
    assert.equal(chips.every((c) => typeof c.label === "string"), true)
  })

  it("includes tag chips when consistency/discipline exist without scores", () => {
    const r = minimalResult({
      tradeCount: 5,
      tradingDayCount: 2,
      categories: [
        {
          id: "consistency",
          title: "Consistency",
          weight: 0.25,
          score: null,
          coveragePercent: 0,
          reliability: "insufficient",
          eligible: false,
          subMetrics: [
            {
              id: "consistency.plan_after_loss",
              label: "Post-loss",
              value: "0%",
              explanation: "",
              sampleSize: 1,
              sampleLabel: "tags",
            },
          ],
          strengths: [],
          weaknesses: [],
          dataGaps: [],
        },
        {
          id: "discipline",
          title: "Discipline",
          weight: 0.2,
          score: null,
          coveragePercent: 0,
          reliability: "insufficient",
          eligible: false,
          subMetrics: [
            {
              id: "discipline.plan_coverage",
              label: "Tagged",
              value: "2",
              explanation: "",
              sampleSize: 2,
              sampleLabel: "tagged trades",
            },
          ],
          strengths: [],
          weaknesses: [],
          dataGaps: [],
        },
      ],
    })
    const chips = scorecardOverallBuildingGateChips(r)
    assert.ok(chips.some((c) => c.id === "post_loss_tags"))
    assert.ok(chips.some((c) => c.id === "plan_tags"))
  })
})

describe("category metric helpers", () => {
  it("postLossScorePoolCount returns 0 for missing category or subMetrics", () => {
    assert.equal(postLossScorePoolCount(undefined), 0)
    assert.equal(
      postLossScorePoolCount({
        id: "consistency",
        title: "C",
        weight: 0.25,
        score: null,
        coveragePercent: 0,
        reliability: "insufficient",
        eligible: false,
        subMetrics: [],
        strengths: [],
        weaknesses: [],
        dataGaps: [],
      }),
      0
    )
  })

  it("planTaggedTradeCount returns 0 for missing category", () => {
    assert.equal(planTaggedTradeCount(undefined), 0)
  })

  it("placeholder scorecard result works with gate chips helper", () => {
    const r = buildScorecardPlaceholderResult("Scope", "No trades yet.")
    assert.doesNotThrow(() => scorecardOverallBuildingGateChips(r))
    assert.doesNotThrow(() => scorecardOverallBuildingRingProgress(r))
  })
})