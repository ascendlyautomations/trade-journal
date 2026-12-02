import assert from "node:assert/strict"
import { test } from "node:test"
import {
  feedLiveBroadcastHref,
  feedLiveCardTitle,
  formatFeedLiveViewerCount,
} from "./feedLiveNowPresentation.ts"
import type { ExploreLiveTraderNow } from "./livekit/exploreLiveTradersNow.ts"

const sample: ExploreLiveTraderNow = {
  broadcastSessionId: "b1",
  roomId: "room-uuid",
  roomSlug: "alpha-room",
  roomName: "Alpha Room",
  broadcasterUserId: "u1",
  broadcasterDisplayName: "Alpha",
  broadcasterUsername: "alpha",
  broadcasterAvatarUrl: null,
  viewerCount: 12,
  startedAt: new Date().toISOString(),
  videoSource: "browser",
  streamTitle: "Morning recap",
}

test("feedLiveBroadcastHref uses slug live link", () => {
  assert.match(feedLiveBroadcastHref(sample), /alpha-room/)
})

test("feedLiveCardTitle prefers stream title", () => {
  assert.equal(feedLiveCardTitle(sample), "Morning recap")
})

test("formatFeedLiveViewerCount omits unknown counts", () => {
  assert.equal(formatFeedLiveViewerCount(null), null)
  assert.equal(formatFeedLiveViewerCount(5), "5 watching")
})