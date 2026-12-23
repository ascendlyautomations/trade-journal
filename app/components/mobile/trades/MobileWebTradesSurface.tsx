"use client"

import Link from "next/link"
import { type Dispatch, type SetStateAction } from "react"
import EmptyState from "@/app/components/ui/EmptyState"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import type { TradesPageListItem } from "@/lib/copyTradePresentation"
import { DEFAULT_TRADES_PAGE_ADVANCED_FILTERS } from "@/lib/tradesPageFilters"
import type { TradesSortKey } from "@/lib/tradesSort"
import type {
  TradesPageAdvancedFilters,
  TradesResultFilter,
} from "@/lib/tradesPageFilters"
import MobileWebNetworkNotice from "@/app/components/mobile/MobileWebNetworkNotice"
import {
  MOBILE_WEB_PRIMARY_BUTTON_CLASS,
  MOBILE_WEB_SECONDARY_BUTTON_CLASS,
} from "@/lib/mobileWebButtonChrome"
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
  const items = displayedTradeItems

  return (
    <div className="flex min-w-0 flex-col gap-1.5 lg:hidden">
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
                className={MOBILE_WEB_PRIMARY_BUTTON_CLASS}
              >
                Clear Filters
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onOpenQuickInput}
                  className={MOBILE_WEB_PRIMARY_BUTTON_CLASS}
                >
                  Add Trade
                </button>
                <button
                  type="button"
                  onClick={onImportCsv}
                  className={MOBILE_WEB_SECONDARY_BUTTON_CLASS}
                >
                  Import CSV
                </button>
                <Link
                  href="/settings#broker-integrations"
                  className={`${MOBILE_WEB_SECONDARY_BUTTON_CLASS} no-underline`}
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
            className={MOBILE_WEB_PRIMARY_BUTTON_CLASS}
          >
            Load More
          </button>
        </div>
      ) : null}

    </div>
  )
}
