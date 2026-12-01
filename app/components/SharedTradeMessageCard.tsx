"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import TradeSocialLayer from "@/app/components/TradeSocialLayer"
import {
  formatPoints,
  formatRR,
  formatSignedPnlDisplay,
  formatSignedTradeCardPnl,
  formatTradePoints,
} from "@/lib/formatDisplay"
import { formatPostedTimestamp } from "@/lib/formatRelativeTime"
import { SHARED_TRADE_UNAVAILABLE } from "@/lib/sharedContentNavigation"
import { resolveSharedTradeRowForViewer } from "@/lib/sharedTradeRead"
import {
  getCachedSharedTradeEmbed,
  getOrCreateSharedTradeInflight,
  setCachedSharedTradeEmbed,
  tradeEmbedCacheKey,
} from "@/lib/roomSharedContentEmbedCache"
import { supabase } from "@/lib/supabaseClient"
import ImageLightbox from "@/app/components/ui/ImageLightbox"
import TradeScreenshotImage from "@/app/components/trade/TradeScreenshotImage"
import ExpandableText from "@/app/components/ui/ExpandableText"

function tradeScreenshotSrc(url: string | null | undefined): string | null {
  const raw = url != null ? String(url).trim() : ""
  if (!raw) return null
  if (raw.startsWith("http")) return raw
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base) return null
  return `${base}/storage/v1/object/public/screenshots/${raw}`
}

export type SharedTradeMessageCardProps = {
  tradeId: string | null | undefined
  viewerUserId?: string | null
  onViewTrade: (trade: { id?: string | null }) => void
  showSocialLayer?: boolean
  beforeCardContent?: ReactNode
  className?: string
  /** DM layout: full bubble width, contain screenshot aspect ratio. */
  layout?: "default" | "dm"
  /** Cached trade snapshot — renders immediately without a loading state. */
  initialTrade?: any | null
  onTradeLoaded?: (trade: any | null) => void
  /** Hide footer View trade CTA (e.g. inline expand in reel viewer). */
  hideViewTradeAction?: boolean
  /** Delay data/media work until the card approaches the viewport. */
  deferUntilVisible?: boolean
  /** Use a bandwidth-capped message preview while retaining the original lightbox. */
  optimizeMessagePreview?: boolean
  /** Trading report best-trade: light-mode styling via `tradingReportLight.css`. */
  surface?: "message" | "report"
  /**
   * `message-attachment` — DM / Trade Room bubbles (native parity: no trade like/comment/vault).
   * `social-embed` — Feed and other social surfaces that may show TradeSocialLayer.
   * Inferred from `layout === "dm"` when omitted.
   */
  presentation?: "message-attachment" | "social-embed"
  /** Hide public description when it duplicates clip caption shown above (display only). */
  suppressPublicDescription?: boolean
}

/**
 * Shared trade preview + View button used in DMs and Trade Rooms.
 * Fetches with public privacy rules; owners receive full trade fields.
 */
