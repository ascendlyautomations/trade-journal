import assert from "node:assert/strict"
import { test } from "node:test"
import { FEED_DISCOVERY_SECTION_ORDER } from "./feedDiscoverySections.ts"

test("feed discovery rail order is live, traders, rooms", () => {
  assert.deepEqual(FEED_DISCOVERY_SECTION_ORDER, [
    "live",
    "suggestedTraders",
    "popularRooms",
  ])
})