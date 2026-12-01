"use client"

import { memo, useEffect, useMemo, useState, type MouseEvent } from "react"
import TradesPageTradeCardOverflowMenu from "@/app/components/trades/TradesPageTradeCardOverflowMenu"
import {
  formatMoneyUnknown,
  formatNumberUnknown,
  formatSignedTradeCardPnl,
} from "@/lib/formatDisplay"
import {
  hasMobileWebTradeScreenshot,
  mobileWebJournalPointsLabel,
  MOBILE_WEB_TRADE_THUMB_MIN_HEIGHT_PX,
  MOBILE_WEB_TRADE_THUMB_WIDTH_PX,
  mobileWebTradeThumbHeightPx,
} from "@/lib/mobileWebTradesPresentation"
import {
  journalExecutionTimingLine,
  journalMaxRrReachedLabel,
  journalSessionLabel,
  journalTargetedRrLabel,
  resolveJournalTradeSide,
} from "@/lib/tradesJournalCardPresentation"
import { resolveTradeModeBadgeLabel } from "@/lib/tradeMode"
import { phoneWebThumbnailSrc } from "@/lib/mobileWebMedia"
import { tradeScreenshotPublicUrl } from "@/lib/storagePublicUrl"
import { formatTradeAccountNameSizeLine } from "@/lib/tradeAccountDisplay"
import { Globe, Lock } from "lucide-react"
import type { CopyTradeWireRow } from "@/lib/copyTradePresentation"

type MobileWebTradeJournalCardProps = {
  trade: any
  copyGroupMembers?: readonly CopyTradeWireRow[]
  copyModeSummary?: string | null
  accountRow?: any | null
  selected?: boolean
  onOpen: (trade: any) => void
  onEdit: (trade: any) => void
  onDelete: (tradeId: string) => void
  onSendClick: (trade: any) => void
  onAnalyze?: (trade: any) => void
  onImageClick: (imageUrl: string) => void
  /** Marketing journal→feed: show entry/exit timestamps instead of account line. */
  marketingEntryExitTimes?: boolean
}

const LABEL = "text-[color:var(--tt-text-tertiary,#a8b3c2)]"
const VALUE = "text-[color:var(--tt-text,#f0f3f6)]"
const MUTED = "text-[color:var(--tt-text-muted,#c0cad6)]"

