import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  analyzeCombinedSetups,
  detectLossStreakWinRate,
  generateCombinedInsightStrings,
  generateWorstCombinedInsightString,
  shouldPublishLossStreakWarning,
} from "./dashboardClientInsightsCore.ts"
import type { DashboardTradeRow } from "../../app/components/dashboard/dashboardTypes.ts"

function trade(
  partial: Partial<DashboardTradeRow> & { id: string; pnl: number }
): DashboardTradeRow {
  return {
    ticker: "ES",
    direction: "Long",
    session: "NY AM",
    strategy: "Breakout",
    entry_time: "2025-06-02T14:00:00.000Z",
    exit_time: "2025-06-02T15:00:00.000Z",
    ...partial,
  } as DashboardTradeRow
}

describe("dashboardClientInsights", () => {
  it("requires 5 trades per combined setup bucket (iOS parity)", () => {
    const trades = Array.from({ length: 4 }, (_, i) =>
      trade({ id: String(i), pnl: 100, ticker: "NQ" })
    )
    const combos = analyzeCombinedSetups(trades)
    assert.equal(combos.length, 0)
    assert.deepEqual(generateCombinedInsightStrings(combos), [])
  })

  it("surfaces worst combined setup only when negative lead qualifies", () => {
    const winners = Array.from({ length: 5 }, (_, i) =>
      trade({ id: `w${i}`, pnl: 200, ticker: "ES", direction: "Long" })
    )
    const losers = Array.from({ length: 5 }, (_, i) =>
      trade({ id: `l${i}`, pnl: -150, ticker: "GC", direction: "Short" })
    )
    const combos = analyzeCombinedSetups([...winners, ...losers])
    const worst = generateWorstCombinedInsightString(combos)
    assert.ok(worst?.includes("struggle most"))
    assert.ok(worst?.includes("GC") || worst?.includes("Short"))
  })

  it("matches iOS loss-streak warning gate (pause rule or next win rate below 45%)", () => {
    assert.equal(shouldPublishLossStreakWarning(0.5, null), false)
    assert.equal(shouldPublishLossStreakWarning(0.4, null), true)
    assert.equal(shouldPublishLossStreakWarning(0.55, 3), true)

    const priced = [-1, -1, -1, 50, 50, 50, 50, 50, -1, -1]
    const trades = priced.map((pnl, i) => trade({ id: String(i), pnl }))
    const rate = detectLossStreakWinRate(trades, 3)
    if (rate != null) {
      assert.equal(shouldPublishLossStreakWarning(rate, null), rate < 0.45)
    }
  })
})