"use client"

import EmptyState from "@/app/components/ui/EmptyState"
import Link from "next/link"
import {
  type AnalystTradeRow,
  formatAnalystCurrency,
  formatEST,
  formatRR,
  formatTradeAccountDisplay,
} from "@/lib/analyst/analystDisplay"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"

type AnalystTradeListProps = {
  trades: AnalystTradeRow[]
  selectedTradeId: string | number | null
  onSelect: (trade: AnalystTradeRow) => void
}

export default function AnalystTradeList({
  trades,
  selectedTradeId,
  onSelect,
}: AnalystTradeListProps) {
  if (trades.length === 0) {
    return (
      <EmptyState
        title="No trades to analyze"
        description="Add a trade to unlock AI-powered review and follow-up questions."
        action={
          <Link href="/app" className="tt-analyst-v2-btn-primary inline-block no-underline">
            Add trade
          </Link>
        }
        className="py-8"
      />
    )
  }

  return (
    <div role="listbox" aria-label="Trades for analysis">
      {trades.map((trade) => {
        const selected = String(selectedTradeId) === String(trade.id)
        return (
          <button
            key={trade.id}
            type="button"
            role="option"
            aria-selected={selected}
            data-selected={selected ? "true" : "false"}
            className="tt-analyst-v2-trade-row"
            onClick={() => onSelect(trade)}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="tt-analyst-v2-trade-symbol">
                  {trade.ticker} • {trade.direction || "—"}
                </p>
                <p className="tt-analyst-v2-trade-meta">
                  {formatEST(String(trade.created_at ?? ""))}
                  {trade.session ? ` • ${trade.session}` : ""}
                </p>
                <p className="tt-analyst-v2-trade-meta truncate">
                  {formatTradeAccountDisplay(trade) || "—"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <SignedFinancialText
                  value={Number(trade.pnl)}
                  format={(amount) => formatAnalystCurrency(amount)}
                  className="tt-analyst-v2-trade-pnl"
                />
                <p className="tt-analyst-v2-trade-meta">
                  RR {formatRR(trade.rr, "—")}
                  {trade.contracts != null ? ` • ${trade.contracts}c` : ""}
                </p>
                {trade.ai_feedback ? (
                  <span className="tt-analyst-v2-badge-analyzed">Analyzed</span>
                ) : null}
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}