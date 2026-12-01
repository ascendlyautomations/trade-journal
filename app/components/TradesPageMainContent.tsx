"use client"

import Link from "next/link"
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react"
import EmptyState from "./ui/EmptyState"
import TradeFilterBar from "./TradeFilterBar"
import PerformanceShareButton from "./PerformanceShareButton"
import TradesPageTradeCard from "./TradesPageTradeCard"
import MobileWebTradesSurface from "./mobile/trades/MobileWebTradesSurface"
import type { TradesPageListItem } from "@/lib/copyTradePresentation"
import { TRADES_SORT_OPTIONS, type TradesSortKey } from "@/lib/tradesSort"
import type {
  TradesPageAdvancedFilters,
  TradesResultFilter,
} from "@/lib/tradesPageFilters"
import TradesDesktopFiltersDialog from "@/app/components/trades/TradesDesktopFiltersDialog"
import { Search, SlidersHorizontal } from "lucide-react"
import {
  SkeletonStatsCard,
  SkeletonTradesPageTradeCard,
} from "./ui/skeletons"
import { formatMoneyUnknown, formatRR } from "@/lib/formatDisplay"
import { usePlatformPresentation } from "@/app/components/platform/usePlatformPresentation"
import TradesPageLayoutToggle, {
  type TradesPageLayoutView,
} from "@/app/components/trades/TradesPageLayoutToggle"
import TradesPagePhotosGrid, {
  TradesPagePhotosGridSkeleton,
} from "@/app/components/trades/TradesPagePhotosGrid"
import {
  TRADES_PAGE_PHOTOS_INITIAL_VISIBLE,
  TRADES_PAGE_PHOTOS_LOAD_MORE_STEP,
  tradesPagePhotoGridEntries,
} from "@/lib/tradesPagePhotosGrid"

type TradeStats = {
  totalTrades: number
  winRate: number
  totalPnL: number
  avgRR: number | null
}

type TradesPageMainContentProps = {
  loading: boolean
  accounts: Array<{ value: string; label: string; accountType?: string | null }>
  accountFilter: string
  onAccountChange: (value: string) => void
  isPro?: boolean
  copyGroups?: import("@/lib/copyTradingGroups").CopyTradingGroup[]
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
  /** Opens the existing Quick Trade flow. */
  onOpenQuickInput: () => void
  showPublicOnly: boolean
  onTogglePublicOnly: () => void
  onOpenPerformanceShare: () => void
  tradeStats: TradeStats
  displayedTradeItems: TradesPageListItem[]
  /** All filtered trades (grouped) — used for Photos pagination across screenshots. */
  groupedTradeItemsForPhotos: TradesPageListItem[]
  visibleTradesLength: number
  hasAnyTrades: boolean
  visibleCount: number
  accountById: Record<string, any>
  gateProfile: any | null
  onEditTrade: (trade: any) => void
  onDeleteTrade: (tradeId: string) => void
  onSendTrade: (trade: any) => void
  onAnalyzeTrade?: (trade: any) => void
  onImageClick: (imageUrl: string) => void
  onLoadMore: () => void
  onImportCsv: () => void
  tradeReelsByTradeId?: Record<string, import("@/lib/reels").ReelRow>
  onOpenTradeReplay?: (trade: any) => void
  editingTradeId?: string | null
  selectedTradeId?: string | null
  sortBy?: TradesSortKey
  onSortByChange?: (value: TradesSortKey) => void
  onOpenTrade?: (trade: any) => void
  tradesLoadError?: string | null
  onRetryTradesLoad?: () => void
  tradesRetrying?: boolean
}

function Stat({ title, value, positive }: any) {
  let valueClass = "tt-trades-kpi-value"
  if (positive === true) valueClass += " tt-trades-kpi-value--pos"
  if (positive === false) valueClass += " tt-trades-kpi-value--neg"

  return (
    <div data-tt-trades-kpi className="text-center">
      <p className="tt-trades-kpi-label">{title}</p>
      <p className={valueClass}>{value}</p>
    </div>
  )
}

