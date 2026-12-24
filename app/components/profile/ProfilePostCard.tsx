"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { scrollModalCommentsPane } from "@/app/components/ui/DetailModalShell"
import DetailModalImage from "@/app/components/ui/DetailModalImage"
import ContentMediaPreview from "@/app/components/ContentMediaPreview"
import FeedCommentList from "@/app/components/feed/FeedCommentList"
import { useCommentLikes } from "@/lib/useCommentLikes"
import ReplyComposerStrip from "@/app/components/replies/ReplyComposerStrip"
import {
  clearCommentReplyDraft,
  startCommentReply,
  type CommentReplyTarget,
} from "@/lib/commentReplyUx"
import EngagementCountButton from "@/app/components/EngagementCountButton"
import EngagementShareButton, {
  PROFILE_V2_ENGAGEMENT_SHARE_BUTTON_CLASS,
} from "@/app/components/EngagementShareButton"
import { PostInteractionsEngagement } from "@/app/components/PostInteractions"
import { Pin } from "lucide-react"
import {
  DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS,
  DETAIL_MODAL_MEDIA_COLUMN_STACK_CLASS,
  DETAIL_MODAL_PANEL_ENGAGEMENT_CLASS,
  detailModalEngagementInPanel,
  detailModalMetaInLeftColumn,
  DETAIL_MODAL_MEDIA_DETAILS_CLASS,
} from "@/app/components/ui/detailModalEngagement"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"
import { VaultEngagementTrailing } from "@/app/components/vault/VaultEngagementButton"
import { profileEngagementVaultRef } from "@/lib/vault/refs"
import { CommentFocusCompactStrip } from "@/app/components/comments/CommentFocusCompactStrip"
import MobileCommentFocusLayout from "@/app/components/comments/MobileCommentFocusLayout"
import FeedRoomShareCard from "@/app/components/feed/FeedRoomShareCard"
import { isRoomSharePost } from "@/lib/roomSharePost"
import FeedPostMetaRow from "@/app/components/feed/FeedPostMetaRow"
import ProfileCardAuthorIdentity from "@/app/components/profile/ProfileCardAuthorIdentity"
import { ConfirmModal } from "@/app/components/ui"
import ExpandableText from "@/app/components/ui/ExpandableText"
import { devLog } from "@/lib/devLog"
import type { FeedLikeMeta } from "@/app/components/feed/FeedPostCard"
import type {
  ProfileCardIdentity,
  ProfilePostCardComment,
  ProfileWallPostRow,
} from "./profileTypes"

const EMPTY_COMMENTS: ProfilePostCardComment[] = []

export function profileWallImageSrc(imageUrl: string | null | undefined): string | null {
  const raw = imageUrl != null ? String(imageUrl).trim() : ""
  if (!raw) return null
  if (raw.startsWith("http") || raw.startsWith("blob:")) return raw
  if (raw.startsWith("/")) return raw
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base) return null
  return `${base}/storage/v1/object/public/profile_posts/${raw}`
}

export type ProfilePostCardProps = {
  post: ProfileWallPostRow
  profile: ProfileCardIdentity
  canManagePost?: boolean
  menuOpen?: boolean
  onMenuToggle?: () => void
  onStartEditPost?: () => void
  onTogglePinPost?: () => void
  onSavePost?: () => void
  onDeletePost?: () => void
  showInteractions?: boolean
  onLike?: () => void
  likeBusy?: boolean
  onOpenComments?: () => void
  showCommentsPanel?: boolean
  scrollToCommentsOnMount?: boolean
  likeMeta?: FeedLikeMeta
  comments?: ProfilePostCardComment[]
  commentText?: string
  onCommentChange?: (value: string) => void
  onCommentSubmit?: (parentCommentId?: string | null) => void
  commentSubmitting?: boolean
  currentUserId?: string | null
  onDeleteComment?: (comment: ProfilePostCardComment) => Promise<boolean>
  onTogglePinComment?: (
    comment: ProfilePostCardComment,
    pinned: boolean
  ) => Promise<boolean>
  onOpenDetail?: () => void
  inDetailModal?: boolean
  disableOpen?: boolean
  onImageClick?: (url: string) => void
  onSharePost?: (post: ProfileWallPostRow) => void
  /** Profile Web V2 gallery presentation (IMP-14C). */
  galleryV2?: boolean
}

