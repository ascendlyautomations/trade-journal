"use client"

import { useEffect, useRef } from "react"
import FeedPostDetailModal from "@/app/components/feed/FeedPostDetailModal"
import { useFeedPostEngagement } from "@/lib/useFeedPostEngagement"

type PublishedTradeFeedPostDetailProps = {
  post: Record<string, unknown>
  tradeOverlay?: Record<string, unknown> | null
  currentUserId?: string | null
  onClose: () => void
  scrollToCommentsOnMount?: boolean
  onSharePost: (post: Record<string, unknown>) => void
  onOpenAttachedReel?: () => void
}

/** Trade detail via canonical feed post engagement (likes/comments on posts.id). */
export default function PublishedTradeFeedPostDetail({
  post,
  tradeOverlay,
  currentUserId,
  scrollToCommentsOnMount = false,
  onClose,
  onSharePost,
  onOpenAttachedReel,
}: PublishedTradeFeedPostDetailProps) {
  const draftSyncRef = useRef<Record<string, string>>({})
  const openCommentsRef = useRef<Record<string, boolean>>({})
  const postId = post?.id != null ? String(post.id) : ""
  useEffect(() => {
    if (scrollToCommentsOnMount && postId) {
      openCommentsRef.current[postId] = true
    }
  }, [postId, scrollToCommentsOnMount])
  const {
    likeMeta,
    comments,
    commentCount,
    commentSubmitting,
    likeBusy,
    toggleLike,
    submitComment,
  } = useFeedPostEngagement(post, currentUserId)

  return (
    <FeedPostDetailModal
      post={post}
      tradeOverlay={tradeOverlay}
      user={currentUserId ? { id: currentUserId } : null}
      comments={comments}
      commentCount={commentCount}
      likeMeta={likeMeta}
      likeBusy={likeBusy}
      commentSubmitting={commentSubmitting}
      draftSyncRef={draftSyncRef}
      openCommentsRef={openCommentsRef}
      onClose={onClose}
      onToggleLike={() => {
        void toggleLike()
      }}
      onSubmitComment={async (ctx, text, parentId, retryTempId) => {
        if (parentId || retryTempId) {
          return false
        }
        return submitComment(text)
      }}
      onSharePost={onSharePost}
      onOpenAttachedReel={
        onOpenAttachedReel
          ? (p, reel) => {
              onOpenAttachedReel()
            }
          : undefined
      }
    />
  )
}