import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  decodeStoryReplyContent,
  encodeStoryReplyContent,
  storyReplyContextLabel,
} from "./storyReplyMessage.ts"

describe("storyReplyContextLabel", () => {
  it("labels viewer-owned stories", () => {
    const payload = {
      text: "hi",
      story_id: "s1",
      story_image_url: "https://example.com/a.jpg",
      story_owner_id: "user-a",
      story_owner_username: "alice",
    }
    assert.equal(
      storyReplyContextLabel(payload, "user-a"),
      "Replied to your story"
    )
  })

  it("labels other owners by username", () => {
    const encoded = encodeStoryReplyContent({
      text: "nice",
      story_id: "s2",
      story_image_url: "https://example.com/b.jpg",
      story_owner_id: "user-b",
      story_owner_username: "bob",
    })
    const payload = decodeStoryReplyContent(encoded)
    assert.ok(payload)
    assert.equal(
      storyReplyContextLabel(payload, "user-a"),
      "Replied to @bob's story"
    )
  })
})