"use client"

import type { ScorecardResult } from "@/lib/scorecard"
import {
  scorecardOverallBuildingGateChips,
  scorecardOverallBuildingRingProgress,
} from "@/lib/scorecard/scorecardVisualSupport"
import ScorecardScoreRing from "./ScorecardScoreRing"
import { scorecardDisplayProse } from "./scorecardDisplay"

type Props = {
  result: ScorecardResult
  scopeLabel: string
}

export default function ScorecardTradingScorecardCard({ result, scopeLabel }: Props) {
  const overallScore =
    result.overall.status === "ready" && result.overall.score != null
      ? result.overall.score
      : null
  const buildingProgress =
    overallScore == null ? scorecardOverallBuildingRingProgress(result) : null
  const gateChips =
    overallScore == null ? scorecardOverallBuildingGateChips(result) : []

  return (
    <section
      className="tt-scorecard-v2-card tt-scorecard-v2-score-card flex h-full min-h-0 flex-col"
      data-testid="scorecard.detail.score"
    >
      <h2 className="text-sm font-semibold text-[color:var(--tt-text)]">Trading Scorecard</h2>
      <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">{scopeLabel}</p>

      <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-3 py-1">
        <ScorecardScoreRing
          score={overallScore}
          buildingProgress={buildingProgress}
          size={116}
          lineWidth={11}
          testId="scorecard.detail.ring"
        />
        {overallScore != null ? (
          <p className="text-sm font-medium text-[color:var(--tt-text-muted)]">
            <span className="sr-only">Score </span>
            {overallScore} / 100
          </p>
        ) : null}
        <div className="flex flex-wrap justify-center gap-5">
          <StatPill value={String(result.overall.tradeCount)} label="Trades" />
          <StatPill value={String(result.overall.tradingDayCount)} label="Days" />
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[color:var(--tt-text-secondary)]">
        {overallScore != null
          ? scorecardDisplayProse(result.overall.statusMessage)
          : scorecardDisplayProse(result.overall.statusMessage)}
      </p>

      {gateChips.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2" data-testid="scorecard.detail.gates">
          {gateChips.map((chip) => (
            <li
              key={chip.id}
              className={
                chip.isMet
                  ? "tt-scorecard-v2-gate-chip tt-scorecard-v2-gate-chip--met"
                  : "tt-scorecard-v2-gate-chip"
              }
            >
              {chip.label}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function StatPill({ value, label }: { value: string; label: string }) {
  return (
    <div className="tt-scorecard-v2-stat-pill">
      <span className="tt-scorecard-v2-stat-value">{value}</span>
      <span className="tt-scorecard-v2-stat-label">{label}</span>
    </div>
  )
}