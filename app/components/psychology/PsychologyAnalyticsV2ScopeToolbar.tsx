"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import CustomSelect from "@/app/components/CustomSelect"
import DashboardTimeframePicker, {
  syncTimeframeDisplayLabel,
} from "@/app/components/dashboard/DashboardTimeframePicker"
import { buildAccountFilterOptionsFromRows } from "@/lib/tradeAccountDisplay"
import { psychologyScopeAccountPickerProps } from "@/lib/psychology/psychologyScopeAccountPickerProps"
import type { PsychologyAnalyticsScopePrefs } from "@/lib/psychology/psychologyAnalyticsScopePrefs"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"

const MODE_OPTIONS = [
  { label: "All modes", value: "all" },
  { label: "Live", value: "live" },
  { label: "Funded", value: "funded" },
  { label: "Eval", value: "eval" },
] as const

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
}

export default function PsychologyAnalyticsV2ScopeToolbar({
  prefs,
  onPrefsChange,
  accounts,
  isPro,
  copyGroups,
  onRequestCopyGroups,
  scopeLabel,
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
    <div
      className="tt-psych-v2-scope-toolbar"
      data-testid="psychologyAnalytics.filterBar"
    >
      <div className="tt-psych-v2-toolbar-wrap">
        <div className="tt-psych-v2-toolbar">
          <div className="tt-psych-v2-toolbar-slot tt-psych-v2-toolbar-slot--account">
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
          <div className="tt-psych-v2-toolbar-slot">
            <CustomSelect
              value={prefs.accountTypeFilter}
              onChange={(value) =>
                onPrefsChange({ ...prefs, accountTypeFilter: value })
              }
              options={[...MODE_OPTIONS]}
              triggerClassName="tt-psych-v2-select-trigger"
              menuClassName="tt-psych-v2-portaled-menu"
            />
          </div>
          <div className="tt-psych-v2-toolbar-slot tt-psych-v2-toolbar-slot--time">
            <button
              type="button"
              className="tt-psych-v2-select-trigger w-full min-w-0 truncate text-left"
              title={timeframeLabel}
              onClick={() => setTimeframeOpen(true)}
            >
              {timeframeLabel}
            </button>
          </div>
          <Link
            href="/check-in-history"
            className="tt-psych-v2-history-btn shrink-0"
            data-testid="psychologyAnalytics.checkInHistory"
          >
            Check-in history
          </Link>
        </div>
      </div>
      {scopeLabel ? (
        <p className="tt-psych-v2-scope-label">
          Scope: <span>{scopeLabel}</span>
        </p>
      ) : null}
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
        onSelectedDateChange={(value) =>
          onPrefsChange({ ...prefs, selectedDate: value })
        }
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