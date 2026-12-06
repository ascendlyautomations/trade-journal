import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { mergeTradeAnalysisMessages } from "./tradeAnalysisHistoryMerge.ts"

describe("mergeTradeAnalysisMessages", () => {
  it("prefers coach multi-turn history over legacy ai_feedback", () => {
    const merged = mergeTradeAnalysisMessages({
      coachMessages: [
        { role: "user", content: "Analyze this trade." },
        { role: "assistant", content: "Coach reply" },
      ],
      aiFeedback: "legacy single turn",
    })
    assert.equal(merged.length, 2)
    assert.equal(merged[1]?.content, "Coach reply")
  })

  it("falls back to ai_feedback when coach history is empty", () => {
    const merged = mergeTradeAnalysisMessages({
      coachMessages: [],
      aiFeedback: "  legacy  ",
    })
    assert.deepEqual(merged, [{ role: "assistant", content: "legacy" }])
  })

  it("returns empty when neither coach nor legacy exists", () => {
    assert.deepEqual(
      mergeTradeAnalysisMessages({ coachMessages: [], aiFeedback: null }),
      []
    )
  })
})