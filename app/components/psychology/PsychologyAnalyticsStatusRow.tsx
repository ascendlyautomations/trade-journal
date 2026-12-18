"use client"

import HelpHint from "@/app/components/ui/HelpHint"
import { PSYCHOLOGY_SCOPE_HELP } from "@/lib/psychology/psychologyV2HelpCopy"
import { PSYCHOLOGY_UNLOCK_OVERVIEW_COPY } from "@/lib/psychology/psychologyProgressMessaging"
import {
  displayCheckInDayCountForGate,
  displayTradeCountForGate,
  PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT,
  showsPsychologyInsightsRequirement,
  type PsychologyInsightsUnlockProgress,
} from "@/lib/psychology/unlockProgress"

type Props = {
  scopeLabel: string | null | undefined
  unlock: PsychologyInsightsUnlockProgress
}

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
    <div className="tt-psych-v2-gate-progress min-w-[8.5rem] flex-1">
      <div className="flex items-baseline justify-between gap-2 text-[11px] leading-tight text-[color:var(--tt-text-muted)]">
        <span>{label}</span>
        <span className="shrink-0 tabular-nums font-medium text-[color:var(--tt-text-secondary)]">
          {labelValue}/{required}
        </span>
      </div>
      <div
        className="tt-psych-v2-gate-progress-track mt-1"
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

export default function PsychologyAnalyticsStatusRow({
  scopeLabel,
  unlock,
}: Props) {
  const needsUnlock = showsPsychologyInsightsRequirement(unlock)

  return (
    <div
      className="tt-psych-v2-status-row"
      data-testid="psychologyAnalytics.statusRow"
    >
      <div className="tt-psych-v2-status-row__scope min-w-0">
        {scopeLabel ? (
          <p className="tt-psych-v2-scope-caption m-0 inline-flex flex-wrap items-center gap-x-1">
            <span className="text-[color:var(--tt-text-muted)]">Scope</span>
            <span className="font-medium text-[color:var(--tt-text-secondary)]">
              {scopeLabel}
            </span>
            <HelpHint body={PSYCHOLOGY_SCOPE_HELP} className="shrink-0" />
          </p>
        ) : (
          <span className="text-xs text-[color:var(--tt-text-muted)]">Scope</span>
        )}
      </div>

      <div
        className="tt-psych-v2-status-row__eligibility min-w-0 text-right"
        data-testid={
          needsUnlock ? "psychologyAnalytics.progress" : "psychologyAnalytics.eligibility"
        }
      >
        {needsUnlock ? (
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <p className="m-0 max-w-md text-[11px] leading-snug text-[color:var(--tt-text-muted)] sm:text-right">
              {PSYCHOLOGY_UNLOCK_OVERVIEW_COPY}
            </p>
            <div className="flex w-full max-w-sm flex-col gap-2 sm:ml-auto">
              <GateProgress
                label="Journal check-in days"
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
          </div>
        ) : (
          <p className="m-0 text-xs font-medium text-[color:var(--tt-positive)]">
            Deeper comparisons unlocked
          </p>
        )}
      </div>
    </div>
  )
}