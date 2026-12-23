"use client"

import type { ScorecardResult } from "@/lib/scorecard"
import ScorecardDisciplineBreakdown from "./ScorecardDisciplineBreakdown"
import ScorecardHeroHeader from "./ScorecardHeroHeader"
import ScorecardSupportingInsights from "./ScorecardSupportingInsights"
import ScorecardTradingScorecardCard from "./ScorecardTradingScorecardCard"

const SCORECARD_HELP =
  "Composite plan-adherence score for trades in this scope. Session trading days count toward score gates; check-ins use psychology calendar days with logged trades."

type Props = {
  result: ScorecardResult
  scopeLabel: string
}

export default function ScorecardCombinedHeroCard({ result, scopeLabel }: Props) {
  return (
    <section
      className="tt-scorecard-v2-card tt-scorecard-v2-hero-combined flex min-h-0 flex-col"
      data-testid="scorecard.detail.hero"
    >
      <ScorecardHeroHeader
        title="Trading Scorecard"
        help={SCORECARD_HELP}
        scopeLabel={scopeLabel}
        subtitle="Plan adherence and discipline metrics for this scope."
      />

      <div className="tt-scorecard-v2-hero-combined-grid min-h-0 flex-1">
        <ScorecardTradingScorecardCard result={result} scopeLabel={scopeLabel} embedded />
        <ScorecardDisciplineBreakdown result={result} embedded showInsights={false} />
      </div>
      <ScorecardSupportingInsights insights={result.insights} />
    </section>
  )
}