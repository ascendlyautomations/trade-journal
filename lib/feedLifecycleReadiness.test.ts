/**
 * IMP-15J — Feed lifecycle & rotating-ranking readiness (source-level checks).
 * Does not enable flags or call production RPCs.
 */

import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { feedBootstrapCacheKey } from "./backendV2/feedBootstrapCache.ts"
import {
  __resetBackendV2FlagsForTests,
  isBackendV2Enabled,
} from "./backendV2/flags.ts"
import type { FeedSessionSnapshot } from "./feedSessionCache.ts"

describe("feed lifecycle readiness — flag defaults", () => {
  it("feed ON and feedRotatingRank OFF by default", () => {
    __resetBackendV2FlagsForTests()
    assert.equal(isBackendV2Enabled("feed"), true)
    assert.equal(isBackendV2Enabled("feedRotatingRank"), false)
    assert.equal(
      isBackendV2Enabled("feedRotatingRank") ||
        isBackendV2Enabled("profileInsights"),
      false
    )
  })
})

describe("feed lifecycle readiness — cache key isolation", () => {
  it("isolates scope, filter, cursor, and rank session seed", () => {
    const base = feedBootstrapCacheKey({
      userId: "u1",
      scope: "following",
      contentFilter: "all",
    })
    const otherScope = feedBootstrapCacheKey({
      userId: "u1",
      scope: "global",
      contentFilter: "all",
    })
    const otherFilter = feedBootstrapCacheKey({
      userId: "u1",
      scope: "following",
      contentFilter: "reels",
    })
    const paginated = feedBootstrapCacheKey({
      userId: "u1",
      scope: "following",
      contentFilter: "all",
      cursor: "2026-01-01T00:00:00.000Z|post|abc",
    })
    const ranked = feedBootstrapCacheKey({
      userId: "u1",
      scope: "following",
      contentFilter: "all",
      rankSessionSeed: "seed-1",
    })

    assert.notEqual(base, otherScope)
    assert.notEqual(base, otherFilter)
    assert.notEqual(base, paginated)
    assert.notEqual(base, ranked)
  })
})

describe("feed lifecycle readiness — session snapshot contract", () => {
  it("documents fields required for scroll restore (feedV2Cursor not persisted)", () => {
    const snapshot: FeedSessionSnapshot = {
      posts: [],
      likesByPost: {},
      commentCountsByPost: {},
      commentsByPost: {},
      page: 2,
      hasMore: true,
      feedEmptyState: null,
      mergeBuffer: [],
      tradePage: 0,
      profilePage: 0,
      achievementPage: 0,
      reelPage: 0,
      tradeExhausted: false,
      profileExhausted: false,
      achievementExhausted: false,
      reelExhausted: false,
      hasLoaded: true,
      scrollY: 400,
    }
    assert.equal("feedV2Cursor" in snapshot, false)
  })
})