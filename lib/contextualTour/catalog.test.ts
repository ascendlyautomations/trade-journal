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
    it("is web-first (~16 steps) with finish + trading rules prompt", () => {
      const src = fs.readFileSync(CATALOG_SRC, "utf8")
      assert.equal(countWalkthroughSteps(src), 16)
      assert.ok(src.includes('version: 2'))
      assert.ok(src.includes('role: "tradingRulesPrompt"'))
      assert.ok(src.includes('role: "finish"'))
      assert.ok(src.includes("desktopNavTrades"))
      assert.ok(src.includes("Welcome to TradeTraxs"))
      assert.ok(!src.includes('role: "sectionContinue"'))
    })

    it("introduces major product areas without legacy main-tab-only detours", () => {
      const src = fs.readFileSync(CATALOG_SRC, "utf8")
      assert.ok(src.includes("desktopNavPsychologyAnalytics"))
      assert.ok(src.includes("desktopNavBacktest"))
      assert.ok(src.includes("settingsAppearance"))
      assert.ok(!src.includes("profileInsights"))
      assert.ok(!src.includes("payoutsHistory"))
    })
  })
})()