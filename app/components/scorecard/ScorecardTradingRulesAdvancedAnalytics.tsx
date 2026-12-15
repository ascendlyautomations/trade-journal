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
    <div className="mt-4" data-testid="scorecard.rules.advancedAnalytics">
      <TradingRulesCompliancePanel
        analytics={analytics}
        advancedOnly
        onOpenTrade={(id) => {
          if (previewSampleActive && !allowsTraxsProPreviewTradeNavigation(id)) return
          onOpenTrade?.(id)
        }}
      />
    </div>
  )
}