import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  feedReelHasPoster,
  feedReelThumbnailPathPresent,
  feedV2MetaKindClip,
} from "./feedReelCardPresentation.ts"

describe("feedReelThumbnailPathPresent", () => {
  it("rejects blank thumbnail", () => {
    assert.equal(feedReelThumbnailPathPresent({ thumbnail_url: "  " }), false)
  })

  it("accepts non-empty path", () => {
    assert.equal(feedReelThumbnailPathPresent({ thumbnail_url: "a/b.jpg" }), true)
  })
})

describe("feedReelHasPoster", () => {
  it("mirrors path presence", () => {
    assert.equal(feedReelHasPoster({}), false)
    assert.equal(feedReelHasPoster({ thumbnail_url: "x" }), true)
  })
})

describe("feedV2MetaKindClip", () => {
  it("returns clip kind", () => {
    assert.equal(feedV2MetaKindClip(), "clip")
  })
})