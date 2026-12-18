import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  ANALYST_CONVERSATION_STARTERS,
  ANALYST_INITIAL_ANALYSIS_PROMPT,
} from "./analystSuggestedPrompts.ts"

describe("analystSuggestedPrompts", () => {
  it("covers execution, risk, strategy, psychology, and improvements", () => {
    const titles = ANALYST_CONVERSATION_STARTERS.map((p) => p.title.toLowerCase())
    const blob = titles.join(" ")
    assert.match(blob, /entry and exit|execution/)
    assert.match(blob, /risk/)
    assert.match(blob, /strategy/)
    assert.match(blob, /psychology/)
    assert.match(blob, /better|action items/)
    assert.equal(ANALYST_INITIAL_ANALYSIS_PROMPT, "Analyze this trade.")
  })

  it("uses unique ids", () => {
    const ids = ANALYST_CONVERSATION_STARTERS.map((p) => p.id)
    assert.equal(new Set(ids).size, ids.length)
  })
})