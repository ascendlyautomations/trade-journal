import { invalidateFeedBootstrap } from "./feedBootstrapCache.ts"
import { clearMessagingBootstrapCache } from "./messagingBootstrapCache.ts"
import {
  invalidateProfileBootstrapCacheForViewer,
  profileBootstrapViewerKey,
} from "../profileBootstrap/profileBootstrapCache.ts"
import { clearAllTradeSocialCache } from "../tradeSocialCache.ts"

/** Invalidate authoritative social bootstrap caches after social mutations. */
export function invalidateBackendV2SocialCaches(options?: {
  userId?: string
  profileViewerKey?: string
  profileIdentifier?: string
  explore?: boolean
  feed?: boolean
  messaging?: boolean
  feedSession?: boolean
  tradeSocial?: boolean
}): void {
  const uid = options?.userId
  if (options?.feed !== false) {
    invalidateFeedBootstrap(uid)
  }
  if (options?.messaging !== false) {
    clearMessagingBootstrapCache(uid)
  }
  const viewerKey =
    options?.profileViewerKey ?? (uid ? profileBootstrapViewerKey(uid) : null)
  if (viewerKey) {
    invalidateProfileBootstrapCacheForViewer(viewerKey)
  }
  if (options?.explore !== false) {
    void import("../exploreSessionCache.ts")
      .then(({ invalidateExploreSession }) => invalidateExploreSession())
      .catch(() => {})
  }
  if (options?.feedSession !== false && uid) {
    void import("../feedSessionCache.ts")
      .then(({ clearFeedSessionsForUser }) => clearFeedSessionsForUser(uid))
      .catch(() => {})
  }
  if (options?.tradeSocial === true) {
    clearAllTradeSocialCache()
  }
}

/**
 * Follow / unfollow / block — drop cached timelines that embed relationship state.
 * Does not clear trade-social engagement snapshots (likes remain valid per content id).
 */
export function applySocialRelationshipCacheInvalidation(
  viewerUserId: string | null | undefined
): void {
  const uid = viewerUserId != null ? String(viewerUserId).trim() : ""
  if (!uid) return
  invalidateBackendV2SocialCaches({
    userId: uid,
    feedSession: true,
    tradeSocial: false,
  })
}