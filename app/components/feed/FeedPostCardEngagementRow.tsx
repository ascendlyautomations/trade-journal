"use client"

import { useMemo } from "react"
import { PostInteractionsEngagement } from "@/app/components/PostInteractions"
import { useFeedPostEngagement } from "@/lib/useFeedPostEngagement"
import type { FeedEngagementSurface } from "@/lib/feedEngagementPresentation"
import type { VaultContentRef } from "@/lib/vault/types"
import { vaultRefFromFeedItem } from "@/lib/vault/refs"

type FeedPostCardEngagementRowProps = {
  postId: string
  tradeId?: string | null
  postUserId?: string | null
  currentUserId?: string | null
  surface?: FeedEngagementSurface
  vaultContentRef?: VaultContentRef | null
  stopPropagation?: boolean
  className?: string
  onOpenComments: () => void
  onSharePost: (post: Record<string, unknown>) => void
}

/** Feed-post likes/comments for profile trade cards (canonical posts.id engagement). */
export default function FeedPostCardEngagementRow({
  postId,
  tradeId,
  postUserId,
  currentUserId,
  surface = "profile-v2",
  vaultContentRef = null,
  stopPropagation = true,
  className = "",
  onOpenComments,
  onSharePost,
}: FeedPostCardEngagementRowProps) {
  const post = useMemo(
    () => ({
      id: postId,
      trade_id: tradeId ?? null,
      user_id: postUserId ?? null,
    }),
    [postId, postUserId, tradeId]
  )

  const {
    likeMeta,
    comments,
    commentCount,
    likeBusy,
    toggleLike,
  } = useFeedPostEngagement(post, currentUserId, { loadComments: false })

  return (
    <PostInteractionsEngagement
      post={post}
      user={currentUserId ? { id: currentUserId } : null}
      comments={comments}
      commentCount={commentCount}
      likeMeta={likeMeta}
      likeBusy={likeBusy}
      onToggleLike={() => {
        void toggleLike()
      }}
      onOpenComments={() => onOpenComments()}
      onSharePost={onSharePost}
      vaultContentRef={
        vaultContentRef ?? vaultRefFromFeedItem({ ...post, feedKind: "trade" })
      }
      stopPropagation={stopPropagation}
      className={className}
      surface={surface}
    />
  )
}