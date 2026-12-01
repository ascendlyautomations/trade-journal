"use client"

import { useTradingRulesCompliance } from "@/lib/analytics/useTradingRulesCompliance"
import TradingRulesCompliancePanel from "@/app/components/analytics/trading-rules/TradingRulesCompliancePanel"
import TradingRulesComplianceBreakdown from "./TradingRulesComplianceBreakdown"

type Props = {
  userId: string
  trades: readonly Record<string, unknown>[]
  enabled: boolean
}

export default function ScorecardRulesComplianceSection({
  userId,
  trades,
  enabled,
}: Props) {
  const rules = useTradingRulesCompliance(userId, trades, enabled)

  return (
    <section className="tt-scorecard-v2-card" data-testid="scorecard.rulesCompliance">
      <h2 className="text-sm font-semibold text-[color:var(--tt-text)]">
        Trading Rules Compliance
      </h2>
      <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
        Automated checks for configured rules in this evaluation scope. Unevaluated checks are
        excluded from the compliance percentage.
      </p>
      <div className="tt-scorecard-v2-rules-panel mt-4">
        <TradingRulesCompliancePanel
          analytics={rules.analytics}
          loading={rules.loading}
          error={rules.error}
          compact={false}
        />
        {rules.analytics ? (
          <TradingRulesComplianceBreakdown analytics={rules.analytics} />
        ) : null}
      </div>
    </section>
  )
}