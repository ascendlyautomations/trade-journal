"use client"

import { memo } from "react"
import TradeCardTimingBlock from "@/app/components/TradeCardTimingBlock"
import ReelThumbnailPreview from "@/app/components/ReelThumbnailPreview"
import CopyTradedBadge from "@/app/components/trade/CopyTradedBadge"
import ExpandableText from "@/app/components/ui/ExpandableText"
import {
  formatPoints,
  formatRR,
  formatSignedPnlDisplay,
} from "@/lib/formatDisplay"
import { resolveTradePoints } from "@/lib/resolveTradePoints"
import { isCopyTradedMode } from "@/lib/tradeMode"
import type { ReelRow } from "@/lib/reels"
import CopyTradeAccountModeBreakdown from "@/app/components/trade/CopyTradeAccountModeBreakdown"
import CopyTradePublicModeSummary from "@/app/components/trade/CopyTradePublicModeSummary"
import type { CopyTradeWireRow } from "@/lib/copyTradePresentation"

type FeedPostBodyProps = {
  pnl: number
  pnlDisplayable?: boolean
  pnlPositive: boolean
  tickerLabel: string
  dirLabel: string
  accountTypeNorm: string
  accountTypeStyles: string
  copyTradeModeSummary?: string | null
  rr: unknown
  publicDesc: string | null
  timingTrade: Record<string, unknown> | null
  onViewReel?: () => void
  /** Linked clip from trades.reels join — no extra fetch. */
  attachedReel?: ReelRow | null
  /** Keep View Clip badge but hide thumbnail strip (e.g. marketing feed preview). */
  hideAttachedReelPreview?: boolean
  tradeV2?: boolean
  compact?: boolean
}

