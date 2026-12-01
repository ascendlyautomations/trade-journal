import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  feedTradeDisplayRr,
  feedTradePnlIsDisplayable,
  isFeedAttachedReelActionable,
} from "./feedTradeCardPresentation.ts"

describe("feedTradeDisplayRr", () => {
  it("prefers realized_rr on trade join", () => {
    assert.equal(
      feedTradeDisplayRr({ rr: 2 }, { realized_rr: 1.25, rr: 2 }),
      1.25
    )
  })

  it("falls back to post rr when realized missing", () => {
    assert.equal(feedTradeDisplayRr({ rr: 2.5 }, { realized_rr: null }), 2.5)
  })
})

describe("feedTradePnlIsDisplayable", () => {
  it("rejects null and NaN", () => {
    assert.equal(feedTradePnlIsDisplayable(null), false)
    assert.equal(feedTradePnlIsDisplayable("n/a"), false)
  })

  it("accepts finite numbers including zero", () => {
    assert.equal(feedTradePnlIsDisplayable(0), true)
    assert.equal(feedTradePnlIsDisplayable(-12.5), true)
  })
})

describe("isFeedAttachedReelActionable", () => {
  it("requires non-empty id", () => {
    assert.equal(isFeedAttachedReelActionable({ id: "r1" } as never), true)
    assert.equal(isFeedAttachedReelActionable({ id: "" } as never), false)
    assert.equal(isFeedAttachedReelActionable(null), false)
  })
})