function MobileWebTradeJournalCard({
  trade,
  copyGroupMembers,
  copyModeSummary,
  accountRow = null,
  selected = false,
  onOpen,
  onEdit,
  onDelete,
  onSendClick,
  onAnalyze,
  onImageClick,
  marketingEntryExitTimes = false,
}: MobileWebTradeJournalCardProps) {
  const ticker = String(trade.ticker ?? "").trim() || "—"
  const side = resolveJournalTradeSide(trade)
  const accountBadge = resolveTradeModeBadgeLabel(trade, accountRow)
  const pnl = Number(trade.pnl)
  const pnlPositive = Number.isFinite(pnl) ? pnl >= 0 : true
  const entryPrice = trade.entry_price ?? trade.entry ?? null
  const exitPrice = trade.exit_price ?? trade.exit ?? null
  const contracts = trade.contracts ?? trade.quantity ?? trade.size ?? null
  const screenshotUrl = useMemo(
    () => tradeScreenshotPublicUrl(trade.image_url),
    [trade.image_url]
  )
  const [thumbFailed, setThumbFailed] = useState(false)
  const [thumbHeight, setThumbHeight] = useState<number | null>(null)
  const [thumbSrc, setThumbSrc] = useState<string | null>(null)
  useEffect(() => {
    setThumbFailed(false)
    setThumbHeight(null)
    setThumbSrc(screenshotUrl ? phoneWebThumbnailSrc(screenshotUrl, 256) : null)
  }, [screenshotUrl])
  const showThumb =
    hasMobileWebTradeScreenshot(screenshotUrl) && !thumbFailed
  const accountLine = useMemo(
    () => formatTradeAccountNameSizeLine(trade, accountRow),
    [accountRow, trade]
  )
  const executionLine = journalExecutionTimingLine(trade) ?? "—"
  const targetedRr = journalTargetedRrLabel(trade)
  const maxRr = journalMaxRrReachedLabel(trade)
  const session = journalSessionLabel(trade)
  const pointsLabel = mobileWebJournalPointsLabel(trade) ?? "—"
  const isCopyGroup = Boolean(copyGroupMembers && copyGroupMembers.length > 1)
  const isPublic = trade.is_public === true

  function handleOpen() {
    onOpen(trade)
  }

  function handleThumbClick(event: MouseEvent) {
    event.stopPropagation()
    if (screenshotUrl) onImageClick(screenshotUrl)
  }

  return (
    <article
      className={`relative rounded-[18px] border bg-white/5 p-3 ${
        selected ? "border-blue-400/80" : "border-white/10"
      }`}
    >
      <div className="mb-2 flex items-start gap-1">
        <button
          type="button"
          onClick={handleOpen}
          className="min-w-0 flex-1 text-left"
        >
          <p
            className={`text-[17px] font-semibold leading-tight tracking-tight ${VALUE}`}
          >
            {ticker}
          </p>
          <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <p
              className={`text-[11px] font-semibold uppercase leading-tight tracking-wide ${
                side === "Long"
                  ? "text-emerald-400"
                  : side === "Short"
                    ? "text-red-400"
                    : LABEL
              }`}
            >
              {side === "Unknown" ? "—" : side}
            </p>
            {accountBadge && !isCopyGroup ? (
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-[color:var(--tt-text-muted,#c0cad6)]">
                {accountBadge}
              </span>
            ) : null}
          </div>
        </button>
        <div
          className="flex shrink-0 items-start gap-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          <p
            className={`pt-0.5 text-right text-[17px] font-semibold leading-tight tabular-nums ${
              pnlPositive ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {formatSignedTradeCardPnl(trade.pnl)}
          </p>
          <TradesPageTradeCardOverflowMenu
            trade={trade}
            onOpen={handleOpen}
            onEdit={onEdit}
            onDelete={onDelete}
            onSendClick={onSendClick}
            onAnalyze={onAnalyze}
            triggerClassName="!h-10 !w-10"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleOpen}
        className="flex min-h-0 w-full flex-col gap-2 text-left"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <p
              className={`break-words text-[12px] leading-snug tabular-nums ${MUTED}`}
            >
              {executionLine}
            </p>
            {isCopyGroup ? (
              <div>
                <p className={`text-[12px] font-semibold leading-snug ${VALUE}`}>
                  Copy Traded
                </p>
                {copyModeSummary ? (
                  <p className={`line-clamp-2 text-[12px] leading-snug ${MUTED}`}>
                    {copyModeSummary}
                  </p>
                ) : null}
              </div>
            ) : !marketingEntryExitTimes && accountLine ? (
              <p className={`break-words text-[12px] leading-snug ${MUTED}`}>
                {accountLine}
              </p>
            ) : null}
          </div>
          {showThumb && screenshotUrl ? (
            <div
              role="presentation"
              onClick={handleThumbClick}
              className="relative shrink-0 overflow-hidden rounded-[14px] bg-white/10"
              style={{
                width: MOBILE_WEB_TRADE_THUMB_WIDTH_PX,
                height: thumbHeight ?? MOBILE_WEB_TRADE_THUMB_MIN_HEIGHT_PX,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumbSrc ?? screenshotUrl}
                alt=""
                width={MOBILE_WEB_TRADE_THUMB_WIDTH_PX}
                height={thumbHeight ?? MOBILE_WEB_TRADE_THUMB_MIN_HEIGHT_PX}
                loading="lazy"
                decoding="async"
                className="block h-full w-full object-cover object-center"
                onError={() => {
                  if (screenshotUrl && thumbSrc !== screenshotUrl) {
                    setThumbSrc(screenshotUrl)
                    return
                  }
                  setThumbFailed(true)
                }}
                onLoad={(event) => {
                  setThumbHeight(
                    mobileWebTradeThumbHeightPx(
                      event.currentTarget.naturalWidth,
                      event.currentTarget.naturalHeight
                    )
                  )
                }}
              />
            </div>
          ) : hasMobileWebTradeScreenshot(screenshotUrl) && thumbFailed ? (
            <div
              className="tt-mobile-web-media-unavailable flex shrink-0 items-center justify-center rounded-[14px] border border-white/10 bg-white/5 text-center text-[10px] font-medium leading-tight text-[color:var(--tt-text-tertiary,#a8b3c2)]"
              style={{
                width: MOBILE_WEB_TRADE_THUMB_WIDTH_PX,
                minHeight: MOBILE_WEB_TRADE_THUMB_MIN_HEIGHT_PX,
              }}
            >
              Image unavailable
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <JournalField
            label="Entry"
            value={formatMoneyUnknown(entryPrice, { empty: "—" })}
          />
          <JournalField
            label="Exit"
            value={formatMoneyUnknown(exitPrice, { empty: "—" })}
          />
          <JournalField
            label="Contracts"
            value={formatNumberUnknown(contracts, "—")}
          />
        </div>

        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[11px]">
          {session ? (
            <JournalInlineMetric label="Session" value={session} />
          ) : null}
          {targetedRr ? (
            <JournalInlineMetric label="R:R" value={targetedRr} />
          ) : null}
          {maxRr ? (
            <JournalInlineMetric label="Max R:R" value={maxRr} />
          ) : null}
          <JournalInlineMetric label="Points" value={pointsLabel} />
          <span className={`ml-auto inline-flex shrink-0 items-center gap-0.5 ${LABEL}`}>
            {isPublic ? (
              <Globe className="h-3 w-3" strokeWidth={2} aria-hidden />
            ) : (
              <Lock className="h-3 w-3" strokeWidth={2} aria-hidden />
            )}
            {isPublic ? "Public" : "Private"}
          </span>
        </div>
      </button>
    </article>
  )
}

function JournalField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className={`text-[10px] leading-tight ${LABEL}`}>{label}</p>
      <p className={`truncate text-[13px] font-medium leading-tight tabular-nums ${VALUE}`}>
        {value}
      </p>
    </div>
  )
}

function JournalInlineMetric({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <span className={`shrink-0 ${LABEL}`}>
      {label}{" "}
      <span className={`font-medium tabular-nums ${VALUE}`}>{value}</span>
    </span>
  )
}

export default memo(MobileWebTradeJournalCard)
