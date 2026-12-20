"use client"

import Link from "next/link"
import { useMemo } from "react"
import { Sparkles } from "lucide-react"
import CopyTradedBadge from "@/app/components/trade/CopyTradedBadge"
import TradeCopyTradingDetails from "@/app/components/trade/TradeCopyTradingDetails"
import TradeDetailMediaWithClipOverlay from "@/app/components/trade/TradeDetailMediaWithClipOverlay"
import ExpandableText from "@/app/components/ui/ExpandableText"
import {
  buildJournalDetailExecutionMetrics,
  buildJournalDetailSummaryMetrics,
  journalDetailIdentityLine,
} from "@/lib/tradeDetailJournalPresentation"
import { formatMoneyUnknown, formatSignedPnlDisplay } from "@/lib/formatDisplay"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import { isCopyTradedTrade } from "@/lib/tradeCopyTrading"
import { publicTradeCaptionFromRow } from "@/lib/tradeSocialDetailDisplay"
import type { ReelRow } from "@/lib/reels"
import TradeDetailOwnerOverflowMenu from "./TradeDetailOwnerOverflowMenu"
import JournalTradeDetailPsychology from "./JournalTradeDetailPsychology"
import JournalTradeDetailComparison from "./JournalTradeDetailComparison"

type JournalTradeDetailDesktopProps = {
  trade: Record<string, unknown>
  tradeId: string
  ownerAccounts: any[]
  imgSrc: string | null
  attachedReel: ReelRow | null
  onBack: () => void
  onOpenLightbox: (url: string) => void
  onViewReel: () => void
  onEdit?: () => void
  onDelete?: () => void
  onShare?: () => void
  onCopyLink?: () => void
  onAnalyze?: () => void
}

function DetailMetric({
  label,
  value,
  tone,
  financialValue,
  sub,
  sub2,
}: {
  label: string
  value: string
  tone?: "positive" | "negative" | "neutral"
  financialValue?: number | null
  sub?: string | null
  sub2?: string | null
}) {
  const valueClass =
    financialValue == null && tone === "positive"
      ? "tt-trade-detail-v2-metric-value--pos"
      : financialValue == null && tone === "negative"
        ? "tt-trade-detail-v2-metric-value--neg"
        : ""
  return (
    <div className="tt-trade-detail-v2-metric min-w-0">
      <p className="tt-trade-detail-v2-metric-label">{label}</p>
      {financialValue !== undefined ? (
        <SignedFinancialText
          value={financialValue}
          format={(amount) => formatMoneyUnknown(amount, { empty: "—" })}
          className="tt-trade-detail-v2-metric-value tabular-nums"
        />
      ) : (
        <p className={`tt-trade-detail-v2-metric-value tabular-nums ${valueClass}`}>
          {value}
        </p>
      )}
      {sub ? <p className="tt-trade-detail-v2-metric-sub">{sub}</p> : null}
      {sub2 ? (
        <p className="tt-trade-detail-v2-metric-sub tabular-nums">{sub2}</p>
      ) : null}
    </div>
  )
}

