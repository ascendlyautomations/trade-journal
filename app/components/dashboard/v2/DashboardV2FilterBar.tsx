"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { SlidersHorizontal } from "lucide-react"
import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import CustomSelect from "@/app/components/CustomSelect"
import DashboardTimeframePicker, {
  syncTimeframeDisplayLabel,
} from "@/app/components/dashboard/DashboardTimeframePicker"
import PerformanceShareButton from "@/app/components/PerformanceShareButton"
import DashboardGearSettings from "../DashboardGearSettings"
import DashboardV2MoreFiltersPopover from "./DashboardV2MoreFiltersPopover"
import type { DashboardFiltersProps } from "../DashboardFilters"

const MODE_OPTIONS = [
  { label: "All Modes", value: "all" },
  { label: "Live", value: "live" },
  { label: "Funded", value: "funded" },
  { label: "Eval", value: "eval" },
] as const

const PORTAL_MENU_CLASS =
  "tt-trades-v2-portaled-menu fixed z-[10070] max-h-60 overflow-x-hidden overflow-y-auto rounded-lg shadow-lg"

const toolbarActionClass =
  "tt-dash-v2-btn-ghost inline-flex h-[34px] min-h-[34px] max-h-[34px] shrink-0 items-center gap-1.5 px-3"

type Props = DashboardFiltersProps

export default function DashboardV2FilterBar({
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
}: Props) {
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false)
  const moreFiltersBtnRef = useRef<HTMLButtonElement>(null)
  const [timeframeOpen, setTimeframeOpen] = useState(false)
  const [timeframeLabel, setTimeframeLabel] = useState(() =>
    syncTimeframeDisplayLabel(timeframe, selectedDate)
  )

  useEffect(() => {
    setTimeframeLabel(syncTimeframeDisplayLabel(timeframe, selectedDate))
  }, [timeframe, selectedDate])

  const moreFiltersActive = showPublicOnly

  return (
    <div className="tt-dash-v2-filter-bar-root">
      <div
        className="tt-trades-v2-filter-bar relative z-50 flex w-full max-w-full flex-col gap-3 overflow-visible px-2 py-3 md:flex-row md:flex-wrap md:items-center md:justify-center md:gap-3"
        style={{ ["--tt-control-height" as string]: "34px" }}
        data-testid="dashboard.v2.filterBar"
        data-tt-tour-target="dashboardAccountAndDates"
        role="toolbar"
        aria-label="Dashboard filters and actions"
      >
        <div className="w-full min-w-0 shrink-0 basis-full md:w-auto md:max-w-[9.5rem] md:basis-auto md:flex-none">
          <TradeAccountPicker
            accounts={[]}
            isPro={isPro}
            copyGroups={copyGroups}
            filterValue={accountFilter}
            filterOptions={accounts}
            onFilterChange={onAccountChange}
            filterPlaceholder="All Accounts"
            showExternalCreateButton={false}
            hideManageAccounts={false}
            onPickerOpen={onRequestCopyGroups}
            filterLayout="v2"
          />
        </div>

        <div className="flex w-full min-w-0 basis-full gap-2 md:contents md:items-center">
          <div className="min-w-0 flex-1 shrink-0 md:w-[7rem] md:flex-none">
            <CustomSelect
              value={accountTypeFilter}
              onChange={onAccountTypeChange}
              className="h-full w-full min-h-0 md:w-auto"
              triggerClassName="tt-trades-v2-toolbar-select tt-mobile-web-hit-y h-full w-full min-h-0"
              menuClassName={PORTAL_MENU_CLASS}
              options={[...MODE_OPTIONS]}
            />
          </div>
          <div className="min-w-0 flex-1 shrink-0 md:w-[8rem] md:flex-none">
            <button
              type="button"
              className="tt-dash-v2-btn-ghost tt-trades-v2-timeframe-btn w-full min-w-0 truncate md:h-[34px] md:w-auto"
              title={timeframeLabel}
              onClick={() => setTimeframeOpen(true)}
            >
              {timeframeLabel}
            </button>
          </div>
        </div>

        <div className="flex w-full basis-full flex-wrap items-center justify-center gap-2 md:w-auto md:justify-start">
          <button
            ref={moreFiltersBtnRef}
            type="button"
            className={`${toolbarActionClass} relative ${
              moreFiltersActive
                ? "border-[color:var(--tt-accent)] bg-[color:var(--tt-selected)] text-[color:var(--tt-text-accent)]"
                : ""
            }`}
            aria-expanded={moreFiltersOpen}
            aria-label="Filters"
            onClick={() => {
              onRequestCopyGroups?.()
              setMoreFiltersOpen((v) => !v)
            }}
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden />
            <span>Filters</span>
            {moreFiltersActive ? (
              <span
                className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[color:var(--tt-accent)]"
                aria-hidden
              />
            ) : null}
          </button>

          {showTradingReportButton && onOpenTradingReport ? (
            <button
              type="button"
              className={toolbarActionClass}
              disabled={tradingReportDisabled}
              onClick={onOpenTradingReport}
            >
              Reports
            </button>
          ) : null}

          <Link href="/withdrawals" className={toolbarActionClass}>
            Payouts
          </Link>

          <div className="tt-dash-v2-toolbar-gear shrink-0">
            <DashboardGearSettings
              presentation="v2"
              showControls={showControls}
              onToggleShowControls={() => {
                setMoreFiltersOpen(false)
                onToggleShowControls()
              }}
              gearDraft={gearDraft}
              setGearDraft={setGearDraft}
              ddInputFocused={ddInputFocused}
              setDdInputFocused={setDdInputFocused}
              savingGearSettings={savingGearSettings}
              hasUser={hasUser}
              onSaveGear={onSaveGear}
              onCancelGear={onCancelGear}
            />
          </div>

          {showShareControls ? (
            <PerformanceShareButton
              onClick={onOpenPerformanceShare}
              size="dashboard"
              variant="v2"
              className={`${toolbarActionClass} !inline-flex`}
              disabled={performanceShareDisabled}
            />
          ) : null}
        </div>
      </div>

      {showPropFirmLink ? (
        <p className="mt-2 text-center text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-muted)]">
          <Link
            href="/analytics/propfirm"
            className="text-[color:var(--tt-text-link)] hover:underline"
          >
            Prop firm dashboard →
          </Link>
        </p>
      ) : null}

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

      <DashboardV2MoreFiltersPopover
        open={moreFiltersOpen}
        onClose={() => setMoreFiltersOpen(false)}
        anchorRef={moreFiltersBtnRef}
        showPublicOnly={showPublicOnly}
        onTogglePublicOnly={onTogglePublicOnly}
        showShareControls={showShareControls}
      />
    </div>
  )
}