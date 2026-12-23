"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import { useMobileWebSheetDismiss } from "@/lib/useMobileWebSheetDismiss"
import { usePhoneWebDialogFocus } from "@/lib/usePhoneWebDialogFocus"
import {
  DASHBOARD_ALL_TIMEFRAME_LABEL,
  DASHBOARD_PRESET_LABEL_TO_VALUE,
  DASHBOARD_PRESET_TIMEFRAME_LABELS,
  DASHBOARD_TF_LABEL_FROM_VALUE,
} from "@/lib/dashboardTimeframeLabels"
import {
  OVERLAY_BACKDROP_SCRIM_CLASS,
  OVERLAY_DATE_FIELD_CLASS,
  OVERLAY_LINK_CANCEL_CLASS,
  OVERLAY_MODAL_CENTER_CLASS,
  OVERLAY_SHEET_BACKDROP_CLASS,
  OVERLAY_OPTION_BUTTON_BASE,
  OVERLAY_OPTION_BUTTON_SELECTED,
  OVERLAY_OPTION_GRID_CLASS,
  OVERLAY_PANEL_CLASS,
  OVERLAY_PANEL_TITLE_CLASS,
  OVERLAY_SECTION_LABEL_CLASS,
  OVERLAY_SHEET_HANDLE_CLASS,
  OVERLAY_SHEET_HEADER_BORDER,
  OVERLAY_SHEET_PANEL_CLASS,
  OVERLAY_SHEET_TITLE_CLASS,
} from "@/lib/webAppearance/overlayPresentation"
import { UI_BUTTON_PRIMARY, UI_BUTTON_SECONDARY } from "@/lib/uiPrimitiveStyles"

export type DashboardTimeframePickerProps = {
  open: boolean
  onClose: () => void
  /** `sheet` = native bottom sheet; `modal` = existing centered web dialog. */
  presentation?: "sheet" | "modal"
  timeframe: string
  onTimeframeChange: (value: string) => void
  selectedDate: string
  onSelectedDateChange: (value: string) => void
  customRangeStart?: string
  customRangeEnd?: string
  onCustomRangeApply?: (start: string, end: string) => void
}

/**
 * Existing Dashboard timeframe controls — shared by TradeFilterBar (web) and
 * the native iOS timeframe sheet. Behavior unchanged; only chrome differs.
 */
