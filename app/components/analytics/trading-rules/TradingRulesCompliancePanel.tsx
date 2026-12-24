"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import ShowMoreLessButton from "@/app/components/ui/ShowMoreLessButton"
import type { TradingRulesComplianceAnalytics } from "@/lib/analytics/tradingRulesComplianceAnalytics"
import {
  dashV2Card,
  dashV2CardNested,
  dashV2Label,
  dashV2LinkAction,
} from "@/app/components/dashboard/v2/dashboardV2Styles"
import {
  TT_FINANCIAL_NEGATIVE_CLASS,
  TT_FINANCIAL_POSITIVE_CLASS,
  TT_TEXT_PRIMARY_CLASS,
  TT_TEXT_SECONDARY_CLASS,
} from "@/lib/webAppearance/semanticColorContract"

type Props = {
  analytics: TradingRulesComplianceAnalytics | null
  loading?: boolean
  error?: string | null
  onOpenTrade?: (tradeId: string) => void
  compact?: boolean
  /** When true, omit the compliance score hero (e.g. Scorecard page already shows a ring). */
  advancedOnly?: boolean
  /** Tighter stacked layout + scorecard-specific grid classes on the host page. */
  scorecardAdvancedLayout?: boolean
}

/** Inset blocks inside a Level-1 compliance shell. */
const insetPanelClass = `${dashV2CardNested} p-4 max-md:p-3`
/** Standalone empty/error when no parent dashboard card wraps the panel. */
const standalonePanelClass = `${dashV2Card} p-4 max-md:p-3`
const panelTitleClass = `text-sm font-semibold ${TT_TEXT_PRIMARY_CLASS}`
const panelMetaClass = `text-xs ${TT_TEXT_SECONDARY_CLASS}`
const panelCaptionClass = dashV2Label

const TREND_VISIBLE_INITIAL = 4

function TrendBars({
  points,
  mode,
}: {
  points: TradingRulesComplianceAnalytics["weeklyTrend"]
  mode: "weekly" | "monthly"
}) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? points : points.slice(-TREND_VISIBLE_INITIAL)
  if (points.length === 0) {
    return (
      <p className={panelCaptionClass}>
        No evaluable rule checks in this scope yet.
      </p>
    )
  }
  return (
    <div className="space-y-2">
      <div className="space-y-2">
        {visible.map((row) => (
          <div key={`${mode}-${row.key}`} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={panelMetaClass}>{row.label}</span>
              <span className={`tabular-nums ${TT_TEXT_PRIMARY_CLASS}`}>
                {row.insufficientData
                  ? "Insufficient data"
                  : row.adherencePercent != null
                    ? `${row.adherencePercent}%`
                    : "—"}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[color:var(--tt-surface-nested)]">
              <div
                className="h-full rounded-full bg-[color:var(--tt-positive)]"
                style={{
                  width: `${Math.min(100, Math.max(0, row.adherencePercent ?? 0))}%`,
                }}
              />
            </div>
            <p className={`text-[10px] ${panelCaptionClass}`}>
              {row.evaluated} evaluated · {row.violations} violations
              {row.coverageNote ? ` · ${row.coverageNote}` : ""}
            </p>
          </div>
        ))}
      </div>
      {points.length > TREND_VISIBLE_INITIAL ? (
        <ShowMoreLessButton
          expanded={expanded}
          onToggle={() => setExpanded((v) => !v)}
          className="text-xs"
        />
      ) : null}
    </div>
  )
}

