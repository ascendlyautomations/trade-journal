import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  mapTradeDetailOwnerComparisonBundle,
  TRADE_DETAIL_MIN_COHORT_TRADES,
} from "./tradeDetailAnalytics.ts"

describe("tradeDetailAnalytics", () => {
  it("requires minimum cohort size", () => {
    const bundle = mapTradeDetailOwnerComparisonBundle({
      cohorts: {
        all: {
          trade_count: TRADE_DETAIL_MIN_COHORT_TRADES - 1,
          avg_pnl: 10,
        },
      },
    })
    assert.equal(bundle.all, null)
  })

  it("maps cohort at minimum size", () => {
    const bundle = mapTradeDetailOwnerComparisonBundle({
      cohorts: {
        all: {
          trade_count: TRADE_DETAIL_MIN_COHORT_TRADES,
          avg_pnl: 12.5,
          win_rate: 0.6,
        },
      },
    })
    assert.equal(bundle.all?.tradeCount, TRADE_DETAIL_MIN_COHORT_TRADES)
    assert.equal(bundle.all?.avgPnL, 12.5)
  })
})