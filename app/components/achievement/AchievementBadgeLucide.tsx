"use client"

import type { Achievement } from "@/lib/achievements"
import {
  ACHIEVEMENT_TYPE,
  canonicalAchievementType,
} from "@/lib/achievementTypes"
import {
  BadgeCheck,
  CircleDollarSign,
  Star,
  Trophy,
  type LucideIcon,
} from "lucide-react"

function resolveAchievementBadgeIcon(
  achievement: Achievement
): LucideIcon {
  const key = String(achievement.badge_key || "")
    .trim()
    .toLowerCase()
  const canonical = canonicalAchievementType(achievement.achievement_type)

  if (
    key.includes("payout") ||
    canonical === ACHIEVEMENT_TYPE.PROP_FIRM_PAYOUT ||
    canonical === ACHIEVEMENT_TYPE.LIVE_TRADING_PAYOUT
  ) {
    return CircleDollarSign
  }
  if (
    key.includes("eval") ||
    key.includes("pass") ||
    canonical === ACHIEVEMENT_TYPE.PASSED_EVAL
  ) {
    return BadgeCheck
  }
  if (key.includes("milestone") || canonical === ACHIEVEMENT_TYPE.MILESTONE) {
    return Trophy
  }
  return Star
}

type AchievementBadgeLucideProps = {
  achievement: Achievement
  className?: string
}

export default function AchievementBadgeLucide({
  achievement,
  className = "tt-profile-v2-achievement-badge-icon",
}: AchievementBadgeLucideProps) {
  const Icon = resolveAchievementBadgeIcon(achievement)
  return (
    <Icon
      className={className}
      strokeWidth={1.75}
      aria-hidden
    />
  )
}