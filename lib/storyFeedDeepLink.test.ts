import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  buildStoryFeedDeepLinkHref,
  findStoryOwnerInCatalog,
  indexOfStoryInUserCatalog,
  parseStoryFeedDeepLink,
} from "./storyFeedDeepLink.ts"

describe("storyFeedDeepLink", () => {
  it("builds and parses story query params", () => {
    const href = buildStoryFeedDeepLinkHref({
      storyId: "s1",
      ownerUserId: "user-a",
    })
    assert.equal(href, "/feed?story=s1&storyOwner=user-a")
    const parsed = parseStoryFeedDeepLink(
      new URLSearchParams(href.split("?")[1] ?? "")
    )
    assert.deepEqual(parsed, { storyId: "s1", ownerUserId: "user-a" })
  })

  it("finds owner and index in catalog", () => {
    const catalog = {
      u1: [
        { id: "a", created_at: "", media_url: "", media_type: "image" },
        { id: "b", created_at: "", media_url: "", media_type: "image" },
      ],
    }
    assert.equal(findStoryOwnerInCatalog(catalog, "b"), "u1")
    assert.equal(indexOfStoryInUserCatalog(catalog.u1, "b"), 1)
  })
})