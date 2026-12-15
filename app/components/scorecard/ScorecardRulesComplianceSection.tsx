"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { useMemo } from "react"
import { Scale } from "lucide-react"
import { useTradingRulesCompliance } from "@/lib/analytics/useTradingRulesCompliance"
import { buildTradingRulesPreviewAnalytics } from "@/lib/analytics/tradingRulesAnalyticsPreviewSupport"
import HelpHint from "@/app/components/ui/HelpHint"
import TraxProPreviewBanner from "@/app/components/monetization/TraxProPreviewBanner"
import TradingRulesComplianceBreakdown from "./TradingRulesComplianceBreakdown"
import ScorecardScoreRing from "./ScorecardScoreRing"
import TradingRulesPremiumAnalyticsLockedSection from "./TradingRulesPremiumAnalyticsLockedSection"
import ScorecardTradingRulesAdvancedAnalytics from "./ScorecardTradingRulesAdvancedAnalytics"

type Props = {
  userId: string
  trades: readonly Record<string, unknown>[]
  enabled: boolean
  restrictsFullAnalytics: boolean
  tradingRulesPreviewActive: boolean
}

export default function ScorecardRulesComplianceSection({
  userId,
  trades,
  enabled,
  restrictsFullAnalytics,
  tradingRulesPreviewActive,
}: Props) {
  const previewAnalytics = useMemo(() => {
    if (!tradingRulesPreviewActive) return null
    return buildTradingRulesPreviewAnalytics(userId)
  }, [tradingRulesPreviewActive, userId])

  const rules = useTradingRulesCompliance(
    tradingRulesPreviewActive ? null : userId,
    tradingRulesPreviewActive ? [] : trades,
    enabled && !tradingRulesPreviewActive,
    {
      freeTierOnly: restrictsFullAnalytics && !tradingRulesPreviewActive,
    }
  )

  const analytics = tradingRulesPreviewActive ? previewAnalytics : rules.analytics
  const loading = tradingRulesPreviewActive ? false : rules.loading
  const error = tradingRulesPreviewActive ? null : rules.error

  const percent = analytics?.score.adherencePercent ?? null
  const score = analytics?.score
  const revisionNote = analytics?.usesHistoricalRevisions
    ? " Rules active when each trade occurred use your saved revisions."
    : ""
  const complianceHelp =
    (score?.explanation ??
      "Compliance is the share of evaluated rule checks that were followed. Checks missing required trade fields stay unevaluated — they are excluded from the rate, not counted as violations.") +
    revisionNote

  return (
    <>
      {tradingRulesPreviewActive ? (
        <TraxProPreviewBanner feature="premium_analytics" className="mb-4" />
      ) : null}

      <section
        className="tt-scorecard-v2-card tt-scorecard-v2-rules-card"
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

        {!enabled && !tradingRulesPreviewActive ? (
          <ComplianceUnavailable
            title="Compliance unavailable"
            description="Add trades in this evaluation scope to calculate rule compliance."
          />
        ) : loading ? (
          <p className="text-sm text-[color:var(--tt-text-muted)]">Loading compliance…</p>
        ) : error ? (
          <ComplianceUnavailable title="Could not load compliance" description={error} />
        ) : !analytics || analytics.score.evaluated === 0 ? (
          <ComplianceUnavailable
            title="No evaluable checks yet"
            description={
              tradingRulesPreviewActive
                ? "Sample preview could not build compliance for this scope."
                : "Configure trading rules in Settings and log trades with the fields each rule needs. Missing fields stay unevaluated — not counted as compliant."
            }
            action={
              tradingRulesPreviewActive ? undefined : (
                <Link href="/settings#trading-analytics" className="tt-v2-btn-secondary text-sm">
                  Configure rules
                </Link>
              )
            }
          />
        ) : (
          <div className="tt-scorecard-v2-compliance-body">
            <div className="tt-scorecard-v2-compliance-hero">
              <ScorecardScoreRing
                score={percent}
                size={88}
                lineWidth={8}
                buildingCaption="—"
                centerVariant="percent"
                testId="scorecard.compliance.ring"
              />
              {score ? (
                <dl className="tt-scorecard-v2-compliance-stats tt-scorecard-v2-compliance-stats--compact">
                  <StatInline label="Evaluated" value={String(score.evaluated)} />
                  <StatInline label="Followed" value={String(score.followed)} tone="positive" />
                  <StatInline label="Violated" value={String(score.violated)} tone="negative" />
                  <StatInline label="Unevaluated" value={String(score.unevaluated)} tone="muted" />
                </dl>
              ) : null}
            </div>

            <TradingRulesComplianceBreakdown analytics={analytics} />
          </div>
        )}
      </section>

      {restrictsFullAnalytics && !tradingRulesPreviewActive ? (
        <TradingRulesPremiumAnalyticsLockedSection />
      ) : null}

      {analytics && (!restrictsFullAnalytics || tradingRulesPreviewActive) ? (
        <ScorecardTradingRulesAdvancedAnalytics
          analytics={analytics}
          previewSampleActive={tradingRulesPreviewActive}
        />
      ) : null}
    </>
  )
}

function ComplianceUnavailable({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="tt-scorecard-v2-inline-empty" role="status">
      <div className="tt-scorecard-v2-inline-empty-icon" aria-hidden>
        <Scale className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <div className="min-w-0 flex-1 text-left">
        <p className="text-sm font-semibold text-[color:var(--tt-text)]">{title}</p>
        <p className="mt-1 text-sm leading-snug text-[color:var(--tt-text-secondary)]">
          {description}
        </p>
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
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