"use client"

import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import CustomSelect from "@/app/components/CustomSelect"
import { buildAccountFilterOptionsFromRows } from "@/lib/tradeAccountDisplay"
import { scorecardScopeAccountPickerProps } from "@/lib/scorecard/scorecardScopeAccountPickerProps"
import type { ScorecardScopeFilters } from "@/lib/scorecard/scorecardSessionStore"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import { useMemo } from "react"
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
    <div className="tt-scorecard-v2-scope-toolbar" data-testid="scorecard.scope.toolbar">
      <div className="tt-scorecard-v2-scope-controls">
        <div className="tt-scorecard-v2-scope-slot tt-scorecard-v2-scope-slot--account">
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
        <div className="tt-scorecard-v2-scope-slot">
          <CustomSelect
            value={scopeFilters.accountTypeFilter}
            onChange={(value) => onScopeChange({ accountTypeFilter: value })}
            options={[...MODE_OPTIONS]}
            triggerClassName="tt-scorecard-v2-select-trigger"
            menuClassName="tt-scorecard-v2-portaled-menu"
          />
        </div>
        <div className="tt-scorecard-v2-scope-slot">
          <CustomSelect
            value={scopeFilters.timeFilter}
            onChange={(value) => onScopeChange({ timeFilter: value })}
            options={[...TIME_OPTIONS]}
            triggerClassName="tt-scorecard-v2-select-trigger"
            menuClassName="tt-scorecard-v2-portaled-menu"
          />
        </div>
      </div>
      <div className="tt-scorecard-v2-scope-meta">
        <p className="text-xs font-medium text-[color:var(--tt-text-secondary)]">
          Evaluation scope: <span className="text-[color:var(--tt-text)]">{scopeLabel}</span>
        </p>
        <p className="mt-1 text-[11px] leading-snug text-[color:var(--tt-text-muted)]">
          Scorecard and rules compliance use this account and timeframe. Configured rules below
          reflect your current settings and may differ from rules in effect for older trades in
          this range.
        </p>
      </div>
    </div>
  )
}