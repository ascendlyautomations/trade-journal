"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { Sparkles } from "lucide-react"
import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import CustomSelect from "@/app/components/CustomSelect"
import HelpHint from "@/app/components/ui/HelpHint"
import DashboardTimeframePicker, {
  syncTimeframeDisplayLabel,
} from "@/app/components/dashboard/DashboardTimeframePicker"
import { buildAccountFilterOptionsFromRows } from "@/lib/tradeAccountDisplay"
import { psychologyScopeAccountPickerProps } from "@/lib/psychology/psychologyScopeAccountPickerProps"
import type { PsychologyAnalyticsScopePrefs } from "@/lib/psychology/psychologyAnalyticsScopePrefs"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"
import { PSYCHOLOGY_SCOPE_HELP } from "@/lib/psychology/psychologyV2HelpCopy"

const MODE_OPTIONS = [
  { label: "All modes", value: "all" },
  { label: "Live", value: "live" },
  { label: "Funded", value: "funded" },
  { label: "Eval", value: "eval" },
] as const

const PORTAL_MENU_CLASS =
  "tt-trades-v2-portaled-menu fixed z-[10070] max-h-60 overflow-y-auto rounded-lg shadow-lg"

const TOOLBAR_GHOST =
  "tt-dash-v2-btn-ghost inline-flex h-[34px] min-h-[34px] max-h-[34px] shrink-0 items-center gap-1.5 px-3"

type AccountRow = Pick<
  DashboardAccountRow,
  "id" | "account_name" | "account_size" | "mode"
>

type Props = {
  prefs: PsychologyAnalyticsScopePrefs
  onPrefsChange: (prefs: PsychologyAnalyticsScopePrefs) => void
  accounts: readonly AccountRow[]
  isPro: boolean
  copyGroups: readonly CopyTradingGroup[]
  onRequestCopyGroups?: () => void
  scopeLabel?: string | null
  /** Analytics toolbar: compact link to Psychology Coach. */
  showCoachNav?: boolean
}

export default function PsychologyAnalyticsV2ScopeToolbar({
  prefs,
  onPrefsChange,
  accounts,
  isPro,
  copyGroups,
  onRequestCopyGroups,
  scopeLabel,
  showCoachNav = false,
}: Props) {
  const accountOptions = useMemo(
    () => buildAccountFilterOptionsFromRows(accounts),
    [accounts]
  )
  const [timeframeOpen, setTimeframeOpen] = useState(false)
  const [timeframeLabel, setTimeframeLabel] = useState(() =>
    syncTimeframeDisplayLabel(prefs.timeFilter, prefs.selectedDate ?? "")
  )

  useEffect(() => {
    setTimeframeLabel(
      syncTimeframeDisplayLabel(prefs.timeFilter, prefs.selectedDate ?? "")
    )
  }, [prefs.timeFilter, prefs.selectedDate])

  return (
    <div className="tt-psych-v2-filter-bar-root" data-testid="psychologyAnalytics.filterBar">
      <div
        className="tt-trades-v2-filter-bar tt-dash-v2-filter-toolbar relative z-50 flex w-full max-w-full flex-wrap items-center justify-center gap-2 overflow-visible px-2 py-3"
        style={{ ["--tt-control-height" as string]: "34px" }}
        role="toolbar"
        aria-label="Psychology evaluation scope"
      >
        <div className="tt-dash-v2-filter-toolbar__account min-w-0 w-full max-w-[9.5rem] shrink-0 sm:w-[9.5rem]">
          <TradeAccountPicker
            {...psychologyScopeAccountPickerProps({
              accountFilter: prefs.accountFilter,
              onAccountFilterChange: (value) =>
                onPrefsChange({ ...prefs, accountFilter: value }),
              filterOptions: accountOptions,
              copyGroups: [...copyGroups],
              isPro,
              onPickerOpen: onRequestCopyGroups,
            })}
            className="h-full w-full min-h-0"
          />
        </div>
        <div className="tt-dash-v2-filter-toolbar__mode min-w-0 w-full max-w-[7rem] shrink-0 sm:w-[7rem]">
          <CustomSelect
            value={prefs.accountTypeFilter}
            onChange={(value) => onPrefsChange({ ...prefs, accountTypeFilter: value })}
            options={[...MODE_OPTIONS]}
            className="h-full w-full min-h-0"
            triggerClassName="tt-trades-v2-toolbar-select tt-mobile-web-hit-y h-full w-full min-h-0"
            menuClassName={PORTAL_MENU_CLASS}
          />
        </div>
        <div className="tt-dash-v2-filter-toolbar__timeframe min-w-0 w-full max-w-[8rem] shrink-0 sm:w-[8rem]">
          <button
            type="button"
            className={`${TOOLBAR_GHOST} tt-trades-v2-timeframe-btn h-[34px] w-full min-w-0 truncate`}
            title={timeframeLabel}
            onClick={() => setTimeframeOpen(true)}
          >
            {timeframeLabel}
          </button>
        </div>
        <Link
          href="/check-in-history"
          className={`${TOOLBAR_GHOST} text-[length:var(--tt-font-caption)] font-[number:var(--tt-weight-medium)]`}
          data-testid="psychologyAnalytics.checkInHistory"
        >
          Check-in history
        </Link>
        {scopeLabel ? (
          <p className="tt-psych-v2-scope-caption tt-psych-v2-scope-caption--inline shrink-0">
            <span className="text-[color:var(--tt-text-muted)]">Scope:</span>{" "}
            <span className="font-medium text-[color:var(--tt-text-secondary)]">{scopeLabel}</span>
            <HelpHint body={PSYCHOLOGY_SCOPE_HELP} className="ml-1.5 align-middle" />
          </p>
        ) : null}
        {showCoachNav ? (
          <Link
            href="/psychology/coach"
            className="tt-psych-v2-coach-btn tt-psych-v2-coach-btn--toolbar shrink-0"
            data-testid="psychologyCoach.open"
          >
            <Sparkles className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
            Psychology Coach
          </Link>
        ) : null}
      </div>
      <DashboardTimeframePicker
        open={timeframeOpen}
        onClose={() => setTimeframeOpen(false)}
        presentation="modal"
        timeframe={prefs.timeFilter}
        onTimeframeChange={(value) =>
          onPrefsChange({
            ...prefs,
            timeFilter: value,
            hasUserSelectedTimeframe: true,
          })
        }
        selectedDate={prefs.selectedDate ?? ""}
        onSelectedDateChange={(value) => onPrefsChange({ ...prefs, selectedDate: value })}
        customRangeStart={prefs.customRangeStart ?? ""}
        customRangeEnd={prefs.customRangeEnd ?? ""}
        onCustomRangeApply={(start, end) =>
          onPrefsChange({
            ...prefs,
            timeFilter: "custom",
            customRangeStart: start,
            customRangeEnd: end,
            hasUserSelectedTimeframe: true,
          })
        }
      />
    </div>
  )
}