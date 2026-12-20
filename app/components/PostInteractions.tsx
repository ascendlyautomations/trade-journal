"use client"

import EngagementShareButton, {
  ENGAGEMENT_SHARE_BUTTON_CLASS,
  FEED_V2_ENGAGEMENT_SHARE_BUTTON_CLASS,
  PROFILE_V2_ENGAGEMENT_SHARE_BUTTON_CLASS,
} from "@/app/components/EngagementShareButton"
import { Heart, MessageCircle } from "lucide-react"
import {
  engagementUiPrefix,
  isTokenEngagementSurface,
  type FeedEngagementSurface,
} from "@/lib/feedEngagementPresentation"
import FeedCommentItem from "@/app/components/feed/FeedCommentItem"
import EngagementCountButton from "@/app/components/EngagementCountButton"
import ActionButton from "@/app/components/ui/ActionButton"
import { VaultEngagementTrailing } from "@/app/components/vault/VaultEngagementButton"
import { useHydrationReady } from "@/lib/useHydrationReady"
import type { VaultContentRef } from "@/lib/vault/types"

type LikeMeta = {
  count: number
  liked: boolean
}

type PostInteractionsBaseProps = {
  post: any
  user: any
  comments: any[]
  commentCount?: number
  likeMeta: LikeMeta
  likeBusy?: boolean
  commentsOpen?: boolean
  commentValue?: string
  commentSubmitting?: boolean
  onToggleLike: (post: any) => void
  onOpenComments: (postId: string) => void
  onCommentChange: (postId: string, value: string) => void
  onSubmitComment: (post: any) => void
  onSharePost?: (post: any) => void
  stopPropagation?: boolean
  vaultContentRef?: VaultContentRef | null
  /** Feed semantic engagement bar (optional). */
  surface?: FeedEngagementSurface
}

const guard = (stop: boolean) =>
  stop
    ? {
        onClick: (e: React.MouseEvent) => e.stopPropagation(),
        onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation(),
      }
    : {}

/** Likes, comments, and share controls in a single row. */
export function PostInteractionsEngagement({
  post,
  user,
  comments,
  commentCount,
  likeMeta,
  likeBusy = false,
  onToggleLike,
  onOpenComments,
  onSharePost,
  stopPropagation = false,
  vaultContentRef = null,
  className = "",
  surface = "default",
}: Omit<
  PostInteractionsBaseProps,
  | "commentsOpen"
  | "commentValue"
  | "commentSubmitting"
  | "onCommentChange"
  | "onSubmitComment"
> & { className?: string; surface?: FeedEngagementSurface }) {
  const pid = String(post.id)
  const hydrationReady = useHydrationReady()
  // Prevent double-taps while syncing, but keep full opacity (pulse instead of gray-out).
  const likeDisabled = !hydrationReady || !user
  const tokenSurface = isTokenEngagementSurface(surface)
  const uiPrefix = engagementUiPrefix(surface)
  const boxedClass = tokenSurface ? `${uiPrefix}-engagement-btn` : undefined
  const countClass = tokenSurface
    ? `${uiPrefix}-engagement-count text-xs tabular-nums`
    : "text-xs tabular-nums"
  const rootClass = tokenSurface
    ? `${uiPrefix}-engagement-row text-sm ${className}`.trim()
    : `text-sm ${className}`.trim()
  const likedBtnClass = tokenSurface
    ? `${uiPrefix}-engagement-btn--liked`
    : undefined
  const vaultBtnClass = tokenSurface
    ? `${uiPrefix}-engagement-btn ${uiPrefix}-engagement-btn--icon-only`
    : undefined
  const shareBtnClass = tokenSurface
    ? surface === "profile-v2"
      ? PROFILE_V2_ENGAGEMENT_SHARE_BUTTON_CLASS
      : FEED_V2_ENGAGEMENT_SHARE_BUTTON_CLASS
    : ENGAGEMENT_SHARE_BUTTON_CLASS

  const likeIcon = tokenSurface ? (
    <Heart
      className={`h-[18px] w-[18px] shrink-0 ${
        likeMeta.liked
          ? "fill-[var(--tt-negative)] text-[var(--tt-negative)]"
          : "text-[var(--tt-text-secondary)]"
      }`}
      strokeWidth={1.75}
      aria-hidden
    />
  ) : (
    <span>{likeMeta.liked ? "❤️" : "🤍"}</span>
  )

  const commentIcon = tokenSurface ? (
    <MessageCircle
      className="h-[18px] w-[18px] shrink-0 text-[var(--tt-text-secondary)]"
      strokeWidth={1.75}
      aria-hidden
    />
  ) : (
    <span>💬</span>
  )

  return (
    <div className={rootClass} {...guard(stopPropagation)}>
      <div className="flex w-full items-center gap-2 sm:gap-2.5">
        <EngagementCountButton
          variant="boxed"
          boxedClassName={boxedClass}
          icon={likeIcon}
          count={likeMeta.count}
          countClassName={countClass}
          ariaLabel={likeMeta.liked ? "Unlike" : "Like"}
          disabled={likeDisabled || likeBusy}
          syncing={likeBusy}
          likedPop={likeMeta.liked}
          onClick={(e) => {
            if (stopPropagation) e.stopPropagation()
            if (likeBusy) return
            onToggleLike(post)
          }}
          className={
            tokenSurface
              ? likeMeta.liked
                ? likedBtnClass
                : undefined
              : likeMeta.liked
                ? "text-red-400 hover:text-red-300"
                : undefined
          }
        />
        <EngagementCountButton
          variant="boxed"
          boxedClassName={boxedClass}
          icon={commentIcon}
          count={commentCount ?? comments.length}
          countClassName={countClass}
          ariaLabel="View comments"
          onClick={(e) => {
            if (stopPropagation) e.stopPropagation()
            onOpenComments(pid)
          }}
        />
        {onSharePost ? (
          <EngagementShareButton
            ariaLabel="Share post"
            className={shareBtnClass}
            onClick={(e) => {
              if (stopPropagation) e.stopPropagation()
              onSharePost(post)
            }}
          />
        ) : null}
        <VaultEngagementTrailing
          contentRef={vaultContentRef}
          variant="boxed"
          vaultButtonClassName={vaultBtnClass}
        />
      </div>
    </div>
  )
}

