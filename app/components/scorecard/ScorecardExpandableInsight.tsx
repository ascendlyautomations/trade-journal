"use client"

import { useState } from "react"
import { scorecardDisplayProse } from "./scorecardDisplay"

type ScorecardExpandableInsightProps = {
  text: string
  testId?: string
  /** When false, omit top border and outer margin (nested insight rows). */
  bordered?: boolean
}

/** Compact insight row with expand/collapse (mirrors native DashboardExpandableInsightText). */
export default function ScorecardExpandableInsight({
  text,
  testId,
  bordered = true,
}: ScorecardExpandableInsightProps) {
  const [expanded, setExpanded] = useState(false)
  const prose = scorecardDisplayProse(text)

  return (
    <div
      className={
        bordered
          ? "tt-scorecard-v2-insight mt-3 border-t border-[color:var(--tt-border-subtle)] pt-3"
          : "tt-scorecard-v2-insight"
      }
      data-testid={testId}
    >
      <p
        className={
          expanded
            ? "text-sm leading-relaxed text-[color:var(--tt-text-secondary)]"
            : "line-clamp-2 text-sm leading-relaxed text-[color:var(--tt-text-secondary)]"
        }
      >
        {prose}
      </p>
      {prose.length > 120 ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-xs font-semibold text-[color:var(--tt-accent)] hover:underline"
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      ) : null}
    </div>
  )
}