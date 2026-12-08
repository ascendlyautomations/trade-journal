import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  resolveTradesPageShowLoadingSkeleton,
  tradesPageJournalHasTradesForEmptyUi,
} from "./tradesPageLoadingState.ts"
import { resolveTradesListV2InitialLoading } from "./tradesListV2LoadLifecycle.ts"
import {
  getTradesListV2SessionCache,
  setTradesListV2SessionCache,
  clearTradesListV2SessionCacheAll,
} from "./tradesListV2SessionCache.ts"
import { tradesListV2AdvancedFiltersKey } from "./tradesListV2Query.ts"
import { DEFAULT_TRADES_PAGE_ADVANCED_FILTERS } from "../tradesPageFilters.ts"

describe("resolveTradesPageShowLoadingSkeleton", () => {
  it("shows skeleton only during initial query load", () => {
    assert.equal(
      resolveTradesPageShowLoadingSkeleton({
        tradesInitialLoading: true,
        tradesLoadError: null,
      }),
      true
    )
    assert.equal(
      resolveTradesPageShowLoadingSkeleton({
        tradesInitialLoading: false,
        tradesLoadError: null,
      }),
      false
    )
  })
})

describe("resolveTradesListV2InitialLoading", () => {
  it("stays false after empty query settles while background fetch runs", () => {
    assert.equal(
      resolveTradesListV2InitialLoading({
        activeQueryKey: "u1|{}",
        settledQueryKey: "u1|{}",
        fetching: true,
      }),
      false
    )
  })
})

describe("tradesListV2 session cache", () => {
  it("persists empty successful results for stable revisits", () => {
    clearTradesListV2SessionCacheAll()
    const key = "user|empty-range"
    setTradesListV2SessionCache(key, { rows: [], hasMore: false, cursor: null })
    const hit = getTradesListV2SessionCache(key)
    assert.deepEqual(hit?.rows, [])
    assert.equal(
      resolveTradesListV2InitialLoading({
        activeQueryKey: key,
        settledQueryKey: key,
        fetching: true,
      }),
      false
    )
  })
})

describe("tradesListV2AdvancedFiltersKey", () => {
  it("is stable across object identity for the same filter values", () => {
    const a = { ...DEFAULT_TRADES_PAGE_ADVANCED_FILTERS }
    const b = { ...DEFAULT_TRADES_PAGE_ADVANCED_FILTERS }
    assert.equal(tradesListV2AdvancedFiltersKey(a), tradesListV2AdvancedFiltersKey(b))
  })
})

describe("tradesPageJournalHasTradesForEmptyUi", () => {
  it("treats cached journal window as having trades when current scope is empty", () => {
    assert.equal(
      tradesPageJournalHasTradesForEmptyUi({
        currentTradeCount: 0,
        journalWindowTradeCount: 12,
        journalWindowLoaded: true,
      }),
      true
    )
  })
})