"use client"

import Link from "next/link"
import { formatSignedPnlDisplay, pnlTextClassName } from "@/lib/formatDisplay"
import type { LeaderboardTableRow } from "@/lib/leaderboardPresentation"
import { profilePath } from "@/lib/profileRoutes"

type LegacyYourRank = {
  rank: number
  totalTraders: number
  percentileTopPct: string
  totalPnl: number
  tradeCount: number
}

type LeaderboardV2PersonalSummaryProps = {
  viewerRow: LeaderboardTableRow | null
  pinnedViewerRow: LeaderboardTableRow | null
  legacyYourRank: LegacyYourRank | null
  usesRpcRankings: boolean
  userId: string | null
  profileUsername?: string | null
}

export default function LeaderboardV2PersonalSummary({
  viewerRow,
  pinnedViewerRow,
  legacyYourRank,
  usesRpcRankings,
  userId,
  profileUsername,
}: LeaderboardV2PersonalSummaryProps) {
  if (usesRpcRankings) {
    const showInline =
      viewerRow &&
      viewerRow.rank <= 6 &&
      !pinnedViewerRow &&
      viewerRow.userId === userId
    if (!showInline && !pinnedViewerRow) return null

    if (pinnedViewerRow) {
      return (
        <Link
          href={profilePath({ id: userId ?? pinnedViewerRow.userId, username: profileUsername })}
          className="tt-leaderboard-v2-pinned-you"
        >
          <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)]">
            You
          </span>
          <span className="tt-v2-metric text-[1.125rem] font-semibold text-[color:var(--tt-text)]">
            #{pinnedViewerRow.rank}
          </span>
          <span className="ml-auto tt-v2-metric text-[1rem] font-semibold tabular-nums">
            {pinnedViewerRow.primaryMetric}
          </span>
        </Link>
      )
    }

    if (showInline && viewerRow) {
      return (
        <div className="tt-leaderboard-v2-pinned-you" data-preserve-color>
          <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)]">
            Your rank
          </span>
          <span className="tt-v2-metric text-[1.125rem] font-semibold text-[color:var(--tt-text)]">
            #{viewerRow.rank}
          </span>
          <span className="ml-auto tt-v2-metric text-[0.9375rem] font-semibold tabular-nums text-[color:var(--tt-text)]">
            {viewerRow.primaryMetric}
          </span>
        </div>
      )
    }

    return null
  }

  if (!legacyYourRank) return null

  return (
    <div className="tt-leaderboard-v2-pinned-you">
      <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)]">
        Your rank
      </span>
      <span className="tt-v2-metric text-[1.125rem] font-semibold text-[color:var(--tt-text)]">
        #{legacyYourRank.rank} of {legacyYourRank.totalTraders.toLocaleString()}
      </span>
      <span className="text-[0.8125rem] text-[color:var(--tt-text-tertiary)]">
        Top {legacyYourRank.percentileTopPct}%
      </span>
      <span
        className={`ml-auto tt-v2-metric text-[0.9375rem] font-semibold tabular-nums ${pnlTextClassName(legacyYourRank.totalPnl)}`}
      >
        {formatSignedPnlDisplay(legacyYourRank.totalPnl)}
      </span>
    </div>
  )
}