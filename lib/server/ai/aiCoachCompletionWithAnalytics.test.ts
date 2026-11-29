import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  CoachAnalyticsSynthesisError,
  resolveCoachReplyAfterAnalyticsTools,
} from "./coachAnalyticsReply"

describe("resolveCoachReplyAfterAnalyticsTools", () => {
  it("prefers normalized model synthesis", () => {
    const reply = resolveCoachReplyAfterAnalyticsTools({
      toolCallsUsed: 2,
      modelReply: "Win rate is 55 percent on 20 trades.",
      transcriptReply: "tool dump",
    })
    assert.equal(reply, "Win rate is 55 percent on 20 trades.")
  })

  it("falls back to tool transcript when model is empty", () => {
    const reply = resolveCoachReplyAfterAnalyticsTools({
      toolCallsUsed: 1,
      modelReply: "",
      transcriptReply: "trade_count: 12\nwin_rate: 0.5",
    })
    assert.ok(reply.includes("trade_count: 12"))
  })

  it("throws when tools ran but no grounded content exists", () => {
    assert.throws(
      () =>
        resolveCoachReplyAfterAnalyticsTools({
          toolCallsUsed: 1,
          modelReply: null,
          transcriptReply: null,
        }),
      (err: unknown) => err instanceof CoachAnalyticsSynthesisError
    )
  })
})