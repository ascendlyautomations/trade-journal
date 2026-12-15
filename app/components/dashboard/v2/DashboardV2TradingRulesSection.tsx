"use client"

import { useTradingRulesCompliance } from "@/lib/analytics/useTradingRulesCompliance"
import TradingRulesCompliancePanel from "@/app/components/analytics/trading-rules/TradingRulesCompliancePanel"
import { dashV2Card, dashV2SectionTitle } from "./dashboardV2Styles"

type Props = {
  userId: string
  trades: readonly Record<string, unknown>[]
  enabled: boolean
  freeTierRulesOnly?: boolean
  onOpenTrade?: (tradeId: string) => void
}

export default function DashboardV2TradingRulesSection({
  userId,
  trades,
  enabled,
  freeTierRulesOnly = false,
  onOpenTrade,
}: Props) {
  const rules = useTradingRulesCompliance(userId, trades, enabled, {
    freeTierOnly: freeTierRulesOnly,
  })

  return (
    <section
      className={`${dashV2Card} flex h-full min-h-0 flex-col`}
      data-testid="dashboard.tradingRulesCompliance"
    >
      <p className={dashV2SectionTitle}>Trading rules compliance</p>
      <div className="tt-dash-v2-rules-panel mt-3">
        <TradingRulesCompliancePanel
          analytics={rules.analytics}
          loading={rules.loading}
          error={rules.error}
          onOpenTrade={onOpenTrade}
          compact
        />
      </div>
    </section>
  )
}