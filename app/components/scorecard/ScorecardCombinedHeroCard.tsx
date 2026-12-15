"use client"

import type { ScorecardResult } from "@/lib/scorecard"
import HelpHint from "@/app/components/ui/HelpHint"
import ScorecardDisciplineBreakdown from "./ScorecardDisciplineBreakdown"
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
      <div className="tt-scorecard-v2-hero-combined-header">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2 className="tt-scorecard-v2-section-heading">Trading Scorecard</h2>
          <HelpHint body={SCORECARD_HELP} className="shrink-0" />
        </div>
        <p className="tt-scorecard-v2-section-subtitle">
          Plan adherence and discipline metrics for this scope.
        </p>
      </div>

      <div className="tt-scorecard-v2-hero-combined-grid min-h-0 flex-1">
        <ScorecardTradingScorecardCard result={result} scopeLabel={scopeLabel} embedded />
        <ScorecardDisciplineBreakdown result={result} embedded showInsights={false} />
      </div>
      <ScorecardSupportingInsights insights={result.insights} />
    </section>
  )
}