export default function TradingRulesCompliancePanel({
  analytics,
  loading,
  error,
  onOpenTrade,
  compact = false,
  advancedOnly = false,
  scorecardAdvancedLayout = false,
}: Props) {
  const [impactOpen, setImpactOpen] = useState(false)
  const [timelineOpen, setTimelineOpen] = useState(false)
  const impactReady = useMemo(
    () => analytics?.impacts.filter((row) => row.sufficientSample) ?? [],
    [analytics]
  )

  const panelShellClass = compact ? insetPanelClass : standalonePanelClass

  if (loading) {
    return (
      <div className={panelShellClass}>
        <p className={panelMetaClass}>Loading trading rules analytics…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className={panelShellClass}>
        <p className={`text-sm ${TT_FINANCIAL_NEGATIVE_CLASS}`}>{error}</p>
      </div>
    )
  }

  if (!analytics || analytics.score.evaluated === 0) {
    return (
      <div className={panelShellClass}>
        <p className={panelTitleClass}>Trading rules</p>
        <p className={`mt-1 ${panelMetaClass}`}>
          Configure rules in Settings and log trades with the data each rule needs.
          Missing fields stay unevaluated — not counted as compliant.
        </p>
        <Link
          href="/settings"
          className={`mt-3 inline-block ${dashV2LinkAction}`}
        >
          Open Trading Rules
        </Link>
      </div>
    )
  }

  const { score } = analytics

  const stackClass = scorecardAdvancedLayout
    ? "tt-trading-rules-advanced-stack"
    : "space-y-3"

  return (
    <section className={stackClass} data-testid="tradingRules.compliancePanel">
      {!advancedOnly ? (
        <div className={insetPanelClass}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[color:var(--tt-text)]">
                Compliance score
              </p>
              <p className={`mt-1 text-3xl font-semibold tabular-nums ${TT_TEXT_PRIMARY_CLASS}`}>
                {score.adherencePercent != null ? `${score.adherencePercent}%` : "—"}
              </p>
            </div>
            <MotionStats score={score} />
          </div>
          <p className={`mt-3 text-xs leading-relaxed ${panelMetaClass}`}>
            {score.explanation}
            {analytics.usesHistoricalRevisions
              ? " Rules active when each trade occurred use your saved revisions."
              : ""}
          </p>
        </div>
      ) : null}

      {!compact ? (
        <>
          <div
            className={
              scorecardAdvancedLayout
                ? "tt-trading-rules-advanced-duo"
                : "flex flex-col gap-3"
            }
          >
            <div className={insetPanelClass}>
              <button
                type="button"
                className="flex w-full items-center justify-between text-left"
                onClick={() => setImpactOpen((v) => !v)}
              >
                <span className={panelTitleClass}>Rule impact analysis</span>
                <span className={panelMetaClass}>{impactOpen ? "Hide" : "Show"}</span>
              </button>
              {impactOpen ? (
                <div className="mt-2 space-y-2">
                  <p className={panelCaptionClass}>
                    Compares priced trades when a rule was followed vs violated (≥5
                    priced per side). Correlations only — not causal claims.
                  </p>
                  {impactReady.length === 0 ? (
                    <p className={panelCaptionClass}>
                      Not enough priced trades in both groups yet.
                    </p>
                  ) : (
                    impactReady.map((row) => (
                      <article
                        key={row.ruleId}
                        className={`${dashV2CardNested} p-3`}
                      >
                        <p className={`text-xs font-semibold ${TT_TEXT_PRIMARY_CLASS}`}>
                          {row.ruleLabel}
                        </p>
                        {row.summary ? (
                          <p className={`mt-1 text-xs leading-relaxed ${panelMetaClass}`}>
                            {row.summary}
                          </p>
                        ) : null}
                      </article>
                    ))
                  )}
                </div>
              ) : null}
            </div>

            <div className={insetPanelClass}>
              <button
                type="button"
                className="flex w-full items-center justify-between text-left"
              onClick={() => setTimelineOpen((v) => !v)}
              >
                <span className={panelTitleClass}>Violation timeline</span>
                <span className={panelMetaClass}>
                  {analytics.violations.length} events
                </span>
              </button>
              {timelineOpen ? (
                <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                  {analytics.violations.length === 0 ? (
                    <li className={panelCaptionClass}>No violations recorded.</li>
                  ) : (
                    analytics.violations.slice(0, 40).map((event) => (
                      <li
                        key={event.id}
                        className={`${dashV2CardNested} px-3 py-2 text-xs`}
                      >
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className={`font-medium ${TT_TEXT_PRIMARY_CLASS}`}>
                            {event.ruleLabel}
                          </span>
                          <span className={panelCaptionClass}>
                            {event.dayKey}
                            {event.level !== "trade" ? ` · ${event.level} limit` : ""}
                            {event.scopeLabel ? ` · ${event.scopeLabel}` : ""}
                          </span>
                        </div>
                        <p className={`mt-1 ${panelMetaClass}`}>{event.summary}</p>
                        {event.accountLabel ? (
                          <p className={`mt-0.5 text-[10px] ${panelCaptionClass}`}>
                            Account: {event.accountLabel}
                          </p>
                        ) : null}
                        {event.tradeId && onOpenTrade ? (
                          <button
                            type="button"
                            className={`mt-1 ${dashV2LinkAction}`}
                            onClick={() => onOpenTrade(event.tradeId!)}
                          >
                            Open trade
                          </button>
                        ) : event.tradeId ? (
                          <Link
                            href={`/trade/${event.tradeId}`}
                            className={`mt-1 inline-block ${dashV2LinkAction}`}
                          >
                            Open trade
                          </Link>
                        ) : null}
                      </li>
                    ))
                  )}
                </ul>
              ) : null}
            </div>
          </div>

          <div
            className={
              scorecardAdvancedLayout
                ? `${insetPanelClass} tt-trading-rules-trend-grid`
                : `${insetPanelClass} grid gap-3 md:grid-cols-2`
            }
          >
            <div>
              <p className={panelTitleClass}>Weekly trend</p>
              <div className="mt-1.5">
                <TrendBars points={analytics.weeklyTrend} mode="weekly" />
              </div>
            </div>
            <div>
              <p className={panelTitleClass}>Monthly trend</p>
              <div className="mt-1.5">
                <TrendBars points={analytics.monthlyTrend} mode="monthly" />
              </div>
            </div>
          </div>
        </>
      ) : null}
    </section>
  )
}

function MotionStats({ score }: { score: TradingRulesComplianceAnalytics["score"] }) {
  return (
    <dl className="grid grid-cols-3 gap-3 text-center text-xs">
      <div>
        <dt className={panelCaptionClass}>Followed</dt>
        <dd className={`mt-0.5 font-semibold tabular-nums ${TT_FINANCIAL_POSITIVE_CLASS}`}>
          {score.followed}
        </dd>
      </div>
      <div>
        <dt className={panelCaptionClass}>Violations</dt>
        <dd className={`mt-0.5 font-semibold tabular-nums ${TT_FINANCIAL_NEGATIVE_CLASS}`}>
          {score.violated}
        </dd>
      </div>
      <div>
        <dt className={panelCaptionClass}>Unevaluated</dt>
        <dd className={`mt-0.5 font-semibold tabular-nums ${TT_TEXT_PRIMARY_CLASS}`}>
          {score.unevaluated}
        </dd>
      </div>
    </dl>
  )
}
