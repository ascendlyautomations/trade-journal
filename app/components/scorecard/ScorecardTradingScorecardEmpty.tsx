"use client"

import Link from "next/link"
import { BarChart3, Filter, LineChart } from "lucide-react"
import { CREATE_ROUTE } from "@/lib/createRoutes"

export type ScorecardEmptyVariant =
  | "no_journal_trades"
  | "scope_filtered"
  | "insufficient_data"

type Props = {
  variant: ScorecardEmptyVariant
  scopeLabel: string
}

const COPY: Record<
  ScorecardEmptyVariant,
  { title: string; description: string; icon: typeof BarChart3 }
> = {
  no_journal_trades: {
    title: "No trades to score yet",
    description:
      "Log trades in your journal to unlock plan adherence, discipline metrics, and your composite trading score.",
    icon: LineChart,
  },
  scope_filtered: {
    title: "No trades in this scope",
    description:
      "Your journal has trades, but none match the current account, mode, and timeframe filters.",
    icon: Filter,
  },
  insufficient_data: {
    title: "Scorecard needs more data",
    description:
      "Trades in this scope do not yet meet scorecard eligibility. Keep journaling and tagging setups to unlock metrics.",
    icon: BarChart3,
  },
}

export function resolveScorecardEmptyVariant(
  journalTradeCount: number,
  totalTradesInScope: number
): ScorecardEmptyVariant {
  if (journalTradeCount === 0) return "no_journal_trades"
  if (totalTradesInScope === 0) return "scope_filtered"
  return "insufficient_data"
}

export default function ScorecardTradingScorecardEmpty({
  variant,
  scopeLabel,
}: Props) {
  const { title, description, icon: Icon } = COPY[variant]

  return (
    <section
      className="tt-scorecard-v2-card tt-scorecard-v2-score-card tt-scorecard-v2-empty-score"
      data-testid="scorecard.detail.emptyScope"
    >
      <h2 className="tt-scorecard-v2-section-heading">Trading Scorecard</h2>
      <p className="tt-scorecard-v2-section-subtitle">{scopeLabel}</p>

      <div className="tt-scorecard-v2-inline-empty" role="status">
        <div className="tt-scorecard-v2-inline-empty-icon" aria-hidden>
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <p className="text-sm font-semibold text-[color:var(--tt-text)]">{title}</p>
          <p className="mt-1 text-sm leading-snug text-[color:var(--tt-text-secondary)]">
            {description}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {variant === "no_journal_trades" ? (
              <Link href={CREATE_ROUTE.addTrade} className="tt-v2-btn-primary text-sm">
                Add Trade
              </Link>
            ) : variant === "scope_filtered" ? (
              <p className="text-xs text-[color:var(--tt-text-muted)]">
                Widen account, mode, or timeframe using the toolbar above.
              </p>
            ) : (
              <Link href="/trades" className="tt-v2-btn-secondary text-sm">
                Review trades
              </Link>
            )}
            {variant !== "no_journal_trades" ? (
              <Link href={CREATE_ROUTE.addTrade} className="tt-v2-btn-secondary text-sm">
                Add Trade
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}