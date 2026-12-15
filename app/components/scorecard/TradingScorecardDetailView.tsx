"use client"

import Link from "next/link"
import type { ScorecardAdherenceReadout, ScorecardResult } from "@/lib/scorecard"
import { scorecardOverallBuildingRingProgress } from "@/lib/scorecard/scorecardVisualSupport"
import { useProUpgradeOptional } from "@/app/components/monetization/ProUpgradeProvider"
import { TRAXPRO_UNLOCK_BUTTON } from "@/lib/monetization/traxProPresentationCopy"
import ScorecardScoreRing from "./ScorecardScoreRing"
import { scorecardDisplayProse } from "./scorecardDisplay"

type TradingScorecardDetailViewProps = {
  result: ScorecardResult
  proFeatureUnlocked: boolean
}

function AdherenceRow({ row }: { row: ScorecardAdherenceReadout }) {
  return (
    <div className="space-y-0.5">
      <div className="tt-scorecard-v2-adherence-row">
        <p className="text-sm font-medium text-[color:var(--tt-text-secondary)]">{row.label}</p>
        <p className="tt-scorecard-v2-adherence-value">{row.value ?? row.pending}</p>
      </div>
      {row.sample ? (
        <p className="text-[11px] text-[color:var(--tt-text-muted)]">{row.sample}</p>
      ) : null}
    </div>
  )
}

export default function TradingScorecardDetailView({
  result,
  proFeatureUnlocked,
}: TradingScorecardDetailViewProps) {
  const upgrade = useProUpgradeOptional()
  const overallScore =
    result.overall.status === "ready" && result.overall.score != null
      ? result.overall.score
      : null
  const buildingProgress =
    overallScore == null
      ? scorecardOverallBuildingRingProgress(result)
      : null

  return (
    <div className="tt-scorecard-v2-section-gap min-w-0" data-testid="scorecard.detail">
      <section className="tt-scorecard-v2-card tt-scorecard-v2-card--featured tt-scorecard-v2-hero">
        <p className="text-xs text-[color:var(--tt-text-muted)]">{result.scopeLabel}</p>
        <ScorecardScoreRing
          score={overallScore}
          buildingProgress={buildingProgress}
          size={132}
          lineWidth={12}
          testId="scorecard.detail.ring"
        />
        <div className="flex flex-wrap items-center justify-center gap-6">
          <StatPill value={String(result.overall.tradeCount)} label="Trades" />
          <StatPill value={String(result.overall.tradingDayCount)} label="Days" />
        </div>
        {overallScore == null ? (
          <p className="max-w-md text-sm text-[color:var(--tt-text-secondary)]">
            {scorecardDisplayProse(result.overall.statusMessage)}
          </p>
        ) : null}
      </section>

      <div className="tt-scorecard-v2-detail-grid">
        <section className="tt-scorecard-v2-card space-y-3">
          {result.adherence.map((row) => (
            <AdherenceRow key={row.id} row={row} />
          ))}
        </section>

        {result.insights.length > 0 ? (
          <section className="tt-scorecard-v2-card">
            <h2 className="text-sm font-semibold text-[color:var(--tt-text)]">Insights</h2>
            <ul className="mt-3 space-y-3">
              {result.insights.map((insight) => (
                <li
                  key={insight.id}
                  className="text-sm leading-relaxed text-[color:var(--tt-text-secondary)]"
                >
                  {scorecardDisplayProse(insight.text)}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {proFeatureUnlocked ? (
        <div className="flex flex-wrap gap-2">
          <Link href="/psychology/coach" className="tt-v2-btn-secondary text-sm" data-testid="scorecard.psychologyCoach">
            Psychology Coach
          </Link>
          <Link
            href="/psychology/analytics"
            className="tt-v2-btn-ghost text-sm"
            data-testid="scorecard.psychologyAnalytics"
          >
            Psychology Analytics
          </Link>
        </div>
      ) : (
        <section
          className="tt-scorecard-v2-card space-y-3"
          data-testid="scorecard.psychology.promo"
        >
          <div>
            <h2 className="text-base font-semibold text-[color:var(--tt-text)]">
              Unlock Your Trading Psychology
            </h2>
            <p className="mt-1 text-sm text-[color:var(--tt-text-secondary)]">
              Understand how your emotions, mindset, and trading habits impact your performance.
              Identify behavioral patterns and build better trading discipline.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/psychology/analytics" className="tt-v2-btn-secondary text-center text-sm">
              Preview Psychology Analytics
            </Link>
            <button
              type="button"
              className="tt-v2-btn-primary text-sm"
              data-testid="scorecard.psychology.upgrade"
              onClick={() =>
                upgrade?.presentProUpgrade({
                  reason: { type: "feature", feature: "premium_analytics" },
                })
              }
            >
              {TRAXPRO_UNLOCK_BUTTON}
            </button>
          </div>
        </section>
      )}
    </div>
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