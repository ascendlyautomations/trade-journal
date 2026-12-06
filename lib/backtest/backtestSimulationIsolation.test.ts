import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { excludeBacktestTrades, isBacktestTrade } from "../tradeModeFilters.ts"

describe("backtest simulation isolation", () => {
  const live = { id: "live-1", mode: "live", account_type: "funded" }
  const sim = { id: "bt-1", mode: "backtest", account_type: "backtest" }

  it("excludeBacktestTrades keeps journal rows only", () => {
    const journal = excludeBacktestTrades([live, sim])
    assert.deepEqual(journal.map((r) => r.id), ["live-1"])
  })

  it("isBacktestTrade classifies simulation rows", () => {
    assert.equal(isBacktestTrade(sim), true)
    assert.equal(isBacktestTrade(live), false)
  })
})