function TradesPageMainContent({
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
  tradeStats,
  displayedTradeItems,
  groupedTradeItemsForPhotos,
  visibleTradesLength,
  hasAnyTrades,
  visibleCount,
  accountById,
  gateProfile,
  onEditTrade,
  onDeleteTrade,
  onSendTrade,
  onAnalyzeTrade,
  onImageClick,
  onLoadMore,
  onImportCsv,
  tradeReelsByTradeId = {},
  onOpenTradeReplay,
  editingTradeId = null,
  selectedTradeId = null,
  sortBy = "newest",
  onSortByChange,
  searchQuery,
  onSearchQueryChange,
  advancedFilters,
  onAdvancedFiltersChange,
  onOpenTrade,
  tradesLoadError = null,
  onRetryTradesLoad,
  tradesRetrying = false,
}: TradesPageMainContentProps) {
  const { isNativeIos } = usePlatformPresentation()
  const [layoutView, setLayoutView] = useState<TradesPageLayoutView>("list")
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState(false)
  const [photosVisibleCount, setPhotosVisibleCount] = useState(
    TRADES_PAGE_PHOTOS_INITIAL_VISIBLE
  )
  const showPhotosLayout =
    !isNativeIos && layoutView === "photos" && onOpenTrade != null

  const allPhotoGridEntries = useMemo(
    () => tradesPagePhotoGridEntries(groupedTradeItemsForPhotos),
    [groupedTradeItemsForPhotos]
  )

  const photoGridEntries = useMemo(
    () =>
      showPhotosLayout
        ? allPhotoGridEntries.slice(0, photosVisibleCount)
        : [],
    [allPhotoGridEntries, photosVisibleCount, showPhotosLayout]
  )

  useEffect(() => {
    if (layoutView !== "photos") return
    setPhotosVisibleCount(TRADES_PAGE_PHOTOS_INITIAL_VISIBLE)
  }, [
    layoutView,
    groupedTradeItemsForPhotos,
    accountFilter,
    accountTypeFilter,
    timeframe,
    resultFilter,
    showPublicOnly,
    selectedDate,
    customRangeStart,
    customRangeEnd,
  ])

  const handleLoadMorePhotos = useCallback(() => {
    setPhotosVisibleCount((prev) => prev + TRADES_PAGE_PHOTOS_LOAD_MORE_STEP)
  }, [])

  const performanceShareDisabled = !hasAnyTrades

  return (
    <>
      {isNativeIos ? null : (
      <div className="hidden md:block w-full mt-2.5 space-y-2.5">
        <h1 className="sr-only">Trades</h1>
        <TradeFilterBar
          variant="trades"
          fullWidth
          accounts={accounts}
          accountFilter={accountFilter}
          onAccountChange={onAccountChange}
          isPro={isPro}
          copyGroups={copyGroups}
          onAccountPickerOpen={onAccountPickerOpen}
          accountTypeFilter={accountTypeFilter}
          onAccountTypeChange={onAccountTypeChange}
          timeframe={timeframe}
          onTimeframeChange={onTimeframeChange}
          customRangeStart={customRangeStart}
          customRangeEnd={customRangeEnd}
          onCustomRangeApply={onCustomRangeApply}
          selectedDate={selectedDate}
          onSelectedDateChange={onSelectedDateChange}
          leading={
            <div className="flex w-full shrink-0 flex-nowrap items-center justify-center gap-2 md:w-auto">
              <button
                type="button"
                onClick={() => onResultFilterChange("all")}
                className={`tt-trades-v2-filter-chip inline-flex h-[34px] items-center whitespace-nowrap rounded-md px-3 text-sm ${
                  resultFilter === "all"
                    ? "tt-trades-chip-selected bg-blue-500 hover:bg-blue-600"
                    : "bg-white/10 hover:bg-white/20"
                }`}
              >
                All
              </button>

              <div className="flex items-center gap-2">
                <span
                  className={`tt-trades-v2-wl-label text-sm font-semibold ${
                    resultFilter === "wins" ? "text-green-400" : "text-gray-400"
                  }`}
                  data-active={resultFilter === "wins" ? "true" : undefined}
                >
                  W
                </span>

                <div
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      if (resultFilter === "all") {
                        onResultFilterChange("wins")
                      } else {
                        onResultFilterChange(
                          resultFilter === "wins" ? "losses" : "wins"
                        )
                      }
                    }
                  }}
                  onClick={() => {
                    if (resultFilter === "all") {
                      onResultFilterChange("wins")
                    } else {
                      onResultFilterChange(
                        resultFilter === "wins" ? "losses" : "wins"
                      )
                    }
                  }}
                  className={`tt-trades-v2-wl-track relative flex h-[34px] w-28 cursor-pointer items-center rounded-full border px-2 transition
                    ${resultFilter === "wins" ? "bg-emerald-500" : ""}
                    ${resultFilter === "losses" ? "bg-red-500" : ""}
                    ${resultFilter === "all" ? "bg-white/10" : ""}
                  `}
                  data-result={resultFilter}
                >
                  <div
                    className={`tt-trades-v2-wl-thumb h-6 w-6 transform rounded-full bg-white shadow-md transition ${
                      resultFilter === "wins"
                        ? "translate-x-0"
                        : resultFilter === "losses"
                          ? "translate-x-[4.5rem]"
                          : "translate-x-9"
                    }`}
                  />
                </div>

                <span
                  className={`tt-trades-v2-wl-label text-sm font-semibold ${
                    resultFilter === "losses" ? "text-red-400" : "text-gray-400"
                  }`}
                  data-active={resultFilter === "losses" ? "true" : undefined}
                >
                  L
                </span>
              </div>
            </div>
          }
          trailing={
            <div className="flex items-center gap-2 w-full md:w-auto md:justify-center">
              <button
                type="button"
                onClick={onTogglePublicOnly}
                className={`order-1 flex-[0.8] h-10 px-2 rounded text-sm font-medium transition flex items-center justify-center md:order-1 md:h-[34px] md:flex-none md:rounded-xl md:px-4 md:py-0
                  ${
                    showPublicOnly
                      ? "tt-trades-chip-selected bg-blue-500 text-white"
                      : "bg-white/10 text-gray-300 hover:bg-white/20"
                  }`}
              >
                Public
              </button>
              <PerformanceShareButton
                variant="v2"
                onClick={onOpenPerformanceShare}
                disabled={performanceShareDisabled}
                title={
                  performanceShareDisabled
                    ? "Share performance after you log your first trade"
                    : undefined
                }
              />
            </div>
          }
          trailingEnd={
            onOpenTrade ? (
              <TradesPageLayoutToggle value={layoutView} onChange={setLayoutView} />
            ) : undefined
          }
        />
        <div className="tt-trades-v2-secondary-toolbar hidden md:flex">
          <label className="tt-trades-v2-search-wrap">
            <span className="sr-only">Search trades</span>
            <Search className="tt-trades-v2-search-icon" aria-hidden />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search trades…"
              className="tt-trades-v2-search-input"
            />
          </label>
          {onSortByChange ? (
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as TradesSortKey)}
              aria-label="Sort trades"
              className="tt-trades-v2-sort-select"
            >
              {TRADES_SORT_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            onClick={() => setDesktopFiltersOpen(true)}
            className="tt-v2-btn-secondary tt-trades-v2-more-filters-btn inline-flex items-center gap-1.5 px-3 text-sm"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            More filters
          </button>
        </div>
        <TradesDesktopFiltersDialog
          open={desktopFiltersOpen}
          onClose={() => setDesktopFiltersOpen(false)}
          sortBy={sortBy}
          onSortByChange={onSortByChange ?? (() => {})}
          resultFilter={resultFilter}
          onResultFilterChange={onResultFilterChange}
          advancedFilters={advancedFilters}
          onAdvancedFiltersChange={onAdvancedFiltersChange}
        />
      </div>
      )}

      {isNativeIos || !onOpenTrade || !onSortByChange ? null : (
        <MobileWebTradesSurface
          loading={loading}
          accounts={accounts}
          accountFilter={accountFilter}
          onAccountChange={onAccountChange}
          isPro={isPro}
          copyGroups={copyGroups}
          onAccountPickerOpen={onAccountPickerOpen}
          accountTypeFilter={accountTypeFilter}
          onAccountTypeChange={onAccountTypeChange}
          timeframe={timeframe}
          onTimeframeChange={onTimeframeChange}
          customRangeStart={customRangeStart}
          customRangeEnd={customRangeEnd}
          onCustomRangeApply={onCustomRangeApply}
          selectedDate={selectedDate}
          onSelectedDateChange={onSelectedDateChange}
          resultFilter={resultFilter}
          onResultFilterChange={onResultFilterChange}
          onOpenQuickInput={onOpenQuickInput}
          showPublicOnly={showPublicOnly}
          onTogglePublicOnly={onTogglePublicOnly}
          onOpenPerformanceShare={onOpenPerformanceShare}
          sortBy={sortBy}
          onSortByChange={onSortByChange}
          searchQuery={searchQuery}
          onSearchQueryChange={onSearchQueryChange}
          advancedFilters={advancedFilters}
          onAdvancedFiltersChange={onAdvancedFiltersChange}
          displayedTradeItems={displayedTradeItems}
          visibleTradesLength={visibleTradesLength}
          hasAnyTrades={hasAnyTrades}
          visibleCount={visibleCount}
          accountById={accountById}
          onOpenTrade={onOpenTrade}
          onEditTrade={onEditTrade}
          onDeleteTrade={onDeleteTrade}
          onSendTrade={onSendTrade}
          onAnalyzeTrade={onAnalyzeTrade}
          onImageClick={onImageClick}
          onLoadMore={onLoadMore}
          onImportCsv={onImportCsv}
          selectedTradeId={selectedTradeId}
          loadError={tradesLoadError}
          onRetryLoad={onRetryTradesLoad}
          retryingLoad={tradesRetrying}
        />
      )}

      {loading ? (
        <>
          {isNativeIos ? null : (
          <div
            aria-busy="true"
            aria-label="Loading trade statistics"
            className="hidden md:grid mt-2.5 w-full grid-cols-2 md:grid-cols-4 gap-2"
          >
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonStatsCard key={i} />
            ))}
          </div>
          )}
          {showPhotosLayout ? (
            <div className="hidden md:block mt-2.5 w-full">
              <TradesPagePhotosGridSkeleton />
            </div>
          ) : (
            <div
              aria-busy="true"
              aria-label="Loading trades"
              className={`w-full grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2.5 ${
                isNativeIos ? "mt-2" : "hidden md:grid mt-2.5"
              }`}
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonTradesPageTradeCard key={i} />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {isNativeIos ? null : (
          <div className="hidden md:grid mt-2.5 w-full grid-cols-2 md:grid-cols-4 gap-2">
            <Stat
              title="Trades"
              value={tradeStats.totalTrades.toLocaleString(undefined, {
                maximumFractionDigits: 0,
              })}
            />
            <Stat title="Win %" value={`${tradeStats.winRate.toFixed(1)}%`} />
            <Stat
              title="P&L"
              value={formatMoneyUnknown(tradeStats.totalPnL)}
              positive={tradeStats.totalPnL >= 0}
            />
            <Stat title="Avg RR" value={formatRR(tradeStats.avgRR)} />
          </div>
          )}

          {showPhotosLayout ? (
            <div className="hidden md:block mt-2.5 w-full">
              {visibleTradesLength === 0 ? (
                <EmptyState
                  title={
                    hasAnyTrades
                      ? "No Trades Match Your Filters"
                      : "No Trades Yet"
                  }
                  description={
                    hasAnyTrades
                      ? "Try adjusting your account, date range, or result filters to see more trades."
                      : "Start tracking your performance by logging your first trade."
                  }
                  action={undefined}
                  className="py-10"
                />
              ) : allPhotoGridEntries.length === 0 ? (
                <EmptyState
                  title="No Trades With Screenshots"
                  description="Trades in this view need an attached screenshot. Switch to List or load more trades, or add screenshots when logging trades."
                  className="py-10"
                />
              ) : (
                <TradesPagePhotosGrid
                  entries={photoGridEntries}
                  selectedTradeId={selectedTradeId}
                  onOpenTrade={onOpenTrade}
                />
              )}
            </div>
          ) : (
            <div
              className={`w-full grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2.5 ${
                isNativeIos ? "mt-2" : "hidden md:grid mt-2.5"
              }`}
            >
              {displayedTradeItems.length === 0 ? (
                <div className="md:col-span-2">
                  <EmptyState
                    title={
                      hasAnyTrades
                        ? "No Trades Match Your Filters"
                        : "No Trades Yet"
                    }
                    description={
                      hasAnyTrades
                        ? "Try adjusting your account, date range, or result filters to see more trades."
                        : "Start tracking your performance by logging your first trade."
                    }
                    action={
                      hasAnyTrades || !isNativeIos
                        ? undefined
                        : (
                        <div className="flex flex-wrap items-center justify-center gap-3">
                          <button
                            type="button"
                            onClick={onOpenQuickInput}
                            className="tt-trades-action rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-600"
                          >
                            Add Trade
                          </button>
                          <button
                            type="button"
                            onClick={onImportCsv}
                            className="rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15"
                          >
                            Import CSV
                          </button>
                          <Link
                            href="/settings#broker-integrations"
                            className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-gray-100 transition hover:bg-white/10"
                          >
                            Connect Broker
                          </Link>
                        </div>
                      )
                    }
                    className="py-10"
                  />
                </div>
              ) : (
                displayedTradeItems.map((item) => {
                  const trade =
                    item.kind === "copyGroup" ? item.representative : item.trade
                  const tradeId = String(trade.id ?? "")
                  const isSelected = selectedTradeId === tradeId
                  return (
                    <div
                      key={
                        item.kind === "copyGroup" ? item.batchKey : tradeId
                      }
                      id={tradeId ? `trade-${tradeId}` : undefined}
                      className={
                        isSelected
                          ? "rounded-xl ring-2 ring-blue-400/80"
                          : undefined
                      }
                    >
                      <TradesPageTradeCard
                        trade={trade}
                        copyGroupMembers={
                          item.kind === "copyGroup" ? item.members : undefined
                        }
                        accountRow={accountById[String(trade.account_id ?? "")]}
                        accounts={Object.values(accountById)}
                        shareProfile={gateProfile}
                        attachedReel={tradeReelsByTradeId[tradeId] ?? null}
                        onOpenReplay={
                          onOpenTradeReplay
                            ? () => onOpenTradeReplay(trade)
                            : undefined
                        }
                        onEdit={onEditTrade}
                        onDelete={onDeleteTrade}
                        onSendClick={onSendTrade}
                        onAnalyze={onAnalyzeTrade}
                        onImageClick={onImageClick}
                        suppressScreenshot={
                          editingTradeId === tradeId || isSelected
                        }
                      />
                    </div>
                  )
                })
              )}
            </div>
          )}

          {showPhotosLayout ? (
            photosVisibleCount < allPhotoGridEntries.length ? (
              <div className="mt-2.5 hidden justify-center md:flex">
                <button
                  type="button"
                  onClick={handleLoadMorePhotos}
                  className="tt-trades-action rounded-lg bg-blue-500 px-4 py-2 transition hover:bg-blue-600"
                >
                  Load More
                </button>
              </div>
            ) : null
          ) : visibleCount < visibleTradesLength ? (
            <div className={`mt-2.5 flex justify-center ${isNativeIos ? "" : "hidden md:flex"}`}>
              <button
                type="button"
                onClick={onLoadMore}
                className="tt-trades-action px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 transition"
              >
                Load More
              </button>
            </div>
          ) : null}
        </>
      )}
    </>
  )
}

export default memo(TradesPageMainContent)
