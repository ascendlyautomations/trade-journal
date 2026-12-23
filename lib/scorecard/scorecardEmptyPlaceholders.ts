import type { ScorecardAdherenceReadout, ScorecardResult } from "./types.ts"

/** Same labels as `buildScorecardAdherence` — unavailable values for empty dashboard shell. */
export const SCORECARD_PLACEHOLDER_ADHERENCE: ScorecardAdherenceReadout[] = [
  {
    id: "plan_overall",
    label: "Plan followed",
    value: null,
    pending: null,
    sample: null,
  },
  {
    id: "plan_after_loss",
    label: "After a loss",
    value: null,
    pending: null,
    sample: null,
  },
  {
    id: "check_in",
    label: "Check-ins",
    value: null,
    pending: null,
    sample: null,
  },
]

export function buildScorecardPlaceholderResult(
  scopeLabel: string,
  statusMessage: string,
  tradeCount = 0,
  tradingDayCount = 0
): ScorecardResult {
  return {
    scopeLabel,
    generatedAtMs: 0,
    overall: {
      score: null,
      status: tradeCount > 0 ? "building" : "unavailable",
      statusMessage,
      coveragePercent: 0,
      reliability: "insufficient",
      tradeCount,
      tradingDayCount,
      contributions: [],
      nominalWeightIncluded: 0,
    },
    categories: [],
    adherence: SCORECARD_PLACEHOLDER_ADHERENCE,
    insights: [],
  }
}