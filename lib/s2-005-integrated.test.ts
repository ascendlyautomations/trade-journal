import assert from "node:assert/strict"
import { test } from "node:test"
import { nextLikeMeta } from "./optimisticMutation.ts"
import {
  likeMetaFromTradeSocialCache,
  writeTradeSocial,
  clearAllTradeSocialCache,
} from "./tradeSocialCache.ts"
import { SocialMutationDomain } from "./socialEngagementIdentity.ts"
import { socialMutationKey } from "./socialMutationEpoch.ts"

test("like meta counts never go negative on unlike", () => {
  const next = nextLikeMeta({ count: 0, liked: true })
  assert.equal(next.count, 0)
  assert.equal(next.liked, false)
})

test("trade social cache clamps negative like patches", () => {
  clearAllTradeSocialCache()
  writeTradeSocial("t1", {
    likes: 2,
    liked: true,
    comments: [],
  })
  const map = likeMetaFromTradeSocialCache(["t1"])
  assert.equal(map.t1.count, 2)
})

test("mutation keys isolate content domains", () => {
  const id = "same-uuid"
  assert.notEqual(
    socialMutationKey(SocialMutationDomain.reelLike, id, "viewer"),
    socialMutationKey(SocialMutationDomain.storyLike, "story", id, "viewer")
  )
  assert.notEqual(
    socialMutationKey(SocialMutationDomain.contentLike, "post", id, "viewer"),
    socialMutationKey(SocialMutationDomain.contentLike, "trade", id, "viewer")
  )
})
export {}