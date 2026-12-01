"use client"

import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import TradesAdvancedFilterFields from "./TradesAdvancedFilterFields"
import type { TradesSortKey } from "@/lib/tradesSort"
import {
  DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
  type TradesPageAdvancedFilters,
  type TradesResultFilter,
} from "@/lib/tradesPageFilters"

type TradesDesktopFiltersDialogProps = {
  open: boolean
  onClose: () => void
  sortBy: TradesSortKey
  onSortByChange: (value: TradesSortKey) => void
  resultFilter: TradesResultFilter
  onResultFilterChange: (value: TradesResultFilter) => void
  advancedFilters: TradesPageAdvancedFilters
  onAdvancedFiltersChange: (value: TradesPageAdvancedFilters) => void
}

export default function TradesDesktopFiltersDialog({
  open,
  onClose,
  sortBy,
  onSortByChange,
  resultFilter,
  onResultFilterChange,
  advancedFilters,
  onAdvancedFiltersChange,
}: TradesDesktopFiltersDialogProps) {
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
        aria-labelledby="trades-desktop-filters-title"
        ref={dialogRef}
        data-tt-trades-v2-dialog=""
        className="relative z-10 flex max-h-[min(85vh,720px)] w-full max-w-lg flex-col overflow-hidden rounded-[var(--tt-radius-lg)] border shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[color:var(--tt-border)] px-4 py-3">
          <h2
            id="trades-desktop-filters-title"
            className="tt-v2-title text-base text-[color:var(--tt-text)]"
          >
            Filters
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="text-sm text-[color:var(--tt-text-link)] hover:underline"
              onClick={() => {
                onAdvancedFiltersChange(DEFAULT_TRADES_PAGE_ADVANCED_FILTERS)
                onResultFilterChange("all")
                onSortByChange("newest")
              }}
            >
              Reset
            </button>
            <ModalCloseButton onClick={onClose} />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <TradesAdvancedFilterFields
            sortBy={sortBy}
            onSortByChange={onSortByChange}
            resultFilter={resultFilter}
            onResultFilterChange={onResultFilterChange}
            advanced={advancedFilters}
            onAdvancedChange={onAdvancedFiltersChange}
          />
        </div>
        <div className="shrink-0 border-t border-[color:var(--tt-border)] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="tt-v2-btn-primary w-full"
          >
            Apply
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}