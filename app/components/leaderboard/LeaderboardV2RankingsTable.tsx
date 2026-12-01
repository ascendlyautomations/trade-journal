"use client"

import Link from "next/link"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import type { LeaderboardBootstrapCategory } from "@/lib/leaderboardBootstrap"
import { leaderboardCategoryLabel } from "@/lib/leaderboardPresentation"
import type { LeaderboardTableRow } from "@/lib/leaderboardPresentation"
import { pnlTextClassName } from "@/lib/formatDisplay"
import { profilePath } from "@/lib/profileRoutes"

type LeaderboardProfile = {
  id: string
  username: string | null
  name: string | null
  avatar_url: string | null
}

type LeaderboardV2RankingsTableProps = {
  rows: LeaderboardTableRow[]
  profilesById: Record<string, LeaderboardProfile | undefined>
  currentUserId: string | null
  category: LeaderboardBootstrapCategory
}

function traderLabel(
  profile: LeaderboardProfile | undefined,
  userId: string
): { displayName: string; username: string | null } {
  const displayName =
    profile?.name?.trim() ||
    profile?.username?.trim() ||
    (userId.length <= 12 ? userId : `${userId.slice(0, 8)}…`)
  const username = profile?.username?.trim() || null
  return { displayName, username }
}

export default function LeaderboardV2RankingsTable({
  rows,
  profilesById,
  currentUserId,
  category,
}: LeaderboardV2RankingsTableProps) {
  const categoryLabel = leaderboardCategoryLabel(category)

  return (
    <table className="tt-leaderboard-v2-table">
      <thead>
        <tr>
          <th scope="col">Rank</th>
          <th scope="col">Trader</th>
          <th scope="col" className="tt-num">
            {categoryLabel}
          </th>
          <th scope="col" className="tt-num">
            Details
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const profile = profilesById[row.userId]
          const { displayName, username } = traderLabel(profile, row.userId)
          const isYou = row.userId === currentUserId
          return (
            <tr key={`${row.rank}-${row.userId}`} data-you={isYou ? "true" : "false"}>
              <td className="font-semibold tabular-nums text-[color:var(--tt-text)]">
                #{row.rank}
              </td>
              <td className="max-w-[14rem]">
                <Link
                  href={profilePath({ id: row.userId, username: profile?.username })}
                  className="tt-leaderboard-v2-trader-link"
                >
                  <ProfileAvatarImg
                    src={profile?.avatar_url ?? null}
                    className="h-9 w-9 shrink-0 border border-[color:var(--tt-border)]"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[color:var(--tt-text)]">
                      {displayName}
                      {isYou ? (
                        <span className="ml-1 text-[0.6875rem] font-medium text-[color:var(--tt-accent)]">
                          (You)
                        </span>
                      ) : null}
                    </p>
                    {username ? (
                      <p className="truncate text-[0.6875rem] text-[color:var(--tt-text-muted)]">
                        @{username}
                      </p>
                    ) : null}
                  </div>
                </Link>
              </td>
              <td
                className={`tt-num font-semibold ${
                  category === "pnl" && row.pnlForColor != null
                    ? pnlTextClassName(row.pnlForColor)
                    : "text-[color:var(--tt-text)]"
                }`}
              >
                {row.primaryMetric}
              </td>
              <td className="tt-num text-[color:var(--tt-text-secondary)]">
                {row.secondaryMetric}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}