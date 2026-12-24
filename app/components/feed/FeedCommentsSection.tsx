"use client"

import {
  memo,
  useCallback,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from "react"
import FeedCommentComposer from "./FeedCommentComposer"
import FeedCommentList from "./FeedCommentList"
import ConfirmModal from "@/app/components/ui/ConfirmModal"
import {
  clearCommentReplyDraft,
  startCommentReply,
  type CommentReplyTarget,
} from "@/lib/commentReplyUx"
import {
  commentLikeNotificationParentFromFeedPost,
  commentLikeSourceFromFeedPost,
} from "@/lib/commentLikes"
import { useCommentLikes } from "@/lib/useCommentLikes"
import {
  feedContentOwnerUserId,
  type FeedCommentTarget,
} from "./feedPostHelpers"
import CommentTradeAttachPicker from "@/app/components/comments/CommentTradeAttachPicker"
import { canPostCommentWithAttachment } from "@/lib/commentSharedTrade"

type FeedCommentsSectionProps = {
  target: FeedCommentTarget
  user: any
  comments: any[]
  commentSubmitting: boolean
  draftSyncRef?: MutableRefObject<Record<string, string>>
  onSubmitComment: (
    submitContext: unknown,
    text: string,
    parentCommentId?: string | null,
    retryTempId?: string | null,
    sharedTradeId?: string | null
  ) => Promise<boolean>
  onDeleteComment?: (comment: any) => Promise<boolean>
  onTogglePinComment?: (comment: any, pinned: boolean) => Promise<boolean>
  /** Scroll container for the comment list only (modal layout). */
  listScrollRef?: RefObject<HTMLDivElement | null>
  feedV2?: boolean
}

function FeedCommentsSection({
  target,
  user,
  comments,
  commentSubmitting,
  draftSyncRef,
  onSubmitComment,
  onDeleteComment,
  onTogglePinComment,
  listScrollRef,
  feedV2 = false,
}: FeedCommentsSectionProps) {
  const contentId = target.contentId
  const contentOwnerUserId = feedContentOwnerUserId(target.submitContext)
  const submitContext =
    target.submitContext && typeof target.submitContext === "object"
      ? (target.submitContext as Record<string, unknown>)
      : null
  const commentLikeSource = submitContext
    ? commentLikeSourceFromFeedPost(submitContext)
    : null
  const commentLikeNotificationParent = submitContext
    ? commentLikeNotificationParentFromFeedPost(submitContext)
    : {}

  const { likesByCommentId, toggleCommentLikeFor, isCommentLikeBusy, canLikeComments } =
    useCommentLikes({
      source: commentLikeSource,
      comments,
      currentUserId: user?.id,
      notificationParent: commentLikeNotificationParent,
    })

  const [commentDraft, setCommentDraft] = useState(
    () => draftSyncRef?.current[contentId] ?? ""
  )
  const [replyTarget, setReplyTarget] = useState<CommentReplyTarget | null>(null)
  const [pendingDelete, setPendingDelete] = useState<any>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [pendingSharedTrade, setPendingSharedTrade] = useState<{
    id: string
    ticker?: string
    direction?: string
    is_public?: boolean | null
  } | null>(null)
  const [showTradePicker, setShowTradePicker] = useState(false)
  const commentDraftRef = useRef(commentDraft)
  commentDraftRef.current = commentDraft

  const handleCommentChange = useCallback(
    (_contentId: string, value: string) => {
      setCommentDraft(value)
      if (draftSyncRef) {
        draftSyncRef.current[contentId] = value
      }
    },
    [contentId, draftSyncRef]
  )

  const handleSubmitComment = useCallback(
    async (submitContext: unknown) => {
      if (commentSubmitting) return
      const text = commentDraftRef.current.trim()
      const sharedTradeId = pendingSharedTrade?.id ?? null
      if (!canPostCommentWithAttachment(text, sharedTradeId)) return
      const ok = await onSubmitComment(
        submitContext,
        text,
        replyTarget?.parentCommentId ?? null,
        null,
        sharedTradeId
      )
      if (ok) {
        setCommentDraft("")
        setReplyTarget(null)
        setPendingSharedTrade(null)
        if (draftSyncRef) {
          draftSyncRef.current[contentId] = ""
        }
      }
    },
    [
      commentSubmitting,
      contentId,
      draftSyncRef,
      onSubmitComment,
      replyTarget?.parentCommentId,
      pendingSharedTrade?.id,
    ]
  )

  const handleReply = useCallback(
    (comment: any) => {
      startCommentReply({
        comment,
        allComments: comments,
        setReplyTarget,
        setDraft: setCommentDraft,
        inputId: `comment-input-${contentId}`,
        onDraftSync: (value) => {
          if (draftSyncRef) {
            draftSyncRef.current[contentId] = value
          }
        },
      })
    },
    [comments, contentId, draftSyncRef]
  )

  const handleCancelReply = useCallback(() => {
    clearCommentReplyDraft({
      setReplyTarget,
      setDraft: setCommentDraft,
      onDraftSync: (value) => {
        if (draftSyncRef) {
          draftSyncRef.current[contentId] = value
        }
      },
    })
  }, [contentId, draftSyncRef])

  const handleConfirmDelete = useCallback(async () => {
    if (!pendingDelete || !onDeleteComment) {
      console.warn("[comment-delete] confirm skipped", {
        hasPending: pendingDelete != null,
        hasHandler: onDeleteComment != null,
      })
      return
    }

    setDeleteBusy(true)
    try {
      const ok = await onDeleteComment(pendingDelete)
      if (ok) setPendingDelete(null)
    } finally {
      setDeleteBusy(false)
    }
  }, [onDeleteComment, pendingDelete])

  const handleRetryComment = useCallback(
    (comment: any) => {
      if (commentSubmitting) return
      const text = String(comment.content ?? "").trim()
      if (!text) return
      void onSubmitComment(
        target.submitContext,
        text,
        comment.parent_comment_id ?? null,
        String(comment.id)
      )
    },
    [commentSubmitting, onSubmitComment, target.submitContext]
  )

  const stopPropagation = useCallback((e: React.SyntheticEvent) => {
    e.stopPropagation()
  }, [])

  const composer = user ? (
    <FeedCommentComposer
      contentId={contentId}
      submitContext={target.submitContext}
      user={user}
      commentValue={commentDraft}
      commentSubmitting={commentSubmitting}
      replyTarget={replyTarget}
      onCancelReply={handleCancelReply}
      onCommentChange={handleCommentChange}
      onSubmitComment={handleSubmitComment}
      pendingSharedTrade={pendingSharedTrade}
      onAttachTrade={() => setShowTradePicker(true)}
      onClearAttachedTrade={() => setPendingSharedTrade(null)}
      feedV2={feedV2}
    />
  ) : null

  const commentList = (
    <FeedCommentList
      comments={comments}
      currentUserId={user?.id}
      contentOwnerUserId={contentOwnerUserId}
      likesByCommentId={likesByCommentId}
      onToggleCommentLike={canLikeComments ? toggleCommentLikeFor : undefined}
      isCommentLikeBusy={isCommentLikeBusy}
      onReply={handleReply}
      onRequestDelete={
        onDeleteComment ? (comment) => setPendingDelete(comment) : undefined
      }
      onTogglePin={
        onTogglePinComment
          ? (comment, pinned) => {
              void onTogglePinComment(comment, pinned)
            }
          : undefined
      }
      onRetryComment={handleRetryComment}
      deleteMenuClassName="z-[9100]"
      feedV2={feedV2}
      previewTopLevelLimit={listScrollRef ? 5 : undefined}
    />
  )

  const tradePickerModal = (
    <CommentTradeAttachPicker
      open={showTradePicker}
      userId={user?.id}
      onClose={() => setShowTradePicker(false)}
      onSelect={(trade) => {
        const id = String(trade.id ?? "")
        if (!id) return
        setPendingSharedTrade({
          id,
          ticker: trade.ticker != null ? String(trade.ticker) : undefined,
          direction: trade.direction != null ? String(trade.direction) : undefined,
          is_public: trade.is_public as boolean | null | undefined,
        })
      }}
    />
  )

  const deleteModal = onDeleteComment ? (
    <ConfirmModal
      open={pendingDelete != null}
      title="Delete Comment?"
      description="This action cannot be undone."
      confirmLabel="Delete"
      destructive
      loading={deleteBusy}
      onCancel={() => {
        if (!deleteBusy) setPendingDelete(null)
      }}
      onConfirm={handleConfirmDelete}
    />
  ) : null

  if (listScrollRef) {
    const hasComments = comments.length > 0

    return (
      <div
        className={`tt-mobile-web-keyboard-composer tt-social-detail-comments flex min-h-0 flex-col overflow-hidden px-4 pb-4 pt-2 md:min-h-0 md:flex-1${
          feedV2 || listScrollRef ? " tt-feed-v2-comments-section" : ""
        }`}
        onClick={stopPropagation}
        onKeyDown={stopPropagation}
      >
        <div
          ref={listScrollRef}
          className={
            hasComments
              ? "tt-social-detail-comments-scroll min-h-0 max-h-[min(42vh,22rem)] shrink-0 overflow-y-auto overscroll-contain md:max-h-none md:min-h-0 md:flex-1"
              : "shrink-0 md:min-h-0 md:flex-1"
          }
        >
          {hasComments ? (
            commentList
          ) : (
            <p
              className={
                feedV2
                  ? "tt-feed-v2-comments-empty text-sm"
                  : "text-sm text-gray-400"
              }
            >
              No comments yet.
            </p>
          )}
        </div>
        {composer ? <div className="shrink-0 pt-2">{composer}</div> : null}
        {deleteModal}
        {tradePickerModal}
      </div>
    )
  }

  return (
    <div
      className={`mt-2 space-y-3 border-t px-4 pb-4 pt-3 ${
        feedV2
          ? "tt-feed-v2-comments-section border-[var(--tt-border)]"
          : "border-white/10"
      }`}
      onClick={stopPropagation}
      onKeyDown={stopPropagation}
    >
      {commentList}
      {composer}
      {deleteModal}
      {tradePickerModal}
    </div>
  )
}

export default memo(FeedCommentsSection)
