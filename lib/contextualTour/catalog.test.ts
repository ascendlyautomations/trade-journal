;(function () {
  const assert = require("node:assert/strict")
  const fs = require("node:fs")
  const path = require("node:path")
  const { describe, it } = require("node:test")

  const CATALOG_SRC = path.join(__dirname, "catalog.ts")

  describe("CONTEXTUAL_TOUR_DASHBOARD web catalog", () => {
    it("has 8 spotlight targets and no sectionContinue hops", () => {
      const src = fs.readFileSync(CATALOG_SRC, "utf8")
      const targets = [...src.matchAll(/target: "([^"]+)"/g)].map((m) => m[1])
      assert.ok(
        targets.length >= 8 && targets.length <= 12,
        `expected 8–12 targets, got ${targets.length}`
      )
      assert.ok(!src.includes('role: "sectionContinue"'))
      assert.ok(!src.includes("expenseTracker"))
      assert.ok(src.includes("dashboardPerformance"))
      assert.ok(src.includes("feedTradeRooms"))
    })
  })
})()