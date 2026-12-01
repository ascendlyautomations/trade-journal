import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  feedAchievementPayoutDisplayable,
  feedProfilePostCaption,
  feedProfilePostHasVisualBody,
  feedProfilePostImageSrc,
  feedV2MetaKindFromLabel,
} from "./feedSocialCardPresentation.ts"

describe("feedProfilePostCaption", () => {
  it("returns null for empty content", () => {
    assert.equal(feedProfilePostCaption({ content: "  " }), null)
    assert.equal(feedProfilePostCaption({}), null)
  })

  it("preserves non-empty text", () => {
    assert.equal(feedProfilePostCaption({ content: "Hello\nworld" }), "Hello\nworld")
  })
})

describe("feedProfilePostHasVisualBody", () => {
  it("detects room share without image", () => {
    assert.equal(
      feedProfilePostHasVisualBody({
        room_id: "r1",
        room_name: "Desk",
      }),
      true
    )
  })

  it("is false for text-only", () => {
    assert.equal(feedProfilePostHasVisualBody({ content: "text" }), false)
  })
})

describe("feedProfilePostImageSrc", () => {
  it("rejects blank image_url", () => {
    assert.equal(feedProfilePostImageSrc({ image_url: " " }), null)
  })
})

describe("feedAchievementPayoutDisplayable", () => {
  it("accepts finite numeric payout", () => {
    assert.equal(feedAchievementPayoutDisplayable({ value_numeric: 500 }), true)
  })

  it("rejects missing values", () => {
    assert.equal(feedAchievementPayoutDisplayable({}), false)
    assert.equal(feedAchievementPayoutDisplayable({ value_numeric: NaN }), false)
  })
})

describe("feedV2MetaKindFromLabel", () => {
  it("maps labels", () => {
    assert.equal(feedV2MetaKindFromLabel("Post"), "post")
    assert.equal(feedV2MetaKindFromLabel("Achievement"), "achievement")
    assert.equal(feedV2MetaKindFromLabel("Trade"), "trade")
    assert.equal(feedV2MetaKindFromLabel("Copy Traded"), "copy")
    assert.equal(feedV2MetaKindFromLabel("Clip"), "clip")
  })
})