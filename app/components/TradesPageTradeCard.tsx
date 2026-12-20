"use client"

import { memo, useMemo, type ReactNode } from "react"
import ViewReelBadge from "@/app/components/feed/ViewReelBadge"
import TradesPageTradeCardOverflowMenu from "@/app/components/trades/TradesPageTradeCardOverflowMenu"
import { formatEST } from "@/lib/formatEST"
import { formatSignedTradeCardPnl } from "@/lib/formatDisplay"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import MetricCell from "@/app/components/presentation/MetricCell"
import { safeAccountNumberLabel, formatTradeAccountNameSizeLine } from "@/lib/tradeAccountDisplay"
import { tradeScreenshotPublicUrl } from "@/lib/storagePublicUrl"
import TradeScreenshotPreview from "@/app/components/ui/TradeScreenshotPreview"
import CopyTradedBadge from "@/app/components/trade/CopyTradedBadge"
import CopyTradeTradesPageAccounts from "@/app/components/trade/CopyTradeTradesPageAccounts"
import type { CopyTradeWireRow } from "@/lib/copyTradePresentation"
import CopyTradeAccountModeBreakdown from "@/app/components/trade/CopyTradeAccountModeBreakdown"
import ExpandableText from "@/app/components/ui/ExpandableText"
import { isCopyTradedTrade } from "@/lib/tradeCopyTrading"
import {
  isCopyTradedMode,
  resolveTradeModeBadgeLabel,
} from "@/lib/tradeMode"
import { type ReelRow } from "@/lib/reels"
import {
  buildJournalExecutionMetricCells,
  buildJournalRrPresentation,
  journalExecutionTimingLine,
  journalVisibilityTitle,
  resolveJournalTradeSide,
  resolveJournalVisibility,
  tradeHasJournalPsychology,
} from "@/lib/tradesJournalCardPresentation"
import { Globe, Lock, Users } from "lucide-react"

export type TradesPageTradeCardProps = {
  trade: any
  copyGroupMembers?: readonly CopyTradeWireRow[]
  accountRow?: any | null
  /** Optional account directory for Copy Trading source/destination labels. */
  accounts?: readonly any[]
  shareProfile?: { referral_code?: string | null } | null
  attachedReel?: ReelRow | null
  onOpenReplay?: () => void
  onEdit: (trade: any) => void
  onDelete: (tradeId: string) => void
  onSendClick: (trade: any) => void
  onAnalyze?: (trade: any) => void
  onImageClick: (imageUrl: string) => void
  /** When set, suppress list screenshot to avoid duplicate loads with the edit modal. */
  suppressScreenshot?: boolean
  onTradeUpdated?: (patch: Record<string, unknown>) => void
}

function modeBadgeTone(
  trade: any,
  accountRow?: any | null
): string | null {
  const label = resolveTradeModeBadgeLabel(trade, accountRow)
  if (!label || isCopyTradedMode(trade)) return null
  const acct = String(trade.mode ?? trade.account_type ?? accountRow?.mode ?? "")
    .trim()
    .toLowerCase()
  if (acct === "funded") return "funded"
  if (acct === "eval" || acct === "evaluation") return "eval"
  if (acct === "live") return "live"
  if (acct === "sim") return "sim"
  if (acct === "backtest") return "backtest"
  if (acct === "replay") return "replay"
  const mode = String(trade.trade_mode ?? "").toLowerCase()
  if (mode) return mode
  return "default"
}

