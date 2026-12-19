"use client"

import { memo, useCallback, useMemo, type ReactNode } from "react"
import AchievementCard from "@/app/components/AchievementCard"
import { PostInteractionsEngagement } from "@/app/components/PostInteractions"
import { profileEngagementVaultRef } from "@/lib/vault/refs"
import type { Achievement } from "@/lib/achievements"

type ProfileAchievementSocialCardProps = {
  achievement: Achievement
  achievementPostId: string
  profileUserId: string
  featured?: boolean
  showVisibility?: boolean
  profileV2?: boolean
  showPinBadge?: boolean
  currentUser: { id: string } | null
  likeMeta: { count: number; liked: boolean }
  likeBusy?: boolean
  comments: unknown[]
  onSelectPost: () => void
  onOpenComments: () => void
  onLike: () => void
  onSharePost?: () => void
  onImageClick?: (src: string, achievement: Achievement) => void
  ownerMenu?: ReactNode
}

function ProfileAchievementSocialCard({
  achievement,
  achievementPostId,
  profileUserId,
  featured = false,
  showVisibility = false,
  profileV2 = false,
  showPinBadge = false,
  currentUser,
  likeMeta,
  likeBusy = false,
  comments,
  onSelectPost,
  onOpenComments,
  onLike,
  onSharePost,
  onImageClick,
  ownerMenu,
}: ProfileAchievementSocialCardProps) {
  const postStub = useMemo(
    () => ({
      id: achievementPostId,
      feedKind: "achievement" as const,
      user_id: profileUserId,
      achievement_id: achievement.id,
      achievements: achievement,
    }),
    [achievement, achievementPostId, profileUserId]
  )

  const handleArticleClick = useCallback(() => {
    onSelectPost()
  }, [onSelectPost])

  const handleArticleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        onSelectPost()
      }
    },
    [onSelectPost]
  )

  const shellClass = profileV2
    ? "tt-profile-v2-achievement-tile cursor-pointer"
    : "cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-white/5 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.07]"

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={handleArticleClick}
      onKeyDown={handleArticleKeyDown}
      className={shellClass}
    >
      <div
        className={
          profileV2
            ? "tt-profile-v2-achievement-tile-inner"
            : undefined
        }
      >
        <AchievementCard
          achievement={achievement}
          featured={featured}
          showVisibility={showVisibility}
          profileV2={profileV2}
          showPinBadge={showPinBadge}
          onImageClick={onImageClick}
        />
        {ownerMenu}
      </div>
      <div
        className={
          profileV2
            ? "tt-profile-v2-achievement-engagement"
            : "border-t border-white/10 px-3 py-1"
        }
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <PostInteractionsEngagement
          post={postStub}
          user={currentUser}
          comments={comments}
          likeMeta={likeMeta}
          likeBusy={likeBusy}
          onToggleLike={() => onLike()}
          onOpenComments={() => onOpenComments()}
          onSharePost={onSharePost ? () => onSharePost() : undefined}
          vaultContentRef={profileEngagementVaultRef(
            { contentType: "achievement", contentID: String(achievement.id) },
            profileUserId,
            currentUser?.id
          )}
          stopPropagation
          surface={profileV2 ? "profile-v2" : "default"}
        />
      </div>
    </article>
  )
}

export default memo(ProfileAchievementSocialCard)