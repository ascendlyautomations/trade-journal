import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { sortTradesByTradeSequence } from "./propfirmMetrics.ts"

describe("propfirm trade load", () => {
  it("sorts trades by trade_date then entry_time for daily buckets", () => {
    const sorted = sortTradesByTradeSequence([
      { id: "b", trade_date: "2024-02-02", entry_time: "2024-02-02T10:00:00Z" },
      { id: "a", trade_date: "2024-02-01", entry_time: "2024-02-01T15:00:00Z" },
    ])
    assert.equal(sorted[0]?.id, "a")
    assert.equal(sorted[1]?.id, "b")
  })
})