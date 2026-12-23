"use client"

import type { ReactNode } from "react"
import { useState } from "react"
import CustomSelect from "@/app/components/CustomSelect"
import DashboardTimeframePicker from "@/app/components/dashboard/DashboardTimeframePicker"
import {
  PROP_FIRM_TIMEFRAME_SELECT_OPTIONS,
  propFirmTimeframeSelectValue,
} from "@/lib/propFirmAnalyticsScope"

const PORTAL_MENU_CLASS =
  "tt-trades-v2-portaled-menu fixed z-[10070] max-h-60 overflow-y-auto rounded-lg shadow-lg"

type Props = {
  accountSelector: ReactNode
  timeFilter: string
  selectedDate: string
  customRangeStart: string
  customRangeEnd: string
  onTimeFilterChange: (value: string) => void
  onSelectedDateChange: (value: string) => void
  onCustomRangeApply: (start: string, end: string) => void
  trailingActions?: ReactNode
}

export default function PropFirmV2ScopeToolbar({
  accountSelector,
  timeFilter,
  selectedDate,
  customRangeStart,
  customRangeEnd,
  onTimeFilterChange,
  onSelectedDateChange,
  onCustomRangeApply,
  trailingActions,
}: Props) {
  const [customPickerOpen, setCustomPickerOpen] = useState(false)

  const timeframeSelectValue = propFirmTimeframeSelectValue({
    timeFilter,
    selectedDate,
    customRangeStart,
    customRangeEnd,
  })

  return (
    <div className="tt-propfirm-v2-scope-toolbar-root">
      <div className="tt-trades-v2-filter-bar tt-propfirm-v2-scope-filter-bar">
        <div
          className="tt-dash-v2-filter-toolbar tt-propfirm-v2-scope-toolbar-controls relative z-50 w-full max-w-full overflow-visible px-2 py-3"
          style={{ ["--tt-control-height" as string]: "34px" }}
          role="toolbar"
          aria-label="Prop firm analytics filters"
        >
          <div className="tt-propfirm-v2-scope-toolbar-leading">
            <div className="tt-dash-v2-filter-toolbar__account tt-v2-toolbar-account-slot min-w-0">
              {accountSelector}
            </div>
            <div className="tt-dash-v2-filter-toolbar__timeframe min-w-0 w-full max-w-[10.5rem] shrink-0 sm:w-[10.5rem]">
              <CustomSelect
                value={timeframeSelectValue}
                onChange={(value) => {
                  if (value === "custom") {
                    setCustomPickerOpen(true)
                    return
                  }
                  onTimeFilterChange(value)
                  onSelectedDateChange("")
                }}
                className="h-full w-full min-h-0"
                triggerClassName="tt-trades-v2-toolbar-select tt-mobile-web-hit-y tt-propfirm-v2-toolbar-select h-full w-full min-h-0"
                menuClassName={PORTAL_MENU_CLASS}
                options={[...PROP_FIRM_TIMEFRAME_SELECT_OPTIONS]}
                aria-label="Timeframe"
              />
            </div>
          </div>
          {trailingActions ? (
            <div className="tt-propfirm-v2-scope-toolbar-trailing">
              {trailingActions}
            </div>
          ) : null}
        </div>
      </div>

      <DashboardTimeframePicker
        open={customPickerOpen}
        onClose={() => setCustomPickerOpen(false)}
        presentation="modal"
        timeframe={timeFilter}
        onTimeframeChange={onTimeFilterChange}
        selectedDate={selectedDate}
        onSelectedDateChange={onSelectedDateChange}
        customRangeStart={customRangeStart}
        customRangeEnd={customRangeEnd}
        onCustomRangeApply={(start, end) => {
          onCustomRangeApply(start, end)
          setCustomPickerOpen(false)
        }}
      />
    </div>
  )
}