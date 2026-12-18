"use client"

import TradeScreenshotImage from "@/app/components/trade/TradeScreenshotImage"
import ImageLightbox from "@/app/components/ui/ImageLightbox"
import { useState } from "react"
import {
  type AnalystTradeRow,
  formatAnalystConfluences,
  formatAnalystCurrency,
  formatAnalystMistakes,
  formatAnalystPnlSummary,
  formatAnalystPsychology,
  formatAnalystTradeSummaryDate,
  formatEST,
  formatRR,
  formatTradeAccountDisplay,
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
  const pnlSign = pnl >= 0 ? "positive" : "negative"
  const confluences = formatAnalystConfluences(trade)
  const mistakes = formatAnalystMistakes(trade)
  const psychology = formatAnalystPsychology(trade)
  const account = formatTradeAccountDisplay(trade) || "—"
  const contracts =
    trade.contracts != null && String(trade.contracts).trim() !== ""
      ? `${trade.contracts}c`
      : null
  const rr = formatRR(trade.rr, "—")
  const metaParts = [
    account,
    formatAnalystTradeSummaryDate(trade.created_at),
    contracts,
    `R:R ${rr}`,
  ].filter(Boolean)

  return (
    <div className="tt-analyst-v2-context-card" data-tt-analyst-selected-trade>
      <div className="tt-analyst-v2-context-compact">
        <div className="tt-analyst-v2-context-compact-main min-w-0 flex-1">
          <p className="tt-analyst-v2-sidebar-kicker">Selected trade</p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="text-sm font-semibold text-[color:var(--tt-text)]">
              {trade.ticker} {trade.direction || "—"}
            </p>
            <p
              className="text-sm font-semibold"
              data-sign={pnlSign}
              style={{
                color:
                  pnl >= 0 ? "var(--tt-positive)" : "var(--tt-negative)",
              }}
            >
              {formatAnalystPnlSummary(trade.pnl)}
            </p>
          </div>
          <p className="mt-0.5 text-xs text-[color:var(--tt-text-muted)]">
            {metaParts.join(" • ")}
          </p>
        </div>

        {screenshotUrl ? (
          <button
            type="button"
            className="tt-analyst-v2-context-thumb"
            data-tt-analyst-screenshot
            onClick={() => setLightboxOpen(true)}
            aria-label="View trade screenshot"
          >
            <TradeScreenshotImage
              src={screenshotUrl}
              alt=""
              preset="feed-thumb"
              objectFit="contain"
              fillFrame
              maxHeightPx={72}
            />
          </button>
        ) : null}

        <button
          type="button"
          className="tt-analyst-v2-context-expand"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={expanded ? "Hide trade details" : "Show trade details"}
        >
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
      </div>

      {expanded ? (
        <div className="tt-analyst-v2-detail-grid">
          <p className="text-xs text-[color:var(--tt-text-muted)]">
            {formatEST(String(trade.created_at ?? ""))}
            {trade.session ? ` • ${trade.session}` : ""}
          </p>

          {(trade.entry_price != null || trade.exit_price != null) && (
            <p>
              <span className="tt-analyst-v2-detail-label">Entry: </span>
              {String(trade.entry_price ?? "—")} →{" "}
              <span className="tt-analyst-v2-detail-label">Exit: </span>
              {String(trade.exit_price ?? "—")}
            </p>
          )}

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

          {!trade.notes && !confluences && !mistakes && !psychology ? (
            <p className="text-[color:var(--tt-text-muted)]">
              No additional journal fields for this trade.
            </p>
          ) : null}
        </div>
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