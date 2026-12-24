import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { mergePublicSocialTradeFromFeedPost } from "./publicSocialTradeFromFeedPost.ts"

describe("mergePublicSocialTradeFromFeedPost", () => {
  it("merges post pnl and rr onto sparse trade join", () => {
    const post = {
      pnl: 120,
      rr: 2,
      trades: {
        ticker: "NQ",
        direction: "Long",
        entry_price: 100,
        exit_price: 110,
        points: 10,
      },
    }
    const merged = mergePublicSocialTradeFromFeedPost(post)
    assert.equal(merged?.pnl, 120)
    assert.equal(merged?.rr, 2)
    assert.equal(merged?.ticker, "NQ")
  })

  it("prefers trade overlay fields when present", () => {
    const post = {
      pnl: 50,
      rr: 1,
      trades: { ticker: "ES", pnl: null, contracts: null },
    }
    const overlay = { contracts: 2, pnl: 75 }
    const merged = mergePublicSocialTradeFromFeedPost(post, overlay)
    assert.equal(merged?.contracts, 2)
    assert.equal(merged?.pnl, 75)
  })
})