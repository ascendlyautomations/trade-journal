import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { scopeFactsAlignmentLimitation } from "./validateCoachScopeAlignment"
import type { TradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/types"

function bundleWithCount(n: number): TradingIntelligenceBundle {
  return {
    performance: { tradeCount: n } as TradingIntelligenceBundle["performance"],
  } as TradingIntelligenceBundle
}

describe("scopeFactsAlignmentLimitation", () => {
  it("returns null when counts align", () => {
    assert.equal(
      scopeFactsAlignmentLimitation(bundleWithCount(50), {
        factsHash: "x",
        scope: { label: "L", fingerprint: "f" },
        baseline: { tradeCount: 51 },
      } as import("@/lib/psychologyCoachPrompt").PsychologyCoachFactsPayload),
      null
    )
  })

  it("warns on material mismatch", () => {
    const note = scopeFactsAlignmentLimitation(bundleWithCount(200), {
      factsHash: "x",
      scope: { label: "L", fingerprint: "f" },
      baseline: { tradeCount: 50 },
    } as import("@/lib/psychologyCoachPrompt").PsychologyCoachFactsPayload)
    assert.ok(note?.includes("200"))
    assert.ok(note?.includes("50"))
  })
})