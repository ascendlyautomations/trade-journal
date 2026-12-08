import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  resolveScorecardTradesFetchLoading,
  shouldAwaitScorecardHydration,
} from "./scorecardPageHydrationState.ts"

describe("resolveScorecardTradesFetchLoading", () => {
  it("uses scoped V2 loading when V2 path is active", () => {
    assert.equal(
      resolveScorecardTradesFetchLoading({
        useV2ScopedTrades: true,
        scopedV2Loading: true,
        cacheTradesLoading: false,
      }),
      true
    )
    assert.equal(
      resolveScorecardTradesFetchLoading({
        useV2ScopedTrades: true,
        scopedV2Loading: false,
        cacheTradesLoading: true,
      }),
      false
    )
  })

  it("uses legacy cache loading when V2 path is off", () => {
    assert.equal(
      resolveScorecardTradesFetchLoading({
        useV2ScopedTrades: false,
        scopedV2Loading: false,
        cacheTradesLoading: true,
      }),
      true
    )
  })
})

describe("shouldAwaitScorecardHydration", () => {
  it("waits while scoped trades fetch is in flight", () => {
    assert.equal(
      shouldAwaitScorecardHydration({
        tradesFetchLoading: true,
        accountsLoading: false,
        accountCount: 1,
        scorecardReady: false,
        hasStaleSnapshot: true,
      }),
      true
    )
  })

  it("does not block on accounts loading when rows are already present", () => {
    assert.equal(
      shouldAwaitScorecardHydration({
        tradesFetchLoading: false,
        accountsLoading: true,
        accountCount: 2,
        scorecardReady: true,
        hasStaleSnapshot: false,
      }),
      false
    )
  })

  it("shows stale snapshot while scorecard recomputes", () => {
    assert.equal(
      shouldAwaitScorecardHydration({
        tradesFetchLoading: false,
        accountsLoading: false,
        accountCount: 1,
        scorecardReady: false,
        hasStaleSnapshot: true,
      }),
      false
    )
  })
})