import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { createTradingRulesSaveGuard } from "./tradingRulesSaveGuard.ts"

describe("tradingRulesSaveGuard", () => {
  it("invalidates prior save generation", () => {
    const guard = createTradingRulesSaveGuard()
    const first = guard.begin()
    guard.begin()
    assert.equal(guard.isCurrent(first), false)
  })
})