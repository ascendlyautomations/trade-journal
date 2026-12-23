"use client"

import HelpHint from "@/app/components/ui/HelpHint"
import { PSYCHOLOGY_SCOPE_HELP } from "@/lib/psychology/psychologyV2HelpCopy"
import {
  displayCheckInDayCountForGate,
  displayTradeCountForGate,
  PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT,
  showsPsychologyInsightsRequirement,
  type PsychologyInsightsUnlockProgress,
} from "@/lib/psychology/unlockProgress"

function GateProgress({
  label,
  current,
  required,
  displayCurrent,
}: {
  label: string
  current: number
  required: number
  displayCurrent?: number
}) {
  const progressValue = Math.min(current, required)
  const labelValue = displayCurrent ?? progressValue
  const pct = Math.min(100, Math.round((progressValue / required) * 100))

  return (
    <div className="tt-psych-v2-gate-progress">
      <div className="tt-psych-v2-gate-progress-label-row">
        <span className="tt-psych-v2-gate-progress-label">{label}</span>
        <span className="tt-psych-v2-gate-progress-count tabular-nums">
          {labelValue}/{required}
        </span>
      </div>
      <div
        className="tt-psych-v2-gate-progress-track"
        role="progressbar"
        aria-valuenow={progressValue}
        aria-valuemin={0}
        aria-valuemax={required}
        aria-label={`${label} progress`}
      >
        <div
          className="tt-psych-v2-gate-progress-fill"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

/** Scope label + value + help — sits at the trailing edge of the analytics filter toolbar. */
export function PsychologyAnalyticsScopeCaption({
  scopeLabel,
}: {
  scopeLabel?: string | null
}) {
  return (
    <div
      className="tt-psych-v2-toolbar-scope"
      data-testid="psychologyAnalytics.toolbar.scope"
    >
      <p className="tt-psych-v2-scope-caption m-0 inline-flex max-w-full flex-wrap items-center justify-end gap-x-1 text-right">
        <span className="text-[color:var(--tt-text-muted)]">Scope</span>
        {scopeLabel ? (
          <span className="font-medium text-[color:var(--tt-text-secondary)]">
            {scopeLabel}
          </span>
        ) : null}
        <HelpHint body={PSYCHOLOGY_SCOPE_HELP} className="shrink-0" />
      </p>
    </div>
  )
}

/** Unlock progress for Insights & patterns locked state (hidden once requirements are met). */
export function PsychologyAnalyticsUnlockProgressBars({
  unlock,
}: {
  unlock: PsychologyInsightsUnlockProgress
}) {
  if (!showsPsychologyInsightsRequirement(unlock)) return null

  return (
    <div
      className="tt-psych-v2-insights-gate-progress"
      data-testid="psychologyAnalytics.progress"
    >
      <GateProgress
        label="Check-in days"
        current={unlock.tradingDayCheckInCount}
        required={PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT}
        displayCurrent={displayCheckInDayCountForGate(unlock)}
      />
      <GateProgress
        label="Scoped trades"
        current={unlock.tradeCount}
        required={PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT}
        displayCurrent={displayTradeCountForGate(unlock)}
      />
    </div>
  )
}