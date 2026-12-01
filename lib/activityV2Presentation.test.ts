import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  ACTIVITY_V2_FILTER_HISTORY_NOTE,
  activityV2EmptyCopy,
  activityV2IconKind,
} from "./activityV2Presentation.ts"
import type { GroupedNotificationCard } from "./notificationsDisplay.ts"

describe("activityV2Presentation", () => {
  it("maps grouped card kinds to icon categories", () => {
    const likeCard = {
      kind: "like_group",
      key: "k",
      post_id: "p",
      trade_id: null,
      profile_post_id: null,
      achievement_post_id: null,
      reel_id: null,
      story_id: null,
      comment_id: null,
      notificationIds: [],
      read: false,
      latestAt: "",
      senderIds: [],
      totalLikes: 1,
    } satisfies GroupedNotificationCard
    assert.equal(activityV2IconKind(likeCard), "like")
    const roomCard = {
      kind: "room_join",
      notification: {
        id: "n",
        user_id: "u",
        sender_id: null,
        type: "room_join",
        post_id: null,
        trade_id: null,
        profile_post_id: null,
        achievement_post_id: null,
        reel_id: null,
        story_id: null,
        comment_id: null,
        room_id: "r",
        content: null,
        read: false,
        created_at: "",
      },
    } satisfies GroupedNotificationCard
    assert.equal(activityV2IconKind(roomCard), "room")
  })

  it("empty copy distinguishes load error from filter", () => {
    const err = activityV2EmptyCopy({
      activeTab: "all",
      loadError: "network",
      tabLabel: "All",
    })
    assert.match(err.title, /Could not load/)

    const filter = activityV2EmptyCopy({
      activeTab: "likes",
      loadError: null,
      tabLabel: "Likes",
    })
    assert.ok(filter.description.includes(ACTIVITY_V2_FILTER_HISTORY_NOTE))
  })
})