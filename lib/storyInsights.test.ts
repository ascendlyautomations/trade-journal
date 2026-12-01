import assert from "node:assert/strict"
import { test } from "node:test"
import { parseStoryInsightsJson } from "./storyInsights.ts"

test("parseStoryInsightsJson maps owner metrics and viewers", () => {
  const insights = parseStoryInsightsJson({
    data: {
      story_id: "story-1",
      view_count: 3,
      like_count: 2,
      reply_count: 1,
      viewers: [
        {
          id: "v1",
          username: "alpha",
          liked: true,
          replied: false,
        },
      ],
      likers: [{ id: "v2", username: "beta" }],
    },
  })
  assert.ok(insights)
  assert.equal(insights!.storyId, "story-1")
  assert.equal(insights!.viewCount, 3)
  assert.equal(insights!.likeCount, 2)
  assert.equal(insights!.replyCount, 1)
  assert.equal(insights!.viewers.length, 2)
  assert.equal(insights!.viewers[1].liked, true)
})