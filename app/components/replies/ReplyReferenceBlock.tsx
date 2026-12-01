"use client"

import {
  previewTextFromComment,
  previewTextFromMessage,
  replyAuthorLabel,
  replyParentCommentUnavailable,
  replyParentMessageUnavailable,
  scrollToReplyTarget,
  truncateReplyPreview,
  type ReplyParentCommentLike,
  type ReplyParentMessageLike,
} from "@/lib/replyReference"

type ReplyReferenceBlockProps = {
  parentMessageId?: string | null
  parentCommentId?: string | null
  parentMessage?: ReplyParentMessageLike | null
  parentComment?: ReplyParentCommentLike | null
  targetElementId: string
  onJumpToParent?: () => boolean
  onUnavailable?: () => void
  className?: string
  webV2?: boolean
}

export default function ReplyReferenceBlock({
  parentMessageId,
  parentCommentId,
  parentMessage,
  parentComment,
  targetElementId,
  onJumpToParent,
  onUnavailable,
  className = "",
  webV2 = false,
}: ReplyReferenceBlockProps) {
  const messageUnavailable = replyParentMessageUnavailable(
    parentMessageId,
    parentMessage
  )
  const commentUnavailable = replyParentCommentUnavailable(
    parentCommentId,
    parentComment
  )

  if (!parentMessageId && !parentCommentId) return null

  if (messageUnavailable || commentUnavailable) {
    return (
      <p
        className={`text-xs italic ${
          webV2 ? "text-[color:var(--tt-text-muted)]" : "text-gray-400"
        } ${className}`}
      >
        Original message unavailable
      </p>
    )
  }

  const authorName = parentMessage
    ? replyAuthorLabel(parentMessage.profiles)
    : replyAuthorLabel(parentComment?.profiles)
  const preview = parentMessage
    ? previewTextFromMessage(parentMessage)
    : previewTextFromComment(parentComment ?? {})
  const clipped = truncateReplyPreview(preview)

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        const ok = onJumpToParent?.() ?? scrollToReplyTarget(targetElementId)
        if (!ok) onUnavailable?.()
      }}
      className={`mb-1.5 w-full rounded border-l-2 px-2 py-1.5 text-left transition ${
        webV2
          ? "tt-messages-v2-reply-quote border-[color:var(--tt-accent)] bg-[color:color-mix(in_srgb,var(--tt-accent)_10%,var(--tt-surface-nested))] hover:bg-[color:color-mix(in_srgb,var(--tt-accent)_16%,var(--tt-surface-nested))]"
          : "border-white/25 bg-black/25 hover:bg-black/40"
      } ${className}`}
    >
      <p
        className={`truncate text-xs font-medium ${
          webV2 ? "text-[color:var(--tt-text)]" : "text-gray-300"
        }`}
      >
        {authorName}
      </p>
      {clipped ? (
        <p
          className={`mt-0.5 line-clamp-2 text-xs ${
            webV2 ? "text-[color:var(--tt-text-secondary)]" : "text-gray-400"
          }`}
        >
          {clipped}
        </p>
      ) : null}
    </button>
  )
}
