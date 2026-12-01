import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  scorecardBuildingProgress,
  scorecardOverallBuildingRingProgress,
} from "./scorecardVisualSupport.ts"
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