"use client"

import { useEffect, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { DASHBOARD_MOBILE_TIMEFRAME_BTN_CLASS } from "@/app/components/dashboard/dashboardHeaderMobileUi"
import { DASHBOARD_MOBILE_FILTER_SHELL_CLASS } from "@/app/components/dashboard/dashboardMobileUi"
import DashboardTimeframePicker, {
  syncTimeframeDisplayLabel,
} from "@/app/components/dashboard/DashboardTimeframePicker"
import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import CustomSelect from "@/app/components/CustomSelect"
import {
  ACCOUNT_DROPDOWN_V2_TOOLBAR_ACCOUNT_SLOT_CLASS,
  SELECT_FILTER_TRIGGER_CLASS,
} from "@/lib/accountDropdownStyles"
import { cn } from "@/app/components/ui/cn"
import {
  FILTER_BAR_LEGACY_SHELL_CLASS,
  FILTER_TOOLBAR_GHOST_BUTTON_MOBILE_CLASS,
} from "@/lib/filterBarChrome"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import {
  DASHBOARD_ALL_TIMEFRAME_LABEL,
  dashboardTimeframeCapsuleLabel,
} from "@/lib/dashboardTimeframeLabels"

/** Shared with account pickers — same destination as the filter bar action. */
export const MANAGE_ACCOUNTS_SETTINGS_HREF = "/settings#trading-accounts" as const
export const MANAGE_ACCOUNTS_VALUE = "__manage_accounts__"

const MODE_OPTIONS = [
  { label: "All Modes", value: "all" },
  { label: "Live", value: "live" },
  { label: "Funded", value: "funded" },
  { label: "Eval", value: "eval" },
] as const

export function navigateToManageAccounts(
  router: ReturnType<typeof useRouter>
) {
  router.push(MANAGE_ACCOUNTS_SETTINGS_HREF)
}

export type TradeFilterBarProps = {
  accounts: Array<{
    value: string
    label: string
    accountType?: string | null
  }>
  accountFilter: string
  onAccountChange: (value: string) => void
  accountTypeFilter: string
  onAccountTypeChange: (value: string) => void
  timeframe: string
  onTimeframeChange: (value: string) => void
  selectedDate: string
  onSelectedDateChange: (value: string) => void
  /** Custom range (YYYY-MM-DD), used when timeframe is `custom` */
  customRangeStart?: string
  customRangeEnd?: string
  onCustomRangeApply?: (start: string, end: string) => void
  /** Contextual tour anchor for account + timeframe controls. */
  tourTargetId?: string
  /** Prepended controls (e.g. Trade History win/loss toggle) */
  leading?: ReactNode
  /**
   * When true with `leading`, pins leading on the left at md+ without shifting
   * centered controls — used for dashboard Plan badge (desktop/tablet only).
   */
  leadingOverlay?: boolean
  /** Rendered immediately before the account selector (dashboard Add Trade, desktop). */
  beforeAccountSelect?: ReactNode
  /** Rendered to the right of the account selector on mobile (dashboard "+" action). */
  accountSelectAccessory?: ReactNode
  /** Appended controls (e.g. Public Trades, performance share) */
  trailing?: ReactNode
  /** Pinned to the bar’s right edge on desktop (e.g. Trades list/photos toggle). */
  trailingEnd?: ReactNode
  /** PRO copy trading groups for unified account picker */
  isPro?: boolean
  copyGroups?: CopyTradingGroup[]
  /** Called when the account picker menu opens (lazy-load copy groups). */
  onAccountPickerOpen?: () => void
  /** Shown beside “All Modes” on small screens only */
  settingsNextToModes?: ReactNode
  /** Optional compact control shown beside “All Modes” on mobile */
  publicNextToModes?: ReactNode
  /**
   * Optional control immediately left of the Timeframe button on mobile
   * three-row layout (native Dashboard Trades shortcut). Hidden on md+.
   */
  beforeTimeframe?: ReactNode
  /** Outer wrapper, e.g. mb-5 w-full */
  className?: string
  /** Unused layout hint for pages that differentiate usage */
  variant?: string
  /** Dashboard-only mobile three-row layout; desktop remains unchanged */
  mobileThreeRowLayout?: boolean
  /** Trades page: full-width row, no centered shrink-wrap */
  fullWidth?: boolean
  /** Dashboard header uses a slightly wider account dropdown. */
  accountPickerLayout?: "default" | "dashboard"
}

export default function TradeFilterBar({
  accounts,
  accountFilter,
  onAccountChange,
  accountTypeFilter,
  onAccountTypeChange,
  timeframe,
  onTimeframeChange,
  selectedDate,
  onSelectedDateChange,
  customRangeStart = "",
  customRangeEnd = "",
  onCustomRangeApply,
  leading,
  leadingOverlay = false,
  beforeAccountSelect,
  accountSelectAccessory,
  trailing,
  trailingEnd,
  settingsNextToModes,
  publicNextToModes,
  beforeTimeframe,
  className = "",
  variant: _variant,
  mobileThreeRowLayout = false,
  fullWidth = false,
  accountPickerLayout = "default",
  isPro = false,
  copyGroups = [],
  onAccountPickerOpen,
  tourTargetId,
}: TradeFilterBarProps) {
  const isTradesVariant = _variant === "trades"
  const [timeframeOpen, setTimeframeOpen] = useState(false)
  const [selectedTimeframe, setSelectedTimeframe] = useState(
    DASHBOARD_ALL_TIMEFRAME_LABEL
  )

  useEffect(() => {
    setSelectedTimeframe(syncTimeframeDisplayLabel(timeframe, selectedDate))
  }, [timeframe, selectedDate])

  const timeframeButtonLabel = isTradesVariant
    ? dashboardTimeframeCapsuleLabel({
        timeframe,
        selectedDate,
        customRangeStart,
        customRangeEnd,
      })
    : selectedTimeframe === DASHBOARD_ALL_TIMEFRAME_LABEL
      ? "Timeframe"
      : selectedTimeframe

  const resolvedAccountPickerLayout = isTradesVariant
    ? "v2"
    : accountPickerLayout

  function renderAccountSelect(className = "") {
    return (
      <TradeAccountPicker
        className={className}
        accounts={[]}
        isPro={isPro}
        copyGroups={copyGroups}
        filterValue={accountFilter}
        filterOptions={accounts}
        onFilterChange={onAccountChange}
        filterPlaceholder="All Accounts"
        showExternalCreateButton={false}
        onPickerOpen={onAccountPickerOpen}
        filterLayout={resolvedAccountPickerLayout}
      />
    )
  }

  function renderLeading() {
    if (!leading) return null
    if (!leadingOverlay) return leading

    return (
      <div className="pointer-events-none absolute inset-y-0 left-3 z-10 hidden items-center md:flex md:left-4">
        <div className="pointer-events-auto">{leading}</div>
      </div>
    )
  }

  return (
    <>
      <div
        className={
          fullWidth
            ? `w-full flex flex-wrap items-center justify-center gap-3 ${className}`
            : `flex w-full justify-center ${className}`
        }
      >
        {fullWidth ? (
          <div
            {...(tourTargetId
              ? { "data-tt-tour-target": tourTargetId }
              : {})}
            className={
              isTradesVariant
                ? "tt-trades-v2-filter-bar tt-trades-v2-primary-toolbar relative z-50 w-full min-w-0 max-w-full overflow-hidden px-4 py-3"
                : `relative z-50 flex max-w-full overflow-visible w-full flex-col gap-3 md:flex-row md:items-center md:justify-center md:gap-2 md:px-4 md:py-3 ${FILTER_BAR_LEGACY_SHELL_CLASS} flex flex-wrap items-center justify-center gap-2 md:flex-wrap${trailingEnd ? " md:pr-[8.5rem]" : ""}`
            }
          >
            {!isTradesVariant && trailingEnd ? (
              <div className="pointer-events-none absolute inset-y-0 right-3 z-20 hidden items-center md:flex">
                <div className="pointer-events-auto">{trailingEnd}</div>
              </div>
            ) : null}
            {isTradesVariant ? (
              <>
                <div className="tt-trades-v2-primary-toolbar__leading shrink-0">
                  {leading}
                </div>
                <div
                  className={`tt-trades-v2-primary-toolbar__account min-w-0 ${ACCOUNT_DROPDOWN_V2_TOOLBAR_ACCOUNT_SLOT_CLASS}`}
                >
                  {renderAccountSelect()}
                </div>
                <div className="tt-trades-v2-primary-toolbar__scopes min-w-0">
                  <div className="tt-trades-v2-primary-toolbar__mode shrink-0">
                    <CustomSelect
                      value={accountTypeFilter}
                      onChange={onAccountTypeChange}
                      className="h-full w-full"
                      triggerClassName="tt-trades-v2-toolbar-select tt-mobile-web-hit-y"
                      menuClassName="tt-trades-v2-portaled-menu fixed z-[10070] max-h-60 overflow-x-hidden overflow-y-auto rounded-lg shadow-lg"
                      options={[...MODE_OPTIONS]}
                    />
                  </div>
                  <div className="tt-trades-v2-primary-toolbar__timeframe min-w-0">
                    <button
                      type="button"
                      onClick={() => setTimeframeOpen(true)}
                      title={timeframeButtonLabel}
                      className="tt-dash-v2-btn-ghost tt-trades-v2-timeframe-btn h-[34px] w-full min-w-0"
                    >
                      <span className="block truncate">{timeframeButtonLabel}</span>
                    </button>
                  </div>
                </div>
                {trailing ? (
                  <div className="tt-trades-v2-primary-toolbar__trailing shrink-0">
                    {trailing}
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <div className="flex justify-center">{renderLeading()}</div>

                {accountSelectAccessory ? (
                  <div className="flex w-full min-w-0 items-center gap-2 md:w-auto">
                    <div className="min-w-0 flex-1 md:flex-none">
                      {renderAccountSelect()}
                    </div>
                    <div className="shrink-0 md:hidden">{accountSelectAccessory}</div>
                  </div>
                ) : (
                  <div className="w-full md:w-auto">{renderAccountSelect()}</div>
                )}

                <div className="flex w-full min-w-0 gap-2 md:w-auto md:items-center">
                  <div className="flex-1 md:flex-none">
                    <CustomSelect
                      value={accountTypeFilter}
                      onChange={onAccountTypeChange}
                      className="md:w-auto"
                      triggerClassName={SELECT_FILTER_TRIGGER_CLASS}
                      options={[...MODE_OPTIONS]}
                    />
                  </div>
                  <div className="flex-1 md:flex-none">
                    <button
                      type="button"
                      onClick={() => setTimeframeOpen(true)}
                      className={FILTER_TOOLBAR_GHOST_BUTTON_MOBILE_CLASS}
                    >
                      {timeframeButtonLabel}
                    </button>
                  </div>
                </div>

                <div className="flex w-full gap-2 justify-between md:w-auto md:justify-center">
                  {trailing}
                </div>
              </>
            )}
          </div>
        ) : (
          <div
            {...(tourTargetId
              ? { "data-tt-tour-target": tourTargetId }
              : {})}
            className={
              mobileThreeRowLayout
                ? `flex w-full max-w-full flex-col items-stretch gap-2 ${FILTER_BAR_LEGACY_SHELL_CLASS} ${DASHBOARD_MOBILE_FILTER_SHELL_CLASS} md:flex-row md:flex-wrap md:items-center md:justify-center lg:flex-nowrap`
                : `${FILTER_BAR_LEGACY_SHELL_CLASS} flex max-w-full flex-wrap items-center justify-center gap-2 lg:flex-nowrap`
            }
          >
            {renderLeading()}

            {beforeAccountSelect ? (
              <div className="hidden md:contents">{beforeAccountSelect}</div>
            ) : null}

            {accountSelectAccessory ? (
              <div className="flex w-full min-w-0 items-center gap-2 md:contents">
                <div className="min-w-0 flex-1 md:contents">
                  {renderAccountSelect()}
                </div>
                <div className="shrink-0 md:hidden">{accountSelectAccessory}</div>
              </div>
            ) : mobileThreeRowLayout ? (
              <div className="w-full min-w-0 md:contents">
                {renderAccountSelect()}
              </div>
            ) : (
              renderAccountSelect()
            )}

            {settingsNextToModes || publicNextToModes ? (
              <div
                className={`flex w-full min-w-0 items-stretch gap-2 md:block md:w-auto ${
                  mobileThreeRowLayout ? "justify-stretch" : "justify-center"
                }`}
              >
                <div
                  className={`min-w-0 md:w-auto md:flex-none ${
                    mobileThreeRowLayout ? "flex-1" : "flex-[1.5]"
                  }`}
                >
                  <CustomSelect
                    value={accountTypeFilter}
                    onChange={onAccountTypeChange}
                    className="md:w-auto"
                    triggerClassName={SELECT_FILTER_TRIGGER_CLASS}
                    options={[...MODE_OPTIONS]}
                  />
                </div>
                {publicNextToModes ? (
                  <div
                    className={`flex min-w-0 items-stretch justify-center md:hidden ${
                      mobileThreeRowLayout ? "flex-1" : "shrink-0"
                    }`}
                  >
                    {publicNextToModes}
                  </div>
                ) : null}
                {settingsNextToModes ? (
                  <div
                    className={`flex items-stretch justify-center md:hidden ${
                      mobileThreeRowLayout ? "shrink-0" : "shrink-0"
                    }`}
                  >
                    {settingsNextToModes}
                  </div>
                ) : null}
              </div>
            ) : mobileThreeRowLayout ? (
              <div className="w-full min-w-0 md:w-auto">
                <CustomSelect
                  value={accountTypeFilter}
                  onChange={onAccountTypeChange}
                  className="w-full md:w-auto"
                  triggerClassName={SELECT_FILTER_TRIGGER_CLASS}
                  options={[...MODE_OPTIONS]}
                />
              </div>
            ) : (
              <CustomSelect
                value={accountTypeFilter}
                onChange={onAccountTypeChange}
                className="w-auto shrink-0"
                triggerClassName={SELECT_FILTER_TRIGGER_CLASS}
                options={[...MODE_OPTIONS]}
              />
            )}

            {mobileThreeRowLayout ? (
              <div className="flex w-full min-w-0 flex-nowrap items-center gap-1.5 md:contents">
                {beforeTimeframe ? (
                  <div className="flex shrink-0 items-center md:hidden">
                    {beforeTimeframe}
                  </div>
                ) : null}
                <div className="w-[5.25rem] shrink-0 overflow-hidden md:w-auto md:flex-none">
                  <button
                    type="button"
                    onClick={() => setTimeframeOpen(true)}
                    title={timeframeButtonLabel}
                    className={`${DASHBOARD_MOBILE_TIMEFRAME_BTN_CLASS} max-md:px-2 md:w-auto md:rounded-lg md:px-4`}
                  >
                    <span className="block truncate">{timeframeButtonLabel}</span>
                  </button>
                </div>
                <div className="flex min-w-0 flex-1 flex-nowrap items-center justify-end gap-1 md:contents">
                  {trailing}
                </div>
              </div>
            ) : (
              <>
                <div className="flex w-full shrink-0 justify-center md:w-auto">
                  <button
                    type="button"
                    onClick={() => setTimeframeOpen(true)}
                    className={FILTER_TOOLBAR_GHOST_BUTTON_MOBILE_CLASS}
                  >
                    {timeframeButtonLabel}
                  </button>
                </div>

                {trailing}
              </>
            )}
          </div>
        )}
      </div>

      <DashboardTimeframePicker
        open={timeframeOpen}
        onClose={() => setTimeframeOpen(false)}
        presentation="modal"
        timeframe={timeframe}
        onTimeframeChange={onTimeframeChange}
        selectedDate={selectedDate}
        onSelectedDateChange={onSelectedDateChange}
        customRangeStart={customRangeStart}
        customRangeEnd={customRangeEnd}
        onCustomRangeApply={onCustomRangeApply}
      />
    </>
  )
}
