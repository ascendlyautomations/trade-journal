import assert from "node:assert/strict"
import test from "node:test"
import type { PopularTradeRoom } from "./popularTradeRooms.ts"
import {
  EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT,
  exploreDiscoverEligibleTradeRooms,
  exploreDiscoverRoomsShouldRetryWithDiscovery,
  exploreDiscoverRoomsShouldUseDiscoveryFetch,
  exploreDiscoverTradeRoomsPreview,
} from "./exploreDiscoverRoomsPreview.ts"

const room = (id: string): PopularTradeRoom =>
  ({
  id,
  name: `Room ${id}`,
  description: null,
  slug: id,
  memberCount: 1,
  imageUrl: null,
  avatarUrl: null,
  } satisfies PopularTradeRoom)

test("preview limit is three", () => {
  assert.equal(EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT, 3)
})

test("discovery fetch when bootstrap seed is missing or empty", () => {
  assert.equal(exploreDiscoverRoomsShouldUseDiscoveryFetch(null), true)
  assert.equal(exploreDiscoverRoomsShouldUseDiscoveryFetch(undefined), true)
  assert.equal(exploreDiscoverRoomsShouldUseDiscoveryFetch([]), true)
  assert.equal(exploreDiscoverRoomsShouldUseDiscoveryFetch([room("a")]), false)
})

test("eligible preview excludes member rooms and caps at three", () => {
  const rooms = [room("a"), room("b"), room("c"), room("d")]
  const members = new Set(["b"])
  assert.deepEqual(
    exploreDiscoverTradeRoomsPreview(rooms, members).map((r) => r.id),
    ["a", "c", "d"]
  )
  assert.deepEqual(
    exploreDiscoverEligibleTradeRooms(rooms, members).map((r) => r.id),
    ["a", "c", "d"]
  )
})

test("retry discovery when seeded rows are all already joined", () => {
  const seeds = [room("a")]
  const members = new Set(["a"])
  assert.equal(
    exploreDiscoverRoomsShouldRetryWithDiscovery(seeds, 0, false),
    true
  )
  assert.equal(
    exploreDiscoverRoomsShouldRetryWithDiscovery(seeds, 0, true),
    false
  )
  assert.equal(
    exploreDiscoverRoomsShouldRetryWithDiscovery(seeds, 1, false),
    false
  )
})