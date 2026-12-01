import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  adjacentMobileWebProfileTab,
  adjacentProfileTab,
  MOBILE_WEB_PROFILE_TAB_ORDER,
  PROFILE_TAB_STRIP_ORDER,
} from "./profileTabStrip.ts"

describe("profileTabStrip", () => {
  it("follows ProfileTabs left-to-right order", () => {
    assert.deepEqual(PROFILE_TAB_STRIP_ORDER, [
      "trades",
      "reels",
      "posts",
      "calendar",
      "stats",
      "achievements",
    ])
  })

  it("swipe-left neighbors advance toward achievements", () => {
    assert.equal(adjacentProfileTab("trades", 1), "reels")
    assert.equal(adjacentProfileTab("stats", 1), "achievements")
    assert.equal(adjacentProfileTab("achievements", 1), null)
  })

  it("swipe-right neighbors move toward trades", () => {
    assert.equal(adjacentProfileTab("achievements", -1), "stats")
    assert.equal(adjacentProfileTab("reels", -1), "trades")
    assert.equal(adjacentProfileTab("trades", -1), null)
  })

  it("keeps desktop strip order unchanged", () => {
    assert.deepEqual(PROFILE_TAB_STRIP_ORDER, [
      "trades",
      "reels",
      "posts",
      "calendar",
      "stats",
      "achievements",
    ])
  })

  it("mobile section picker excludes Calendar (matches swipe order)", () => {
    assert.ok(!MOBILE_WEB_PROFILE_TAB_ORDER.includes("calendar"))
  })

  it("uses native section order on phone without Calendar", () => {
    assert.deepEqual(MOBILE_WEB_PROFILE_TAB_ORDER, [
      "trades",
      "posts",
      "reels",
      "stats",
      "achievements",
    ])
    assert.equal(adjacentMobileWebProfileTab("trades", 1), "posts")
    assert.equal(adjacentMobileWebProfileTab("posts", 1), "reels")
    assert.equal(adjacentMobileWebProfileTab("reels", 1), "stats")
    assert.equal(adjacentMobileWebProfileTab("stats", 1), "achievements")
    assert.equal(adjacentMobileWebProfileTab("achievements", 1), null)
    assert.equal(adjacentMobileWebProfileTab("achievements", -1), "stats")
    assert.equal(adjacentMobileWebProfileTab("calendar", 1), null)
  })
})

export {}
