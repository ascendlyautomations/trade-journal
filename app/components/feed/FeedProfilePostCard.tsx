"use client"

import { memo, useCallback, useMemo } from "react"
import { isRoomSharePost } from "@/lib/roomSharePost"
import FeedPostActions from "./FeedPostActions"
import FeedPostHeader from "./FeedPostHeader"
import FeedPostModerationMenu from "./FeedPostModerationMenu"
import FeedPostScreenshot from "./FeedPostScreenshot"
import FeedProfilePostMedia from "./FeedProfilePostMedia"
import FeedRoomShareCard from "./FeedRoomShareCard"
import type { FeedLikeMeta } from "./FeedPostCard"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import { MOBILE_WEB_FEED_CARD_FLUSH } from "@/lib/mobileWebPageSurface"
import ExpandableText from "@/app/components/ui/ExpandableText"
import {
  feedProfilePostCaption,
  feedProfilePostHasVisualBody,
  feedProfilePostImageSrc,
} from "@/lib/feedSocialCardPresentation"

type FeedProfilePostCardProps = {
  post: any
  user: any
  likeMeta?: FeedLikeMeta
  likeBusy?: boolean
  commentCount?: number
  comments?: any[]
  mediaPriority?: boolean
  commentSubmitting?: boolean
  /** Read-only compose preview — no navigation or engagement actions. */
  preview?: boolean
  onSelectPost?: (post: any) => void
  onOpenComments?: (post: any) => void
  onToggleLike?: (post: any) => void
  onSharePost?: (post: any) => void
  /** Shared aspect-ratio frame (landing / marketing previews). */
  screenshotFixedFrameClassName?: string
}

const noop = () => {}

function FeedProfilePostCard({
  post,
  user,
  likeMeta = { count: 0, liked: false },
  likeBusy = false,
  commentCount = 0,
  comments = EMPTY_COMMENTS,
  mediaPriority = false,
  preview = false,
  onSelectPost,
  onOpenComments,
  onToggleLike,
  onSharePost,
  screenshotFixedFrameClassName,
}: FeedProfilePostCardProps) {
  const isNativeIos = useIsNativeIos()
  const phoneWeb = !isNativeIos
  const useFeedV2 = !isNativeIos

  const handleOpenComments = useCallback(() => {
    onOpenComments?.(post)
  }, [onOpenComments, post])

  const handleArticleClick = useCallback(() => {
    onSelectPost?.(post)
  }, [onSelectPost, post])

  const handleArticleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        onSelectPost?.(post)
      }
    },
    [onSelectPost, post]
  )

  const imageSrc = useMemo(() => feedProfilePostImageSrc(post), [post])
  const hasVisualBody = useMemo(
    () => feedProfilePostHasVisualBody(post),
    [post]
  )
  const avatarUrl = useMemo(() => {
    const raw = post.profiles?.avatar_url
    if (raw == null) return null
    const trimmed = String(raw).trim()
    return trimmed !== "" ? trimmed : null
  }, [post.profiles?.avatar_url])
  const profileUsername = post.profiles?.username || "User"
  const content = useMemo(() => feedProfilePostCaption(post), [post])
  const roomShare = isRoomSharePost(post)

  const articleClass = useFeedV2
    ? `tt-feed-v2-social-card${
        !hasVisualBody ? " tt-feed-v2-social-card--no-media" : ""
      }${preview ? " tt-feed-v2-social-card--preview" : ""}${
        phoneWeb ? " max-md:rounded-none max-md:border-x-0" : ""
      }`
    : `${
        preview
          ? "overflow-hidden rounded-xl border border-white/10 bg-white/5 shadow-lg shadow-black/20"
          : "cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-white/5 shadow-lg shadow-black/20 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.07] hover:shadow-xl"
      }${phoneWeb ? ` ${MOBILE_WEB_FEED_CARD_FLUSH}` : ""}`

  const legacyMedia = !useFeedV2 && (
    <>
      {roomShare ? (
        <div className={`px-4 pt-3${phoneWeb ? " max-md:px-3" : ""}`}>
          <FeedRoomShareCard
            post={post}
            viewerUserId={user?.id ?? null}
            mediaPriority={mediaPriority}
          />
        </div>
      ) : (
        <FeedPostScreenshot
          imageSrc={imageSrc}
          imageCrop={post.image_crop}
          priority={mediaPriority}
          fixedFrameClassName={screenshotFixedFrameClassName}
        />
      )}
    </>
  )

  const v2Media = useFeedV2 && (
    <>
      {roomShare ? (
        <div
          className="tt-feed-v2-post-body tt-feed-v2-post-body--embed"
          onClick={(e) => e.stopPropagation()}
        >
          <FeedRoomShareCard
            post={post}
            viewerUserId={user?.id ?? null}
            mediaPriority={mediaPriority}
          />
        </div>
      ) : (
        <FeedProfilePostMedia
          imageSrc={imageSrc}
          imageCrop={post.image_crop}
          priority={mediaPriority}
          fixedFrameClassName={screenshotFixedFrameClassName}
        />
      )}
    </>
  )

  const captionBlock = content ? (
    useFeedV2 ? (
      <div className="tt-feed-v2-post-body">
        <ExpandableText
          collapsedLines={4}
          stopPropagation
          className="tt-feed-v2-post-caption"
          textClassName="tt-feed-v2-post-caption-text whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
          toggleClassName="tt-feed-v2-post-caption-toggle"
        >
          {content}
        </ExpandableText>
      </div>
    ) : (
      <div className={`px-4 pb-3${phoneWeb ? " max-md:px-3" : ""}`}>
        <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-relaxed text-white">
          {content}
        </p>
      </div>
    )
  ) : null

  return (
    <article
      role={preview ? "article" : "button"}
      tabIndex={preview ? undefined : 0}
      onClick={preview ? undefined : handleArticleClick}
      onKeyDown={preview ? undefined : handleArticleKeyDown}
      className={
        useFeedV2
          ? `${articleClass}${preview ? "" : " cursor-pointer"}`
          : articleClass
      }
    >
      <FeedPostHeader
        userId={post.user_id}
        avatarUrl={avatarUrl}
        username={profileUsername}
        metaLabel="Post"
        postedAt={post.created_at}
        preview={preview}
        tradeV2={useFeedV2}
        feedV2Kind="post"
        trailing={
          preview ? null : (
            <FeedPostModerationMenu post={post} viewerUserId={user?.id} />
          )
        }
      />

      {useFeedV2 ? v2Media : legacyMedia}

      {useFeedV2 ? captionBlock : null}

      <FeedPostActions
        post={post}
        user={user}
        commentCount={commentCount ?? comments.length}
        likeMeta={likeMeta}
        likeBusy={likeBusy}
        onToggleLike={preview ? noop : onToggleLike ?? noop}
        onOpenComments={preview ? noop : handleOpenComments}
        onSharePost={preview ? noop : onSharePost ?? noop}
        tradeV2={useFeedV2}
      />

      {useFeedV2 ? null : captionBlock}
    </article>
  )
}

export default memo(FeedProfilePostCard)

const EMPTY_COMMENTS: any[] = []