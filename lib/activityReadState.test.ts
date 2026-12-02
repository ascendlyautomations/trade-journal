import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { unreadNotificationIdsAmong } from "./activityReadState.ts"

describe("activityReadState", () => {
  const rows = [
    {
      id: "a",
      user_id: "u",
      sender_id: null,
      type: "like",
      post_id: "p",
      trade_id: null,
      profile_post_id: null,
      achievement_post_id: null,
      reel_id: null,
      story_id: null,
      comment_id: null,
      room_id: null,
      content: null,
      read: false,
      created_at: "",
    },
    {
      id: "b",
      user_id: "u",
      sender_id: null,
      type: "like",
      post_id: "p2",
      trade_id: null,
      profile_post_id: null,
      achievement_post_id: null,
      reel_id: null,
      story_id: null,
      comment_id: null,
      room_id: null,
      content: null,
      read: true,
      created_at: "",
    },
  ]

  it("returns only unread ids from a group", () => {
    assert.deepEqual(unreadNotificationIdsAmong(rows, ["a", "b", "c"]), ["a"])
  })

  it("returns empty when all already read", () => {
    assert.deepEqual(unreadNotificationIdsAmong(rows, ["b"]), [])
  })
})