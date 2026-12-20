"use client"

import Link from "next/link"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import EmptyState from "@/app/components/ui/EmptyState"
import type { ExploreWeeklyTopPerformer } from "@/lib/exploreWeeklyTopPerformers"
import { profilePath } from "@/lib/profileRoutes"
import {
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
  hasLeaderboardPeriod?: boolean
  showSectionHeader?: boolean
  presentation?: "default" | "home"
  loading: boolean
  error: string | null
  onRetry: () => void
}

export default function ExploreTopPerformersSection({
  performers,
  periodTitle = "Top Traders This Week",
  periodSubtitle = "Public trades · all accounts",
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
        <div className="tt-explore-v2-top-traders-grid">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="tt-explore-v2-discovery-card h-[11.5rem] animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          title="Couldn't load top traders"
          description={error}
          className="py-6"
          action={
            <button type="button" onClick={onRetry} className="tt-explore-v2-primary-btn">
              Retry
            </button>
          }
        />
      ) : performers.length === 0 ? (
        <EmptyState
          title="No leaders for this period yet"
          description={
            hasLeaderboardPeriod
              ? "Rankings appear when traders log qualifying public trades."
              : "Check back after more community activity this week."
          }
          className="py-6"
        />
      ) : (
        <div className={isHome ? "tt-home-leaderboard-grid" : "tt-explore-v2-top-traders-grid"}>
          {performers.map((performer, index) => {
            const displayName =
              performer.name?.trim() || performer.username?.trim() || "Trader"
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
                    : "tt-explore-v2-top-trader-card group"
                }
              >
                {isHome ? (
                  <span className="tt-home-leaderboard-rank" aria-hidden>
                    #{index + 1}
                  </span>
                ) : (
                  <span className="tt-explore-v2-top-trader-category">
                    {CATEGORY_TITLE[performer.category]}
                  </span>
                )}
                <div className="flex flex-1 flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <ProfileAvatarImg
                      src={performer.avatar_url}
                      className={
                        isHome
                          ? "tt-home-leaderboard-avatar"
                          : "tt-explore-v2-top-trader-avatar"
                      }
                      displaySizePx={isHome ? undefined : 56}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-semibold text-[color:var(--tt-text)] group-hover:text-[color:var(--tt-accent)]">
                        {displayName}
                      </p>
                      {performer.username ? (
                        <p className="truncate text-sm text-[color:var(--tt-text-secondary)]">
                          @{performer.username}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-auto border-t border-[color:var(--tt-border-subtle)] pt-3">
                    {isHome ? (
                      <p className="tt-home-leaderboard-category">{CATEGORY_TITLE[performer.category]}</p>
                    ) : (
                      <p className="text-xs font-medium text-[color:var(--tt-text-muted)]">
                        {performer.metricLabel}
                      </p>
                    )}
                    <p
                      className={`mt-0.5 text-xl font-semibold tabular-nums ${
                        performer.category === "pnl"
                          ? "tt-explore-v2-metric-positive"
                          : "text-[color:var(--tt-text)]"
                      }`}
                    >
                      {performer.metricDisplay}
                    </p>
                  </div>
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
    <section
      className={`${EXPLORE_V2_PANEL_CLASS} w-full min-w-0`}
      aria-labelledby="explore-weekly-top-heading"
      id="explore-panel-discover-top"
    >
      <div className="tt-explore-v2-section-head mb-3 flex flex-wrap items-start justify-between gap-3">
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