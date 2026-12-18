;(function () {
  const assert = require("node:assert/strict")
  const fs = require("node:fs")
  const path = require("node:path")
  const { describe, it } = require("node:test")

  const CATALOG_SRC = path.join(__dirname, "catalog.ts")

  function countWalkthroughSteps(src: string): number {
    const marker = "const walkthroughSteps"
    const start = src.indexOf(marker)
    assert.ok(start >= 0, "walkthroughSteps array missing")
    const slice = src.slice(start)
    const open = slice.indexOf("[")
    const close = slice.indexOf("\n]")
    const body = slice.slice(open, close)
    const stepOpens = body.match(/^\s*\{/gm)
    return stepOpens ? stepOpens.length : 0
  }

  describe("CONTEXTUAL_TOUR_DASHBOARD web catalog", () => {
    it("matches native iOS step count and ends with trading rules prompt", () => {
      const src = fs.readFileSync(CATALOG_SRC, "utf8")
      assert.equal(countWalkthroughSteps(src), 21)
      assert.ok(src.includes('role: "tradingRulesPrompt"'))
      assert.ok(!src.includes('role: "finish"'))
    })

    it("includes main-tab and full-product targets without expense detour", () => {
      const src = fs.readFileSync(CATALOG_SRC, "utf8")
      assert.ok(src.includes("mainTabHome"))
      assert.ok(src.includes("profileInsights"))
      assert.ok(src.includes("settingsTradingRules"))
      assert.ok(!src.includes("expenseTracker"))
      assert.ok(!src.includes('role: "sectionContinue"'))
    })
  })
})()