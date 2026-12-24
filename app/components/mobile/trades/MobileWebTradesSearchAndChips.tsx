"use client"

import { useMemo, type Dispatch, type SetStateAction } from "react"
import { Search } from "lucide-react"
import {
  buildMobileWebTradesChips,
  type MobileWebTradesChipId,
} from "@/lib/mobileWebTradesPresentation"
import { DEFAULT_TRADES_PAGE_ADVANCED_FILTERS } from "@/lib/tradesPageFilters"
import type { TradesSortKey } from "@/lib/tradesSort"
import type {
  TradesPageAdvancedFilters,
  TradesResultFilter,
} from "@/lib/tradesPageFilters"

export type MobileWebTradesSearchAndChipsProps = {
  accounts: Array<{ value: string; label: string; accountType?: string | null }>
  accountFilter: string
  onAccountChange: (value: string) => void
  accountTypeFilter: string
  onAccountTypeChange: (value: string) => void
  timeframe: string
  onTimeframeChange: (value: string) => void
  customRangeStart: string
  customRangeEnd: string
  selectedDate: string
  onSelectedDateChange: (value: string) => void
  resultFilter: TradesResultFilter
  onResultFilterChange: Dispatch<SetStateAction<TradesResultFilter>>
  searchQuery: string
  onSearchQueryChange: (value: string) => void
  advancedFilters: TradesPageAdvancedFilters
  onAdvancedFiltersChange: (value: TradesPageAdvancedFilters) => void
  showPublicOnly: boolean
  onTogglePublicOnly: () => void
  sortBy: TradesSortKey
  onSortByChange: (value: TradesSortKey) => void
}

export default function MobileWebTradesSearchAndChips({
  accounts,
  accountFilter,
  onAccountChange,
  accountTypeFilter,
  onAccountTypeChange,
  timeframe,
  onTimeframeChange,
  customRangeStart,
  customRangeEnd,
  selectedDate,
  onSelectedDateChange,
  resultFilter,
  onResultFilterChange,
  searchQuery,
  onSearchQueryChange,
  advancedFilters,
  onAdvancedFiltersChange,
  showPublicOnly,
  onTogglePublicOnly,
  sortBy,
  onSortByChange,
}: MobileWebTradesSearchAndChipsProps) {
  const accountLabel = accounts.find((account) => account.value === accountFilter)
    ?.label

  const chips = useMemo(
    () =>
      buildMobileWebTradesChips({
        search: searchQuery,
        accountFilter,
        accountLabel,
        accountTypeFilter,
        timeframe,
        selectedDate,
        customRangeStart,
        customRangeEnd,
        resultFilter,
        showPublicOnly,
        sortBy,
        advancedFilters,
      }),
    [
      accountFilter,
      accountLabel,
      accountTypeFilter,
      customRangeEnd,
      customRangeStart,
      advancedFilters,
      resultFilter,
      searchQuery,
      selectedDate,
      showPublicOnly,
      sortBy,
      timeframe,
    ]
  )

  function removeChip(id: MobileWebTradesChipId) {
    switch (id) {
      case "search":
        onSearchQueryChange("")
        break
      case "account":
        onAccountChange("all")
        break
      case "mode":
        onAccountTypeChange("all")
        break
      case "timeframe":
        onTimeframeChange("all")
        onSelectedDateChange("")
        break
      case "result":
        onResultFilterChange("all")
        break
      case "public":
        if (showPublicOnly) onTogglePublicOnly()
        break
      case "sort":
        onSortByChange("newest")
        break
      case "session":
        onAdvancedFiltersChange({
          ...advancedFilters,
          sessionFilter: "all",
        })
        break
      case "symbol":
        onAdvancedFiltersChange({ ...advancedFilters, symbolTicker: "" })
        break
      case "setup":
        onAdvancedFiltersChange({ ...advancedFilters, setupStrategy: "" })
        break
      case "hold":
        onAdvancedFiltersChange({ ...advancedFilters, holdDurationBucket: "" })
        break
      case "direction":
        onAdvancedFiltersChange({
          ...advancedFilters,
          directionFilter: "any",
        })
        break
      case "visibility":
        onAdvancedFiltersChange({
          ...advancedFilters,
          visibilityFilter: "any",
        })
        break
      case "pictures":
        onAdvancedFiltersChange({ ...advancedFilters, pictureOnly: false })
        break
      case "clearAdvanced":
        onAdvancedFiltersChange(DEFAULT_TRADES_PAGE_ADVANCED_FILTERS)
        break
      default:
        break
    }
  }

  return (
    <>
      <label className="tt-trades-v2-search-wrap tt-trades-v2-search-wrap--mobile block w-full">
        <span className="sr-only">Search trades</span>
        <Search
          className="tt-trades-v2-search-icon"
          strokeWidth={2}
          aria-hidden
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(event) => onSearchQueryChange(event.target.value)}
          placeholder="Search trades…"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          className="tt-trades-v2-search-input min-h-11 text-[15px]"
        />
      </label>

      {chips.length > 0 ? (
        <div className="tt-mobile-web-hscroll flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => removeChip(chip.id)}
              className="tt-mobile-web-hit-y inline-flex shrink-0 items-center gap-1 rounded-full border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-2.5 py-1.5 text-[12px] text-[color:var(--tt-text)]"
            >
              {chip.title}
              <span aria-hidden className="text-[color:var(--tt-text-tertiary,#a8b3c2)]">
                ×
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </>
  )
}