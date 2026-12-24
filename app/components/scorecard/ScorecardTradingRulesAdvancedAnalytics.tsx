"use client"

import TradingRulesCompliancePanel from "@/app/components/analytics/trading-rules/TradingRulesCompliancePanel"
import type { TradingRulesComplianceAnalytics } from "@/lib/analytics/tradingRulesComplianceAnalytics"
import { allowsTraxsProPreviewTradeNavigation } from "@/lib/traxsProPreviewJournal"

type Props = {
  analytics: TradingRulesComplianceAnalytics
  previewSampleActive?: boolean
  onOpenTrade?: (tradeId: string) => void
}

/** Trends, violations, and rule impact — shared engine with reports modal. */
export default function ScorecardTradingRulesAdvancedAnalytics({
  analytics,
  previewSampleActive = false,
  onOpenTrade,
}: Props) {
  return (
    <section
      className="tt-scorecard-v2-card tt-scorecard-v2-rules-advanced-full"
      data-testid="scorecard.rules.advancedAnalytics"
    >
      <div className="tt-scorecard-v2-card-header">
        <h2 className="tt-scorecard-v2-section-heading">Advanced Compliance Analytics</h2>
        <p className="tt-scorecard-v2-section-subtitle">
          Compliance trends, violation breakdowns, and rule impact for this scope.
        </p>
      </div>
      <div className="tt-scorecard-v2-rules-panel min-w-0">
        <TradingRulesCompliancePanel
          analytics={analytics}
          advancedOnly
          scorecardAdvancedLayout
          onOpenTrade={(id) => {
            if (previewSampleActive && !allowsTraxsProPreviewTradeNavigation(id)) return
            onOpenTrade?.(id)
          }}
        />
      </div>
    </section>
  )
}