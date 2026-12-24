"use client"

import { useState } from "react"
import ShowMoreLessButton from "@/app/components/ui/ShowMoreLessButton"
import { summarizeChecksByRule } from "@/lib/analytics/tradingRulesCheckSummary"
import type { TradingRulesComplianceAnalytics } from "@/lib/analytics/tradingRulesComplianceAnalytics"
import { scorecardBarFillClass } from "./scorecardStyles"

const RULES_VISIBLE_INITIAL = 5

type Props = {
  analytics: TradingRulesComplianceAnalytics
}

export default function TradingRulesComplianceBreakdown({ analytics }: Props) {
  const [expanded, setExpanded] = useState(false)
  const rows = summarizeChecksByRule(analytics.checks).filter((r) => r.evaluated > 0)
  if (rows.length === 0) return null

  const visibleRows = expanded ? rows : rows.slice(0, RULES_VISIBLE_INITIAL)
  const showToggle = rows.length > RULES_VISIBLE_INITIAL

  return (
    <div className="tt-scorecard-v2-compliance-rules" data-testid="scorecard.rules.breakdown">
      <p className="tt-scorecard-v2-compliance-rules-title">By rule</p>
      <ul className="tt-scorecard-v2-compliance-rules-list">
        {visibleRows.map((row) => {
          const percent = row.adherencePercent
          return (
            <li key={row.ruleId} className="tt-scorecard-v2-compliance-rule-row">
              <div className="tt-scorecard-v2-compliance-rule-head">
                <span className="tt-scorecard-v2-compliance-rule-name">{row.ruleLabel}</span>
                <span className="tt-scorecard-v2-compliance-rule-pct tabular-nums">
                  {percent != null ? `${percent}%` : "—"}
                </span>
              </div>
              <p className="tt-scorecard-v2-compliance-rule-counts">
                <span className="text-[color:var(--tt-positive)]">{row.followed} followed</span>
                <span className="text-[color:var(--tt-text-disabled)]" aria-hidden>
                  {" "}
                  ·{" "}
                </span>
                <span className="text-[color:var(--tt-negative)]">{row.violated} violated</span>
                {row.unevaluated > 0 ? (
                  <>
                    <span className="text-[color:var(--tt-text-disabled)]" aria-hidden>
                      {" "}
                      ·{" "}
                    </span>
                    <span className="text-[color:var(--tt-text-muted)]">
                      {row.unevaluated} unevaluated
                    </span>
                  </>
                ) : null}
              </p>
              {percent != null ? (
                <div
                  className="tt-scorecard-v2-bar-track--thin h-1 w-full overflow-hidden rounded-full bg-[color:var(--tt-surface-nested)]"
                  role="progressbar"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${row.ruleLabel} compliance`}
                >
                  <div
                    className={scorecardBarFillClass(percent)}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
      {showToggle ? (
        <ShowMoreLessButton
          expanded={expanded}
          onToggle={() => setExpanded((v) => !v)}
          className="mt-2 text-xs"
        />
      ) : null}
    </div>
  )
}