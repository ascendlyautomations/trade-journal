import assert from "node:assert/strict"
import { test } from "node:test"
import { authorHasUnviewedStories } from "./storyAuthorRingState.ts"

test("authorHasUnviewedStories is false when all slides seen", () => {
  const stories = [
    { id: "a", viewer_has_seen: true, created_at: "", user_id: "u", image_url: "" },
    { id: "b", viewer_has_seen: true, created_at: "", user_id: "u", image_url: "" },
  ]
  assert.equal(authorHasUnviewedStories(stories), false)
})

test("authorHasUnviewedStories is true when any slide unseen", () => {
  const stories = [
    { id: "a", viewer_has_seen: true, created_at: "", user_id: "u", image_url: "" },
    { id: "b", viewer_has_seen: false, created_at: "", user_id: "u", image_url: "" },
  ]
  assert.equal(authorHasUnviewedStories(stories), true)
})