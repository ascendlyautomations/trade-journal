"use client"

import { useEffect, useRef, type ReactNode } from "react"
import { createPortal } from "react-dom"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import CustomSelect from "@/app/components/CustomSelect"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import {
  BACKTEST_LAB_FILTER_ALL,
  BACKTEST_LAB_NO_STRATEGY,
  normalizeBacktestLabFilterDate,
  type BacktestLabFilterState,
  type BacktestLabResultFilter,
  type BacktestLabStrategyGroup,
} from "@/lib/backtestLabFilters"
import {
  BACKTEST_LAB_DIALOG_SELECT_PROPS,
  BACKTEST_LAB_V2_DIALOG_DATE_CLASS,
} from "@/lib/backtestLabUiStyles"

const RESULT_OPTIONS: { label: string; value: BacktestLabResultFilter }[] = [
  { label: "All results", value: "all" },
  { label: "Wins only", value: "wins" },
  { label: "Losses only", value: "losses" },
]

const REVIEW_OPTIONS = [
  { label: "All review states", value: "all" as const },
  { label: "Reviewed", value: "reviewed" as const },
  { label: "Needs review", value: "needs_review" as const },
]

const DOCUMENTATION_OPTIONS = [
  { label: "All documentation", value: "all" as const },
  { label: "Incomplete only", value: "incomplete" as const },
]

type BacktestLabDesktopFiltersDialogProps = {
  open: boolean
  onClose: () => void
  filters: BacktestLabFilterState
  onFiltersChange: (next: BacktestLabFilterState) => void
  strategyGroups: BacktestLabStrategyGroup[]
  tickerOptions: string[]
}

function FilterBlock({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <span className="block text-sm font-medium text-[color:var(--tt-text)]">
        {label}
      </span>
      {children}
    </div>
  )
}

export default function BacktestLabDesktopFiltersDialog({
  open,
  onClose,
  filters,
  onFiltersChange,
  strategyGroups,
  tickerOptions,
}: BacktestLabDesktopFiltersDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useModalScrollLock(open)

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  const patch = (partial: Partial<BacktestLabFilterState>) => {
    const next = { ...filters, ...partial }
    if ("dateStart" in partial) {
      next.dateStart = normalizeBacktestLabFilterDate(partial.dateStart)
    }
    if ("dateEnd" in partial) {
      next.dateEnd = normalizeBacktestLabFilterDate(partial.dateEnd)
    }
    onFiltersChange(next)
  }

  const strategySelectOptions = [
    { label: "All strategies", value: BACKTEST_LAB_FILTER_ALL },
    { label: "No strategy label", value: BACKTEST_LAB_NO_STRATEGY },
    ...strategyGroups
      .filter((g) => g.key !== BACKTEST_LAB_NO_STRATEGY)
      .map((g) => ({ label: g.label, value: g.key })),
  ]

  if (!open || typeof document === "undefined") return null

  return createPortal(
    <div
      className="fixed inset-0 z-[10040] hidden items-center justify-center p-4 md:flex"
      role="presentation"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/50" aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="backtest-desktop-filters-title"
        ref={dialogRef}
        data-tt-backtest-v2-dialog=""
        className="relative z-10 flex max-h-[min(85vh,640px)] w-full max-w-lg flex-col overflow-hidden rounded-[var(--tt-radius-lg)] border shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[color:var(--tt-border)] px-4 py-3">
          <h2
            id="backtest-desktop-filters-title"
            className="tt-v2-title text-base text-[color:var(--tt-text)]"
          >
            Filters
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="text-sm text-[color:var(--tt-text-link)] hover:underline"
              onClick={() =>
                onFiltersChange({
                  ...filters,
                  ticker: BACKTEST_LAB_FILTER_ALL,
                  strategy: BACKTEST_LAB_FILTER_ALL,
                  dateStart: "",
                  dateEnd: "",
                  result: "all",
                  review: "all",
                  documentation: "all",
                })
              }
            >
              Reset
            </button>
            <ModalCloseButton onClick={onClose} />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <div className="grid gap-4">
            <FilterBlock label="Strategy">
              <CustomSelect
                {...BACKTEST_LAB_DIALOG_SELECT_PROPS}
                value={filters.strategy}
                onChange={(value) => patch({ strategy: value })}
                aria-label="Strategy"
                options={strategySelectOptions}
              />
            </FilterBlock>
            <FilterBlock label="Instrument">
              <CustomSelect
                {...BACKTEST_LAB_DIALOG_SELECT_PROPS}
                value={filters.ticker}
                onChange={(value) => patch({ ticker: value })}
                aria-label="Instrument"
                options={[
                  { label: "All instruments", value: BACKTEST_LAB_FILTER_ALL },
                  ...tickerOptions.map((t) => ({ label: t, value: t })),
                ]}
              />
            </FilterBlock>
            <FilterBlock label="Result">
              <CustomSelect
                {...BACKTEST_LAB_DIALOG_SELECT_PROPS}
                value={filters.result}
                onChange={(value) =>
                  patch({ result: value as BacktestLabResultFilter })
                }
                aria-label="Trade result"
                options={RESULT_OPTIONS}
              />
            </FilterBlock>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FilterBlock label="From">
                <NativeDateInput
                  value={normalizeBacktestLabFilterDate(filters.dateStart)}
                  onChange={(e) => patch({ dateStart: e.target.value })}
                  placeholder="From"
                  aria-label="From date"
                  className={BACKTEST_LAB_V2_DIALOG_DATE_CLASS}
                />
              </FilterBlock>
              <FilterBlock label="To">
                <NativeDateInput
                  value={normalizeBacktestLabFilterDate(filters.dateEnd)}
                  onChange={(e) => patch({ dateEnd: e.target.value })}
                  placeholder="To"
                  aria-label="To date"
                  className={BACKTEST_LAB_V2_DIALOG_DATE_CLASS}
                />
              </FilterBlock>
            </div>
            <FilterBlock label="Review">
              <CustomSelect
                {...BACKTEST_LAB_DIALOG_SELECT_PROPS}
                value={filters.review}
                onChange={(value) =>
                  patch({ review: value as typeof filters.review })
                }
                aria-label="Review state"
                options={REVIEW_OPTIONS}
              />
            </FilterBlock>
            <FilterBlock label="Documentation">
              <CustomSelect
                {...BACKTEST_LAB_DIALOG_SELECT_PROPS}
                value={filters.documentation}
                onChange={(value) =>
                  patch({ documentation: value as typeof filters.documentation })
                }
                aria-label="Documentation completeness"
                options={DOCUMENTATION_OPTIONS}
              />
            </FilterBlock>
          </div>
        </div>
        <div className="shrink-0 border-t border-[color:var(--tt-border)] px-4 py-3">
          <button
            type="button"
            className="tt-v2-btn-primary w-full"
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}