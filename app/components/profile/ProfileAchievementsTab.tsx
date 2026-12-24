"use client"

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react"
import AchievementCard from "@/app/components/AchievementCard"
import ProfileAchievementSocialCard from "@/app/components/ProfileAchievementSocialCard"
import type { FeedLikeMeta } from "@/app/components/feed/FeedPostCard"
import type { Achievement } from "@/lib/achievements"
import { isAchievementShowcasePinned } from "@/lib/profilePinnedContent"
import Link from "next/link"
import EmptyState from "@/app/components/ui/EmptyState"
import ProfilePrivateTabMessage from "./ProfilePrivateTabMessage"
import { CREATE_ROUTE } from "@/lib/createRoutes"
import { PROFILE_V2_TAB_EMPTY_STATE_CLASS } from "@/lib/profileV2TabEmptyState"
import { SOCIAL_EMPTY_STATE_CTA_CLASS } from "@/lib/socialEmptyStateCta"

type SocialCardComments = ComponentProps<
  typeof ProfileAchievementSocialCard
>["comments"]

const EMPTY_LIKE_META = { count: 0, liked: false } as const

type ProfileAchievementsTabProps = {
  canView: boolean
  ready: boolean
  achievements: Achievement[]
  profileUserId: string
  currentUserId: string | null
  achievementPostIds: Record<string, string>
  likesByPost: Record<string, FeedLikeMeta>
  likeBusyByPost: Record<string, boolean>
  commentsByPost: Record<string, SocialCardComments>
  pinnedPositions: ReadonlyMap<string, number>
  isOwnProfile: boolean
  pinBusyAchievementId: string | null
  onOpenDetail: (achievement: Achievement) => void
  onLike: (postId: string) => void
  onOpenPost: (
    achievement: Achievement,
    postId: string,
    focusComments: boolean
  ) => void
  onShare: (achievement: Achievement, postId: string) => void
  onToggleShowcasePin?: (achievement: Achievement) => void
  hasMore?: boolean
  onLoadMore?: () => void
}

function getAppScrollRoot(): Element | null {
  if (typeof document === "undefined") return null
  const el = document.querySelector("[data-tt-app-scroll]")
  return el instanceof HTMLElement ? el : null
}

export default function ProfileAchievementsTab({
  canView,
  ready,
  achievements,
  profileUserId,
  currentUserId,
  achievementPostIds,
  likesByPost,
  likeBusyByPost,
  commentsByPost,
  pinnedPositions,
  isOwnProfile,
  pinBusyAchievementId,
  onOpenDetail,
  onLike,
  onOpenPost,
  onShare,
  onToggleShowcasePin,
  hasMore = false,
  onLoadMore,
}: ProfileAchievementsTabProps) {
  const [isMobile, setIsMobile] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const hasMoreRef = useRef(hasMore)
  hasMoreRef.current = hasMore

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)")
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    if (!isMobile || !canView || !hasMore || !onLoadMore) return
    const sentinel = sentinelRef.current
    if (!sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        if (!hasMoreRef.current) return
        onLoadMore()
      },
      { root: getAppScrollRoot(), rootMargin: "0px", threshold: 0 }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [canView, hasMore, isMobile, onLoadMore, achievements.length])
  const renderAchievement = (achievement: Achievement) => {
    const achievementId = String(achievement.id)
    const postId = achievementPostIds[achievementId]
    const showPinBadge =
      isAchievementShowcasePinned(achievementId, pinnedPositions) ||
      achievement.is_featured

    const ownerMenu =
      isOwnProfile && onToggleShowcasePin ? (
        <div
          className="tt-profile-v2-achievement-actions"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            disabled={pinBusyAchievementId === achievementId}
            className="tt-profile-v2-achievement-menu-btn"
            onClick={() => onToggleShowcasePin(achievement)}
          >
            {isAchievementShowcasePinned(achievementId, pinnedPositions)
              ? "Unpin"
              : "Pin"}
          </button>
        </div>
      ) : null

    if (!postId) {
      return (
        <ProfileV2AchievementTile
          key={achievementId}
          achievement={achievement}
          showPinBadge={showPinBadge}
          onOpenDetail={onOpenDetail}
          ownerMenu={ownerMenu}
        />
      )
    }

    return (
      <ProfileAchievementSocialCard
        key={achievementId}
        achievement={achievement}
        achievementPostId={postId}
        profileUserId={profileUserId}
        profileV2
        showPinBadge={showPinBadge}
        currentUser={currentUserId ? { id: currentUserId } : null}
        likeMeta={likesByPost[postId] || EMPTY_LIKE_META}
        likeBusy={!!likeBusyByPost[postId]}
        comments={commentsByPost[postId] || []}
        onLike={() => onLike(postId)}
        onSelectPost={() => onOpenPost(achievement, postId, false)}
        onOpenComments={() => onOpenPost(achievement, postId, true)}
        onSharePost={
          currentUserId ? () => onShare(achievement, postId) : undefined
        }
        ownerMenu={ownerMenu}
      />
    )
  }

  return (
    <div className="tt-profile-v2-achievements-tab w-full min-w-0">
      {!canView ? (
        <ProfilePrivateTabMessage />
      ) : !ready ? (
        <div className="tt-profile-v2-achievements-gallery">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="tt-profile-v2-achievement-skeleton" />
          ))}
        </div>
      ) : achievements.length === 0 ? (
        isOwnProfile ? (
          <EmptyState
            title="No Achievements Yet"
            description="Track payouts, passed evals, and milestone moments you want to remember."
            action={
              <Link
                href={CREATE_ROUTE.achievement}
                className={SOCIAL_EMPTY_STATE_CTA_CLASS}
              >
                Create Achievement
              </Link>
            }
            className={PROFILE_V2_TAB_EMPTY_STATE_CLASS}
          />
        ) : (
          <p className="tt-profile-v2-tab-empty">No public achievements yet.</p>
        )
      ) : (
        <div className="tt-profile-v2-achievements-gallery">
          {achievements.map((achievement) => renderAchievement(achievement))}
        </div>
      )}

      {isMobile && hasMore && canView ? (
        <div ref={sentinelRef} className="h-1 w-full shrink-0" aria-hidden />
      ) : null}

      {!isMobile && hasMore && canView && onLoadMore ? (
        <button
          type="button"
          onClick={onLoadMore}
          className="tt-profile-v2-load-more"
        >
          Load More
        </button>
      ) : null}
    </div>
  )
}

function ProfileV2AchievementTile({
  achievement,
  showPinBadge,
  onOpenDetail,
  ownerMenu,
}: {
  achievement: Achievement
  showPinBadge: boolean
  onOpenDetail: (achievement: Achievement) => void
  ownerMenu: ReactNode
}) {
  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpenDetail(achievement)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpenDetail(achievement)
        }
      }}
      className="tt-profile-v2-achievement-tile cursor-pointer"
    >
      <div className="tt-profile-v2-achievement-tile-inner">
        <AchievementCard
          achievement={achievement}
          profileV2
          showPinBadge={showPinBadge}
          showVisibility={false}
          onOpenDetail={onOpenDetail}
        />
        {ownerMenu}
      </div>
    </article>
  )
}