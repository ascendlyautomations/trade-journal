"use client"

import Link from "next/link"
import { PROFILE_V2_TAB_EMPTY_STATE_CLASS } from "@/lib/profileV2TabEmptyState"
import { SOCIAL_EMPTY_STATE_CTA_CLASS } from "@/lib/socialEmptyStateCta"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import EmptyState from "@/app/components/ui/EmptyState"
import { SkeletonTradeCard } from "@/app/components/ui/skeletons"
import PlatformProfileTradesToolbar, {
  type ProfileTradesOutcomeFilter,
} from "@/app/components/platform/PlatformProfileTradesToolbar"
import { usePlatformPresentation } from "@/app/components/platform/usePlatformPresentation"
import ProfilePrivateTabMessage from "./ProfilePrivateTabMessage"
import ProfileTradeGridTile from "./ProfileTradeGridTile"
import { PROFILE_TRADES_PAGE_SIZE_MOBILE } from "./profileTradesPagination"
import {
  useProfileTradesViewMode,
  type ProfileTradesViewMode,
} from "./useProfileTradesViewMode"
import type { ProfileTradeRow } from "./profileTypes"
import { MOBILE_WEB_SHELL_MEDIA } from "@/lib/mobileWebShellBreakpoint"

const MAX_MD_QUERY = MOBILE_WEB_SHELL_MEDIA

type ProfileTradesTabProps = {
  trades: ProfileTradeRow[]
  loading: boolean
  isOwnProfile: boolean
  canView: boolean
  hasMore: boolean
  onLoadMore: () => void
  /** Full trade card feed (list mode + desktop). */
  renderTrade: (trade: ProfileTradeRow, index: number) => ReactNode
  /** Opens the existing profile trade detail modal. */
  onOpenTrade: (trade: ProfileTradeRow) => void
}

