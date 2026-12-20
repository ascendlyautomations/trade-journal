"use client"

import { memo } from "react"
import TradeScreenshotImage from "@/app/components/trade/TradeScreenshotImage"
import { postImageSrc } from "@/app/components/feed/feedPostHelpers"
import { formatRR, formatSignedTradeCardPnl } from "@/lib/formatDisplay"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import type { ProfileTradeRow } from "./profileTypes"

type ProfileTradeGridTileProps = {
  trade: ProfileTradeRow
  onOpenTrade: (trade: ProfileTradeRow) => void
}

function formatTileMoney(value: number) {
  const abs = Math.abs(value).toLocaleString(undefined, {
    maximumFractionDigits: 0,
  })
  return value < 0 ? `-$${abs}` : `$${abs}`
}

function formatTileDate(value: string | null | undefined): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })
}

function hasUsableRr(value: unknown): boolean {
  if (value == null || value === "") return false
  const n = Number(value)
  return Number.isFinite(n)
}

function secondaryMetric(trade: ProfileTradeRow, pnl: number, pnlFinite: boolean): string {
  if (hasUsableRr(trade.rr)) {
    return `${formatRR(trade.rr)} RR`
  }

  if (pnlFinite) {
    return pnl >= 0 ? "Win" : "Loss"
  }

  const contractsRaw = (trade as { contracts?: unknown }).contracts
  const contracts = Number(contractsRaw)
  if (contractsRaw != null && contractsRaw !== "" && Number.isFinite(contracts) && contracts > 0) {
    return `${contracts} ct`
  }

  const direction =
    trade.direction != null ? String(trade.direction).trim() : ""
  if (direction) return direction

  const session = trade.session != null ? String(trade.session).trim() : ""
  if (session) return session

  return "—"
}

function ProfileTradeGridTile({
  trade,
  onOpenTrade,
}: ProfileTradeGridTileProps) {
  const imageSrc = postImageSrc(trade.image_url)
  const pnl = Number(trade.pnl)
  const pnlFinite = Number.isFinite(pnl)
  const ticker = trade.ticker != null ? String(trade.ticker).trim() || "—" : "—"
  const pnlAria = pnlFinite ? formatSignedTradeCardPnl(pnl) : "—"
  const formatTilePnl = (amount: number) => {
    const base = formatTileMoney(amount)
    return amount > 0 ? `+${base}` : base
  }
  const secondary = secondaryMetric(trade, pnl, pnlFinite)
  const dateLabel = formatTileDate(trade.created_at)

  return (
    <button
      type="button"
      onClick={() => onOpenTrade(trade)}
      aria-label={`${ticker} ${pnlAria} ${secondary} ${dateLabel}`}
      className="tt-profile-v2-trade-grid-tile focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tt-ring)]"
    >
      <div className="tt-profile-v2-trade-grid-tile-media tt-profile-v2-trade-grid-tile-media--shot relative">
        {imageSrc ? (
          <>
            <TradeScreenshotImage
              src={imageSrc}
              preset="feed-thumb"
              objectFit="cover"
              className=""
              logContext="profile-trade-grid-tile"
            />
            {trade.is_pinned ? (
              <span
                className="absolute left-1 top-1 text-[10px]"
                aria-label="Pinned"
              >
                📌
              </span>
            ) : null}
          </>
        ) : (
          <div className="tt-profile-v2-trade-grid-tile-placeholder">
            <span className="w-full truncate text-[11px] font-semibold text-[color:var(--tt-text)]">
              {ticker}
            </span>
            <SignedFinancialText
              value={pnlFinite ? pnl : null}
              format={formatTilePnl}
              className="text-sm font-bold tabular-nums leading-none"
            />
            <span className="w-full truncate text-[10px] text-[color:var(--tt-text-muted)]">
              {secondary}
            </span>
          </div>
        )}
      </div>
      <div className="tt-profile-v2-trade-grid-tile-footer">
        <div className="flex min-w-0 items-baseline justify-between gap-1">
          <span className="truncate font-medium">
            {ticker}
            {trade.is_pinned && !imageSrc ? (
              <span className="ml-0.5" aria-label="Pinned">
                📌
              </span>
            ) : null}
          </span>
          <SignedFinancialText
            value={pnlFinite ? pnl : null}
            format={formatTilePnl}
            className="shrink-0 font-semibold tabular-nums"
          />
        </div>
        <div className="flex min-w-0 items-baseline justify-between gap-1 opacity-80">
          <span className="truncate">{secondary}</span>
          <span className="shrink-0 tabular-nums">{dateLabel}</span>
        </div>
      </div>
    </button>
  )
}

export default memo(
  ProfileTradeGridTile,
  (prev, next) =>
    prev.trade === next.trade && prev.onOpenTrade === next.onOpenTrade
)