export default function JournalTradeDetailDesktop({
  trade,
  tradeId,
  ownerAccounts,
  imgSrc,
  attachedReel,
  onBack,
  onOpenLightbox,
  onViewReel,
  onEdit,
  onDelete,
  onShare,
  onCopyLink,
  onAnalyze,
}: JournalTradeDetailDesktopProps) {
  const accountRow = useMemo(() => {
    const aid = trade.account_id ?? trade.trading_account_id
    if (!aid || !ownerAccounts.length) return null
    return (
      ownerAccounts.find((row) => String(row.id) === String(aid)) ?? null
    )
  }, [ownerAccounts, trade.account_id, trade.trading_account_id])

  const identity = journalDetailIdentityLine(trade, accountRow)
  const summaryMetrics = buildJournalDetailSummaryMetrics(trade)
  const executionMetrics = buildJournalDetailExecutionMetrics(trade)
  const pnl = Number(trade.pnl)
  const pnlFinancial = Number.isFinite(pnl) ? pnl : null
  const publicCaption = publicTradeCaptionFromRow(trade)
  const privateNotes =
    trade.notes != null && String(trade.notes).trim() !== ""
      ? String(trade.notes)
      : null
  const sideClass =
    /^long$/i.test(identity.side)
      ? "tt-trade-detail-v2-side--long"
      : /^short$/i.test(identity.side)
        ? "tt-trade-detail-v2-side--short"
        : ""

  return (
    <div
      data-tt-trade-detail-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className="tt-trade-detail-v2-page min-h-screen"
    >
      <div className="tt-trade-detail-v2-workspace mx-auto w-full max-w-6xl px-4 py-5 lg:px-6 lg:py-6">
        <header className="tt-trade-detail-v2-header mb-4 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="tt-trade-detail-v2-back text-sm"
          >
            ← Back
          </button>
          <div className="min-w-0 flex-1" />
          <TradeDetailOwnerOverflowMenu
            tradeId={tradeId}
            onEdit={onEdit}
            onDelete={onDelete}
            onShare={onShare}
            onCopyLink={onCopyLink}
            onAnalyze={onAnalyze}
          />
        </header>

        <div className="tt-trade-detail-v2-identity mb-5 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <h1 className="tt-trade-detail-v2-ticker">{identity.ticker}</h1>
              {identity.accountLine ? (
                <span className="tt-trade-detail-v2-account">
                  {identity.accountLine}
                </span>
              ) : null}
              {identity.modeBadge ? (
                <span className="tt-trade-detail-v2-mode-badge">
                  {identity.modeBadge}
                </span>
              ) : null}
            </div>
            <p className={`tt-trade-detail-v2-side text-xs font-semibold uppercase tracking-wide ${sideClass}`}>
              {identity.side}
            </p>
            {identity.timingLine ? (
              <p className="tt-trade-detail-v2-timing text-sm tabular-nums">
                {identity.timingLine}
              </p>
            ) : null}
            {isCopyTradedTrade(trade) ? (
              <CopyTradedBadge trade={trade} className="tt-trades-v2-copy-badge mt-1" />
            ) : null}
          </div>
          <div className="shrink-0 text-right">
            <SignedFinancialText
              value={pnlFinancial}
              format={(amount) => formatSignedPnlDisplay(amount)}
              className="tt-trade-detail-v2-pnl-headline tabular-nums"
            />
            {identity.accountNumber ? (
              <p className="tt-trade-detail-v2-muted text-xs tabular-nums">
                Acct #{identity.accountNumber}
              </p>
            ) : null}
          </div>
        </div>

        <div className="tt-trade-detail-v2-columns grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] lg:items-start">
          <div className="tt-trade-detail-v2-main flex min-w-0 flex-col gap-4">
            <section className="tt-trade-detail-v2-section">
              <div className="tt-trade-detail-v2-metrics-grid">
                {summaryMetrics.map((m) => (
                  <DetailMetric
                    key={m.id}
                    label={m.label}
                    value={m.value}
                    tone={m.tone}
                    financialValue={m.financialValue}
                    sub={m.sub}
                    sub2={m.sub2}
                  />
                ))}
              </div>
            </section>

            <TradeDetailMediaWithClipOverlay
              imageSrc={imgSrc}
              displayMode={trade.image_display_mode as string | null | undefined}
              imageCrop={trade.image_crop}
              attachedReel={attachedReel}
              onOpenImage={(url) => onOpenLightbox(url)}
              onOpenClip={attachedReel ? onViewReel : undefined}
              imageClassName="tt-trade-detail-v2-media block w-full overflow-hidden rounded-lg"
            />

            {publicCaption ? (
              <section className="tt-trade-detail-v2-section">
                <h2 className="tt-trade-detail-v2-section-title">Caption</h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">
                  {publicCaption}
                </p>
              </section>
            ) : null}

            <JournalTradeDetailComparison trade={trade} />

            {privateNotes ? (
              <section className="tt-trade-detail-v2-section">
                <h2 className="tt-trade-detail-v2-section-title">Private notes</h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">
                  {privateNotes}
                </p>
              </section>
            ) : null}

            {trade.setup_description != null &&
            String(trade.setup_description).trim() !== "" ? (
              <section className="tt-trade-detail-v2-section">
                <h2 className="tt-trade-detail-v2-section-title">Setup notes</h2>
                <ExpandableText className="text-sm leading-relaxed">
                  {String(trade.setup_description)}
                </ExpandableText>
              </section>
            ) : null}
          </div>

          <aside className="tt-trade-detail-v2-aside flex min-w-0 flex-col gap-4">
            <section className="tt-trade-detail-v2-section">
              <h2 className="tt-trade-detail-v2-section-title">Trade details</h2>
              <div className="tt-trade-detail-v2-detail-stack space-y-3">
                {executionMetrics.map((m) => (
                  <DetailMetric
                    key={m.id}
                    label={m.label}
                    value={m.value}
                    sub={m.sub}
                    sub2={m.sub2}
                  />
                ))}
              </div>
            </section>

            <JournalTradeDetailPsychology trade={trade} />

            <TradeCopyTradingDetails trade={trade} accounts={ownerAccounts} />

            {onAnalyze ? (
              <Link
                href={`/analyst?trade=${encodeURIComponent(tradeId)}`}
                className="tt-trade-detail-v2-ai-card block rounded-lg border p-3 no-underline"
                onClick={(e) => {
                  if (onAnalyze) {
                    e.preventDefault()
                    onAnalyze()
                  }
                }}
              >
                <p className="tt-trade-detail-v2-section-title flex items-center gap-2">
                  <Sparkles className="h-4 w-4 opacity-80" aria-hidden />
                  Trade AI
                </p>
                <p className="mt-1 text-sm font-medium">Analyze this trade</p>
                <p className="tt-trade-detail-v2-muted mt-0.5 text-xs">
                  Open TradeTraxs AI with this trade selected.
                </p>
              </Link>
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  )
}