"use client"

import StreakCard from "@/app/components/streaks/StreakCard"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { useUserStreaks } from "@/lib/useUserStreaks"
import type { StreakStats } from "@/lib/userStreaksLogic"
import { BookOpen, Megaphone, Trophy } from "lucide-react"

const EMPTY_JOURNAL: StreakStats = {
  current: 0,
  longest: 0,
  nextMilestone: 3,
  progressRatio: 0,
  unitLabel: "Days",
}

const EMPTY_POSTING: StreakStats = {
  current: 0,
  longest: 0,
  nextMilestone: 3,
  progressRatio: 0,
  unitLabel: "Days",
}

const EMPTY_WINNING: StreakStats = {
  current: 0,
  longest: 0,
  nextMilestone: 5,
  progressRatio: 0,
  unitLabel: "Wins",
}

function OverviewStat({
  label,
  value,
  unit,
}: {
  label: string
  value: number
  unit: string
}) {
  return (
    <div className="tt-streaks-v2-overview-item">
      <p className="tt-streaks-v2-overview-label">{label}</p>
      <p className="tt-streaks-v2-overview-value">{value}</p>
      <p className="tt-streaks-v2-overview-unit">{unit}</p>
    </div>
  )
}

export default function StreaksPageContent() {
  useScrollPageTopOnMount()
  const { user, profile, loading: profileLoading } = useUserProfile()
  const { snapshot, loading: streaksLoading } = useUserStreaks(user?.id, {
    onboardingCompleted: profile?.onboarding_completed,
  })

  const loading = profileLoading || streaksLoading
  const journal = snapshot?.journal ?? EMPTY_JOURNAL
  const posting = snapshot?.posting ?? EMPTY_POSTING
  const winning = snapshot?.winning ?? EMPTY_WINNING

  return (
    <div
      data-tt-streaks-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={`tt-streaks-v2-page max-md:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
    >
      <div className="tt-streaks-v2-stack">
        <h1 className="sr-only">Streaks</h1>

        {!user && !profileLoading ? (
          <p className="tt-streaks-v2-empty" role="status">
            Please log in to view your streaks.
          </p>
        ) : (
          <>
            <StreaksOverview loading={loading} journal={journal} winning={winning} />

            <div className="tt-streaks-v2-layout">
              <StreakCard
                icon={BookOpen}
                title="Trading Journal Streak"
                description="Log at least one trade each weekday. Weekends never break your streak."
                stats={journal}
                loading={loading}
              />
              <StreakCard
                icon={Megaphone}
                title="Posting Streak"
                description="Share at least one public trade, post, or clip each weekday. Weekends are free."
                stats={posting}
                loading={loading}
              />
              <StreakCard
                icon={Trophy}
                title="Winning Streak"
                description="Consecutive winning trades. Break-even trades do not reset your streak."
                stats={winning}
                loading={loading}
              />
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function StreaksOverview({
  loading,
  journal,
  winning,
}: {
  loading: boolean
  journal: StreakStats
  winning: StreakStats
}) {
  if (loading) {
    return (
      <div className="tt-streaks-v2-overview" aria-hidden>
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="tt-streaks-v2-overview-item tt-streak-card-skeleton"
          >
            <div className="tt-streak-card-skeleton-line" />
            <div className="tt-streak-card-skeleton-bar" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <section className="tt-streaks-v2-overview" aria-label="Streak summary">
      <OverviewStat
        label="Journal — current"
        value={journal.current}
        unit={journal.unitLabel}
      />
      <OverviewStat
        label="Journal — longest"
        value={journal.longest}
        unit={journal.unitLabel}
      />
      <OverviewStat
        label="Wins — current"
        value={winning.current}
        unit={winning.unitLabel}
      />
      <OverviewStat
        label="Wins — longest"
        value={winning.longest}
        unit={winning.unitLabel}
      />
    </section>
  )
}