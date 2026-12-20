"use client"

import Link from "next/link"
import { buildPostUnlockInsightGapMessages } from "@/lib/psychology/psychologyProgressMessaging"
import {
  displayCheckInDayCountForGate,
  displayTradeCountForGate,
  PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT,
  showsPsychologyInsightsRequirement,
  type PsychologyInsightsUnlockProgress,
} from "@/lib/psychology/unlockProgress"
import type {
  PsychologyAnalyticsReport,
  PsychologyReportTrade,
} from "@/lib/psychology/reports/types"
import { psychologyInsightsDisclaimerText } from "@/app/components/psychology/PsychologyAnalyticsOverview"

type Props = {
  unlock: PsychologyInsightsUnlockProgress
  report: PsychologyAnalyticsReport
  journalTrades: readonly PsychologyReportTrade[]
}

export default function PsychologyAnalyticsInsightsEmptyState({
  unlock,
  report,
  journalTrades,
}: Props) {
  const gateActive = showsPsychologyInsightsRequirement(unlock)
  const gapMessages = gateActive
    ? []
    : buildPostUnlockInsightGapMessages(report, journalTrades)

  return (
    <div className="tt-psych-v2-card" data-testid="psychologyAnalytics.insights.empty">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="tt-psych-v2-section-title m-0">Insights &amp; patterns</h2>
        <button
          type="button"
          className="tt-psych-v2-info-btn"
          aria-label="About psychology insights"
          title={psychologyInsightsDisclaimerText()}
        >
          i
        </button>
      </div>

      {gateActive ? (
        <div className="tt-psych-v2-insights-locked-compact" data-testid="psychologyAnalytics.insights.locked">
          <p className="m-0 text-xs leading-relaxed text-[color:var(--tt-text-secondary)]">
            Complete the requirements above to unlock personalized insight cards.
          </p>
          <p className="m-0 mt-2 text-xs tabular-nums text-[color:var(--tt-text-muted)]">
            {displayCheckInDayCountForGate(unlock)}/{PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT}{" "}
            journal days · {displayTradeCountForGate(unlock)}/
            {PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT} scoped trades
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/check-in-history" className="tt-psych-v2-link-btn">
              Check-in history
            </Link>
            <Link href="/trades" className="tt-psych-v2-link-btn">
              Log trades
            </Link>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-1 text-sm text-[color:var(--tt-text-secondary)]">
            Unique interpretations appear here when they add context beyond the
            comparison charts. Nothing new to show yet — keep logging matched
            check-ins and psychology tags on trade days.
          </p>
          {gapMessages.length > 0 ? (
            <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm text-[color:var(--tt-text-muted)]">
              {gapMessages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  )
}