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
    it("matches manual-review sequence (17 steps, rules then finish)", () => {
      const src = fs.readFileSync(CATALOG_SRC, "utf8")
      assert.equal(countWalkthroughSteps(src), 17)
      assert.ok(src.includes('version: 3'))
      assert.ok(src.includes('role: "tradingRulesPrompt"'))
      assert.ok(src.includes('role: "finish"'))
      assert.ok(src.includes("You're All Set"))
      assert.ok(!src.includes("Filter Your Performance"))
      assert.ok(!src.includes("dashboardAccountAndDates"))
      assert.ok(!src.includes("desktopNavBacktest"))
    })

    it("highlights sidebar navigation for dashboard and social tools", () => {
      const src = fs.readFileSync(CATALOG_SRC, "utf8")
      const finishIdx = src.indexOf('role: "finish"')
      const rulesIdx = src.indexOf('role: "tradingRulesPrompt"')
      assert.ok(rulesIdx >= 0 && finishIdx > rulesIdx)
      assert.ok(src.includes("desktopNavDashboard"))
      assert.ok(src.includes("desktopNavTradeRooms"))
      assert.ok(src.includes("desktopNavExpenseTracker"))
      assert.ok(src.includes("desktopNavPsychologyCoach"))
      assert.ok(src.includes("settingsAppearance"))
    })
  })
})()