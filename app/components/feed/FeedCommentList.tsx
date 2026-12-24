"use client"

import { memo, useMemo, useState } from "react"
import { buildCommentThreads } from "@/lib/commentThreads"
import { buildCommentUsernameMap } from "@/lib/commentReplyUx"
import CommentReplyThread from "@/app/components/comments/CommentReplyThread"
import FeedCommentItem from "./FeedCommentItem"
import type { CommentLikeMeta } from "@/lib/commentLikes"

type FeedCommentListProps = {
  comments: any[]
  currentUserId?: string | null
  contentOwnerUserId?: string | null
  replyAvatarClassName?: string
  likesByCommentId?: Record<string, CommentLikeMeta>
  onToggleCommentLike?: (comment: any) => void
  isCommentLikeBusy?: (commentId: string) => boolean
  onReply?: (comment: any) => void
  onRequestDelete?: (comment: any) => void
  onTogglePin?: (comment: any, pinned: boolean) => void
  onRetryComment?: (comment: any) => void
  deleteMenuClassName?: string
  feedV2?: boolean
  /** When set, only this many top-level comments show until expanded. */
  previewTopLevelLimit?: number
}

function FeedCommentList({
  comments,
  currentUserId,
  contentOwnerUserId,
  replyAvatarClassName,
  likesByCommentId,
  onToggleCommentLike,
  isCommentLikeBusy,
  onReply,
  onRequestDelete,
  onTogglePin,
  onRetryComment,
  deleteMenuClassName,
  feedV2 = false,
  previewTopLevelLimit,
}: FeedCommentListProps) {
  const [showAllTopLevel, setShowAllTopLevel] = useState(false)
  const { topLevel, repliesByRootId } = useMemo(
    () => buildCommentThreads(comments),
    [comments]
  )
  const visibleTopLevel = useMemo(() => {
    if (
      previewTopLevelLimit == null ||
      showAllTopLevel ||
      topLevel.length <= previewTopLevelLimit
    ) {
      return topLevel
    }
    return topLevel.slice(0, previewTopLevelLimit)
  }, [previewTopLevelLimit, showAllTopLevel, topLevel])
  const hiddenTopLevelCount =
    previewTopLevelLimit != null && !showAllTopLevel && topLevel.length > previewTopLevelLimit
      ? topLevel.length - previewTopLevelLimit
      : 0
  const mentionUserIdsByUsername = useMemo(
    () => buildCommentUsernameMap(comments),
    [comments]
  )

  return (
    <div className={feedV2 ? "tt-feed-v2-comment-list space-y-2" : "space-y-2"}>
      {visibleTopLevel.map((comment) => {
        const rootId = String(comment.id)
        const replies = repliesByRootId.get(rootId) ?? []

        return (
          <div key={rootId}>
            <FeedCommentItem
              comment={comment}
              mentionUserIdsByUsername={mentionUserIdsByUsername}
              currentUserId={currentUserId}
              contentOwnerUserId={contentOwnerUserId}
              likeMeta={likesByCommentId?.[rootId]}
              onToggleLike={onToggleCommentLike}
              likeDisabled={isCommentLikeBusy?.(rootId) ?? false}
              onReply={onReply}
              onRequestDelete={onRequestDelete}
              onTogglePin={onTogglePin}
              onRetryComment={onRetryComment}
              deleteMenuClassName={deleteMenuClassName}
            />
            <CommentReplyThread
              replies={replies}
              topLevelCommentCount={topLevel.length}
              mentionUserIdsByUsername={mentionUserIdsByUsername}
              currentUserId={currentUserId}
              contentOwnerUserId={contentOwnerUserId}
              replyAvatarClassName={replyAvatarClassName}
              likesByCommentId={likesByCommentId}
              onToggleCommentLike={onToggleCommentLike}
              isCommentLikeBusy={isCommentLikeBusy}
              onReply={onReply}
              onRequestDelete={onRequestDelete}
              onTogglePin={onTogglePin}
              onRetryComment={onRetryComment}
              deleteMenuClassName={deleteMenuClassName}
            />
          </div>
        )
      })}
      {hiddenTopLevelCount > 0 ? (
        <button
          type="button"
          onClick={() => setShowAllTopLevel(true)}
          className={
            feedV2
              ? "tt-feed-v2-comments-show-more w-full py-1.5 text-left text-sm font-medium text-[color:var(--tt-accent)]"
              : "w-full py-1.5 text-left text-sm font-medium text-blue-400"
          }
        >
          {`Show more comments (${hiddenTopLevelCount})`}
        </button>
      ) : null}
    </div>
  )
}

export default memo(FeedCommentList)
