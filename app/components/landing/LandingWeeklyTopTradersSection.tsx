"use client"

import ExploreTopPerformersSection from "@/app/components/explore/ExploreTopPerformersSection"
import { navigateMarketingAppExplore } from "@/lib/marketingAppExplore"
import type { WeeklyTopPerformersPayload } from "@/lib/weeklyTopPerformersBuild"

function landingWeeklyTitle(payload: WeeklyTopPerformersPayload): string {
  if (!payload.isHistoricalPeriod && payload.period?.kind === "current_week") {
    return "Weekly Top Traders"
  }
  return payload.periodTitle
}

export default function LandingWeeklyTopTradersSection({
  initialPayload,
  layout = "standalone",
}: {
  initialPayload: WeeklyTopPerformersPayload
  layout?: "standalone" | "community"
}) {
  const inCommunity = layout === "community"
  if (!initialPayload.period && initialPayload.performers.length === 0) {
    return null
  }

  const title = landingWeeklyTitle(initialPayload)

  return (
    <section
      id="weekly-top-traders"
      className={`tt-landing-weekly-traders relative z-10 ${
        inCommunity ? "tt-community-subsection" : "tt-section"
      }`}
      aria-labelledby="weekly-top-traders-heading"
    >
      <div className={inCommunity ? "mx-auto w-full max-w-7xl px-4 md:px-6" : "tt-section-inner"}>
        <div
          className={`mx-auto max-w-3xl text-center ${
            inCommunity ? "tt-community-subsection-head" : ""
          }`}
        >
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-4">
            {inCommunity ? (
              <h3 id="weekly-top-traders-heading" className="tt-community-subsection-title">
                {title}
              </h3>
            ) : (
              <h2 id="weekly-top-traders-heading" className="tt-section-title">
                {title}
              </h2>
            )}
            <button
              type="button"
              className="tt-btn tt-btn-secondary tt-btn--compact shrink-0"
              onClick={() => void navigateMarketingAppExplore("leaderboard")}
            >
              View Leaderboard
            </button>
          </div>
          <p
            className={`tt-section-lede tt-section-lede--center mx-auto ${
              inCommunity ? "mt-2 md:mt-3" : ""
            }`}
          >
            {initialPayload.periodSubtitle}
          </p>
        </div>

        <div className={inCommunity ? "mt-6 md:mt-8" : "mt-8 md:mt-10"}>
          <ExploreTopPerformersSection
            performers={initialPayload.performers}
            hasLeaderboardPeriod={initialPayload.period != null}
            showSectionHeader={false}
            presentation="home"
            loading={false}
            error={null}
            onRetry={() => {}}
          />
        </div>
      </div>
    </section>
  )
}
