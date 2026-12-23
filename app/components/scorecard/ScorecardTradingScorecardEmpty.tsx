"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { CREATE_ROUTE } from "@/lib/createRoutes"
import { buildScorecardPlaceholderResult } from "@/lib/scorecard/scorecardEmptyPlaceholders"
import ScorecardDisciplineBreakdown from "./ScorecardDisciplineBreakdown"
import ScorecardHeroHeader from "./ScorecardHeroHeader"
import ScorecardTradingScorecardCard from "./ScorecardTradingScorecardCard"

export type ScorecardEmptyVariant =
  | "no_journal_trades"
  | "scope_filtered"
  | "insufficient_data"

type Props = {
  variant: ScorecardEmptyVariant
  scopeLabel: string
}

const SCORECARD_HELP =
  "Composite plan-adherence score for trades in this scope. Session trading days count toward score gates; check-ins use psychology calendar days with logged trades."

const COPY: Record<ScorecardEmptyVariant, { message: string; action: ReactNode }> = {
  no_journal_trades: {
    message: "Log trades to unlock your composite score and discipline metrics.",
    action: (
      <Link href={CREATE_ROUTE.addTrade} className="tt-v2-btn-primary text-sm">
        Add Trade
      </Link>
    ),
  },
  scope_filtered: {
    message: "No trades match the current filters. Widen account, mode, or timeframe above.",
    action: (
      <Link href={CREATE_ROUTE.addTrade} className="tt-v2-btn-secondary text-sm">
        Add Trade
      </Link>
    ),
  },
  insufficient_data: {
    message: "Trades in this scope need more tags and trading days before the score can publish.",
    action: (
      <div className="flex flex-wrap gap-2">
        <Link href="/trades" className="tt-v2-btn-secondary text-sm">
          Review trades
        </Link>
        <Link href={CREATE_ROUTE.addTrade} className="tt-v2-btn-secondary text-sm">
          Add Trade
        </Link>
      </div>
    ),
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
  const { message, action } = COPY[variant]
  const placeholder = buildScorecardPlaceholderResult(scopeLabel, message)

  return (
    <section
      className="tt-scorecard-v2-card tt-scorecard-v2-hero-combined flex min-h-0 flex-col"
      data-testid="scorecard.detail.emptyScope"
    >
      <ScorecardHeroHeader
        title="Trading Scorecard"
        help={SCORECARD_HELP}
        scopeLabel={scopeLabel}
        subtitle="Plan adherence and discipline metrics for this scope."
      />

      <div className="tt-scorecard-v2-hero-combined-grid min-h-0 flex-1">
        <ScorecardTradingScorecardCard
          result={placeholder}
          scopeLabel={scopeLabel}
          embedded
          ringUnavailable
          primaryAction={action}
        />
        <ScorecardDisciplineBreakdown
          result={placeholder}
          embedded
          showInsights={false}
          neutralEmptyBars
        />
      </div>
    </section>
  )
}