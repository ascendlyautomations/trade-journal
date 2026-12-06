import { describe, it, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { invalidateBackendV2SocialCaches } from "./socialCacheInvalidation.ts"
import {
  __resetProfileBootstrapCacheForTests,
  writeProfileBootstrapCache,
  readProfileBootstrapCache,
  profileBootstrapViewerKey,
} from "../profileBootstrap/profileBootstrapCache.ts"

describe("invalidateBackendV2SocialCaches", () => {
  beforeEach(() => {
    __resetProfileBootstrapCacheForTests()
  })

  it("clears profile bootstrap cache for viewer", () => {
    const viewer = profileBootstrapViewerKey("user-a")
    writeProfileBootstrapCache(viewer, "alice", "profile-uuid", {
      meta: { contract_version: "v1", found: true },
      data: {
        profile: { id: "profile-uuid", username: "alice" },
        viewer: {
          is_own_profile: false,
          can_view_trades: true,
          is_following: false,
          is_requested: false,
          follows_you: false,
        },
        followers_count: 0,
        following_count: 0,
        section_counts: {},
        public_stats: null,
        active_tab: "trades",
        trades_page: null,
        trade_engagement: null,
      },
    } as any, {
      profile: { id: "profile-uuid" },
      followersCount: 0,
      followingCount: 0,
      isFollowing: false,
      isRequested: false,
      followsYou: false,
      canViewTrades: true,
      trades: [],
      tradeHasMore: false,
      tradeNextCursor: null,
      publicStats: null,
      sectionCounts: null,
    })
    assert.ok(readProfileBootstrapCache(viewer, "alice").entry)
    invalidateBackendV2SocialCaches({ userId: "user-a" })
    assert.equal(readProfileBootstrapCache(viewer, "alice").entry, null)
  })
})
export {}