export default function DashboardTimeframePicker({
  open,
  onClose,
  presentation = "modal",
  timeframe,
  onTimeframeChange,
  selectedDate,
  onSelectedDateChange,
  customRangeStart = "",
  customRangeEnd = "",
  onCustomRangeApply,
}: DashboardTimeframePickerProps) {
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  useModalScrollLock(open)
  const sheetDismiss = useMobileWebSheetDismiss(onClose)
  const panelRef = useRef<HTMLDivElement>(null)
  usePhoneWebDialogFocus(open, panelRef)

  useEffect(() => {
    if (!open) return
    if (timeframe === "custom") {
      setStartDate(customRangeStart)
      setEndDate(customRangeEnd)
    } else if (selectedDate?.trim()) {
      setStartDate(selectedDate)
      setEndDate(selectedDate)
    } else {
      setStartDate("")
      setEndDate("")
    }
  }, [open, timeframe, selectedDate, customRangeStart, customRangeEnd])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open) return null

  function presetIsSelected(label: string) {
    const value = DASHBOARD_PRESET_LABEL_TO_VALUE[label]
    if (timeframe === "custom") return false
    if (selectedDate?.trim()) return false
    return timeframe === value
  }

  const body = (
    <>
      <div className={OVERLAY_OPTION_GRID_CLASS}>
        {DASHBOARD_PRESET_TIMEFRAME_LABELS.map((tf) => (
          <button
            key={tf}
            type="button"
            aria-pressed={presetIsSelected(tf)}
            onClick={() => {
              const v = DASHBOARD_PRESET_LABEL_TO_VALUE[tf]
              onSelectedDateChange("")
              onTimeframeChange(v)
              onClose()
            }}
            className={`${OVERLAY_OPTION_BUTTON_BASE} ${
              presetIsSelected(tf) ? OVERLAY_OPTION_BUTTON_SELECTED : ""
            }`}
          >
            {tf}
          </button>
        ))}
      </div>

      <div className="mt-5">
        <p className={OVERLAY_SECTION_LABEL_CLASS}>Specific Date</p>
        <NativeDateInput
          value={startDate}
          onChange={(e) => {
            const v = e.target.value
            setStartDate(v)
            setEndDate(v)
          }}
          className={OVERLAY_DATE_FIELD_CLASS}
          aria-label="Specific date"
        />
        <button
          type="button"
          disabled={!startDate?.trim()}
          onClick={() => {
            if (!startDate?.trim()) return
            onSelectedDateChange(startDate)
            setEndDate(startDate)
            onTimeframeChange("all")
            onClose()
          }}
          className={`${UI_BUTTON_PRIMARY} mt-2 w-full rounded-[var(--tt-radius-md)] py-2.5 text-sm font-semibold disabled:opacity-45`}
        >
          Apply Specific Date
        </button>
      </div>

      <div className="mt-5">
        <p className={OVERLAY_SECTION_LABEL_CLASS}>Custom Range</p>
        <div className="flex items-center gap-2 overflow-visible">
          <NativeDateInput
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={`${OVERLAY_DATE_FIELD_CLASS} min-w-0 flex-1`}
            aria-label="Range start date"
          />
          <NativeDateInput
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={`${OVERLAY_DATE_FIELD_CLASS} min-w-0 flex-1`}
            aria-label="Range end date"
          />
        </div>
        <button
          type="button"
          disabled={!startDate?.trim() || !endDate?.trim()}
          onClick={() => {
            if (!startDate?.trim() || !endDate?.trim()) return
            onSelectedDateChange("")
            onCustomRangeApply?.(startDate, endDate)
            onClose()
          }}
          className={`${UI_BUTTON_PRIMARY} mt-2 w-full rounded-[var(--tt-radius-md)] py-2.5 text-sm font-semibold disabled:opacity-45`}
        >
          Apply Range
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          setStartDate("")
          setEndDate("")
          onSelectedDateChange("")
          onTimeframeChange("all")
          onClose()
        }}
        className={`${UI_BUTTON_SECONDARY} mt-4 w-full rounded-[var(--tt-radius-md)] py-2.5 text-sm font-medium`}
      >
        Clear Dates
      </button>

      <button type="button" onClick={onClose} className={OVERLAY_LINK_CANCEL_CLASS}>
        Cancel
      </button>
    </>
  )

  if (typeof document === "undefined") return null

  const modalTitleId = "dashboard-timeframe-picker-title"

  if (presentation === "sheet") {
    return createPortal(
      <div
        className={OVERLAY_SHEET_BACKDROP_CLASS}
        role="presentation"
        onClick={onClose}
      >
        <div className={OVERLAY_BACKDROP_SCRIM_CLASS} aria-hidden />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={modalTitleId}
          className={OVERLAY_SHEET_PANEL_CLASS}
          onClick={(e) => e.stopPropagation()}
        >
          <div {...sheetDismiss}>
            <div className={OVERLAY_SHEET_HANDLE_CLASS} aria-hidden />
            <div className={OVERLAY_SHEET_HEADER_BORDER}>
              <h2 id={modalTitleId} className={OVERLAY_SHEET_TITLE_CLASS}>
                Select Timeframe
              </h2>
              <ModalCloseButton onClick={onClose} />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{body}</div>
        </div>
      </div>,
      document.body
    )
  }

  return createPortal(
    <div
      className={OVERLAY_MODAL_CENTER_CLASS}
      role="presentation"
      onClick={onClose}
    >
      <div className={OVERLAY_BACKDROP_SCRIM_CLASS} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={modalTitleId}
        className={OVERLAY_PANEL_CLASS}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalCloseButton onClick={onClose} className="absolute right-4 top-4 z-10" />
        <h2 id={modalTitleId} className={`${OVERLAY_PANEL_TITLE_CLASS} mb-4 pr-12`}>
          Select Timeframe
        </h2>
        {body}
      </div>
    </div>,
    document.body
  )
}

/** Display label sync helper for filter bar button text. */
export function syncTimeframeDisplayLabel(
  timeframe: string,
  selectedDate: string
): string {
  if (timeframe === "custom") return "Custom"
  if (selectedDate?.trim()) return "Specific Date"
  return DASHBOARD_TF_LABEL_FROM_VALUE[timeframe] ?? DASHBOARD_ALL_TIMEFRAME_LABEL
}
