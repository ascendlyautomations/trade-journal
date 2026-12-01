"use client"

import Link from "next/link"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import type { LeaderboardBootstrapCategory } from "@/lib/leaderboardBootstrap"
import { pnlTextClassName } from "@/lib/formatDisplay"
import type { LeaderboardTableRow } from "@/lib/leaderboardPresentation"
import { profilePath } from "@/lib/profileRoutes"

type LeaderboardProfile = {
  id: string
  username: string | null
  name: string | null
  avatar_url: string | null
}

type LeaderboardV2PodiumProps = {
  podiumRows: LeaderboardTableRow[]
  profilesById: Record<string, LeaderboardProfile | undefined>
  currentUserId: string | null
  category: LeaderboardBootstrapCategory
}

function displayName(
  profile: LeaderboardProfile | undefined,
  userId: string
): string {
  return (
    profile?.name?.trim() ||
    profile?.username?.trim() ||
    `${userId.slice(0, 8)}…`
  )
}

function rankBadgeClass(rank: number): string {
  if (rank === 1) return "tt-leaderboard-v2-rank-badge--gold"
  if (rank === 2) return "tt-leaderboard-v2-rank-badge--silver"
  if (rank === 3) return "tt-leaderboard-v2-rank-badge--bronze"
  return ""
}

function metricClass(category: LeaderboardBootstrapCategory, row: LeaderboardTableRow) {
  if (category === "pnl" && row.pnlForColor != null) {
    return pnlTextClassName(row.pnlForColor)
  }
  return "text-[color:var(--tt-text)]"
}

function PodiumSlot({
  row,
  profile,
  currentUserId,
  widthClass,
  minHeightClass,
  category,
  emphasized = false,
}: {
  row?: LeaderboardTableRow
  profile?: LeaderboardProfile
  currentUserId: string | null
  widthClass: string
  minHeightClass: string
  category: LeaderboardBootstrapCategory
  emphasized?: boolean
}) {
  if (!row) {
    return <div className={`min-w-0 ${widthClass} ${minHeightClass}`} aria-hidden />
  }

  const username = profile?.username?.trim()

  return (
    <Link
      href={profilePath({ id: row.userId, username: profile?.username })}
      className={`tt-leaderboard-v2-podium-slot ${emphasized ? "tt-leaderboard-v2-podium-slot--first" : ""} ${widthClass} ${minHeightClass}`}
    >
      <div className="relative">
        <ProfileAvatarImg
          src={profile?.avatar_url ?? null}
          className={
            emphasized
              ? "h-[4.25rem] w-[4.25rem] border border-[color:var(--tt-border)]"
              : "h-[3.25rem] w-[3.25rem] border border-[color:var(--tt-border)]"
          }
        />
        <span
          className={`absolute -right-1 -top-1 rounded-full px-1.5 py-0.5 text-[11px] font-bold ${rankBadgeClass(row.rank)}`}
        >
          {row.rank}
        </span>
      </div>
      <p
        className={`mt-2 w-full truncate text-center font-semibold ${
          emphasized ? "text-[0.8125rem]" : "text-[0.6875rem]"
        }`}
      >
        {displayName(profile, row.userId)}
        {row.userId === currentUserId ? (
          <span className="ml-1 text-[0.625rem] font-medium text-[color:var(--tt-accent)]">
            (You)
          </span>
        ) : null}
      </p>
      {username ? (
        <p className="w-full truncate text-center text-[0.625rem] text-[color:var(--tt-text-muted)]">
          @{username}
        </p>
      ) : null}
      <p
        className={`mt-0.5 font-bold tabular-nums ${emphasized ? "text-[0.8125rem]" : "text-[0.75rem]"} ${metricClass(category, row)}`}
      >
        {row.primaryMetric}
      </p>
      <p className="mt-0.5 truncate text-center text-[0.625rem] text-[color:var(--tt-text-muted)]">
        {row.secondaryMetric}
      </p>
    </Link>
  )
}

export default function LeaderboardV2Podium({
  podiumRows,
  profilesById,
  currentUserId,
  category,
}: LeaderboardV2PodiumProps) {
  if (podiumRows.length === 0) return null

  const slot = (rank: number) => podiumRows.find((row) => row.rank === rank)

  return (
    <div className="tt-leaderboard-v2-podium" aria-label="Top three traders">
      <PodiumSlot
        row={slot(2)}
        profile={slot(2) ? profilesById[slot(2)!.userId] : undefined}
        currentUserId={currentUserId}
        widthClass="w-[29%] max-w-[11rem] shrink-0"
        minHeightClass="min-h-[8.25rem]"
        category={category}
      />
      <PodiumSlot
        row={slot(1)}
        profile={slot(1) ? profilesById[slot(1)!.userId] : undefined}
        currentUserId={currentUserId}
        widthClass="w-[42%] max-w-[15rem] shrink-0"
        minHeightClass="min-h-[10.5rem]"
        category={category}
        emphasized
      />
      <PodiumSlot
        row={slot(3)}
        profile={slot(3) ? profilesById[slot(3)!.userId] : undefined}
        currentUserId={currentUserId}
        widthClass="w-[29%] max-w-[11rem] shrink-0"
        minHeightClass="min-h-[8.25rem]"
        category={category}
      />
    </div>
  )
}