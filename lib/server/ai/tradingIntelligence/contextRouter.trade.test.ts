import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { selectContextModules } from "./contextRouter.ts"

describe("selectContextModules trade coach defaults", () => {
  it("includes psychology, rules, and anchor modules on a short analyze prompt", () => {
    const modules = selectContextModules({
      coach: "trade",
      userQuestion: "Analyze",
      priorUserText: "",
    })
    assert.equal(modules.has("psychology_comparisons"), true)
    assert.equal(modules.has("cross_dimensional"), true)
    assert.equal(modules.has("trading_rules"), true)
    assert.equal(modules.has("performance_breakdowns"), true)
    assert.equal(modules.has("check_in_trends"), true)
    assert.equal(modules.has("anchor_comparisons"), true)
    assert.equal(modules.has("trade_notes"), true)
  })

  it("does not change portfolio coach defaults", () => {
    const modules = selectContextModules({
      coach: "portfolio",
      userQuestion: "hi",
      priorUserText: "",
    })
    assert.equal(modules.has("psychology_comparisons"), true)
    assert.equal(modules.has("check_in_trends"), false)
    assert.equal(modules.has("anchor_comparisons"), false)
  })
})