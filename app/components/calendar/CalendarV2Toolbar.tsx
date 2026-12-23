"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import CustomSelect from "@/app/components/CustomSelect"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import { cn } from "@/app/components/ui/cn"

const MODE_OPTIONS = [
  { label: "All Modes", value: "all" },
  { label: "Live", value: "live" },
  { label: "Funded", value: "funded" },
  { label: "Eval", value: "eval" },
] as const

type CalendarV2ToolbarProps = {
  accountFilter: string
  onAccountFilterChange: (value: string) => void
  accountOptions: Array<{
    value: string
    label: string
    labelName?: string
    labelAccountNumberTail?: string | null
    labelSecondary?: string
    labelSuffix?: string
    readOnly?: boolean
  }>
  selectedMode: string
  onModeChange: (value: string) => void
  calendarScope: "month" | "year"
  onCalendarScopeChange: (scope: "month" | "year") => void
  periodLabel: string
  onPrevPeriod: () => void
  onNextPeriod: () => void
  onGoToCurrentPeriod: () => void
  currentPeriodActionLabel: string
  isPro?: boolean
  copyGroups?: CopyTradingGroup[]
  onAccountPickerOpen?: () => void
}

function ScopeToggle({
  calendarScope,
  onCalendarScopeChange,
  className,
}: {
  calendarScope: "month" | "year"
  onCalendarScopeChange: (scope: "month" | "year") => void
  className?: string
}) {
  return (
    <div
      className={cn("tt-calendar-v2-scope-toggle", className)}
      role="tablist"
      aria-label="Calendar view"
    >
      {(["month", "year"] as const).map((scope) => (
        <button
          key={scope}
          type="button"
          role="tab"
          aria-selected={calendarScope === scope}
          onClick={() => onCalendarScopeChange(scope)}
          className={cn(
            "tt-calendar-v2-scope-btn capitalize",
            calendarScope === scope && "tt-calendar-v2-scope-btn--active"
          )}
        >
          {scope}
        </button>
      ))}
    </div>
  )
}

export default function CalendarV2Toolbar({
  accountFilter,
  onAccountFilterChange,
  accountOptions,
  selectedMode,
  onModeChange,
  calendarScope,
  onCalendarScopeChange,
  periodLabel,
  onPrevPeriod,
  onNextPeriod,
  onGoToCurrentPeriod,
  currentPeriodActionLabel,
  isPro = false,
  copyGroups = [],
  onAccountPickerOpen,
}: CalendarV2ToolbarProps) {
  return (
    <header className="tt-calendar-v2-toolbar w-full min-w-0">
      <div className="tt-calendar-v2-nav-row flex w-full min-w-0 items-center justify-between gap-2">
        <button
          type="button"
          onClick={onPrevPeriod}
          className="tt-calendar-v2-nav-btn"
          aria-label={
            calendarScope === "year" ? "Previous year" : "Previous month"
          }
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.25} aria-hidden />
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-center px-1">
          <h2 className="tt-calendar-v2-period-title truncate text-center">
            {periodLabel}
          </h2>
          <button
            type="button"
            onClick={onGoToCurrentPeriod}
            className="tt-calendar-v2-today-btn"
          >
            {currentPeriodActionLabel}
          </button>
        </div>
        <button
          type="button"
          onClick={onNextPeriod}
          className="tt-calendar-v2-nav-btn"
          aria-label={calendarScope === "year" ? "Next year" : "Next month"}
        >
          <ChevronRight className="h-5 w-5" strokeWidth={2.25} aria-hidden />
        </button>
      </div>

      <div className="tt-calendar-v2-filters-row mt-3 flex w-full min-w-0 flex-wrap items-stretch gap-2 lg:flex-nowrap">
        <div className="hidden min-w-0 flex-[1_1_12rem] basis-36 flex-wrap items-stretch gap-2 md:flex lg:min-w-[11rem] lg:flex-nowrap">
          <TradeAccountPicker
            accounts={[]}
            filterLayout="v2"
            filterValue={accountFilter}
            onFilterChange={onAccountFilterChange}
            filterOptions={accountOptions}
            filterPlaceholder="All Accounts"
            isPro={isPro}
            copyGroups={copyGroups}
            onPickerOpen={onAccountPickerOpen}
            className="tt-calendar-v2-account-picker tt-v2-toolbar-account-slot min-w-0 flex-1"
          />
          <CustomSelect
            value={selectedMode}
            onChange={onModeChange}
            className="tt-calendar-v2-mode-select w-[7.25rem] shrink-0 sm:w-[7.75rem]"
            triggerClassName="tt-trades-v2-toolbar-select tt-calendar-v2-select-trigger !max-w-none"
            menuClassName="tt-trades-v2-portaled-menu fixed z-[10070] max-h-60 overflow-x-hidden overflow-y-auto rounded-lg shadow-lg"
            placeholder="All Modes"
            options={[...MODE_OPTIONS]}
          />
        </div>
        <ScopeToggle
          calendarScope={calendarScope}
          onCalendarScopeChange={onCalendarScopeChange}
          className="ml-auto shrink-0 md:ml-0"
        />
      </div>
    </header>
  )
}