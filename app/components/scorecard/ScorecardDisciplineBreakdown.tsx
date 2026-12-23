"use client"

import type { ScorecardAdherenceReadout, ScorecardInsight, ScorecardResult } from "@/lib/scorecard"
import HelpHint from "@/app/components/ui/HelpHint"
import ScorecardExpandableInsight from "./ScorecardExpandableInsight"
import { scorecardDisplayProse } from "./scorecardDisplay"
import { scorecardBarFillClass, scorecardBarTrackClass } from "./scorecardStyles"

type Props = {
  result: ScorecardResult
  embedded?: boolean
  showInsights?: boolean
  /** Show muted empty progress tracks when values are unavailable. */
  neutralEmptyBars?: boolean
}

const PENDING_TAGS_HELP =
  "Supports the scorecard once enough trades are tagged — not part of the composite until eligible."

function ratioFromOfPattern(text: string): number | null {
  const match = text.match(/^(\d+)\s+of\s+(\d+)/i)
  if (!match) return null
  const num = Number(match[1])
  const den = Number(match[2])
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return null
  return Math.min(1, num / den)
}

/** Bar width reflects completion ratio or percent readout — not the leading integer in "N of M" copy. */
function adherenceFillFraction(row: ScorecardAdherenceReadout): number | null {
  if (row.value) {
    const fromOf = ratioFromOfPattern(row.value)
    if (fromOf != null) return fromOf
    const pct = row.value.trim().match(/^([\d.]+)\s*%/)
    if (pct) {
      const n = Number.parseFloat(pct[1])
      if (Number.isFinite(n)) return Math.min(100, Math.max(0, n)) / 100
    }
  }
  if (row.pending) {
    const fromOf = ratioFromOfPattern(row.pending)
    if (fromOf != null) return fromOf
  }
  return null
}

function checkInScopeNote(row: ScorecardAdherenceReadout, scorecardTradingDays: number): string | null {
  if (row.id !== "check_in" || !row.value) return null
  const match = row.value.match(/^(\d+)\s+of\s+(\d+)/i)
  if (!match) return null
  const checkInEligibleDays = Number(match[2])
  if (checkInEligibleDays === scorecardTradingDays) return null
  return `Psychology calendar days with trades (${checkInEligibleDays}) vs session trading days for score gates (${scorecardTradingDays}).`
}

function AdherenceRow({
  row,
  scorecardTradingDays,
  compactNotes,
  neutralEmptyBars,
}: {
  row: ScorecardAdherenceReadout
  scorecardTradingDays: number
  compactNotes?: boolean
  neutralEmptyBars?: boolean
}) {
  const fill = adherenceFillFraction(row)
  const unavailable = !row.value && !row.pending
  const displayValue = row.value ?? row.pending ?? "—"
  const showNeutralTrack = neutralEmptyBars && unavailable
  const scopeNote = checkInScopeNote(row, scorecardTradingDays)
  const barScore = fill != null ? Math.round(fill * 100) : null
  const showPendingHelp = !row.value && row.id !== "check_in"

  return (
    <div className="space-y-1">
      <div className="tt-scorecard-v2-adherence-row">
        <div className="flex min-w-0 items-center gap-1">
          <p className="text-sm font-medium text-[color:var(--tt-text-secondary)]">{row.label}</p>
          {compactNotes && showPendingHelp ? (
            <HelpHint body={PENDING_TAGS_HELP} className="shrink-0" />
          ) : null}
          {compactNotes && scopeNote ? (
            <HelpHint body={scopeNote} className="shrink-0" />
          ) : null}
        </div>
        <p
          className={`tt-scorecard-v2-adherence-value${
            unavailable ? " tt-scorecard-v2-adherence-value--muted" : ""
          }${row.value == null && row.pending ? " tt-scorecard-v2-adherence-value--pending" : ""}`}
        >
          {displayValue}
        </p>
      </div>
      {row.sample ? (
        <p className="text-[11px] leading-snug text-[color:var(--tt-text-muted)]">{row.sample}</p>
      ) : null}
      {fill != null || showNeutralTrack ? (
        <div
          className={`${scorecardBarTrackClass} tt-scorecard-v2-bar-track--thin`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={showNeutralTrack ? 0 : (barScore ?? 0)}
          aria-label={`${row.label} progress`}
        >
          <div
            className={
              showNeutralTrack
                ? "h-full w-0 rounded-full bg-[color:var(--tt-text-disabled)]"
                : scorecardBarFillClass(barScore)
            }
            style={{ width: showNeutralTrack ? "0%" : `${barScore ?? 0}%` }}
          />
        </div>
      ) : null}
      {!compactNotes && scopeNote ? (
        <p className="text-[10px] leading-snug text-[color:var(--tt-text-muted)]">{scopeNote}</p>
      ) : null}
      {!compactNotes && showPendingHelp ? (
        <p className="text-[10px] text-[color:var(--tt-text-muted)]">{PENDING_TAGS_HELP}</p>
      ) : null}
    </div>
  )
}

export default function ScorecardDisciplineBreakdown({
  result,
  embedded = false,
  showInsights = true,
  neutralEmptyBars = false,
}: Props) {
  const firstInsight = result.insights[0]
  const moreInsights = result.insights.slice(1)

  const metrics = (
    <div className="flex flex-1 flex-col gap-3">
      {result.adherence.map((row) => (
        <AdherenceRow
          key={row.id}
          row={row}
          scorecardTradingDays={result.overall.tradingDayCount}
          compactNotes={embedded}
          neutralEmptyBars={neutralEmptyBars}
        />
      ))}
    </div>
  )

  const body = (
    <>
      {!embedded ? (
        <>
          <h2 className="tt-scorecard-v2-section-heading">Discipline breakdown</h2>
          <p className="tt-scorecard-v2-section-subtitle">
            Plan adherence, post-loss behavior, and check-ins for this scope.
          </p>
        </>
      ) : (
        <p className="tt-scorecard-v2-discipline-kicker text-xs font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)]">
          Discipline breakdown
        </p>
      )}

      <div className={embedded ? "mt-2" : "mt-3"}>{metrics}</div>

      {showInsights && firstInsight ? (
        <ScorecardExpandableInsight text={firstInsight.text} testId="scorecard.detail.insight" />
      ) : null}

      {showInsights && moreInsights.length > 0 ? (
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
    </>
  )

  if (embedded) {
    return (
      <div
        className="tt-scorecard-v2-hero-combined-discipline flex min-h-0 flex-col justify-center"
        data-testid="scorecard.detail.discipline"
      >
        {body}
      </div>
    )
  }

  return (
    <section
      className="tt-scorecard-v2-card flex h-full min-h-0 flex-col"
      data-testid="scorecard.detail.discipline"
    >
      {body}
    </section>
  )
}