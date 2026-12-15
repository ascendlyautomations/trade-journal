"use client"

import Link from "next/link"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import EmptyState from "@/app/components/ui/EmptyState"
import type { ExploreWeeklyTopPerformer } from "@/lib/exploreWeeklyTopPerformers"
import { profilePath } from "@/lib/profileRoutes"
import {
  EXPLORE_V2_DISCOVERY_CARD_CLASS,
  EXPLORE_V2_PANEL_CLASS,
  EXPLORE_V2_SECTION_SUB_CLASS,
  EXPLORE_V2_SECTION_TITLE_CLASS,
} from "@/lib/exploreUi"

const CATEGORY_TITLE: Record<ExploreWeeklyTopPerformer["category"], string> = {
  pnl: "Top P&L",
  rr: "Top R:R",
  winRate: "Highest Win Rate",
}

type Props = {
  performers: ExploreWeeklyTopPerformer[]
  periodTitle?: string
  periodSubtitle?: string
  /** When false after load, show empty only if performers is also empty. */
  hasLeaderboardPeriod?: boolean
  showSectionHeader?: boolean
  /** Marketing homepage — larger cards with rank badges. */
  presentation?: "default" | "home"
  loading: boolean
  error: string | null
  onRetry: () => void
}

export default function ExploreTopPerformersSection({
  performers,
  periodTitle = "Top Performers This Week",
  periodSubtitle = "Calendar week rankings from public trades (all accounts)",
  hasLeaderboardPeriod = true,
  showSectionHeader = true,
  presentation = "default",
  loading,
  error,
  onRetry,
}: Props) {
  const isHome = presentation === "home"
  const body = (
    <>

      {loading ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className={`${EXPLORE_V2_DISCOVERY_CARD_CLASS} h-28 animate-pulse`}
            />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          title="Couldn't load top performers"
          description={error}
          className="py-6"
          action={
            <button
              type="button"
              onClick={onRetry}
              className="tt-explore-v2-primary-btn"
            >
              Retry
            </button>
          }
        />
      ) : performers.length === 0 ? (
        <EmptyState
          title="No weekly leaders yet"
          description={
            hasLeaderboardPeriod
              ? "No qualifying traders in this period."
              : "Top performers appear when traders log qualifying public trades."
          }
          className="py-6"
        />
      ) : (
        <div
          className={
            isHome
              ? "tt-home-leaderboard-grid"
              : "grid grid-cols-1 gap-2 sm:grid-cols-3"
          }
        >
          {performers.map((performer, index) => {
            const displayName =
              performer.name?.trim() ||
              performer.username?.trim() ||
              "Trader"
            const href = profilePath({
              id: performer.userId,
              username: performer.username,
            })

            return (
              <Link
                key={`${performer.category}-${performer.userId}`}
                href={href}
                className={
                  isHome
                    ? "tt-home-leaderboard-card group"
                    : `group flex h-full flex-col gap-3 p-3 ${EXPLORE_V2_DISCOVERY_CARD_CLASS}`
                }
              >
                {isHome ? (
                  <span className="tt-home-leaderboard-rank" aria-hidden>
                    #{index + 1}
                  </span>
                ) : null}
                <p
                  className={
                    isHome
                      ? "tt-home-leaderboard-category"
                      : "text-xs font-semibold uppercase tracking-wide text-blue-300"
                  }
                >
                  {CATEGORY_TITLE[performer.category]}
                </p>
                <div className="flex items-center gap-3">
                  <ProfileAvatarImg
                    src={performer.avatar_url}
                    className={
                      isHome
                        ? "tt-home-leaderboard-avatar"
                        : "h-11 w-11 shrink-0 border border-[color:var(--tt-border)]"
                    }
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[color:var(--tt-text)] group-hover:text-[color:var(--tt-accent)]">
                      {displayName}
                    </p>
                    {performer.username ? (
                      <p className="truncate text-xs text-gray-400">
                        @{performer.username}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="mt-auto border-t border-[color:var(--tt-border)] pt-2">
                  <p className="text-[11px] uppercase tracking-wide text-[color:var(--tt-text-muted)]">
                    {performer.metricLabel}
                  </p>
                  <p className="tt-explore-v2-metric-positive text-lg font-semibold">
                    {performer.metricDisplay}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </>
  )

  if (!showSectionHeader) {
    return body
  }

  return (
    <section className={EXPLORE_V2_PANEL_CLASS} aria-labelledby="explore-weekly-top-heading">
      <div className="tt-explore-v2-section-head mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="explore-weekly-top-heading" className={EXPLORE_V2_SECTION_TITLE_CLASS}>
            {periodTitle}
          </h2>
          <p className={EXPLORE_V2_SECTION_SUB_CLASS}>{periodSubtitle}</p>
        </div>
        <Link href="/leaderboard" className="tt-explore-v2-link-btn shrink-0">
          View Leaderboard
        </Link>
      </div>
      {body}
    </section>
  )
}
