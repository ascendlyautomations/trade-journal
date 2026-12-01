import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { previewFromMessage } from "./conversationInboxSync.ts"
import { encodeStoryReplyContent } from "./storyReplyMessage.ts"

describe("previewFromMessage", () => {
  it("never surfaces raw story reply JSON for legacy text type", () => {
    const content = encodeStoryReplyContent({
      text: "Nice",
      story_id: "4139",
      story_image_url: "https://cdn.example/s.jpg",
      story_owner_id: "user-1",
    })
    const preview = previewFromMessage({ type: "text", content })
    assert.match(preview, /Replied to a story/)
    assert.doesNotMatch(preview, /story_id/)
  })

  it("labels trade shares", () => {
    assert.equal(previewFromMessage({ type: "trade" }), "Shared a trade")
  })
})