function TradesViewToggle({
  value,
  onChange,
}: {
  value: ProfileTradesViewMode
  onChange: (mode: ProfileTradesViewMode) => void
}) {
  return (
    <div role="tablist" aria-label="Trades view">
      <div className="tt-profile-v2-view-toggle">
        {(["grid", "list"] as const).map((mode) => {
          const selected = value === mode
          return (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(mode)}
              className="transition-colors"
            >
              {mode === "grid" ? "Grid" : "List"}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function ProfileTradeGridSkeletonTile() {
  return (
    <div className="tt-profile-v2-trade-grid-tile" aria-hidden>
      <div className="tt-profile-v2-trade-grid-tile-media tt-profile-v2-trade-grid-tile-media--shot">
        <div className="tt-profile-v2-grid-skeleton absolute inset-0" />
      </div>
      <div className="tt-profile-v2-trade-grid-tile-footer">
        <div className="tt-profile-v2-grid-skeleton h-2.5 w-full" />
      </div>
    </div>
  )
}

function useIsMobileTradesLayout() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia(MAX_MD_QUERY).matches
      : false
  )

  useEffect(() => {
    const mq = window.matchMedia(MAX_MD_QUERY)
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])

  return isMobile
}

function getAppScrollRoot(): Element | null {
  if (typeof document === "undefined") return null
  const el = document.querySelector("[data-tt-app-scroll]")
  return el instanceof HTMLElement ? el : null
}

/** Match ProfileTradeGridTile win/loss presentation (pnl >= 0 → Win). */
function tradeMatchesOutcomeFilter(
  trade: ProfileTradeRow,
  filter: ProfileTradesOutcomeFilter
): boolean {
  if (filter === "all") return true
  const pnl = Number(trade.pnl)
  if (filter === "wins") return pnl >= 0
  return pnl < 0
}

export default function ProfileTradesTab({
  trades,
  loading,
  isOwnProfile,
  canView,
  hasMore,
  onLoadMore,
  renderTrade,
  onOpenTrade,
}: ProfileTradesTabProps) {
  const { isNativeIos } = usePlatformPresentation()
  const { viewMode, setViewMode } = useProfileTradesViewMode()
  const isMobile = useIsMobileTradesLayout()
  const [outcomeFilter, setOutcomeFilter] =
    useState<ProfileTradesOutcomeFilter>("all")
  const sentinelRef = useRef<HTMLDivElement>(null)
  const loadingRef = useRef(loading)
  const hasMoreRef = useRef(hasMore)
  loadingRef.current = loading
  hasMoreRef.current = hasMore

  const displayedTrades = useMemo(() => {
    if ((!isNativeIos && !isMobile) || outcomeFilter === "all") return trades
    return trades.filter((trade) =>
      tradeMatchesOutcomeFilter(trade, outcomeFilter)
    )
  }, [trades, outcomeFilter, isMobile, isNativeIos])

  // Mobile: infinite scroll via IntersectionObserver (no Load More button).
  useEffect(() => {
    if (!isMobile || !canView || !hasMore) return
    const sentinel = sentinelRef.current
    if (!sentinel) return

    const root = getAppScrollRoot()
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        if (loadingRef.current || !hasMoreRef.current) return
        onLoadMore()
      },
      {
        root,
        // Prefetch ~1–2 grid rows before the absolute bottom.
        rootMargin: "480px 0px",
        threshold: 0,
      }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [canView, hasMore, isMobile, onLoadMore, trades.length, viewMode])

  const emptyState =
    isOwnProfile ? (
      <EmptyState
        title="Share Your First Trade"
        description="Your public trading history will appear here."
        action={
          <Link href="/app" className={SOCIAL_EMPTY_STATE_CTA_CLASS}>
            Add Trade
          </Link>
        }
        className={PROFILE_V2_TAB_EMPTY_STATE_CLASS}
      />
    ) : !canView ? (
      <ProfilePrivateTabMessage />
    ) : (
      <p className="tt-profile-v2-tab-empty">No public trades yet.</p>
    )

  const filteredEmptyMessage =
    outcomeFilter === "wins"
      ? "No winning trades."
      : outcomeFilter === "losses"
        ? "No losing trades."
        : null

  const showMobileGrid = isMobile && viewMode === "grid"
  const skeletonCount =
    trades.length === 0 ? PROFILE_TRADES_PAGE_SIZE_MOBILE : 3

  return (
    <div className="mt-1 w-full pb-8 sm:mt-4">
      {isMobile && (trades.length > 0 || loading) ? (
        <PlatformProfileTradesToolbar
          outcomeFilter={outcomeFilter}
          onOutcomeFilterChange={setOutcomeFilter}
        >
          <TradesViewToggle value={viewMode} onChange={setViewMode} />
        </PlatformProfileTradesToolbar>
      ) : null}

      {loading && trades.length === 0 ? (
        isMobile ? (
          <div className="tt-profile-v2-trade-grid-compact">
            {Array.from({ length: PROFILE_TRADES_PAGE_SIZE_MOBILE }).map(
              (_, i) => (
                <div key={i} className="tt-profile-v2-trade-grid-cell">
                  <ProfileTradeGridSkeletonTile />
                </div>
              )
            )}
          </div>
        ) : (
          <div className="tt-profile-v2-trades-gallery">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="tt-profile-v2-grid-skeleton h-48 w-full" />
            ))}
          </div>
        )
      ) : trades.length === 0 ? (
        emptyState
      ) : displayedTrades.length === 0 ? (
        <p className="tt-profile-v2-tab-empty">{filteredEmptyMessage}</p>
      ) : showMobileGrid ? (
        <div className="tt-profile-v2-trade-grid-compact">
          {displayedTrades.map((trade) => (
            <div
              key={trade.id}
              id={`trade-${trade.id}`}
              className="tt-profile-v2-trade-grid-cell"
            >
              <ProfileTradeGridTile
                trade={trade}
                onOpenTrade={onOpenTrade}
              />
            </div>
          ))}
          {loading
            ? Array.from({ length: skeletonCount }).map((_, i) => (
                <div key={`sk-${i}`} className="tt-profile-v2-trade-grid-cell">
                  <ProfileTradeGridSkeletonTile />
                </div>
              ))
            : null}
        </div>
      ) : (
        <div
          className={
            isMobile ? "grid grid-cols-1 gap-y-4" : "tt-profile-v2-trades-gallery"
          }
        >
          {displayedTrades.map((trade, index) => (
            <div key={trade.id} id={`trade-${trade.id}`}>
              {renderTrade(trade, index)}
            </div>
          ))}
          {isMobile && loading
            ? Array.from({ length: 2 }).map((_, i) => (
                <SkeletonTradeCard key={`sk-list-${i}`} />
              ))
            : null}
        </div>
      )}

      {isMobile && hasMore && canView ? (
        <div
          ref={sentinelRef}
          className="h-1 w-full shrink-0"
          aria-hidden
        />
      ) : null}

      {!isMobile && hasMore && canView ? (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={loading}
          className="tt-profile-v2-load-more"
        >
          Load More
        </button>
      ) : null}
    </div>
  )
}
