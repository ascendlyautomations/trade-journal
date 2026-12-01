"use client"

import { summarizeChecksByRule } from "@/lib/analytics/tradingRulesCheckSummary"
import type { TradingRulesComplianceAnalytics } from "@/lib/analytics/tradingRulesComplianceAnalytics"

type Props = {
  analytics: TradingRulesComplianceAnalytics
}

export default function TradingRulesComplianceBreakdown({ analytics }: Props) {
  const rows = summarizeChecksByRule(analytics.checks).filter((r) => r.evaluated > 0)
  if (rows.length === 0) return null

  return (
    <div className="mt-4 space-y-2" data-testid="scorecard.rules.breakdown">
      <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)]">
        By rule
      </p>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li
            key={row.ruleId}
            className="rounded-lg border border-[color:var(--tt-border-subtle)] bg-[color:var(--tt-surface-nested)] px-3 py-2"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-[color:var(--tt-text)]">
                {row.ruleLabel}
              </span>
              <span className="text-xs font-semibold tabular-nums text-[color:var(--tt-text-secondary)]">
                {row.adherencePercent != null ? `${row.adherencePercent}%` : "—"}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[color:var(--tt-text-muted)]">
              {row.followed} followed · {row.violated} violated
              {row.unevaluated > 0 ? ` · ${row.unevaluated} unevaluated` : ""}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}