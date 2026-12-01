"use client"

import { memo, useCallback, useMemo } from "react"
import FeedReelCardActions from "./FeedReelCardActions"
import FeedReelCardMedia from "./FeedReelCardMedia"
import FeedPostHeader from "./FeedPostHeader"
import FeedPostModerationMenu from "./FeedPostModerationMenu"
import FeedReelOwnerMenu from "./FeedReelOwnerMenu"
import type { FeedLikeMeta } from "./FeedPostCard"
import ExpandableText from "@/app/components/ui/ExpandableText"
import {
  resolveReelCaption,
  isTradeAttachedReel,
  hasResolvableLinkedTrade,
} from "@/lib/reels"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import { MOBILE_WEB_FEED_CARD_FLUSH } from "@/lib/mobileWebPageSurface"
import { feedReelHasPoster } from "@/lib/feedReelCardPresentation"

type FeedReelCardProps = {
  post: any
  user: any
  likeMeta?: FeedLikeMeta
  likeBusy?: boolean
  commentCount?: number
  comments?: any[]
  mediaPriority?: boolean
  commentSubmitting?: boolean
  canManageReel?: boolean
  menuOpen?: boolean
  onMenuToggle?: (reelId: string) => void
  onEditReel?: (post: any) => void
  onDeleteReel?: (post: any) => void
  onReplaceReelVideo?: (post: any) => void
  onSelectPost: (post: any) => void
  onOpenComments: (post: any) => void
  onOpenLinkedTrade?: (post: any) => void
  onToggleLike: (post: any) => void
  onSharePost: (post: any) => void
}

function FeedReelCard({
  post,
  user,
  likeMeta = { count: 0, liked: false },
  likeBusy = false,
  commentCount,
  comments = EMPTY_COMMENTS,
  mediaPriority = false,
  canManageReel = false,
  menuOpen = false,
  onMenuToggle,
  onEditReel,
  onDeleteReel,
  onReplaceReelVideo,
  onSelectPost,
  onOpenComments,
  onOpenLinkedTrade,
  onToggleLike,
  onSharePost,
}: FeedReelCardProps) {
  const isNativeIos = useIsNativeIos()
  const phoneWeb = !isNativeIos
  const useFeedV2 = !isNativeIos

  const handleOpenComments = useCallback(() => {
    onOpenComments(post)
  }, [onOpenComments, post])

  const handleArticleClick = useCallback(() => {
    onSelectPost(post)
  }, [onSelectPost, post])

  const handleArticleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        onSelectPost(post)
      }
    },
    [onSelectPost, post]
  )

  const handleOpenLinkedTrade = useCallback(() => {
    onOpenLinkedTrade?.(post)
  }, [onOpenLinkedTrade, post])

  const handleMenuToggle = useCallback(() => {
    onMenuToggle?.(String(post.id))
  }, [onMenuToggle, post.id])

  const handleEdit = useCallback(() => {
    onEditReel?.(post)
  }, [onEditReel, post])

  const handleDelete = useCallback(() => {
    onDeleteReel?.(post)
  }, [onDeleteReel, post])

  const handleReplaceVideo = useCallback(() => {
    onReplaceReelVideo?.(post)
  }, [onReplaceReelVideo, post])

  const avatarUrl = useMemo(() => {
    const raw = post.profiles?.avatar_url
    if (raw == null) return null
    const trimmed = String(raw).trim()
    return trimmed !== "" ? trimmed : null
  }, [post.profiles?.avatar_url])

  const profileUsername = post.profiles?.username || "User"
  const caption = useMemo(() => resolveReelCaption(post), [post])
  const tradeAttached = isTradeAttachedReel(post)
  const showLinkedTrade = hasResolvableLinkedTrade(post, user?.id ?? null)
  const hasPoster = feedReelHasPoster(post)

  const articleClass = useFeedV2
    ? `tt-feed-v2-social-card tt-feed-v2-social-card--reel${
        !hasPoster ? " tt-feed-v2-social-card--no-media" : ""
      }${phoneWeb ? " max-md:rounded-none max-md:border-x-0" : ""} cursor-pointer`
    : `cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-white/5 shadow-lg shadow-black/20 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.07] hover:shadow-xl${
        phoneWeb ? ` ${MOBILE_WEB_FEED_CARD_FLUSH}` : ""
      }`

  const captionBlock =
    caption && useFeedV2 ? (
      <div className="tt-feed-v2-post-body">
        <ExpandableText
          collapsedLines={3}
          stopPropagation
          className="tt-feed-v2-post-caption"
          textClassName="tt-feed-v2-post-caption-text whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
          toggleClassName="tt-feed-v2-post-caption-toggle"
        >
          {caption}
        </ExpandableText>
      </div>
    ) : caption ? (
      <div className={`px-4 pb-2 pt-0${phoneWeb ? " max-md:px-3" : ""}`}>
        <p className="line-clamp-3 overflow-hidden break-words [overflow-wrap:anywhere] whitespace-pre-wrap text-sm text-gray-200">
          {caption}
        </p>
      </div>
    ) : null

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={handleArticleClick}
      onKeyDown={handleArticleKeyDown}
      className={articleClass}
    >
      <FeedPostHeader
        userId={post.user_id}
        avatarUrl={avatarUrl}
        username={profileUsername}
        metaLabel="Clip"
        metaLabelClassName="font-medium text-violet-400/90"
        postedAt={post.created_at}
        tradeV2={useFeedV2}
        feedV2Kind="clip"
        trailing={
          canManageReel ? (
            <FeedReelOwnerMenu
              menuOpen={menuOpen}
              onMenuToggle={handleMenuToggle}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onReplaceVideo={handleReplaceVideo}
              isTradeAttached={tradeAttached}
            />
          ) : (
            <FeedPostModerationMenu post={post} viewerUserId={user?.id} />
          )
        }
      />

      {useFeedV2 ? (
        <FeedReelCardMedia
          reel={post}
          priority={mediaPriority}
          feedV2
          onOpen={handleArticleClick}
        />
      ) : (
        <div className={`px-4 pt-3 pb-0${phoneWeb ? " max-md:px-3" : ""}`}>
          <FeedReelCardMedia
            reel={post}
            priority={mediaPriority}
            onOpen={handleArticleClick}
          />
          {!useFeedV2 && caption ? (
            <p className="mt-3 line-clamp-3 overflow-hidden break-words [overflow-wrap:anywhere] whitespace-pre-wrap text-sm text-gray-200">
              {caption}
            </p>
          ) : null}
        </div>
      )}

      <FeedReelCardActions
        post={post}
        user={user}
        commentCount={commentCount ?? comments.length}
        likeMeta={likeMeta}
        likeBusy={likeBusy}
        showLinkedTradeBadge={showLinkedTrade}
        onToggleLike={onToggleLike}
        onOpenComments={handleOpenComments}
        onSharePost={onSharePost}
        onOpenLinkedTrade={onOpenLinkedTrade ? handleOpenLinkedTrade : undefined}
        tradeV2={useFeedV2}
      />

      {useFeedV2 ? captionBlock : null}
    </article>
  )
}

export default memo(FeedReelCard)

const EMPTY_COMMENTS: any[] = []