/** Comment thread + composer (only when `commentsOpen`). */
export function PostInteractionsComments({
  post,
  user,
  comments,
  commentsOpen = false,
  commentValue = "",
  commentSubmitting = false,
  onCommentChange,
  onSubmitComment,
  stopPropagation = false,
  className = "",
}: PostInteractionsBaseProps & { className?: string }) {
  const pid = String(post.id)
  if (!commentsOpen) return null

  return (
    <div
      className={`space-y-3 border-t border-white/10 pt-3 ${className}`.trim()}
      {...guard(stopPropagation)}
    >
      <div className="space-y-2">
        {comments.map((c: any) => (
          <FeedCommentItem
            key={c.id}
            comment={c}
            stopPropagation={stopPropagation}
          />
        ))}
      </div>

      {user ? (
        <div
          className="flex gap-2 mt-2"
          onClick={(e) => {
            if (stopPropagation) e.stopPropagation()
          }}
          onKeyDown={(e) => {
            if (stopPropagation) e.stopPropagation()
          }}
        >
          <input
            id={`comment-input-${pid}`}
            type="text"
            placeholder="Add a comment…"
            value={commentValue}
            onChange={(e) => onCommentChange(pid, e.target.value)}
            onClick={(e) => {
              if (stopPropagation) e.stopPropagation()
            }}
            onFocus={(e) => {
              if (stopPropagation) e.stopPropagation()
            }}
            onKeyDown={(e) => {
              if (stopPropagation) e.stopPropagation()
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                if (!commentSubmitting) onSubmitComment(post)
              }
            }}
            className="flex-1 min-w-0 p-2 bg-[#1e293b] text-white rounded-lg border border-gray-600 text-sm placeholder:text-gray-400"
          />
          <ActionButton
            type="button"
            disabled={!commentValue.trim()}
            syncing={commentSubmitting}
            syncingLabel="Posting…"
            onClick={(e) => {
              if (stopPropagation) e.stopPropagation()
              onSubmitComment(post)
            }}
            className="tt-mobile-web-hit-y bg-blue-500 px-3 rounded-lg text-white text-sm font-medium disabled:opacity-40 shrink-0"
          >
            Post
          </ActionButton>
        </div>
      ) : null}
    </div>
  )
}

type PostInteractionsProps = PostInteractionsBaseProps & {
  className?: string
  commentsOpen?: boolean
}

export default function PostInteractions({
  className = "",
  commentsOpen = true,
  ...rest
}: PostInteractionsProps) {
  const outerClass =
    `flex flex-col gap-2 pt-1 border-t border-white/5 ${className}`.trim()

  return (
    <div className={outerClass} {...guard(rest.stopPropagation ?? false)}>
      <PostInteractionsEngagement {...rest} />
      <PostInteractionsComments {...rest} commentsOpen={commentsOpen} />
    </div>
  )
}