export default function ProfilePostCard({
  post,
  profile,
  canManagePost,
  menuOpen,
  onMenuToggle,
  onStartEditPost,
  onTogglePinPost,
  onSavePost,
  onDeletePost,
  showInteractions,
  onLike,
  likeBusy = false,
  onOpenComments,
  showCommentsPanel,
  scrollToCommentsOnMount,
  likeMeta,
  comments = EMPTY_COMMENTS,
  commentText,
  onCommentChange,
  onCommentSubmit,
  commentSubmitting,
  currentUserId,
  onDeleteComment,
  onTogglePinComment,
  onOpenDetail,
  inDetailModal = false,
  disableOpen,
  onImageClick,
  onSharePost,
  galleryV2 = false,
}: ProfilePostCardProps) {
  const commentsScrollRef = useRef<HTMLDivElement>(null)
  const [replyTarget, setReplyTarget] = useState<CommentReplyTarget | null>(null)
  const [pendingDelete, setPendingDelete] =
    useState<ProfilePostCardComment | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [commentsFocused, setCommentsFocused] = useState(
    Boolean(scrollToCommentsOnMount && showCommentsPanel)
  )
  const isMobile = useMobileWebShellViewport()
  const imgSrc = profileWallImageSrc(post.image_url)
  const hasPostMedia = isRoomSharePost(post) || imgSrc != null
  const postCommentInputId = `profile-comment-input-${post.id}`

  useEffect(() => {
    // Deep-link focus is an external request that intentionally reopens comments.
    if (scrollToCommentsOnMount && showCommentsPanel) setCommentsFocused(true)
  }, [scrollToCommentsOnMount, showCommentsPanel, post.id])

  useEffect(() => {
    // A new post must not inherit reply state from the previously rendered card.
    setReplyTarget(null)
  }, [post.id])

  useEffect(() => {
    if (!showCommentsPanel || !scrollToCommentsOnMount) return
    requestAnimationFrame(() => {
      if (inDetailModal) {
        scrollModalCommentsPane(commentsScrollRef.current)
        return
      }
      const section = document.getElementById(`profile-post-comments-${post.id}`)
      section?.scrollIntoView({ behavior: "smooth", block: "nearest" })
      const input = section?.querySelector("input")
      if (input instanceof HTMLInputElement) input.focus()
    })
  }, [inDetailModal, post.id, scrollToCommentsOnMount, showCommentsPanel])

  const commentLikeNotificationParent = useMemo(
    () => ({ profilePostId: String(post.id) }),
    [post.id]
  )
  const { likesByCommentId, toggleCommentLikeFor, isCommentLikeBusy, canLikeComments } =
    useCommentLikes({
      source: "profile_post_comments",
      comments,
      currentUserId,
      notificationParent: commentLikeNotificationParent,
    })

  const commentsList = (
    <FeedCommentList
      comments={comments}
      currentUserId={currentUserId}
      contentOwnerUserId={profile?.id}
      likesByCommentId={likesByCommentId}
      onToggleCommentLike={canLikeComments ? toggleCommentLikeFor : undefined}
      isCommentLikeBusy={isCommentLikeBusy}
      onReply={(comment) => {
        startCommentReply({
          comment,
          allComments: comments,
          setReplyTarget,
          setDraft: (value) => onCommentChange?.(value),
          inputId: postCommentInputId,
        })
      }}
      onRequestDelete={
        onDeleteComment
          ? (comment) =>
              setPendingDelete({
                ...comment,
                profile_post_id: comment.profile_post_id ?? post.id,
              })
          : undefined
      }
      onTogglePin={
        onTogglePinComment
          ? (comment, pinned) => {
              void onTogglePinComment(comment, pinned)
            }
          : undefined
      }
      deleteMenuClassName="z-[9100]"
    />
  )

  const commentsComposer = (
    <div className="flex flex-col gap-2">
      {replyTarget ? (
        <ReplyComposerStrip
          authorName={replyTarget.authorName}
          preview={replyTarget.preview}
          onCancel={() =>
            clearCommentReplyDraft({
              setReplyTarget,
              setDraft: (value) => onCommentChange?.(value),
            })
          }
        />
      ) : null}
      <div className="flex gap-2">
      <input
        id={postCommentInputId}
        value={commentText || ""}
        onChange={(e) => onCommentChange?.(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            if (!commentSubmitting) {
              onCommentSubmit?.(replyTarget?.parentCommentId ?? null)
              setReplyTarget(null)
            }
          }
        }}
        placeholder={replyTarget ? "Add to reply…" : "Add a comment..."}
        className="tt-pres-overlay-field flex-1 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-strong)] bg-[color:var(--tt-surface-nested)] px-3 py-2 text-sm text-[color:var(--tt-text)] placeholder:text-[color:var(--tt-text-muted)]"
      />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onCommentSubmit?.(replyTarget?.parentCommentId ?? null)
          setReplyTarget(null)
        }}
        disabled={commentSubmitting || !(commentText || "").trim()}
        className="tt-feed-v2-comment-submit rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-40"
      >
        Post
      </button>
      </div>
    </div>
  )

  const commentsPanel = showCommentsPanel ? (
    <div
      id={`profile-post-comments-${post.id}`}
      className="mt-3 space-y-3"
    >
      <div className="max-h-48 space-y-1 overflow-y-auto text-sm text-gray-300">
        {commentsList}
      </div>
      {commentsComposer}
    </div>
  ) : null

  const cardShellClass = inDetailModal
    ? "flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-transparent md:flex-row"
    : `w-full overflow-hidden rounded-xl border shadow-lg ${
        galleryV2
          ? `tt-profile-v2-post-card flex h-full min-h-0 w-full flex-col border-[var(--tt-border)]${
              !hasPostMedia ? " tt-profile-v2-post-card--no-media" : ""
            }`
          : "h-fit border-white/10 bg-white/5 shadow-black/20"
      } ${
        onOpenDetail && !disableOpen
          ? galleryV2
            ? "cursor-pointer transition-all duration-200 hover:border-[var(--tt-border-strong)]"
            : "cursor-pointer transition-all duration-200 hover:border-white/20 hover:bg-white/[0.07] hover:shadow-xl"
          : ""
      }`

  const postAuthorHeader = (
    <div
      className={
        galleryV2
          ? "tt-profile-v2-post-header tt-profile-post-header flex shrink-0 items-center justify-between gap-3 border-b border-[var(--tt-border-subtle)] px-3 py-2.5"
          : "tt-profile-post-header flex shrink-0 items-center justify-between gap-3 border-b border-white/5 px-3 py-2 md:p-4"
      }
    >
      <div className="flex min-w-0 items-center gap-2.5 md:gap-3">
        <ProfileCardAuthorIdentity
          username={profile.username}
          avatarUrl={profile.avatar_url}
          avatarClassName={
            galleryV2
              ? "h-9 w-9 shrink-0 ring-2 ring-[var(--tt-border)] md:h-10 md:w-10"
              : "h-9 w-9 ring-2 ring-white/10 md:h-10 md:w-10"
          }
          usernameClassName={
            galleryV2
              ? "truncate text-sm font-semibold text-[color:var(--tt-text)]"
              : undefined
          }
          meta={
            <FeedPostMetaRow
              label="Post"
              createdAt={post.created_at}
              labelClassName={
                galleryV2 ? "tt-profile-v2-post-type-label font-medium" : undefined
              }
              suffix={
                post.is_pinned ? (
                  galleryV2 ? (
                    <Pin
                      className="tt-profile-v2-pin-icon ml-1 inline-block h-3.5 w-3.5 align-text-bottom text-[var(--tt-accent)]"
                      strokeWidth={2}
                      aria-label="Pinned"
                    />
                  ) : (
                    <span
                      className="ml-2 text-yellow-400"
                      aria-label="Pinned"
                    >
                      📌
                    </span>
                  )
                ) : null
              }
            />
          }
        />
      </div>
      {canManagePost ? (
        <div className="relative">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onMenuToggle?.()
            }}
            className="px-1 text-gray-400 hover:text-white"
          >
            •••
          </button>
          {menuOpen ? (
            <div
              className={
                galleryV2
                  ? "tt-profile-v2-overflow-menu absolute right-0 z-50 mt-2 w-40 p-1"
                  : "absolute right-0 z-50 mt-2 w-40 rounded-lg border border-white/10 bg-[#020617] shadow-lg"
              }
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onStartEditPost?.()
                }}
                className="block w-full px-4 py-2 text-left text-sm hover:bg-white/10"
              >
                Edit Post
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onTogglePinPost?.()
                }}
                className="block w-full px-4 py-2 text-left text-sm hover:bg-white/10"
              >
                {post.is_pinned ? "Unpin Post" : "Pin Post"}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onSavePost?.()
                }}
                className="block w-full px-4 py-2 text-left text-sm hover:bg-white/10"
              >
                Save Post
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onDeletePost?.()
                }}
                className="block w-full px-4 py-2 text-left text-sm text-red-400 hover:bg-white/10"
              >
                Delete Post
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )

  const postImageBlock =
    imgSrc != null ? (
      <DetailModalImage
        src={imgSrc}
        onClick={onImageClick}
        imageCrop={post.image_crop}
      />
    ) : null

  const postVaultRef = profileEngagementVaultRef(
    { contentType: "profile_post", contentID: String(post.id) },
    String(profile.id),
    currentUserId
  )

  const openPostComments = () => {
    setCommentsFocused(true)
    onOpenComments?.()
    if (inDetailModal && showCommentsPanel) {
      requestAnimationFrame(() => {
        scrollModalCommentsPane(commentsScrollRef.current)
      })
    }
  }

  const postEngagementRow = showInteractions ? (
    galleryV2 ? (
      <PostInteractionsEngagement
        post={post}
        user={currentUserId ? { id: currentUserId } : null}
        comments={comments}
        commentCount={comments.length}
        likeMeta={likeMeta ?? { count: 0, liked: false }}
        likeBusy={likeBusy}
        onToggleLike={() => onLike?.()}
        onOpenComments={() => openPostComments()}
        onSharePost={onSharePost}
        vaultContentRef={postVaultRef}
        stopPropagation
        surface="profile-v2"
      />
    ) : (
      <div
        className="flex w-full items-center gap-3 text-sm"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <EngagementCountButton
          variant="boxed"
          icon={<span>{likeMeta?.liked ? "❤️" : "🤍"}</span>}
          count={likeMeta?.count ?? 0}
          ariaLabel={likeMeta?.liked ? "Unlike" : "Like"}
          disabled={likeBusy}
          syncing={likeBusy}
          likedPop={!!likeMeta?.liked}
          onClick={(e) => {
            e.stopPropagation()
            onLike?.()
          }}
          className={
            likeMeta?.liked ? "text-red-400 hover:text-red-300" : undefined
          }
        />
        <EngagementCountButton
          variant="boxed"
          icon={<span>💬</span>}
          count={comments?.length ?? 0}
          ariaLabel="View comments"
          onClick={(e) => {
            e.stopPropagation()
            openPostComments()
          }}
        />
        {onSharePost ? (
          <EngagementShareButton
            ariaLabel="Share post"
            className={PROFILE_V2_ENGAGEMENT_SHARE_BUTTON_CLASS}
            onClick={(e) => {
              e.stopPropagation()
              onSharePost(post)
            }}
          />
        ) : null}
        <VaultEngagementTrailing contentRef={postVaultRef} />
      </div>
    )
  ) : null

  const postEngagementUnderMedia =
    postEngagementRow != null ? (
      <div className={`${DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS} md:px-3`}>
        {postEngagementRow}
      </div>
    ) : null

  const postContentBlock = (
    <div className="tt-profile-post-body shrink-0 space-y-2 px-3 py-2.5 md:space-y-3 md:p-4">
      {post.content ? (
        <div className="tt-profile-post-caption-slot">
          <div className="tt-profile-post-caption-full">
            <ExpandableText
              className="min-w-0 text-sm leading-snug text-white md:leading-relaxed"
              textClassName="break-words text-white"
              collapsedLines={3}
              stopPropagation
            >
              {post.content}
            </ExpandableText>
          </div>
          <p className="tt-profile-post-caption-browse text-sm leading-snug text-white">
            {post.content}
          </p>
        </div>
      ) : null}
      {!galleryV2 && showInteractions && !hasPostMedia ? (
        <div className="border-t border-white/10 pt-2 md:pt-3">
          {postEngagementRow}
          {!inDetailModal ? commentsPanel : null}
        </div>
      ) : !galleryV2 && showInteractions && !inDetailModal ? (
        <div className="border-t border-white/10 pt-2 md:pt-3">
          {commentsPanel}
        </div>
      ) : null}
    </div>
  )

  const postCollapsibleContent = (
    <div className="shrink-0 space-y-2 px-3 py-2 md:space-y-2 md:px-4 md:pb-3 md:pt-2">
      {post.content ? (
        <ExpandableText
          className="min-w-0 text-sm leading-snug text-white md:leading-relaxed"
          textClassName="break-words text-white"
          collapsedLines={3}
          stopPropagation
        >
          {post.content}
        </ExpandableText>
      ) : null}
    </div>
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
      onConfirm={async () => {
        if (!pendingDelete || !onDeleteComment) return
        devLog("[comment-delete] confirm", {
          commentId: String(pendingDelete.id),
          postId: pendingDelete.post_id ?? post.id,
        })
        setDeleteBusy(true)
        try {
          const ok = await onDeleteComment({
            ...pendingDelete,
            post_id: pendingDelete.post_id ?? post.id,
          })
          devLog("[comment-delete] handler finished", {
            commentId: String(pendingDelete.id),
            ok,
          })
          if (ok) setPendingDelete(null)
        } finally {
          setDeleteBusy(false)
        }
      }}
    />
  ) : null

  if (inDetailModal) {
    const postCommentsPanel = showCommentsPanel ? (
      <div
        id={`profile-post-comments-${post.id}`}
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        <div
          ref={commentsScrollRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3"
        >
          {commentsList}
        </div>
        <div className="shrink-0 px-4 pb-4 pt-3">{commentsComposer}</div>
      </div>
    ) : null

    const desktopMediaColumn =
      isRoomSharePost(post) ? (
        <FeedRoomShareCard
          post={post}
          viewerUserId={currentUserId ?? null}
          className="w-full max-w-md"
        />
      ) : imgSrc ? (
        postImageBlock
      ) : null

    const mobileMediaBlock =
      isRoomSharePost(post) ? (
        <FeedRoomShareCard
          post={post}
          viewerUserId={currentUserId ?? null}
          className="mx-4 my-3"
        />
      ) : (
        postImageBlock ?? undefined
      )

    const showEngagementInPanel = detailModalEngagementInPanel(
      hasPostMedia,
      commentsFocused,
      isMobile
    )
    const metaOnLeft = detailModalMetaInLeftColumn(hasPostMedia, isMobile)

    return (
      <>
        <article className={cardShellClass}>
          {desktopMediaColumn ? (
            <div className="tt-social-detail-modal-left hidden md:min-h-0 md:flex-1 md:flex-col md:overflow-y-auto md:border-r md:border-[color:var(--tt-border)] md:flex">
              <div className={DETAIL_MODAL_MEDIA_COLUMN_STACK_CLASS}>
                {desktopMediaColumn}
                {metaOnLeft ? (
                  <div className={DETAIL_MODAL_MEDIA_DETAILS_CLASS}>
                    {postCollapsibleContent}
                  </div>
                ) : null}
                {!showEngagementInPanel ? postEngagementUnderMedia : null}
              </div>
            </div>
          ) : null}

          <div className="tt-social-detail-modal-panel flex min-h-0 flex-1 flex-col overflow-hidden md:w-[min(100%,26rem)] md:shrink-0 lg:w-[28rem]">
            <MobileCommentFocusLayout
              commentsFocused={commentsFocused}
              header={postAuthorHeader}
              compactHeader={
                <CommentFocusCompactStrip
                  userId={String(profile.id ?? "")}
                  username={profile.username}
                  avatarUrl={profile.avatar_url}
                  meta={
                    <FeedPostMetaRow label="Post" createdAt={post.created_at} />
                  }
                  onExpand={() => setCommentsFocused(false)}
                />
              }
              mobileMedia={
                hasPostMedia ? (
                  <div className="flex flex-col">
                    {mobileMediaBlock}
                    {!showEngagementInPanel ? postEngagementUnderMedia : null}
                  </div>
                ) : undefined
              }
              engagement={showEngagementInPanel ? postEngagementRow : undefined}
              engagementClassName={`${DETAIL_MODAL_PANEL_ENGAGEMENT_CLASS} md:px-4`}
              collapsibleContent={metaOnLeft ? undefined : postCollapsibleContent}
              comments={postCommentsPanel}
            />
          </div>
        </article>
        {deleteModal}
      </>
    )
  }

  return (
    <>
      <article
      className={cardShellClass}
      role={onOpenDetail && !disableOpen ? "button" : undefined}
      tabIndex={onOpenDetail && !disableOpen ? 0 : undefined}
      onClick={() => {
        if (onOpenDetail && !disableOpen) onOpenDetail()
      }}
      onKeyDown={(e) => {
        if (!onOpenDetail || disableOpen) return
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpenDetail()
        }
      }}
    >
      {postAuthorHeader}

      {isRoomSharePost(post) ? (
        <div className="p-3 md:p-4" onClick={(e) => e.stopPropagation()}>
          <FeedRoomShareCard
            post={post}
            viewerUserId={currentUserId ?? null}
          />
        </div>
      ) : imgSrc ? (
        <ContentMediaPreview
          src={imgSrc}
          preset="feed-thumb"
          imageCrop={post.image_crop}
          onClick={onImageClick}
          className="tt-profile-post-media"
        />
      ) : post.content && galleryV2 ? (
        <div className="tt-profile-v2-post-text-body">
          <ExpandableText
            className="min-w-0 text-sm leading-snug"
            textClassName="break-words text-[color:var(--tt-text)]"
            collapsedLines={4}
            stopPropagation
          >
            {post.content}
          </ExpandableText>
        </div>
      ) : post.content ? (
        <div className="tt-profile-post-text-frame">
          <p className="line-clamp-6 text-sm leading-snug text-white">
            {post.content}
          </p>
        </div>
      ) : null}

      {hasPostMedia && showInteractions && !galleryV2
        ? postEngagementUnderMedia
        : null}

      {galleryV2 ? (
        <>
          {hasPostMedia && post.content ? (
            <div className="tt-profile-v2-post-caption">
              <ExpandableText
                className="min-w-0 text-sm leading-snug"
                textClassName="break-words text-[color:var(--tt-text)]"
                collapsedLines={4}
                stopPropagation
              >
                {post.content}
              </ExpandableText>
            </div>
          ) : null}
          {showInteractions ? (
            <div
              className="tt-profile-v2-post-engagement"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              {postEngagementRow}
            </div>
          ) : null}
        </>
      ) : (
        postContentBlock
      )}
    </article>
      {deleteModal}
    </>
  )
}