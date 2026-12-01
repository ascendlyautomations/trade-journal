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
import { dashV2BtnGhost, dashV2Label } from "./dashboardV2Styles"

const MODE_OPTIONS = [
  { label: "All Modes", value: "all" },
  { label: "Live", value: "live" },
  { label: "Funded", value: "funded" },
  { label: "Eval", value: "eval" },
] as const

const toolbarBtn = `${dashV2BtnGhost} tt-dash-v2-toolbar-control`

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
      <div className="tt-dash-v2-toolbar-wrap">
        <div
          className="tt-dash-v2-toolbar"
          data-testid="dashboard.v2.filterBar"
          data-tt-tour-target="dashboardAccountAndDates"
        >
          <div className="tt-v2-filter-slot tt-v2-filter-slot--account tt-dash-v2-toolbar-control-slot">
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

          <div className="tt-v2-filter-slot tt-v2-filter-slot--mode tt-dash-v2-toolbar-control-slot">
            <CustomSelect
              value={accountTypeFilter}
              onChange={onAccountTypeChange}
              className="h-full w-full min-h-0"
              triggerClassName="tt-dash-v2-toolbar-select tt-dash-v2-toolbar-control h-full w-full min-h-0"
              options={[...MODE_OPTIONS]}
            />
          </div>

          <div className="tt-v2-filter-slot tt-v2-filter-slot--range tt-dash-v2-toolbar-control-slot min-w-0">
            <button
              type="button"
              className={`${toolbarBtn} w-full min-w-0 max-w-full truncate`}
              title={timeframeLabel}
              onClick={() => setTimeframeOpen(true)}
            >
              {timeframeLabel}
            </button>
          </div>

          <button
            ref={moreFiltersBtnRef}
            type="button"
            className={`${toolbarBtn} tt-v2-filter-slot--more relative shrink-0 ${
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
              className={`${toolbarBtn} shrink-0`}
              disabled={tradingReportDisabled}
              onClick={onOpenTradingReport}
            >
              Reports
            </button>
          ) : null}

          <Link href="/withdrawals" className={`${toolbarBtn} shrink-0`}>
            Payouts
          </Link>

          <div className="tt-dash-v2-toolbar-control-slot tt-dash-v2-toolbar-gear shrink-0">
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
              className="tt-dash-v2-toolbar-control shrink-0"
              disabled={performanceShareDisabled}
            />
          ) : null}
        </div>
      </div>

      {showPropFirmLink ? (
        <p className={`${dashV2Label} mt-2 text-center`}>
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