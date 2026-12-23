"use client"

import Link from "next/link"
import { useMemo, type Dispatch, type SetStateAction } from "react"
import EmptyState from "@/app/components/ui/EmptyState"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import type { TradesPageListItem } from "@/lib/copyTradePresentation"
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
import { Search } from "lucide-react"
import MobileWebNetworkNotice from "@/app/components/mobile/MobileWebNetworkNotice"
import MobileWebTradeJournalCard from "./MobileWebTradeJournalCard"

type MobileWebTradesSurfaceProps = {
  loading: boolean
  accounts: Array<{ value: string; label: string; accountType?: string | null }>
  accountFilter: string
  onAccountChange: (value: string) => void
  isPro?: boolean
  copyGroups?: CopyTradingGroup[]
  onAccountPickerOpen?: () => void
  accountTypeFilter: string
  onAccountTypeChange: (value: string) => void
  timeframe: string
  onTimeframeChange: (value: string) => void
  customRangeStart: string
  customRangeEnd: string
  onCustomRangeApply: (start: string, end: string) => void
  selectedDate: string
  onSelectedDateChange: (value: string) => void
  resultFilter: TradesResultFilter
  onResultFilterChange: Dispatch<SetStateAction<TradesResultFilter>>
  searchQuery: string
  onSearchQueryChange: (value: string) => void
  advancedFilters: TradesPageAdvancedFilters
  onAdvancedFiltersChange: (value: TradesPageAdvancedFilters) => void
  onOpenQuickInput: () => void
  showPublicOnly: boolean
  onTogglePublicOnly: () => void
  onOpenPerformanceShare: () => void
  sortBy: TradesSortKey
  onSortByChange: (value: TradesSortKey) => void
  displayedTradeItems: TradesPageListItem[]
  visibleTradesLength: number
  hasAnyTrades: boolean
  visibleCount: number
  accountById: Record<string, any>
  onOpenTrade: (trade: any) => void
  onEditTrade: (trade: any) => void
  onDeleteTrade: (tradeId: string) => void
  onSendTrade: (trade: any) => void
  onAnalyzeTrade?: (trade: any) => void
  onImageClick: (imageUrl: string) => void
  onLoadMore: () => void
  onImportCsv: () => void
  selectedTradeId?: string | null
  loadError?: string | null
  onRetryLoad?: () => void
  retryingLoad?: boolean
}

export default function MobileWebTradesSurface({
  loading,
  accounts,
  accountFilter,
  onAccountChange,
  isPro = false,
  copyGroups = [],
  onAccountPickerOpen,
  accountTypeFilter,
  onAccountTypeChange,
  timeframe,
  onTimeframeChange,
  customRangeStart,
  customRangeEnd,
  onCustomRangeApply,
  selectedDate,
  onSelectedDateChange,
  resultFilter,
  onResultFilterChange,
  onOpenQuickInput,
  showPublicOnly,
  onTogglePublicOnly,
  onOpenPerformanceShare,
  sortBy,
  onSortByChange,
  searchQuery,
  onSearchQueryChange,
  advancedFilters,
  onAdvancedFiltersChange,
  displayedTradeItems,
  visibleTradesLength,
  hasAnyTrades,
  visibleCount,
  accountById,
  onOpenTrade,
  onEditTrade,
  onDeleteTrade,
  onSendTrade,
  onAnalyzeTrade,
  onImageClick,
  onLoadMore,
  onImportCsv,
  selectedTradeId = null,
  loadError = null,
  onRetryLoad,
  retryingLoad = false,
}: MobileWebTradesSurfaceProps) {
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

  const items = displayedTradeItems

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
    <div className="mt-1 flex min-w-0 flex-col space-y-2 lg:hidden">
      <label className="tt-trades-v2-search-wrap block">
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

      {loadError && hasAnyTrades ? (
        <MobileWebNetworkNotice
          variant="inline"
          message={loadError}
          onRetry={onRetryLoad}
          retrying={retryingLoad}
        />
      ) : null}

      {loading && !(loadError && !hasAnyTrades) ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading trades">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-[18px] border border-white/10 bg-white/5"
            />
          ))}
        </div>
      ) : loadError && items.length === 0 && !hasAnyTrades ? (
        <MobileWebNetworkNotice
          variant="panel"
          title="Couldn't load trades"
          message={loadError}
          onRetry={onRetryLoad}
          retrying={retryingLoad}
        />
      ) : items.length === 0 ? (
        <div className="tt-trades-v2-empty-state-wrap">
          <EmptyState
            title={
              hasAnyTrades
                ? searchQuery.trim()
                  ? "No trades match these filters."
                  : "No trades match these filters."
                : "No trades yet"
            }
            description={
              hasAnyTrades
                ? undefined
                : "Log a trade to start building your journal."
            }
            className="tt-trades-v2-empty-state py-10"
            action={
            hasAnyTrades ? (
              <button
                type="button"
                onClick={() => {
                  onSearchQueryChange("")
                  onAccountChange("all")
                  onAccountTypeChange("all")
                  onTimeframeChange("all")
                  onSelectedDateChange("")
                  onResultFilterChange("all")
                  onSortByChange("newest")
                  onAdvancedFiltersChange(DEFAULT_TRADES_PAGE_ADVANCED_FILTERS)
                  if (showPublicOnly) onTogglePublicOnly()
                }}
                className="rounded-[14px] bg-[#0A6E8A] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Clear Filters
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onOpenQuickInput}
                  className="rounded-[14px] bg-[#0A6E8A] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Add Trade
                </button>
                <button
                  type="button"
                  onClick={onImportCsv}
                  className="rounded-[14px] border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Import CSV
                </button>
                <Link
                  href="/settings#broker-integrations"
                  className="rounded-[14px] border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-gray-100"
                >
                  Connect Broker
                </Link>
              </div>
            )
          }
          />
        </div>
      ) : (
        <div className="tt-mobile-web-trades-list space-y-2">
          <p className="px-0.5 text-[13px] text-[color:var(--tt-text-muted,#c0cad6)]">
            {items.length.toLocaleString()}{" "}
            {items.length === 1 ? "trade" : "trades"}
            <span className="text-[color:var(--tt-text-tertiary,#a8b3c2)]">
              {" "}
              • Tap a trade to see more information
            </span>
          </p>
          {items.map((item) => {
            const trade =
              item.kind === "copyGroup" ? item.representative : item.trade
            const tradeId = String(trade.id ?? "")
            return (
              <div
                key={item.kind === "copyGroup" ? item.batchKey : tradeId}
              >
                <MobileWebTradeJournalCard
                  trade={trade}
                  copyGroupMembers={
                    item.kind === "copyGroup" ? item.members : undefined
                  }
                  copyModeSummary={
                    item.kind === "copyGroup" ? item.modeSummary : null
                  }
                  accountRow={accountById[String(trade.account_id ?? "")]}
                  selected={selectedTradeId === tradeId}
                  onOpen={onOpenTrade}
                  onEdit={onEditTrade}
                  onDelete={onDeleteTrade}
                  onSendClick={onSendTrade}
                  onAnalyze={onAnalyzeTrade}
                  onImageClick={onImageClick}
                />
              </div>
            )
          })}
        </div>
      )}

      {!loading && visibleCount < visibleTradesLength ? (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onLoadMore}
            className="min-h-11 rounded-[14px] bg-[#0A6E8A] px-4 text-sm font-semibold text-white"
          >
            Load More
          </button>
        </div>
      ) : null}

    </div>
  )
}