export default function SharedTradeMessageCard({
  tradeId,
  viewerUserId,
  onViewTrade,
  showSocialLayer = true,
  beforeCardContent,
  className,
  layout = "default",
  initialTrade = null,
  onTradeLoaded,
  hideViewTradeAction = false,
  deferUntilVisible = false,
  optimizeMessagePreview = false,
  surface = "message",
  presentation,
  suppressPublicDescription = false,
}: SharedTradeMessageCardProps) {
  const resolvedPresentation =
    presentation ?? (layout === "dm" ? "message-attachment" : "social-embed")
  const shouldShowSocialLayer =
    showSocialLayer && resolvedPresentation === "social-embed"
  const reportShellClass =
    surface === "report" ? " tt-shared-trade-card-shell" : ""
  const isDmLayout = layout === "dm"
  const resolvedClassName =
    className ??
    (isDmLayout
      ? "w-full max-w-[min(100%,18.75rem)]"
      : "w-full min-w-[15rem] max-w-[min(100%,19.5rem)]")

  const placeholderShellClass = isDmLayout
    ? `${resolvedClassName}${reportShellClass} tt-messages-v2-shared-trade-card rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2.5 text-sm text-[color:var(--tt-text-muted)]`
    : `${resolvedClassName}${reportShellClass} rounded-lg bg-[#1e293b] p-3 text-sm text-gray-400`

  const resolvedTradeId = tradeId != null ? String(tradeId).trim() : ""
  const embedViewerKey = viewerUserId?.trim() || "__anon__"
  const tradeMemoryCacheKey =
    resolvedTradeId.length > 0
      ? tradeEmbedCacheKey(resolvedTradeId, viewerUserId)
      : ""

  const cachedTradeFromStore =
    tradeMemoryCacheKey && !initialTrade
      ? getCachedSharedTradeEmbed(tradeMemoryCacheKey)
      : undefined

  const [trade, setTrade] = useState<any>(
    () =>
      initialTrade ??
      (cachedTradeFromStore !== undefined ? cachedTradeFromStore : null)
  )
  const [tradeLoading, setTradeLoading] = useState(() => {
    if (initialTrade) return false
    if (cachedTradeFromStore !== undefined) return false
    return Boolean(resolvedTradeId)
  })
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null)
  const [canLoad, setCanLoad] = useState(!deferUntilVisible)
  const deferredCardRef = useRef<HTMLDivElement | null>(null)
  const initialTradeRef = useRef(initialTrade)
  const onTradeLoadedRef = useRef(onTradeLoaded)
  initialTradeRef.current = initialTrade
  onTradeLoadedRef.current = onTradeLoaded

  useEffect(() => {
    if (!deferUntilVisible || canLoad) return
    const element = deferredCardRef.current
    if (!element || typeof IntersectionObserver === "undefined") {
      setCanLoad(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        setCanLoad(true)
        observer.disconnect()
      },
      { rootMargin: "400px 0px" }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [canLoad, deferUntilVisible])

  useEffect(() => {
    if (!canLoad) return
    if (!resolvedTradeId) {
      setTrade(null)
      setTradeLoading(false)
      return
    }

    const cacheKey = tradeEmbedCacheKey(resolvedTradeId, viewerUserId)

    const cachedTrade = initialTradeRef.current
    if (cachedTrade) {
      setTrade(cachedTrade)
      setTradeLoading(false)
      setCachedSharedTradeEmbed(cacheKey, cachedTrade, embedViewerKey)
      return
    }

    const memoryCached = getCachedSharedTradeEmbed(cacheKey)
    if (memoryCached !== undefined) {
      setTrade(memoryCached)
      setTradeLoading(false)
      onTradeLoadedRef.current?.(memoryCached)
      return
    }

    let cancelled = false
    setTradeLoading(true)
    setTrade(null)

    const inflight = getOrCreateSharedTradeInflight(cacheKey, async () => {
      const sanitized = await resolveSharedTradeRowForViewer(
        supabase,
        resolvedTradeId,
        viewerUserId
      )
      setCachedSharedTradeEmbed(cacheKey, sanitized, embedViewerKey)
      return sanitized
    })

    void inflight.then((sanitized) => {
      if (cancelled) return
      setTrade(sanitized ?? null)
      setTradeLoading(false)
      onTradeLoadedRef.current?.(sanitized ?? null)
    })

    return () => {
      cancelled = true
    }
  }, [canLoad, resolvedTradeId, viewerUserId, embedViewerKey])

  if (!canLoad) {
    return (
      <div ref={deferredCardRef} className={placeholderShellClass}>
        Loading trade…
      </div>
    )
  }

  if (!resolvedTradeId) {
    return (
      <div className={`${placeholderShellClass} italic`}>
        {SHARED_TRADE_UNAVAILABLE}
      </div>
    )
  }

  if (tradeLoading) {
    return (
      <div className={placeholderShellClass}>Loading trade…</div>
    )
  }

  if (!trade) {
    return (
      <div className={`${placeholderShellClass} italic`}>
        {SHARED_TRADE_UNAVAILABLE}
      </div>
    )
  }

  const imgSrc = tradeScreenshotSrc(trade.image_url)
  const pnlNum = Number(trade.pnl)
  const pnlNonNeg = !Number.isNaN(pnlNum) && pnlNum >= 0
  const directionRaw =
    trade.direction != null ? String(trade.direction).trim() : ""
  const directionLabel = directionRaw
    ? directionRaw.charAt(0).toUpperCase() + directionRaw.slice(1).toLowerCase()
    : ""

  const pnlDisplay = isDmLayout
    ? formatSignedTradeCardPnl(trade.pnl)
    : formatSignedPnlDisplay(trade.pnl)
  const pnlClass = isDmLayout
    ? pnlNonNeg
      ? "text-[color:var(--tt-positive)]"
      : "text-[color:var(--tt-negative)]"
    : pnlNonNeg
      ? "text-emerald-400"
      : "text-red-400"

  const cardShellClass = isDmLayout
    ? `tt-messages-v2-shared-trade-card w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2.5 shadow-none${reportShellClass}`
    : `w-full rounded-xl border border-gray-700/80 bg-gradient-to-br from-[#0f172a] to-[#1e293b] p-3.5 shadow-md${reportShellClass}`

  const metaTextClass = isDmLayout
    ? "text-[color:var(--tt-text-secondary)]"
    : "text-gray-400"
  const titleClass = isDmLayout
    ? "text-base font-semibold tracking-tight text-[color:var(--tt-text)]"
    : "text-lg font-bold tracking-tight text-white"
  const descriptionClass = isDmLayout
    ? "mt-1.5 text-xs leading-snug text-[color:var(--tt-text-secondary)]"
    : "mt-2 text-xs leading-snug text-gray-300"

  return (
    <div className={resolvedClassName}>
      <div className={cardShellClass}>
        {beforeCardContent}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={titleClass}>{trade.ticker}</p>
            {trade.created_at ? (
              <time
                dateTime={String(trade.created_at)}
                className={`text-[10px] ${metaTextClass}`}
              >
                {formatPostedTimestamp(trade.created_at)}
              </time>
            ) : null}
          </div>
          <p className={`shrink-0 text-sm font-semibold tabular-nums ${pnlClass}`}>
            {pnlDisplay}
          </p>
        </div>

        {directionLabel ? (
          <p className={`mt-0.5 text-xs font-medium ${metaTextClass}`}>
            {directionLabel}
          </p>
        ) : null}

        <div
          className={`mt-1.5 flex items-center justify-between gap-2 text-xs ${metaTextClass}`}
        >
          <span className="tabular-nums">RR: {formatRR(trade.rr)}</span>
          <span className="tabular-nums">Points: {formatTradePoints(trade)}</span>
        </div>

        {trade.public_description && !suppressPublicDescription ? (
          <ExpandableText
            className={descriptionClass}
            textClassName={isDmLayout ? "text-[color:var(--tt-text-secondary)]" : "text-gray-300"}
            stopPropagation
          >
            {trade.public_description}
          </ExpandableText>
        ) : null}

        {imgSrc ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setLightboxImageUrl(imgSrc)
            }}
            className="mt-1.5 block w-full cursor-zoom-in"
            aria-label="View trade screenshot full screen"
          >
            {isDmLayout ? (
              <TradeScreenshotImage
                src={imgSrc}
                preset="message-preview"
                fallbackToOriginal={false}
                maxHeightPx={152}
                className="rounded-md border border-[color:var(--tt-border)]"
                logContext="shared-trade-dm"
              />
            ) : (
              <TradeScreenshotImage
                src={imgSrc}
                preset={optimizeMessagePreview ? "message-preview" : undefined}
                fallbackToOriginal={!optimizeMessagePreview}
                maxHeightPx={112}
                className="rounded-lg border border-gray-700"
                logContext="shared-trade-card"
              />
            )}
          </button>
        ) : null}

        {hideViewTradeAction ? null : (
          <>
            {!isDmLayout ? (
              <p className="mt-2.5 border-t border-gray-700/40 pt-2 text-center text-[10px] font-medium uppercase tracking-wide text-gray-400">
                Shared Trade
              </p>
            ) : null}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onViewTrade(trade)
              }}
              className={
                isDmLayout
                  ? "tt-v2-btn-secondary mt-2 w-full px-3 py-1.5 text-xs font-medium"
                  : "mt-2.5 w-full rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs font-medium text-blue-300 transition hover:bg-blue-500/20 hover:text-blue-200"
              }
            >
              View trade →
            </button>
          </>
        )}
      </div>

      {shouldShowSocialLayer ? (
        <div className="mt-3 max-w-full" onClick={(e) => e.stopPropagation()}>
          <TradeSocialLayer
            tradeId={trade.id}
            currentUserId={viewerUserId ?? undefined}
            tradeOwnerUserId={trade.user_id}
            suppressNotifications
          />
        </div>
      ) : null}

      <ImageLightbox
        open={lightboxImageUrl != null}
        imageUrl={lightboxImageUrl}
        onClose={() => setLightboxImageUrl(null)}
      />
    </div>
  )
}