function FeedPostBody({
  pnl,
  pnlDisplayable = true,
  pnlPositive,
  tickerLabel,
  dirLabel,
  accountTypeNorm,
  accountTypeStyles,
  copyTradeModeSummary = null,
  rr,
  publicDesc,
  timingTrade,
  onViewReel,
  attachedReel = null,
  hideAttachedReelPreview = false,
  tradeV2 = false,
  compact = false,
}: FeedPostBodyProps) {
  const resolvedPoints = resolveTradePoints(timingTrade)
  const showCopyBadge = isCopyTradedMode(timingTrade)

  const pnlClass = tradeV2
    ? `tt-feed-v2-trade-pnl ${
        !pnlDisplayable
          ? "tt-feed-v2-trade-pnl--muted"
          : pnlPositive
            ? "tt-feed-v2-trade-pnl--pos"
            : "tt-feed-v2-trade-pnl--neg"
      }`
    : `shrink-0 text-base font-semibold tabular-nums md:text-lg ${
        pnlPositive ? "text-emerald-400" : "text-red-400"
      }`

  const wrapperClass = tradeV2
    ? `tt-feed-v2-trade-body${compact ? " tt-feed-v2-trade-body--compact" : ""}`
  : "min-w-0 space-y-1.5 overflow-hidden px-4 pb-2.5 pt-0 max-lg:px-3"

  return (
    <div className={wrapperClass}>
      <div className="flex min-w-0 items-start justify-between gap-x-2 max-lg:flex-wrap max-lg:gap-y-1">
        <div className="flex min-w-0 items-center gap-2 overflow-hidden md:gap-3">
          <div className={pnlClass}>
            {pnlDisplayable ? formatSignedPnlDisplay(pnl) : "—"}
          </div>

          <div
            className={
              tradeV2
                ? "tt-feed-v2-trade-instrument flex min-w-0 items-center gap-2 overflow-hidden"
                : "flex min-w-0 items-center gap-2 overflow-hidden text-xs font-medium text-white md:text-sm"
            }
          >
            <span className="min-w-0 truncate">
              {tickerLabel} • {dirLabel}
            </span>
            {!showCopyBadge && accountTypeNorm ? (
              <span
                className={
                  tradeV2
                    ? `tt-feed-v2-trade-account-badge shrink-0 ${accountTypeStyles}`
                    : `shrink-0 rounded-full px-2 py-0.5 text-[10px] md:text-xs ${accountTypeStyles}`
                }
              >
                {accountTypeNorm}
              </span>
            ) : null}
          </div>
        </div>

        {!showCopyBadge ? (
          <div
            className={
              tradeV2
                ? "tt-feed-v2-trade-stats flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-2"
                : "flex min-w-0 shrink-0 items-center gap-2 text-xs text-gray-300 max-lg:max-w-[46%] max-lg:flex-wrap max-lg:justify-end md:text-sm"
            }
          >
            {rr != null && rr !== "" ? (
              <span className="tabular-nums">RR {formatRR(rr)}</span>
            ) : null}
            {resolvedPoints !== null ? (
              <span
                className={
                  tradeV2
                    ? "tabular-nums"
                    : "rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-gray-200 md:text-sm"
                }
              >
                {formatPoints(resolvedPoints)} pts
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {publicDesc ? (
        <ExpandableText
          className={
            tradeV2
              ? "tt-feed-v2-trade-caption min-w-0 overflow-hidden"
              : "min-w-0 overflow-hidden text-xs leading-snug text-white md:text-sm md:leading-relaxed"
          }
          textClassName={
            tradeV2
              ? "break-words [overflow-wrap:anywhere] text-[color:var(--tt-text-secondary)]"
              : "break-words [overflow-wrap:anywhere] text-white"
          }
        >
          {publicDesc}
        </ExpandableText>
      ) : null}

      {timingTrade || onViewReel ? (
        <div className="min-w-0">
          <TradeCardTimingBlock
            trade={timingTrade ?? {}}
            onViewReel={onViewReel}
            className={
              tradeV2
                ? "tt-feed-v2-trade-timing"
                : "text-[11px] leading-snug text-gray-400 md:text-xs md:leading-normal"
            }
          />
        </div>
      ) : null}

      {showCopyBadge ? (
        <div
          className={
            tradeV2
              ? "tt-trade-metadata-stack tt-feed-v2-trade-copy-meta min-w-0"
              : "tt-trade-metadata-stack min-w-0"
          }
        >
          <div
            className={
              tradeV2
                ? "tt-feed-v2-trade-stats flex min-w-0 flex-wrap items-center gap-2"
                : "flex min-w-0 flex-wrap items-center gap-2 text-xs text-gray-300 max-lg:overflow-hidden md:text-sm"
            }
          >
            <CopyTradedBadge
              trade={timingTrade}
              className={
                tradeV2 ? "tt-feed-v2-copy-badge shrink-0" : "shrink-0"
              }
            />
            {rr != null && rr !== "" ? (
              <span className="tabular-nums">RR {formatRR(rr)}</span>
            ) : null}
            {resolvedPoints !== null ? (
              <span
                className={
                  tradeV2
                    ? "tabular-nums"
                    : "rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-gray-200 md:text-sm"
                }
              >
                {formatPoints(resolvedPoints)} pts
              </span>
            ) : null}
          </div>
          {copyTradeModeSummary ? (
            <CopyTradePublicModeSummary
              summary={copyTradeModeSummary}
              surface={tradeV2 ? "feed-v2" : "default"}
            />
          ) : (
            <CopyTradeAccountModeBreakdown
              trade={timingTrade as CopyTradeWireRow}
              surface={tradeV2 ? "feed-v2" : "default"}
            />
          )}
        </div>
      ) : null}

      {attachedReel && onViewReel && !hideAttachedReelPreview ? (
        <div className="pt-1">
          <ReelThumbnailPreview
            reel={attachedReel}
            onClick={() => onViewReel()}
            maxWidthClass="max-w-[140px]"
          />
        </div>
      ) : null}
    </div>
  )
}

export default memo(FeedPostBody)