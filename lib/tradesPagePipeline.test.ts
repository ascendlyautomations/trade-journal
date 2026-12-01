import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { buildTradesPageDisplayPipeline } from "./tradesPagePipeline.ts"
import { DEFAULT_TRADES_PAGE_ADVANCED_FILTERS } from "./tradesPageFilters.ts"

const trades = [
  {
    id: "1",
    created_at: "2026-01-02T12:00:00Z",
    pnl: 100,
    ticker: "ES",
    session: "NY AM",
    direction: "long",
    rr: 2,
  },
  {
    id: "2",
    created_at: "2026-01-01T12:00:00Z",
    pnl: -50,
    ticker: "NQ",
    session: "London",
    direction: "short",
    rr: 1.5,
  },
  {
    id: "3",
    created_at: "2025-12-30T12:00:00Z",
    pnl: 25,
    ticker: "MES",
    session: "NY AM",
    direction: "long",
    rr: 3,
  },
]

describe("buildTradesPageDisplayPipeline", () => {
  it("sorts entire eligible set before grouping", () => {
    const { tradeListItems } = buildTradesPageDisplayPipeline({
      trades,
      chartDrilldown: null,
      advancedFilters: DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
      resultFilter: "all",
      searchQuery: "",
      sortBy: "pnl_high",
    })
    assert.equal(tradeListItems.length, 3)
    const first =
      tradeListItems[0]!.kind === "single"
        ? tradeListItems[0]!.trade
        : tradeListItems[0]!.representative
  assert.equal(Number(first.pnl), 100)
  })

  it("search runs before pagination would slice", () => {
    const { eligibleTrades } = buildTradesPageDisplayPipeline({
      trades,
      chartDrilldown: null,
      advancedFilters: DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
      resultFilter: "all",
      searchQuery: "nq",
      sortBy: "newest",
    })
    assert.equal(eligibleTrades.length, 1)
    assert.equal(String(eligibleTrades[0]!.ticker), "NQ")
  })

  it("applies session and direction filters together", () => {
    const { eligibleTrades } = buildTradesPageDisplayPipeline({
      trades,
      chartDrilldown: null,
      advancedFilters: {
        ...DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
        sessionFilter: "ny_am",
        directionFilter: "long",
      },
      resultFilter: "all",
      searchQuery: "",
      sortBy: "newest",
    })
    assert.equal(eligibleTrades.length, 2)
  })
})