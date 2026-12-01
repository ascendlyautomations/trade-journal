"use client"

import TradeScreenshotImage from "@/app/components/trade/TradeScreenshotImage"
import ImageLightbox from "@/app/components/ui/ImageLightbox"
import { useState } from "react"
import {
  type AnalystTradeRow,
  formatAnalystConfluences,
  formatAnalystCurrency,
  formatAnalystMistakes,
  formatAnalystPsychology,
  formatEST,
  formatRR,
  formatTradeAccountDisplay,
  analystSelectedTradeSummaryLine,
} from "@/lib/analyst/analystDisplay"

type AnalystTradeContextCardProps = {
  trade: AnalystTradeRow
  expanded: boolean
  onToggle: () => void
  screenshotUrl: string | null
}

export default function AnalystTradeContextCard({
  trade,
  expanded,
  onToggle,
  screenshotUrl,
}: AnalystTradeContextCardProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const pnl = Number(trade.pnl ?? 0)
  const confluences = formatAnalystConfluences(trade)
  const mistakes = formatAnalystMistakes(trade)
  const psychology = formatAnalystPsychology(trade)

  return (
    <div className="tt-analyst-v2-context-card" data-tt-analyst-selected-trade>
      <button
        type="button"
        className="tt-analyst-v2-context-toggle"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <CollapsedSummary trade={trade} expanded={expanded} />
        <svg
          className="tt-analyst-v2-chevron"
          data-expanded={expanded ? "true" : "false"}
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {expanded ? (
        <>
          <p className="mt-3 text-lg font-semibold text-[color:var(--tt-text)]">
            {trade.ticker} {trade.direction || "—"}
          </p>
          <p
            className="mt-1 text-xl font-bold"
            style={{
              color:
                pnl >= 0 ? "var(--tt-positive)" : "var(--tt-negative)",
            }}
          >
            {formatAnalystCurrency(trade.pnl)}
          </p>
          <p className="mt-1 text-sm text-[color:var(--tt-text-muted)]">
            {formatEST(String(trade.created_at ?? ""))}
            {trade.session ? ` • ${trade.session}` : ""}
          </p>

          <div className="tt-analyst-v2-detail-grid">
            <p>{formatTradeAccountDisplay(trade) || "—"}</p>

            {(trade.entry_price != null || trade.exit_price != null) && (
              <p>
                <span className="tt-analyst-v2-detail-label">Entry: </span>
                {String(trade.entry_price ?? "—")} →{" "}
                <span className="tt-analyst-v2-detail-label">Exit: </span>
                {String(trade.exit_price ?? "—")}
              </p>
            )}

            {trade.contracts != null && (
              <p>
                <span className="tt-analyst-v2-detail-label">Contracts: </span>
                {String(trade.contracts)}
              </p>
            )}

            <p>
              <span className="tt-analyst-v2-detail-label">RR: </span>
              {formatRR(trade.rr, "—")}
            </p>

            {trade.notes ? (
              <p>
                <span className="tt-analyst-v2-detail-label">Notes: </span>
                <span className="italic">{trade.notes}</span>
              </p>
            ) : null}

            {confluences ? (
              <p>
                <span className="tt-analyst-v2-detail-label">Confluences: </span>
                {confluences}
              </p>
            ) : null}

            {mistakes ? (
              <p>
                <span className="tt-analyst-v2-detail-label">Mistakes: </span>
                {mistakes}
              </p>
            ) : null}

            {psychology ? (
              <p>
                <span className="tt-analyst-v2-detail-label">Psychology: </span>
                {psychology}
              </p>
            ) : null}
          </div>

          {screenshotUrl ? (
            <div className="tt-analyst-v2-screenshot" data-tt-analyst-screenshot>
              <TradeScreenshotImage
                src={screenshotUrl}
                alt="Trade screenshot"
                preset="feed-thumb"
                objectFit="cover"
                maxHeightPx={192}
                onClick={() => setLightboxOpen(true)}
              />
            </div>
          ) : null}
        </>
      ) : null}

      {screenshotUrl ? (
        <ImageLightbox
          imageUrl={screenshotUrl}
          alt="Trade screenshot"
          open={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
        />
      ) : null}
    </div>
  )
}

function CollapsedSummary({
  trade,
  expanded,
}: {
  trade: AnalystTradeRow
  expanded: boolean
}) {
  return (
    <div className="min-w-0 flex-1">
      <p className="tt-analyst-v2-sidebar-kicker">Selected trade</p>
      {!expanded ? (
        <p className="mt-1 truncate text-sm font-semibold text-[color:var(--tt-text)]">
          {analystSelectedTradeSummaryLine(trade)}
        </p>
      ) : null}
    </div>
  )
}