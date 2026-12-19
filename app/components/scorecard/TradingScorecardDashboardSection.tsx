"use client"

import type { ScorecardResult } from "@/lib/scorecard"
import { scorecardOverallBuildingRingProgress } from "@/lib/scorecard/scorecardVisualSupport"
import ScorecardExpandableInsight from "./ScorecardExpandableInsight"
import ScorecardScoreRing from "./ScorecardScoreRing"
import { scorecardDisplayProse } from "./scorecardDisplay"
import { dashV2LinkAction } from "@/app/components/dashboard/v2/dashboardV2Styles"
import {
  SCORECARD_DASHBOARD_SECTION_TITLE,
  scorecardPanelClass,
  scorecardSubtitleClass,
  scorecardTitleClass,
} from "./scorecardStyles"

type TradingScorecardDashboardSectionProps = {
  result: ScorecardResult | null
  ready: boolean
  onOpenDetail: () => void
}

export default function TradingScorecardDashboardSection({
  result,
  ready,
  onOpenDetail,
}: TradingScorecardDashboardSectionProps) {
  if (!ready) {
    return (
      <section
        className={`${scorecardPanelClass} animate-pulse`}
        data-testid="dashboard.scorecard.loading"
        aria-hidden
      >
        <div className="h-24 rounded-lg bg-[color:var(--tt-surface-nested)]" />
      </section>
    )
  }

  if (!result) {
    return (
      <section className={scorecardPanelClass} data-testid="dashboard.scorecard.empty">
        <h2 className={scorecardTitleClass}>{SCORECARD_DASHBOARD_SECTION_TITLE}</h2>
        <p className={`mt-1 ${scorecardSubtitleClass}`}>
          Log trades in this scope to start.
        </p>
      </section>
    )
  }

  const overallScore =
    result.overall.status === "ready" && result.overall.score != null
      ? result.overall.score
      : null
  const buildingProgress =
    overallScore == null ? scorecardOverallBuildingRingProgress(result) : null

  const firstInsight = result.insights[0]

  return (
    <section className={`${scorecardPanelClass} min-w-0`} data-testid="dashboard.scorecard">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className={scorecardTitleClass}>{SCORECARD_DASHBOARD_SECTION_TITLE}</h2>
        <button
          type="button"
          onClick={onOpenDetail}
          className={`${dashV2LinkAction} inline-flex shrink-0 items-center gap-0.5`}
          data-testid="dashboard.scorecard.viewDetail"
        >
          View Breakdown
          <span aria-hidden>›</span>
        </button>
      </div>

      <ScorecardDashBody
        result={result}
        overallScore={overallScore}
        buildingProgress={buildingProgress}
      />

      {firstInsight ? (
        <ScorecardExpandableInsight
          text={firstInsight.text}
          testId="dashboard.scorecard.insight"
        />
      ) : null}
    </section>
  )
}

function ScorecardDashBody({
  result,
  overallScore,
  buildingProgress,
}: {
  result: ScorecardResult
  overallScore: number | null
  buildingProgress: number | null
}) {
  return (
    <div className="tt-scorecard-v2-dash-row mt-3">
      <ScorecardScoreRing
        score={overallScore}
        buildingProgress={buildingProgress}
        size={88}
        lineWidth={9}
        testId="dashboard.scorecard.ring"
      />
      <div className="min-w-0 flex-1 space-y-2">
        <p className={`${scorecardSubtitleClass}`}>
          {result.overall.tradeCount} trades · {result.overall.tradingDayCount} days
        </p>
        {result.adherence.map((row) => (
          <div
            key={row.id}
            className="flex items-baseline justify-between gap-2 text-xs"
          >
            <span className="text-[color:var(--tt-text-muted)]">{row.label}</span>
            <span className="shrink-0 tabular-nums font-semibold text-[color:var(--tt-text)]">
              {row.value ?? row.pending}
            </span>
          </div>
        ))}
        {overallScore == null ? (
          <p className="text-[11px] text-[color:var(--tt-text-muted)]">
            {scorecardDisplayProse(result.overall.statusMessage)}
          </p>
        ) : null}
      </div>
    </div>
  )
}