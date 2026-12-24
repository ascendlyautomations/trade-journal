"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { Sparkles } from "lucide-react"
import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import MobileWebFilterTrigger from "@/app/components/mobile/MobileWebFilterTrigger"
import { MOBILE_WEB_SHELL_HIDE_DESKTOP } from "@/lib/mobileWebDesignStandards"
import { buildAccountFilterOptionsFromRows } from "@/lib/tradeAccountDisplay"
import { psychologyScopeAccountPickerProps } from "@/lib/psychology/psychologyScopeAccountPickerProps"
import type { PsychologyAnalyticsScopePrefs } from "@/lib/psychology/psychologyAnalyticsScopePrefs"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"
import MobileWebPsychologyFilterSheet from "./MobileWebPsychologyFilterSheet"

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
  showCoachNav?: boolean
  toolbarVariant?: "analytics" | "coach"
  scopeLabel?: string | null
  timeframeLabel: string
  onOpenTimeframe: () => void
}

export default function MobileWebPsychologyScopeToolbar({
  prefs,
  onPrefsChange,
  accounts,
  isPro,
  copyGroups,
  onRequestCopyGroups,
  showCoachNav = false,
  toolbarVariant = "analytics",
  scopeLabel,
  timeframeLabel,
  onOpenTimeframe,
}: Props) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const isCoachToolbar = toolbarVariant === "coach"
  const accountOptions = useMemo(
    () => buildAccountFilterOptionsFromRows(accounts),
    [accounts]
  )
  const scopeActive =
    prefs.accountTypeFilter !== "all" ||
    prefs.timeFilter !== "all" ||
    Boolean(prefs.hasUserSelectedTimeframe)

  const iconLinkClass =
    "tt-mobile-web-hit flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text)]"

  return (
    <>
      <header
        className={`${MOBILE_WEB_SHELL_HIDE_DESKTOP} flex min-h-11 min-w-0 items-center gap-2 px-3`}
        data-testid="psychologyAnalytics.scope.toolbar.mobile"
      >
        <div className="min-w-0 flex-1 max-w-[min(100%,14rem)]">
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
          />
        </div>
        <MobileWebFilterTrigger
          onClick={() => setSheetOpen(true)}
          activeCount={scopeActive ? 1 : 0}
          ariaLabel="Psychology scope filters"
        />
        {!isCoachToolbar ? (
          <Link
            href="/check-in-history"
            className={iconLinkClass}
            aria-label="Check-in history"
            data-testid="psychologyAnalytics.checkInHistory"
          >
            <span className="text-[11px] font-semibold leading-none">Check-in</span>
          </Link>
        ) : null}
        {showCoachNav ? (
          <Link
            href="/psychology/coach"
            className={iconLinkClass}
            aria-label="Psychology Coach"
            data-testid="psychologyCoach.open"
          >
            <Sparkles className="h-4 w-4 shrink-0 opacity-90" strokeWidth={1.75} aria-hidden />
          </Link>
        ) : isCoachToolbar ? (
          <Link
            href="/check-in-history"
            className={iconLinkClass}
            aria-label="Check-in history"
            data-testid="psychologyAnalytics.checkInHistory"
          >
            <span className="text-[11px] font-semibold leading-none">Check-in</span>
          </Link>
        ) : null}
      </header>
      <MobileWebPsychologyFilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        prefs={prefs}
        onPrefsChange={onPrefsChange}
        timeframeLabel={timeframeLabel}
        onOpenTimeframe={onOpenTimeframe}
        scopeLabel={scopeLabel}
      />
    </>
  )
}