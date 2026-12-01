import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { sanitizeInboxLastMessagePreview } from "./conversationListPreview.ts"
import { encodeStoryReplyContent } from "./storyReplyMessage.ts"

describe("sanitizeInboxLastMessagePreview", () => {
  it("never shows raw story reply JSON", () => {
    const raw = encodeStoryReplyContent({
      text: "Nice",
      story_id: "4139",
      story_image_url: "https://cdn.example/s.jpg",
      story_owner_id: "user-1",
    })
    const preview = sanitizeInboxLastMessagePreview(raw, "text")
    assert.match(preview, /Replied to a story/)
    assert.match(preview, /Nice/)
    assert.doesNotMatch(preview, /story_id/)
  })

  it("handles trade type", () => {
    assert.equal(sanitizeInboxLastMessagePreview("anything", "trade"), "Shared a trade")
  })
})