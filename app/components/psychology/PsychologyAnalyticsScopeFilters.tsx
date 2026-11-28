"use client"

import Link from "next/link"
import TradeFilterBar from "@/app/components/TradeFilterBar"
import { buildAccountFilterOptionsFromRows } from "@/lib/tradeAccountDisplay"
import type { PsychologyAnalyticsScopePrefs } from "@/lib/psychology/psychologyAnalyticsScopePrefs"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"

type AccountRow = {
  id: string
  account_name?: string | null
  account_size?: string | null
  mode?: string | null
}

type PsychologyAnalyticsScopeFiltersProps = {
  prefs: PsychologyAnalyticsScopePrefs
  onPrefsChange: (prefs: PsychologyAnalyticsScopePrefs) => void
  accounts: readonly AccountRow[]
  isPro: boolean
  copyGroups: readonly CopyTradingGroup[]
  onRequestCopyGroups?: () => void
}

export default function PsychologyAnalyticsScopeFilters({
  prefs,
  onPrefsChange,
  accounts,
  isPro,
  copyGroups,
  onRequestCopyGroups,
}: PsychologyAnalyticsScopeFiltersProps) {
  const accountOptions = buildAccountFilterOptionsFromRows(accounts)

  return (
    <div
      className="flex flex-wrap items-center gap-2 max-md:flex-col max-md:items-stretch"
      data-testid="psychologyAnalytics.filterBar"
    >
      <div className="min-w-0 flex-1">
        <TradeFilterBar
          accounts={accountOptions}
          accountFilter={prefs.accountFilter}
          onAccountChange={(value) => onPrefsChange({ ...prefs, accountFilter: value })}
          accountTypeFilter={prefs.accountTypeFilter}
          onAccountTypeChange={(value) =>
            onPrefsChange({ ...prefs, accountTypeFilter: value })
          }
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
          isPro={isPro}
          copyGroups={[...copyGroups]}
          onAccountPickerOpen={onRequestCopyGroups}
          fullWidth
          accountPickerLayout="dashboard"
          trailingEnd={
            <Link
              href="/check-in-history"
              className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-blue-400 hover:bg-white/10"
              data-testid="psychologyAnalytics.checkInHistory"
            >
              History
            </Link>
          }
        />
      </div>
    </div>
  )
}