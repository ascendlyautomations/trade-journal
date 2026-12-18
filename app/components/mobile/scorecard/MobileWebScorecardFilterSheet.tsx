"use client"

import CustomSelect from "@/app/components/CustomSelect"
import HelpHint from "@/app/components/ui/HelpHint"
import MobileWebBottomSheet from "@/app/components/mobile/MobileWebBottomSheet"
import { MOBILE_WEB_SECTION_LABEL } from "@/lib/mobileWebDesignStandards"
import { SELECT_FILTER_TRIGGER_CLASS } from "@/lib/accountDropdownStyles"
import type { ScorecardScopeFilters } from "@/lib/scorecard/scorecardSessionStore"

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

const SCOPE_HELP =
  "Scorecard and rules compliance use this account, mode, and timeframe. Configured rules below reflect your current settings and may differ from rules in effect for older trades in this range."

type Props = {
  open: boolean
  onClose: () => void
  scopeFilters: ScorecardScopeFilters
  onScopeChange: (patch: Partial<ScorecardScopeFilters>) => void
  scopeLabel: string
}

export default function MobileWebScorecardFilterSheet({
  open,
  onClose,
  scopeFilters,
  onScopeChange,
  scopeLabel,
}: Props) {
  return (
    <MobileWebBottomSheet
      open={open}
      onClose={onClose}
      title="Scorecard scope"
      titleId="mobile-web-scorecard-filter-title"

    >
      <div className="space-y-5">
        <section>
          <h3 className={`mb-2 ${MOBILE_WEB_SECTION_LABEL}`}>Mode</h3>
          <CustomSelect
            value={scopeFilters.accountTypeFilter}
            onChange={(value) => onScopeChange({ accountTypeFilter: value })}
            className="w-full"
            triggerClassName={SELECT_FILTER_TRIGGER_CLASS}
            options={[...MODE_OPTIONS]}
          />
        </section>
        <section>
          <h3 className={`mb-2 ${MOBILE_WEB_SECTION_LABEL}`}>Timeframe</h3>
          <CustomSelect
            value={scopeFilters.timeFilter}
            onChange={(value) => onScopeChange({ timeFilter: value })}
            className="w-full"
            triggerClassName={SELECT_FILTER_TRIGGER_CLASS}
            options={[...TIME_OPTIONS]}
          />
        </section>
        <p className="text-sm text-[color:var(--tt-text-secondary)]">
          <span className="text-[color:var(--tt-text-muted)]">Scope:</span>{" "}
          <span className="font-medium">{scopeLabel}</span>
          <HelpHint body={SCOPE_HELP} className="ml-1.5 align-middle" />
        </p>
      </div>
    </MobileWebBottomSheet>
  )
}