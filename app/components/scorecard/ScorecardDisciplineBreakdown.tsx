"use client"

import type { ScorecardAdherenceReadout, ScorecardInsight, ScorecardResult } from "@/lib/scorecard"
import ScorecardExpandableInsight from "./ScorecardExpandableInsight"
import { scorecardDisplayProse } from "./scorecardDisplay"
import { scorecardBarFillClass, scorecardBarTrackClass } from "./scorecardStyles"

type Props = {
  result: ScorecardResult
}

function adherenceFillFraction(row: ScorecardAdherenceReadout): number | null {
  if (row.value) {
    const n = Number.parseFloat(row.value.replace("%", "").trim())
    if (Number.isFinite(n)) return Math.min(100, Math.max(0, n)) / 100
  }
  if (row.pending) {
    const match = row.pending.match(/^(\d+)\s+of\s+(\d+)/i)
    if (match) {
      const num = Number(match[1])
      const den = Number(match[2])
      if (den > 0) return Math.min(1, num / den)
    }
  }
  return null
}

function AdherenceRow({ row }: { row: ScorecardAdherenceReadout }) {
  const fill = adherenceFillFraction(row)
  const displayValue = row.value ?? row.pending

  return (
    <div className="space-y-2">
      <div className="tt-scorecard-v2-adherence-row">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[color:var(--tt-text-secondary)]">{row.label}</p>
          {row.sample ? (
            <p className="text-[11px] text-[color:var(--tt-text-muted)]">{row.sample}</p>
          ) : null}
        </div>
        <p className="tt-scorecard-v2-adherence-value">{displayValue}</p>
      </div>
      {fill != null ? (
        <div className={scorecardBarTrackClass} aria-hidden>
          <div
            className={`${scorecardBarFillClass(row.value ? Math.round(fill * 100) : null)}`}
            style={{ width: `${Math.round(fill * 100)}%` }}
          />
        </div>
      ) : null}
      {!row.value && row.id !== "check_in" ? (
        <p className="text-[10px] text-[color:var(--tt-text-muted)]">
          Supports scorecard when enough data is tagged — not part of the composite until eligible.
        </p>
      ) : null}
    </div>
  )
}

export default function ScorecardDisciplineBreakdown({ result }: Props) {
  const firstInsight = result.insights[0]
  const moreInsights = result.insights.slice(1)

  return (
    <section
      className="tt-scorecard-v2-card flex h-full min-h-0 flex-col"
      data-testid="scorecard.detail.discipline"
    >
      <h2 className="text-sm font-semibold text-[color:var(--tt-text)]">Discipline Breakdown</h2>
      <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
        Plan adherence, post-loss behavior, and check-ins for this scope.
      </p>

      <div className="mt-4 flex flex-1 flex-col gap-4">
        {result.adherence.map((row) => (
          <AdherenceRow key={row.id} row={row} />
        ))}
      </div>

      {firstInsight ? (
        <ScorecardExpandableInsight text={firstInsight.text} testId="scorecard.detail.insight" />
      ) : null}

      {moreInsights.length > 0 ? (
        <ul className="mt-3 space-y-2 border-t border-[color:var(--tt-border-subtle)] pt-3">
          {moreInsights.map((insight: ScorecardInsight) => (
            <li
              key={insight.id}
              className="text-sm leading-relaxed text-[color:var(--tt-text-secondary)]"
            >
              {scorecardDisplayProse(insight.text)}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}