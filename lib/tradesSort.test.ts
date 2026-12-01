import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { sortTradesForDisplay } from "./tradesSort.ts"

describe("sortTradesForDisplay", () => {
  const rows = [
    { created_at: "2026-01-01", pnl: 10, rr: 1 },
    { created_at: "2026-01-02", pnl: -20, rr: 2 },
    { created_at: "2026-01-03", pnl: 50, rr: 3 },
    { created_at: "2026-01-04", pnl: 0, rr: 1 },
  ]

  it("best_win prefers winners sorted by pnl", () => {
    const sorted = sortTradesForDisplay(rows, "best_win")
    assert.equal(Number(sorted[0]!.pnl), 50)
    assert.equal(Number(sorted[1]!.pnl), 10)
  })

  it("worst_loss prefers losers sorted by pnl ascending", () => {
    const sorted = sortTradesForDisplay(rows, "worst_loss")
    assert.equal(Number(sorted[0]!.pnl), -20)
  })
})