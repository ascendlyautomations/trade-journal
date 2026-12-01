"use client"

import { memo, useCallback } from "react"
import { PostInteractionsEngagement } from "@/app/components/PostInteractions"
import { vaultRefFromFeedItem } from "@/lib/vault/refs"
import type { FeedLikeMeta } from "./FeedPostCard"
import { FEED_CARD_ENGAGEMENT_ROW_CLASS } from "@/app/components/ui/detailModalEngagement"
import { feedEngagementSurfaceForWeb } from "@/lib/feedEngagementPresentation"
import { useIsNativeIos } from "@/lib/useIsNativeIos"

type FeedPostActionsProps = {
  post: any
  user: any
  commentCount: number
  likeMeta: FeedLikeMeta
  likeBusy?: boolean
  onToggleLike: (post: any) => void
  onOpenComments: () => void
  onSharePost: (post: any) => void
  tradeV2?: boolean
}

function FeedPostActions({
  post,
  user,
  commentCount,
  likeMeta,
  likeBusy = false,
  onToggleLike,
  onOpenComments,
  onSharePost,
  tradeV2 = false,
}: FeedPostActionsProps) {
  const isNativeIos = useIsNativeIos()
  const phoneWeb = !isNativeIos
  const engagementSurface = feedEngagementSurfaceForWeb(isNativeIos)
  const handleOpenComments = useCallback(
    () => onOpenComments(),
    [onOpenComments]
  )

  return (
    <div
      className={`${
        tradeV2 ? "tt-feed-v2-trade-engagement" : FEED_CARD_ENGAGEMENT_ROW_CLASS
      }${phoneWeb ? " max-md:px-3" : ""}`}
    >
      <div className="min-w-0">
        <PostInteractionsEngagement
          post={post}
          user={user}
          comments={EMPTY_COMMENTS}
          commentCount={commentCount}
          likeMeta={likeMeta}
          likeBusy={likeBusy}
          onToggleLike={onToggleLike}
          onOpenComments={handleOpenComments}
          onSharePost={onSharePost}
          vaultContentRef={vaultRefFromFeedItem(post)}
          surface={tradeV2 ? engagementSurface : "default"}
          stopPropagation
        />
      </div>
    </div>
  )
}

export default memo(FeedPostActions)

const EMPTY_COMMENTS: any[] = []
