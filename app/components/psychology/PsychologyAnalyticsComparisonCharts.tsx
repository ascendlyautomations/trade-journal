"use client"

import { useState } from "react"
import {
  formatOptionalPsychologyMoney,
  formatPsychologyWinRate,
} from "@/lib/psychology/reports/format"
import HelpHint from "@/app/components/ui/HelpHint"
import { PSYCHOLOGY_COMPARISON_CHARTS_HELP } from "@/lib/psychology/psychologyV2HelpCopy"
import type { PsychologyAnalyticsSection, PsychologyGroupMetrics } from "@/lib/psychology/reports/types"
import PsychologyAnalyticsSectionExpandButton from "./PsychologyAnalyticsSectionExpandButton"

const MIN_TRADES = 5
const DEFAULT_VISIBLE_COMPARISONS = 6

type Props = {
  sections: readonly PsychologyAnalyticsSection[]
}

export default function PsychologyAnalyticsComparisonCharts({ sections }: Props) {
  const [expanded, setExpanded] = useState(false)
  const chartSections = sections.filter((section) =>
    section.groups.some((g) => g.metrics.tradeCount >= MIN_TRADES)
  )

  if (chartSections.length === 0) return null

  const hasMore = chartSections.length > DEFAULT_VISIBLE_COMPARISONS
  const visibleSections = expanded
    ? chartSections
    : chartSections.slice(0, DEFAULT_VISIBLE_COMPARISONS)

  return (
    <section
      className="tt-psych-v2-analytics-section"
      data-testid="psychologyAnalytics.comparisons"
    >
      <div className="tt-psych-v2-section-head">
        <h2 className="tt-psych-v2-section-title">Performance comparisons</h2>
        <HelpHint body={PSYCHOLOGY_COMPARISON_CHARTS_HELP} className="shrink-0" />
      </div>
      <ul className="tt-psych-v2-comparison-grid">
        {visibleSections.map((section) => (
          <ComparisonCard key={section.id} section={section} />
        ))}
      </ul>
      {hasMore ? (
        <PsychologyAnalyticsSectionExpandButton
          expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          moreLabel="See more comparisons"
          lessLabel="Show less"
          testId="psychologyAnalytics.comparisons.expand"
        />
      ) : null}
    </section>
  )
}

function ComparisonCard({ section }: { section: PsychologyAnalyticsSection }) {
  const groups = section.groups.filter((g) => g.metrics.tradeCount >= MIN_TRADES)
  if (groups.length === 0) return null

  const pnls = groups
    .map((g) => g.metrics.averagePnL)
    .filter((v): v is number => v != null && Number.isFinite(v))
  const scale = pnls.length > 0 ? Math.max(...pnls.map((v) => Math.abs(v)), 1) : 1

  return (
    <li className="tt-psych-v2-card tt-psych-v2-comparison-card">
      <h3 className="text-sm font-semibold text-[color:var(--tt-text)]">{section.title}</h3>
      {section.footnote ? (
        <p className="tt-psych-v2-comparison-footnote mt-0.5">{section.footnote}</p>
      ) : null}
      <ul className="tt-psych-v2-comparison-rows mt-2">
        {groups.map((group) => (
          <ComparisonRow
            key={group.id}
            label={group.label}
            metrics={group.metrics}
            scale={scale}
            highlight={group.highlight}
          />
        ))}
      </ul>
    </li>
  )
}

function ComparisonRow({
  label,
  metrics,
  scale,
  highlight,
}: {
  label: string
  metrics: PsychologyGroupMetrics
  scale: number
  highlight: boolean
}) {
  const pnl = metrics.averagePnL
  const pnlText = formatOptionalPsychologyMoney(pnl)
  const winRate =
    metrics.winRate != null ? formatPsychologyWinRate(metrics.winRate) : null
  const fill =
    pnl != null && Number.isFinite(pnl) ? Math.min(100, Math.round((Math.abs(pnl) / scale) * 100)) : 0
  const positive = pnl != null && pnl >= 0

  return (
    <li
      className={
        highlight
          ? "tt-psych-v2-comparison-row tt-psych-v2-comparison-row--highlight"
          : "tt-psych-v2-comparison-row"
      }
    >
      <div className="tt-psych-v2-comparison-row-head">
        <span className="tt-psych-v2-comparison-label">{label}</span>
        <span className="tt-psych-v2-comparison-stats">
          {pnlText ? (
            <span
              className={
                pnl != null && pnl > 0
                  ? "text-[color:var(--tt-positive)]"
                  : pnl != null && pnl < 0
                    ? "text-[color:var(--tt-negative)]"
                    : ""
              }
            >
              {pnlText}
            </span>
          ) : (
            <span>—</span>
          )}
          {winRate ? (
            <>
              <span className="tt-psych-v2-comparison-stat-sep" aria-hidden />
              <span>{winRate}</span>
            </>
          ) : null}
        </span>
      </div>
      {pnl != null ? (
        <div className="tt-psych-v2-pnl-bar-track tt-psych-v2-pnl-bar-track--compact" aria-hidden>
          <div className="tt-psych-v2-pnl-bar-side tt-psych-v2-pnl-bar-side--neg">
            {!positive ? (
              <span
                className="tt-psych-v2-pnl-bar-fill tt-psych-v2-pnl-bar-fill--neg"
                style={{ width: `${fill}%` }}
              />
            ) : null}
          </div>
          <span className="tt-psych-v2-pnl-bar-zero" />
          <div className="tt-psych-v2-pnl-bar-side tt-psych-v2-pnl-bar-side--pos">
            {positive ? (
              <span
                className="tt-psych-v2-pnl-bar-fill tt-psych-v2-pnl-bar-fill--pos"
                style={{ width: `${fill}%` }}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </li>
  )
}