import { buildFeedDeepLinkHref } from "./feedDeepLink"
import { buildStoryFeedDeepLinkHref } from "./storyFeedDeepLink"
import type { NotificationRecord } from "./notificationsDisplay"

function engagementContentPostId(
  postId?: string | null,
  profilePostId?: string | null,
  achievementPostId?: string | null
): string | null {
  if (postId != null && String(postId).trim() !== "") return String(postId)
  if (profilePostId != null && String(profilePostId).trim() !== "") {
    return String(profilePostId)
  }
  if (achievementPostId != null && String(achievementPostId).trim() !== "") {
    return String(achievementPostId)
  }
  return null
}

export function storyIdFromEngagementGroupKey(key: string): string | null {
  const prefix = "story:"
  if (!key.startsWith(prefix)) return null
  const id = key.slice(prefix.length).trim()
  return id || null
}

/** Presentation-independent engagement destination resolution (feed / story entry). */
export function resolveActivityEngagementHref(opts: {
  storyId?: string | null
  storyOwnerUserId?: string | null
  postId?: string | null
  tradeId?: string | null
  achievementPostId?: string | null
  reelId?: string | null
  commentId?: string | null
  openComments?: boolean
}): string {
  const storyId = opts.storyId?.trim()
  if (storyId) {
    return buildStoryFeedDeepLinkHref({
      storyId,
      ownerUserId: opts.storyOwnerUserId,
    })
  }

  const reelId = opts.reelId?.trim()
  if (reelId) {
    return buildFeedDeepLinkHref({
      kind: "reel",
      id: reelId,
      openComments: opts.openComments,
      highlightCommentId: opts.commentId,
    })
  }

  const achievementPostId = opts.achievementPostId?.trim()
  if (achievementPostId) {
    return buildFeedDeepLinkHref({
      kind: "achievement",
      id: achievementPostId,
      openComments: opts.openComments,
      highlightCommentId: opts.commentId,
    })
  }

  const postId = opts.postId?.trim()
  if (postId) {
    return buildFeedDeepLinkHref({
      kind: "post",
      id: postId,
      openComments: opts.openComments,
      highlightCommentId: opts.commentId,
    })
  }

  const tradeId = opts.tradeId?.trim()
  if (tradeId) {
    return buildFeedDeepLinkHref({
      kind: "trade",
      id: tradeId,
      openComments: opts.openComments,
      highlightCommentId: opts.commentId,
    })
  }

  return "/feed"
}

export function resolveNotificationEngagementHref(
  n: NotificationRecord,
  owner: { id: string; username?: string | null }
): string {
  if (n.type === "comment" || n.type === "like") {
    const postId = engagementContentPostId(
      n.post_id,
      n.profile_post_id,
      n.achievement_post_id
    )
    return resolveActivityEngagementHref({
      storyId: n.story_id,
      storyOwnerUserId: owner.id,
      postId,
      tradeId: n.trade_id,
      achievementPostId: n.achievement_post_id,
      reelId: n.reel_id,
      commentId: n.comment_id,
      openComments:
        n.type === "comment"
          ? Boolean(
              n.story_id ||
                postId ||
                n.achievement_post_id ||
                n.reel_id ||
                n.trade_id
            )
          : Boolean(n.comment_id),
    })
  }

  return "/notifications"
}