function TradesPageTradeCard({
  trade,
  copyGroupMembers,
  accountRow = null,
  accounts = [],
  shareProfile = null,
  onEdit,
  onDelete,
  onSendClick,
  onAnalyze,
  onImageClick,
  attachedReel = null,
  onOpenReplay,
  suppressScreenshot = false,
}: TradesPageTradeCardProps) {
  const ticker = String(trade.ticker ?? "").trim() || "—"
  const side = resolveJournalTradeSide(trade)
  const pnl = Number(trade.pnl)
  const pnlFinancial = Number.isFinite(pnl) ? pnl : null
  const modeBadgeLabel = resolveTradeModeBadgeLabel(trade, accountRow)
  const modeTone = modeBadgeTone(trade, accountRow)
  const visibility = resolveJournalVisibility(trade)
  const isCopyGroup = Boolean(copyGroupMembers && copyGroupMembers.length > 1)
  const showCopyTradeBreakdown =
    isCopyGroup || isCopyTradedTrade(trade) || isCopyTradedMode(trade)

  const accountNumberDisplay = useMemo(
    () => safeAccountNumberLabel(accountRow?.account_number),
    [accountRow?.account_number]
  )

  const accountNameSizeLine = useMemo(
    () => formatTradeAccountNameSizeLine(trade, accountRow),
    [trade, accountRow]
  )

  const hasAccountLine = useMemo(
    () =>
      !!(
        accountNameSizeLine ||
        (accountRow?.account_number && accountNumberDisplay)
      ),
    [accountNameSizeLine, accountRow?.account_number, accountNumberDisplay]
  )

  const screenshotUrl = useMemo(
    () => tradeScreenshotPublicUrl(trade.image_url),
    [trade.image_url]
  )

  const hasPsychology = tradeHasJournalPsychology(trade)

  const executionTimingLine = journalExecutionTimingLine(trade)
  const metricCells = useMemo(
    () => buildJournalExecutionMetricCells(trade),
    [trade]
  )
  const rrPresentation = useMemo(() => buildJournalRrPresentation(trade), [trade])

  const visibilityIcon =
    visibility === "public" ? (
      <Globe className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
    ) : visibility === "followers" ? (
      <Users className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
    ) : (
      <Lock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
    )

  return (
    <div className="tt-trades-v2-trade-card w-full min-w-0 overflow-hidden border px-2 py-3 md:px-4 rounded-xl transition-colors duration-200 hover:border-[color:var(--tt-border-strong)]">
      <div className="flex flex-col gap-3">
        <div className="min-w-0 space-y-2">
            <div className="flex min-w-0 items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="text-base font-semibold leading-tight text-[color:var(--tt-text)] md:text-lg">
                    {ticker}
                  </h2>
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-wide md:text-xs ${
                      side === "Long"
                        ? "text-[color:var(--tt-positive)]"
                        : side === "Short"
                          ? "text-[color:var(--tt-negative)]"
                          : "text-[color:var(--tt-text-muted)]"
                    }`}
                  >
                    {side === "Unknown" ? "—" : side}
                  </span>
                  {modeBadgeLabel && !isCopyGroup && !isCopyTradedTrade(trade) ? (
                    <span
                      className="tt-trades-v2-mode-badge"
                      data-tone={modeTone ?? "default"}
                    >
                      {modeBadgeLabel}
                    </span>
                  ) : null}
                  {isCopyGroup || isCopyTradedTrade(trade) ? (
                    <CopyTradedBadge
                      className="tt-trades-v2-copy-badge"
                      trade={isCopyGroup ? undefined : trade}
                      count={
                        isCopyGroup ? copyGroupMembers?.length : undefined
                      }
                    />
                  ) : (
                    <span
                      className="tt-trades-v2-visibility inline-flex items-center gap-1 text-[11px] md:text-xs"
                      title={journalVisibilityTitle(visibility)}
                    >
                      {visibilityIcon}
                      {journalVisibilityTitle(visibility)}
                    </span>
                  )}
                </div>
              </div>
              <div
                className="flex shrink-0 items-start gap-0.5"
                onClick={(e) => e.stopPropagation()}
              >
                <SignedFinancialText
                  value={pnlFinancial}
                  format={(amount) => formatSignedTradeCardPnl(amount)}
                  className="pt-0.5 text-right text-base font-semibold tabular-nums leading-tight md:text-lg"
                />
                <TradesPageTradeCardOverflowMenu
                  trade={trade}
                  shareProfile={shareProfile}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onSendClick={onSendClick}
                  onAnalyze={onAnalyze}
                />
              </div>
            </div>

            {executionTimingLine || attachedReel ? (
              <div className="flex min-w-0 items-start justify-between gap-2 text-[11px] leading-snug text-[color:var(--tt-text-muted)] md:text-xs">
                {executionTimingLine ? (
                  <p className="min-w-0 flex-1 break-words tabular-nums">
                    {executionTimingLine}
                  </p>
                ) : (
                  <span className="flex-1" aria-hidden />
                )}
                {attachedReel && onOpenReplay ? (
                  <ViewReelBadge
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenReplay()
                    }}
                  />
                ) : null}
              </div>
            ) : null}

            {showCopyTradeBreakdown ? (
              <div className="tt-trade-metadata-stack">
                <CopyTradeAccountModeBreakdown
                  trade={trade as CopyTradeWireRow}
                  members={copyGroupMembers}
                  surface="trades-v2"
                />
                {isCopyGroup && copyGroupMembers ? (
                  <CopyTradeTradesPageAccounts
                    members={copyGroupMembers}
                    accounts={accounts}
                    className="text-[color:var(--tt-text-secondary)]"
                  />
                ) : null}
              </div>
            ) : hasAccountLine && !isCopyTradedTrade(trade) ? (
              <p className="text-xs text-[color:var(--tt-text-secondary)] md:text-sm">
                <span className="break-words">{accountNameSizeLine}</span>
                {accountNumberDisplay ? (
                  <span className="text-[color:var(--tt-text-muted)]">
                    {" "}
                    • #{accountNumberDisplay}
                  </span>
                ) : null}
              </p>
            ) : null}
        </div>

        <div className="tt-trades-v2-card-metrics" role="list">
            {metricCells.map((cell) => (
            <MetricCell
              key={cell.id}
              label={cell.label}
              value={cell.value}
              className="tt-trades-v2-metric-cell"
              labelClassName="tt-trades-v2-metric-label"
              valueClassName="tt-trades-v2-metric-value"
            />
          ))}
        </div>

        {rrPresentation.fullTp || rrPresentation.earlyExit ? (
          <div className="flex flex-wrap gap-1.5">
            {rrPresentation.fullTp ? (
              <span className="tt-trades-v2-outcome-chip" data-kind="full-tp">
                Full TP
              </span>
            ) : null}
            {rrPresentation.earlyExit ? (
              <span className="tt-trades-v2-outcome-chip" data-kind="early-exit">
                Early Exit
              </span>
            ) : null}
          </div>
        ) : null}

        {(screenshotUrl && !suppressScreenshot) || hasPsychology ? (
          <div
            className={`tt-trades-v2-card-media-row ${
              screenshotUrl && !suppressScreenshot && hasPsychology
                ? "tt-trades-v2-card-media-row--split"
                : ""
            }`}
          >
            {screenshotUrl && !suppressScreenshot ? (
              <div className="tt-trades-v2-card-screenshot min-w-0">
                <TradeScreenshotPreview
                  src={screenshotUrl}
                  fullSrc={screenshotUrl}
                  displayMode={trade.image_display_mode}
                  className="rounded-lg"
                  onOpenFull={onImageClick}
                />
              </div>
            ) : null}
            {hasPsychology ? (
              <div className="tt-trades-v2-card-psychology min-w-0 space-y-1 text-xs md:text-sm">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[color:var(--tt-text-tertiary)] md:text-xs">
                  Psychology
                </p>
                <JournalPsychologyFields trade={trade} />
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-2 border-t border-[color:var(--tt-border)] pt-2 text-xs md:text-sm">
          {trade.public_description ? (
            <ExpandableText
              className="min-w-0 text-[color:var(--tt-text-secondary)]"
              label="Public description"
              stopPropagation
            >
              {trade.public_description}
            </ExpandableText>
          ) : null}

          {trade.notes && String(trade.notes).trim() !== "" ? (
            <ExpandableText
              className="min-w-0 text-[color:var(--tt-text-secondary)]"
              label="Notes"
              stopPropagation
            >
              {trade.notes}
            </ExpandableText>
          ) : (
            <p className="text-[color:var(--tt-text-muted)]">
              <span className="text-[color:var(--tt-text-tertiary)]">Notes: </span>—
            </p>
          )}
        </div>

        {trade.created_at ? (
          <p className="text-[10px] text-[color:var(--tt-text-tertiary)] md:text-xs">
            {formatEST(trade.created_at)}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function JournalMetricCell({
  label,
  value,
  inline = false,
}: {
  label: string
  value: ReactNode
  inline?: boolean
}) {
  if (inline) {
    return (
      <p className="text-xs text-[color:var(--tt-text-secondary)] md:text-sm">
        <span className="text-[color:var(--tt-text-tertiary)]">{label}: </span>
        {value}
      </p>
    )
  }
  return (
    <div className="tt-trades-v2-metric-cell" role="listitem">
      <p className="tt-trades-v2-metric-label">{label}</p>
      <p className="tt-trades-v2-metric-value">{value}</p>
    </div>
  )
}

function JournalPsychologyFields({ trade }: { trade: any }) {
  return (
    <>
      {trade.confidence != null && trade.confidence !== "" ? (
        <p className="text-[color:var(--tt-text-secondary)]">
          <span className="text-[color:var(--tt-text-tertiary)]">
            Confidence:{" "}
          </span>
          {trade.confidence}
        </p>
      ) : null}
      {trade.emotion != null && String(trade.emotion).trim() !== "" ? (
        <p className="text-[color:var(--tt-text-secondary)]">
          <span className="text-[color:var(--tt-text-tertiary)]">Emotion: </span>
          {trade.emotion}
        </p>
      ) : null}
      {trade.followed_plan != null ? (
        <p className="text-[color:var(--tt-text-secondary)]">
          <span className="text-[color:var(--tt-text-tertiary)]">
            Followed plan:{" "}
          </span>
          {trade.followed_plan ? "Yes" : "No"}
        </p>
      ) : null}
      {trade.market_condition != null &&
      String(trade.market_condition).trim() !== "" ? (
        <p className="text-[color:var(--tt-text-secondary)]">
          <span className="text-[color:var(--tt-text-tertiary)]">Market: </span>
          {trade.market_condition}
        </p>
      ) : null}
      {trade.timeframe != null && String(trade.timeframe).trim() !== "" ? (
        <p className="text-[color:var(--tt-text-secondary)]">
          <span className="text-[color:var(--tt-text-tertiary)]">
            Timeframe:{" "}
          </span>
          {trade.timeframe}
        </p>
      ) : null}
      {trade.news_event != null ? (
        <p className="text-[color:var(--tt-text-secondary)]">
          <span className="text-[color:var(--tt-text-tertiary)]">
            News event:{" "}
          </span>
          {trade.news_event ? "Yes" : "No"}
        </p>
      ) : null}
      {trade.mistake_type != null && String(trade.mistake_type).trim() !== "" ? (
        <p className="text-[color:var(--tt-text-secondary)]">
          <span className="text-[color:var(--tt-text-tertiary)]">Mistake: </span>
          {trade.mistake_type}
        </p>
      ) : null}
      {trade.trade_type != null && String(trade.trade_type).trim() !== "" ? (
        <p className="text-[color:var(--tt-text-secondary)]">
          <span className="text-[color:var(--tt-text-tertiary)]">Type: </span>
          {trade.trade_type}
        </p>
      ) : null}
      {trade.psychology_notes != null &&
      String(trade.psychology_notes).trim() !== "" ? (
        <ExpandableText
          className="mt-1 min-w-0 text-[color:var(--tt-text-secondary)]"
          label="Psychology notes"
          stopPropagation
        >
          {trade.psychology_notes}
        </ExpandableText>
      ) : null}
    </>
  )
}

export default memo(TradesPageTradeCard)