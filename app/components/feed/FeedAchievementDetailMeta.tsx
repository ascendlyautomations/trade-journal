"use client"

import type { Achievement } from "@/lib/achievements"
import { formatAchievementDate } from "@/lib/achievements"
import AchievementPublicContentStack from "@/app/components/achievement/AchievementPublicContentStack"
import { cn } from "@/app/components/ui/cn"

type FeedAchievementDetailMetaProps = {
  achievement: Achievement
  showPrivacy?: boolean
  className?: string
}

export default function FeedAchievementDetailMeta({
  achievement,
  showPrivacy = true,
  className,
}: FeedAchievementDetailMetaProps) {
  const unlockDate = formatAchievementDate(achievement.achieved_at)

  return (
    <div className={cn("space-y-1 text-sm", className)}>
      <AchievementPublicContentStack achievement={achievement} />
      <div className="space-y-0.5 pt-0.5 text-xs text-gray-400">
        <p>Unlocked {unlockDate}</p>
        {showPrivacy ? (
          <p>{achievement.is_public ? "Public" : "Private"}</p>
        ) : null}
      </div>
    </div>
  )
}