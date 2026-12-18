"use client"

import { useState, type Dispatch, type SetStateAction } from "react"
import Link from "next/link"
import TradeFilterBar, {
  type TradeFilterBarProps,
} from "@/app/components/TradeFilterBar"
import PerformanceShareButton from "@/app/components/PerformanceShareButton"
import DashboardGearSettings from "./DashboardGearSettings"
import { DASHBOARD_MOBILE_FILTER_MARGIN_CLASS } from "./dashboardMobileUi"
import type { GearDraftState } from "./dashboardGearTypes"
import PlatformDashboardTradesButton from "@/app/components/platform/PlatformDashboardTradesButton"
import { usePlatformPresentation } from "@/app/components/platform/usePlatformPresentation"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"
import { useSocialNotificationUnreadCount } from "@/lib/useSocialNotificationUnreadCount"
import { useUserProfile } from "@/lib/useUserProfile"
import NativeIosDashboardActionBar from "@/app/components/platform/native/NativeIosDashboardActionBar"
import NativeIosDashboardFilterSheet from "@/app/components/platform/native/NativeIosDashboardFilterSheet"
import MobileWebDashboardTools from "@/app/components/mobile/dashboard/MobileWebDashboardTools"
import DashboardV2FilterBar from "./v2/DashboardV2FilterBar"
import { writeDashboardDestinationAccountFilterSeed } from "@/lib/dashboardDestinationAccountFilterSeed"

export type DashboardFiltersProps = {
  isPro: boolean
  accounts: TradeFilterBarProps["accounts"]
  accountFilter: string
  onAccountChange: (value: string) => void
  accountTypeFilter: string
  onAccountTypeChange: (value: string) => void
  timeframe: string
  onTimeframeChange: (value: string) => void
  customRangeStart: string
  customRangeEnd: string
  onCustomRangeApply: (start: string, end: string) => void
  selectedDate: string
  onSelectedDateChange: (value: string) => void
  showPublicOnly: boolean
  onTogglePublicOnly: () => void
  onOpenPerformanceShare: () => void
  /** Opens the existing Quick Trade flow. */
  onOpenQuickInput: () => void
  /** Opens the trading report modal (mobile header row 3). */
  onOpenTradingReport?: () => void
  showTradingReportButton?: boolean
  showControls: boolean
  onToggleShowControls: () => void
  gearDraft: GearDraftState | null
  setGearDraft: Dispatch<SetStateAction<GearDraftState | null>>
  ddInputFocused: boolean
  setDdInputFocused: (focused: boolean) => void
  savingGearSettings: boolean
  hasUser: boolean
  onSaveGear: () => void
  onCancelGear: () => void
  /** PRO copy trading groups for unified account picker */
  copyGroups?: import("@/lib/copyTradingGroups").CopyTradingGroup[]
  /** Lazy-load copy trading groups when filter UI opens. */
  onRequestCopyGroups?: () => void
  /** When false, hides Public toggle and Share performance controls. */
  showShareControls?: boolean
  performanceShareDisabled?: boolean
  tradingReportDisabled?: boolean
  /** Subtle link when filters indicate prop firm context (account or Eval/Funded mode). */
  showPropFirmLink?: boolean
}

