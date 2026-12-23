"use client"

import type { ReactNode } from "react"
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
  embedded?: boolean
  /** Center ring shows — with no build progress (empty dashboard). */
  ringUnavailable?: boolean
  /** Primary CTA under status message (empty dashboard). */
  primaryAction?: ReactNode
}

export default function ScorecardTradingScorecardCard({
  result,
  scopeLabel,
  embedded = false,
  ringUnavailable = false,
  primaryAction,
}: Props) {
  const overallScore =
    result.overall.status === "ready" && result.overall.score != null
      ? result.overall.score
      : null
  const buildingProgress =
    overallScore == null && !ringUnavailable
      ? scorecardOverallBuildingRingProgress(result)
      : null
  const gateChips =
    overallScore == null && !ringUnavailable
      ? scorecardOverallBuildingGateChips(result)
      : []

  const ringSize = embedded ? 100 : 128

  const body = (
    <>
      {!embedded ? (
        <>
          <h2 className="tt-scorecard-v2-section-heading">Trading Scorecard</h2>
          <p className="tt-scorecard-v2-section-subtitle">{scopeLabel}</p>
        </>
      ) : null}

      <div
        className={
          embedded
            ? `tt-scorecard-v2-score-hero tt-scorecard-v2-score-hero--embedded mt-1 flex flex-col gap-2 py-0 ${
                ringUnavailable
                  ? "items-start text-left"
                  : "items-center justify-center text-center"
              }`
            : "tt-scorecard-v2-score-hero mt-4 flex flex-1 flex-col items-center justify-center gap-3 py-1 sm:flex-row sm:items-center sm:justify-start sm:gap-6"
        }
      >
        <ScorecardScoreRing
          score={overallScore}
          buildingProgress={buildingProgress}
          buildingCaption={ringUnavailable ? "—" : "Building"}
          size={ringSize}
          lineWidth={embedded ? 9 : 12}
          centerVariant={embedded ? "outOf100" : "default"}
          testId="scorecard.detail.ring"
        />
        {embedded ? (
          <p className="text-xs tabular-nums text-[color:var(--tt-text-secondary)]">
            <span className="font-semibold text-[color:var(--tt-text)]">
              {ringUnavailable ? "—" : result.overall.tradeCount}
            </span>{" "}
            trades
            <span className="mx-1.5 text-[color:var(--tt-text-disabled)]" aria-hidden>
              ·
            </span>
            <span
              className="font-semibold text-[color:var(--tt-text)]"
              title="Session trading days in this scope (used for score gates)."
            >
              {ringUnavailable ? "—" : result.overall.tradingDayCount}
            </span>{" "}
            trading days
          </p>
        ) : (
          <div className="flex min-w-0 flex-col items-center gap-3 sm:items-start">
            {overallScore != null ? (
              <p className="text-sm font-medium text-[color:var(--tt-text-muted)]">
                <span className="sr-only">Score </span>
                {overallScore} / 100
              </p>
            ) : null}
            <div className="flex flex-wrap justify-center gap-5 sm:justify-start">
              <StatPill value={String(result.overall.tradeCount)} label="Trades" />
              <StatPill
                value={String(result.overall.tradingDayCount)}
                label="Trading days"
                title="Session trading days in this scope (used for score gates)."
              />
            </div>
          </div>
        )}
      </div>

      {!embedded ? (
        <p className="mt-3 text-sm leading-relaxed text-[color:var(--tt-text-secondary)]">
          {scorecardDisplayProse(result.overall.statusMessage)}
        </p>
      ) : overallScore == null ? (
        <p
          className={`mt-1.5 text-xs leading-snug text-[color:var(--tt-text-muted)] ${
            embedded && ringUnavailable ? "text-left" : "text-center"
          }`}
        >
          {scorecardDisplayProse(result.overall.statusMessage)}
        </p>
      ) : null}

      {primaryAction ? <div className="mt-2">{primaryAction}</div> : null}

      {gateChips.length > 0 && !ringUnavailable ? (
        <ul
          className={`flex flex-wrap gap-1.5 ${embedded ? "mt-2 justify-center" : "mt-3"}`}
          data-testid="scorecard.detail.gates"
        >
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
    </>
  )

  if (embedded) {
    return (
      <div
        className="tt-scorecard-v2-hero-combined-score flex min-h-0 flex-col justify-center"
        data-testid="scorecard.detail.score"
      >
        {body}
      </div>
    )
  }

  return (
    <section
      className="tt-scorecard-v2-card tt-scorecard-v2-score-card tt-scorecard-v2-score-card--featured flex h-full min-h-0 flex-col"
      data-testid="scorecard.detail.score"
    >
      {body}
    </section>
  )
}

function StatPill({
  value,
  label,
  title,
}: {
  value: string
  label: string
  title?: string
}) {
  return (
    <div className="tt-scorecard-v2-stat-pill" title={title}>
      <span className="tt-scorecard-v2-stat-value">{value}</span>
      <span className="tt-scorecard-v2-stat-label">{label}</span>
    </div>
  )
}