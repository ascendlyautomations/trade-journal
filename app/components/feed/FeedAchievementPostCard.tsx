"use client"

import { memo, useCallback, useMemo } from "react"
import AchievementCard from "@/app/components/AchievementCard"
import { achievementFromPost } from "@/lib/achievementPostEngagement"
import FeedPostActions from "./FeedPostActions"
import FeedPostHeader from "./FeedPostHeader"
import FeedPostModerationMenu from "./FeedPostModerationMenu"
import type { FeedLikeMeta } from "./FeedPostCard"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import { MOBILE_WEB_FEED_CARD_FLUSH } from "@/lib/mobileWebPageSurface"

type FeedAchievementPostCardProps = {
  post: any
  user: any
  likeMeta?: FeedLikeMeta
  likeBusy?: boolean
  commentCount?: number
  comments?: any[]
  mediaPriority?: boolean
  commentSubmitting?: boolean
  onSelectPost: (post: any) => void
  onOpenComments: (post: any) => void
  onToggleLike: (post: any) => void
  onSharePost: (post: any) => void
}

function FeedAchievementPostCard({
  post,
  user,
  likeMeta = { count: 0, liked: false },
  likeBusy = false,
  commentCount,
  comments = EMPTY_COMMENTS,
  mediaPriority = false,
  onSelectPost,
  onOpenComments,
  onToggleLike,
  onSharePost,
}: FeedAchievementPostCardProps) {
  const isNativeIos = useIsNativeIos()
  const phoneWeb = !isNativeIos
  const useFeedV2 = !isNativeIos
  const achievement = useMemo(() => achievementFromPost(post), [post])
  const hasAchievementMedia = Boolean(
    achievement.image_url != null && String(achievement.image_url).trim() !== ""
  )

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

  const avatarUrl = useMemo(() => {
    const raw = post.profiles?.avatar_url
    if (raw == null) return null
    const trimmed = String(raw).trim()
    return trimmed !== "" ? trimmed : null
  }, [post.profiles?.avatar_url])

  const profileUsername = post.profiles?.username || "User"

  const articleClass = useFeedV2
    ? `tt-feed-v2-social-card tt-feed-v2-social-card--achievement${
        !hasAchievementMedia ? " tt-feed-v2-social-card--no-media" : ""
      }${phoneWeb ? " max-lg:rounded-none max-lg:border-x-0" : ""} cursor-pointer`
    : `cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-white/5 shadow-lg shadow-black/20 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.07] hover:shadow-xl${
        phoneWeb ? ` ${MOBILE_WEB_FEED_CARD_FLUSH}` : ""
      }`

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
        metaLabel="Achievement"
        metaLabelClassName="font-medium text-amber-400/90"
        postedAt={post.created_at}
        tradeV2={useFeedV2}
        feedV2Kind="achievement"
        trailing={
          <FeedPostModerationMenu post={post} viewerUserId={user?.id} />
        }
      />

      {useFeedV2 ? (
        <AchievementCard
          achievement={achievement}
          showVisibility={false}
          mediaPriority={mediaPriority}
          mediaContext="feed"
          feedV2
        />
      ) : (
        <div className={`px-4 pt-3 pb-0${phoneWeb ? " max-lg:px-3" : ""}`}>
          <AchievementCard
            achievement={achievement}
            showVisibility={false}
            mediaPriority={mediaPriority}
            mediaContext="feed"
          />
        </div>
      )}

      <FeedPostActions
        post={post}
        user={user}
        commentCount={commentCount ?? comments.length}
        likeMeta={likeMeta}
        likeBusy={likeBusy}
        onToggleLike={onToggleLike}
        onOpenComments={handleOpenComments}
        onSharePost={onSharePost}
        tradeV2={useFeedV2}
      />
    </article>
  )
}

export default memo(FeedAchievementPostCard)

const EMPTY_COMMENTS: any[] = []