export default function DashboardFilters({
  isPro,
  accounts,
  accountFilter,
  onAccountChange,
  accountTypeFilter,
  onAccountTypeChange,
  timeframe,
  onTimeframeChange,
  customRangeStart,
  customRangeEnd,
  onCustomRangeApply,
  selectedDate,
  onSelectedDateChange,
  showPublicOnly,
  onTogglePublicOnly,
  onOpenPerformanceShare,
  onOpenQuickInput,
  onOpenTradingReport,
  showTradingReportButton = false,
  showControls,
  onToggleShowControls,
  gearDraft,
  setGearDraft,
  ddInputFocused,
  setDdInputFocused,
  savingGearSettings,
  hasUser,
  onSaveGear,
  onCancelGear,
  showShareControls = true,
  performanceShareDisabled = false,
  tradingReportDisabled = false,
  showPropFirmLink = false,
  copyGroups = [],
  onRequestCopyGroups,
}: DashboardFiltersProps) {
  const { isNativeIos } = usePlatformPresentation()
  const phoneWebCompactFilters = useMobileWebShellViewport() && !isNativeIos
  const { user } = useUserProfile()
  const { count: shellNavUnreadCount } = useSocialNotificationUnreadCount(user?.id)
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)

  if (isNativeIos || phoneWebCompactFilters) {
    /** Dismiss sheet and discard unsaved preference draft (not used after Save). */
    const dismissFilterSheet = () => {
      if (showControls) onCancelGear()
      setFilterSheetOpen(false)
    }

    return (
      <div>
        <div className="max-lg:-mx-2 lg:contents">
          <NativeIosDashboardActionBar
            accounts={accounts}
            accountFilter={accountFilter}
            onAccountChange={onAccountChange}
            isPro={isPro}
            copyGroups={copyGroups}
            onOpenQuickInput={onOpenQuickInput}
            onOpenFilters={() => {
              onRequestCopyGroups?.()
              setFilterSheetOpen(true)
            }}
            onAccountPickerOpen={onRequestCopyGroups}
            shellNavUnreadCount={shellNavUnreadCount}
          />
        </div>
        <div className={DASHBOARD_MOBILE_FILTER_MARGIN_CLASS}>
          <NativeIosDashboardFilterSheet
            open={filterSheetOpen}
            onClose={dismissFilterSheet}
            accountTypeFilter={accountTypeFilter}
            onAccountTypeChange={onAccountTypeChange}
            timeframe={timeframe}
            onTimeframeChange={onTimeframeChange}
            customRangeStart={customRangeStart}
            customRangeEnd={customRangeEnd}
            onCustomRangeApply={onCustomRangeApply}
            selectedDate={selectedDate}
            onSelectedDateChange={onSelectedDateChange}
            showPublicOnly={showPublicOnly}
            onTogglePublicOnly={onTogglePublicOnly}
            onOpenPerformanceShare={onOpenPerformanceShare}
            showShareControls={showShareControls}
            showTradingReportButton={showTradingReportButton}
            onOpenTradingReport={onOpenTradingReport}
            showControls={showControls}
            onToggleShowControls={onToggleShowControls}
            gearDraft={gearDraft}
            setGearDraft={setGearDraft}
            ddInputFocused={ddInputFocused}
            setDdInputFocused={setDdInputFocused}
            savingGearSettings={savingGearSettings}
            hasUser={hasUser}
            onSaveGear={() => {
              onSaveGear()
              setFilterSheetOpen(false)
            }}
            onCancelGear={() => {
              onCancelGear()
              setFilterSheetOpen(false)
            }}
          />
          {showPropFirmLink ? (
            <div className="mt-2 mb-1 flex justify-end">
              <Link
                href="/analytics/propfirm"
                className="text-xs text-blue-300 transition hover:text-blue-200"
              >
                View Prop Firm Dashboard →
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    )
  }

  const addTradeDesktop = (
    <button
      type="button"
      onClick={onOpenQuickInput}
      className="inline-flex h-[34px] shrink-0 items-center whitespace-nowrap rounded-md bg-blue-500 px-4 text-sm font-medium text-white transition hover:bg-blue-600"
    >
      Add Trade
    </button>
  )

  const gearSettings = (
    <DashboardGearSettings
      showControls={showControls}
      onToggleShowControls={onToggleShowControls}
      gearDraft={gearDraft}
      setGearDraft={setGearDraft}
      ddInputFocused={ddInputFocused}
      setDdInputFocused={setDdInputFocused}
      savingGearSettings={savingGearSettings}
      hasUser={hasUser}
      onSaveGear={onSaveGear}
      onCancelGear={onCancelGear}
    />
  )

  return (
    <div>
      <div className="hidden md:block">
        <DashboardV2FilterBar
          isPro={isPro}
          accounts={accounts}
          accountFilter={accountFilter}
          onAccountChange={onAccountChange}
          accountTypeFilter={accountTypeFilter}
          onAccountTypeChange={onAccountTypeChange}
          timeframe={timeframe}
          onTimeframeChange={onTimeframeChange}
          customRangeStart={customRangeStart}
          customRangeEnd={customRangeEnd}
          onCustomRangeApply={onCustomRangeApply}
          selectedDate={selectedDate}
          onSelectedDateChange={onSelectedDateChange}
          showPublicOnly={showPublicOnly}
          onTogglePublicOnly={onTogglePublicOnly}
          onOpenPerformanceShare={onOpenPerformanceShare}
          onOpenQuickInput={onOpenQuickInput}
          onOpenTradingReport={onOpenTradingReport}
          showTradingReportButton={showTradingReportButton}
          showControls={showControls}
          onToggleShowControls={onToggleShowControls}
          gearDraft={gearDraft}
          setGearDraft={setGearDraft}
          ddInputFocused={ddInputFocused}
          setDdInputFocused={setDdInputFocused}
          savingGearSettings={savingGearSettings}
          hasUser={hasUser}
          onSaveGear={onSaveGear}
          onCancelGear={onCancelGear}
          showShareControls={showShareControls}
          performanceShareDisabled={performanceShareDisabled}
          tradingReportDisabled={tradingReportDisabled}
          showPropFirmLink={showPropFirmLink}
          copyGroups={copyGroups}
          onRequestCopyGroups={onRequestCopyGroups}
        />
      </div>
      <div className="md:hidden">
      <TradeFilterBar
        className={DASHBOARD_MOBILE_FILTER_MARGIN_CLASS}
        mobileThreeRowLayout
        tourTargetId="dashboardAccountAndDates"
        accountPickerLayout="dashboard"
        accounts={accounts}
        accountFilter={accountFilter}
        onAccountChange={onAccountChange}
        isPro={isPro}
        copyGroups={copyGroups}
        onAccountPickerOpen={onRequestCopyGroups}
        beforeAccountSelect={addTradeDesktop}
        accountTypeFilter={accountTypeFilter}
        onAccountTypeChange={onAccountTypeChange}
        timeframe={timeframe}
        onTimeframeChange={onTimeframeChange}
        customRangeStart={customRangeStart}
        customRangeEnd={customRangeEnd}
        onCustomRangeApply={onCustomRangeApply}
        selectedDate={selectedDate}
        onSelectedDateChange={onSelectedDateChange}
        beforeTimeframe={<PlatformDashboardTradesButton />}
        trailing={
          <>
            <Link
              href="/withdrawals"
              data-tt-tour-target="dashboardWithdrawals"
              className="tt-dash-desktop-only h-[34px] shrink-0 rounded-md bg-white/10 px-3 text-sm text-white hover:bg-white/20"
            >
              Withdrawals
            </Link>
            <Link
              href="/calendar"
              data-tt-tour-target="dashboardCalendar"
              className="tt-dash-desktop-only h-[34px] shrink-0 rounded-md bg-white/10 px-3 text-sm text-white hover:bg-white/20"
              onClick={() =>
                writeDashboardDestinationAccountFilterSeed(accountFilter)
              }
            >
              Calendar
            </Link>
            {showTradingReportButton && onOpenTradingReport ? (
              <button
                type="button"
                onClick={onOpenTradingReport}
                disabled={tradingReportDisabled}
                title={
                  tradingReportDisabled
                    ? "Reports unlock after you log your first trade"
                    : undefined
                }
                data-tt-tour-target="dashboardReports"
                className="tt-dash-desktop-only h-[34px] shrink-0 rounded-md bg-white/10 px-3 text-sm text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white/10"
              >
                Reports
              </button>
            ) : null}
            <div className="contents md:hidden">
              <MobileWebDashboardTools
                onOpenReports={
                  showTradingReportButton ? onOpenTradingReport : undefined
                }
                reportsDisabled={tradingReportDisabled}
              />
            </div>
            {showShareControls ? (
              <PerformanceShareButton
                onClick={onOpenPerformanceShare}
                size="dashboard"
                className="max-md:h-11 max-md:w-11 max-md:rounded-full"
                disabled={performanceShareDisabled}
                title={
                  performanceShareDisabled
                    ? "Share performance after you log your first trade"
                    : undefined
                }
              />
            ) : null}
            {showShareControls ? (
              <button
                type="button"
                onClick={onTogglePublicOnly}
                className={`hidden md:inline-flex h-[34px] items-center shrink-0 whitespace-nowrap rounded-md px-3 text-sm ${
                  showPublicOnly
                    ? "tt-dash-selected bg-blue-500 text-white hover:bg-blue-600"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                Public Trades
              </button>
            ) : null}

            <div className="hidden md:flex shrink-0 items-center justify-center">
              {gearSettings}
            </div>
          </>
        }
      />
      {showPropFirmLink ? (
        <div className="tt-dash-hide-desktop-v1 -mt-1 mb-2 flex justify-end md:justify-start md:mb-3">
          <Link
            href="/analytics/propfirm"
            className="text-xs text-blue-300 transition hover:text-blue-200"
          >
            View Prop Firm Dashboard →
          </Link>
        </div>
      ) : null}
      </div>
    </div>
  )
}
