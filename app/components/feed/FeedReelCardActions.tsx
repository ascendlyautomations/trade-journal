"use client"

import { memo, useCallback } from "react"
import { PostInteractionsEngagement } from "@/app/components/PostInteractions"
import { vaultRefFromFeedItem } from "@/lib/vault/refs"
import LinkedTradeBadge from "./LinkedTradeBadge"
import type { FeedLikeMeta } from "./FeedPostCard"
import { FEED_CARD_ENGAGEMENT_ROW_CLASS } from "@/app/components/ui/detailModalEngagement"
import { feedEngagementSurfaceForWeb } from "@/lib/feedEngagementPresentation"
import { useIsNativeIos } from "@/lib/useIsNativeIos"

type FeedReelCardActionsProps = {
  post: any
  user: any
  commentCount: number
  likeMeta: FeedLikeMeta
  likeBusy?: boolean
  showLinkedTradeBadge?: boolean
  onToggleLike: (post: any) => void
  onOpenComments: () => void
  onSharePost: (post: any) => void
  onOpenLinkedTrade?: () => void
  tradeV2?: boolean
}

function FeedReelCardActions({
  post,
  user,
  commentCount,
  likeMeta,
  likeBusy = false,
  showLinkedTradeBadge = false,
  onToggleLike,
  onOpenComments,
  onSharePost,
  onOpenLinkedTrade,
  tradeV2 = false,
}: FeedReelCardActionsProps) {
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
        tradeV2 ? "tt-feed-v2-card-engagement" : FEED_CARD_ENGAGEMENT_ROW_CLASS
      }${phoneWeb ? " max-lg:px-3" : ""}`}
    >
      <div className="tt-feed-v2-reel-engagement-row flex items-center justify-between gap-3">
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
        {showLinkedTradeBadge && onOpenLinkedTrade ? (
          <LinkedTradeBadge
            feedV2={tradeV2}
            onClick={(e) => {
              e.stopPropagation()
              onOpenLinkedTrade()
            }}
          />
        ) : null}
      </div>
    </div>
  )
}

export default memo(FeedReelCardActions)

const EMPTY_COMMENTS: any[] = []
