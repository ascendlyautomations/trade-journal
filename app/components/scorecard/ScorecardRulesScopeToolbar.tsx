"use client"

import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import CustomSelect from "@/app/components/CustomSelect"
import HelpHint from "@/app/components/ui/HelpHint"
import { buildAccountFilterOptionsFromRows } from "@/lib/tradeAccountDisplay"
import { scorecardScopeAccountPickerProps } from "@/lib/scorecard/scorecardScopeAccountPickerProps"
import type { ScorecardScopeFilters } from "@/lib/scorecard/scorecardSessionStore"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import { useMemo } from "react"
import { ACCOUNT_DROPDOWN_V2_TOOLBAR_ACCOUNT_SLOT_CLASS } from "@/lib/accountDropdownStyles"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"

const MODE_OPTIONS = [
  { label: "All modes", value: "all" },
  { label: "Live", value: "live" },
  { label: "Funded", value: "funded" },
  { label: "Eval", value: "eval" },
] as const

const TIME_OPTIONS = [
  { label: "All time", value: "all" },
  { label: "Today", value: "daily" },
  { label: "Last 7 days", value: "7d" },
  { label: "Last 30 days", value: "30d" },
  { label: "Last 90 days", value: "90d" },
  { label: "Last year", value: "1y" },
  { label: "This week", value: "weekly" },
  { label: "This month", value: "monthly" },
  { label: "This year", value: "yearly" },
] as const

const PORTAL_MENU_CLASS = "tt-scorecard-v2-portaled-menu fixed z-[10070] max-h-60 overflow-y-auto rounded-lg shadow-lg"

const SCOPE_HELP =
  "Scorecard and rules compliance use this account, mode, and timeframe. Configured rules below reflect your current settings and may differ from rules in effect for older trades in this range. Unevaluated checks are excluded from compliance percentages."

type Props = {
  scopeFilters: ScorecardScopeFilters
  onScopeChange: (patch: Partial<ScorecardScopeFilters>) => void
  scopeLabel: string
  accounts: DashboardAccountRow[]
  copyGroups?: CopyTradingGroup[]
}

export default function ScorecardRulesScopeToolbar({
  scopeFilters,
  onScopeChange,
  scopeLabel,
  accounts,
  copyGroups,
}: Props) {
  const accountOptions = useMemo(
    () => buildAccountFilterOptionsFromRows(accounts),
    [accounts]
  )

  return (
    <header
      className="tt-dash-v2-filter-bar-root tt-scorecard-v2-scope-toolbar-root hidden lg:block"
      data-testid="scorecard.scope.toolbar"
    >
      <div
        className="tt-trades-v2-filter-bar tt-dash-v2-filter-toolbar tt-scorecard-v2-scope-filter-bar relative z-50 flex w-full max-w-full flex-wrap items-center justify-center gap-2 overflow-visible px-2 py-2.5"
        style={{ ["--tt-control-height" as string]: "34px" }}
        role="toolbar"
        aria-label="Scorecard evaluation scope"
      >
        <div className={ACCOUNT_DROPDOWN_V2_TOOLBAR_ACCOUNT_SLOT_CLASS}>
          <TradeAccountPicker
            {...scorecardScopeAccountPickerProps({
              accountFilter: scopeFilters.accountFilter,
              onAccountFilterChange: (value) =>
                onScopeChange({ accountFilter: value }),
              filterOptions: accountOptions,
              copyGroups,
            })}
          />
        </div>
        <div className="min-w-0 w-full max-w-[7rem] shrink-0 sm:w-[7rem]">
          <CustomSelect
            value={scopeFilters.accountTypeFilter}
            onChange={(value) => onScopeChange({ accountTypeFilter: value })}
            className="h-full w-full min-h-0"
            triggerClassName="tt-trades-v2-toolbar-select tt-mobile-web-hit-y h-full w-full min-h-0"
            menuClassName={PORTAL_MENU_CLASS}
            options={[...MODE_OPTIONS]}
          />
        </div>
        <div className="min-w-0 w-full max-w-[8.5rem] shrink-0 sm:w-[8.5rem]">
          <CustomSelect
            value={scopeFilters.timeFilter}
            onChange={(value) => onScopeChange({ timeFilter: value })}
            className="h-full w-full min-h-0"
            triggerClassName="tt-trades-v2-toolbar-select tt-mobile-web-hit-y h-full w-full min-h-0"
            menuClassName={PORTAL_MENU_CLASS}
            options={[...TIME_OPTIONS]}
          />
        </div>
        <p className="tt-scorecard-v2-scope-caption tt-scorecard-v2-scope-caption--inline">
          <span className="text-[color:var(--tt-text-muted)]">Scope:</span>{" "}
          <span className="font-medium text-[color:var(--tt-text-secondary)]">{scopeLabel}</span>
          <HelpHint body={SCOPE_HELP} className="ml-1.5 align-middle" />
        </p>
      </div>
    </header>
  )
}