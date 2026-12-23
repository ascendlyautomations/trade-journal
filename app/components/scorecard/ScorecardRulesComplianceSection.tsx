"use client"

import Link from "next/link"
import type { TradingRulesComplianceEligibilitySummary } from "@/lib/analytics/tradingRulesComplianceEligibility"
import { TRADING_RULES_HISTORICAL_EVALUATION_SETTINGS_HREF } from "@/lib/analytics/tradingRulesComplianceEligibility"
import type { TradingRulesComplianceAnalytics } from "@/lib/analytics/tradingRulesComplianceAnalytics"
import HelpHint from "@/app/components/ui/HelpHint"
import TradingRulesComplianceBreakdown from "./TradingRulesComplianceBreakdown"
import ScorecardScoreRing from "./ScorecardScoreRing"

export type ScorecardRulesComplianceSectionProps = {
  analytics: TradingRulesComplianceAnalytics | null
  loading: boolean
  error: string | null
  enabled: boolean
  tradingRulesPreviewActive: boolean
  eligibility: TradingRulesComplianceEligibilitySummary | null
}

export default function ScorecardRulesComplianceSection({
  analytics,
  loading,
  error,
  enabled,
  tradingRulesPreviewActive,
  eligibility,
}: ScorecardRulesComplianceSectionProps) {
  const percent = analytics?.score.adherencePercent ?? null
  const score = analytics?.score
  const revisionNote = analytics?.usesHistoricalRevisions
    ? " Rules active when each trade occurred use your saved revisions."
    : ""
  const complianceHelp =
    (score?.explanation ??
      "Compliance is the share of evaluated rule checks that were followed. Checks missing required trade fields stay unevaluated — they are excluded from the rate, not counted as violations.") +
    revisionNote

  const showBreakdown =
    enabled &&
    !loading &&
    !error &&
    analytics &&
    analytics.score.evaluated > 0

  const showStats =
    enabled && !loading && !error && analytics && score != null

  const emptyNote = (() => {
    if (tradingRulesPreviewActive) return null
    if (!enabled) return "Log trades in this scope to calculate compliance."
    if (loading) return null
    if (error) return error
    if (showBreakdown) return null
    return eligibility?.statusMessage ?? null
  })()

  const showConfigureRulesLink =
    !tradingRulesPreviewActive &&
    enabled &&
    !loading &&
    !error &&
    !showBreakdown &&
    eligibility?.emptyReason === "no_configured_rules"

  const showEnableHistoricalLink =
    !tradingRulesPreviewActive &&
    enabled &&
    !loading &&
    !error &&
    !showBreakdown &&
    eligibility?.showEnableHistoricalEvaluationAction === true

  return (
    <section
      className="tt-scorecard-v2-card tt-scorecard-v2-rules-card tt-scorecard-v2-rules-card--compliance"
      data-testid="scorecard.rulesCompliance"
    >
      <div className="tt-scorecard-v2-card-header tt-scorecard-v2-card-header--row">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="tt-scorecard-v2-section-heading">Trading Rules Compliance</h2>
            <HelpHint body={complianceHelp} />
          </div>
          <p className="tt-scorecard-v2-section-subtitle">
            {tradingRulesPreviewActive
              ? "Sample trades and demo rule settings."
              : "Automated checks for this scope."}
          </p>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[color:var(--tt-text-muted)]">Loading compliance…</p>
      ) : (
        <div className="tt-scorecard-v2-compliance-body">
          <div className="tt-scorecard-v2-compliance-hero">
            <ScorecardScoreRing
              score={showBreakdown ? percent : null}
              size={88}
              lineWidth={8}
              buildingCaption="—"
              centerVariant="percent"
              testId="scorecard.compliance.ring"
            />
            <dl className="tt-scorecard-v2-compliance-stats tt-scorecard-v2-compliance-stats--compact">
              <StatInline
                label="Evaluated"
                value={showStats ? String(score.evaluated) : "—"}
                tone={showStats && score.evaluated === 0 ? "muted" : "default"}
              />
              <StatInline
                label="Followed"
                value={showStats ? String(score.followed) : "—"}
                tone={
                  showStats && score.followed > 0
                    ? "positive"
                    : showStats
                      ? "muted"
                      : "muted"
                }
              />
              <StatInline
                label="Violated"
                value={showStats ? String(score.violated) : "—"}
                tone={
                  showStats && score.violated > 0
                    ? "negative"
                    : showStats
                      ? "muted"
                      : "muted"
                }
              />
              <StatInline
                label="Unevaluated"
                value={showStats ? String(score.unevaluated) : "—"}
                tone="muted"
              />
            </dl>
          </div>
          {showBreakdown && analytics ? (
            <TradingRulesComplianceBreakdown analytics={analytics} />
          ) : null}
          {emptyNote ? (
            <p className="text-xs leading-snug text-[color:var(--tt-text-muted)]" role="status">
              {emptyNote}
              {showConfigureRulesLink ? (
                <>
                  {" "}
                  <Link
                    href="/settings#trading-analytics"
                    className="font-medium text-[color:var(--tt-accent)] underline-offset-2 hover:underline"
                  >
                    Configure rules
                  </Link>
                </>
              ) : null}
              {showEnableHistoricalLink ? (
                <>
                  {" "}
                  <Link
                    href={TRADING_RULES_HISTORICAL_EVALUATION_SETTINGS_HREF}
                    className="font-medium text-[color:var(--tt-accent)] underline-offset-2 hover:underline"
                  >
                    Enable historical evaluation
                  </Link>
                </>
              ) : null}
            </p>
          ) : null}
        </div>
      )}
    </section>
  )
}

function StatInline({
  label,
  value,
  tone = "default",
}: {
  label: string
  value: string
  tone?: "default" | "positive" | "negative" | "muted"
}) {
  const valueClass =
    tone === "positive"
      ? "text-[color:var(--tt-positive)]"
      : tone === "negative"
        ? "text-[color:var(--tt-negative)]"
        : tone === "muted"
          ? "text-[color:var(--tt-text-muted)]"
          : "text-[color:var(--tt-text)]"

  return (
    <div className="tt-scorecard-v2-compliance-stat-inline">
      <dt className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--tt-text-muted)]">
        {label}
      </dt>
      <dd className={`text-sm font-semibold tabular-nums ${valueClass}`}>{value}</dd>
    </div>
  )
}