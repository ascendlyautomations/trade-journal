"use client"

import { useState } from "react"
import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import MobileWebFilterTrigger from "@/app/components/mobile/MobileWebFilterTrigger"
import { MOBILE_WEB_SHELL_HIDE_DESKTOP } from "@/lib/mobileWebDesignStandards"
import { buildAccountFilterOptionsFromRows } from "@/lib/tradeAccountDisplay"
import { scorecardScopeAccountPickerProps } from "@/lib/scorecard/scorecardScopeAccountPickerProps"
import type { ScorecardScopeFilters } from "@/lib/scorecard/scorecardSessionStore"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"
import MobileWebScorecardFilterSheet from "./MobileWebScorecardFilterSheet"

type Props = {
  scopeFilters: ScorecardScopeFilters
  onScopeChange: (patch: Partial<ScorecardScopeFilters>) => void
  scopeLabel: string
  accounts: DashboardAccountRow[]
  copyGroups?: CopyTradingGroup[]
}

export default function MobileWebScorecardScopeToolbar({
  scopeFilters,
  onScopeChange,
  scopeLabel,
  accounts,
  copyGroups,
}: Props) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const accountOptions = buildAccountFilterOptionsFromRows(accounts)
  const scopeActive =
    scopeFilters.accountTypeFilter !== "all" || scopeFilters.timeFilter !== "all"

  return (
  <>
      <header
        className={`${MOBILE_WEB_SHELL_HIDE_DESKTOP} flex h-11 min-w-0 items-center gap-2 px-3`}
        data-testid="scorecard.scope.toolbar.mobile"
        data-tt-scorecard-mobile-scope=""
      >
        <div className="min-w-0 flex-1 max-w-[min(100%,14rem)]">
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
        <MobileWebFilterTrigger
          onClick={() => setSheetOpen(true)}
          activeCount={scopeActive ? 1 : 0}
          ariaLabel="Scorecard scope filters"
        />
      </header>
      <MobileWebScorecardFilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        scopeFilters={scopeFilters}
        onScopeChange={onScopeChange}
        scopeLabel={scopeLabel}
      />
    </>
  )
}