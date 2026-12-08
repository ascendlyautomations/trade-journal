"use client"

import type { ScorecardResult } from "@/lib/scorecard"
import type { ScorecardScopeFilters } from "@/lib/scorecard/scorecardSessionStore"
import { useTradingRulesCompliance } from "@/lib/analytics/useTradingRulesCompliance"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"
import { formatTradeAccountNameSizeLine } from "@/lib/tradeAccountDisplay"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import ScorecardDisciplineBreakdown from "./ScorecardDisciplineBreakdown"
import ScorecardPsychologyNavCards from "./ScorecardPsychologyNavCards"
import ScorecardRulesComplianceSection from "./ScorecardRulesComplianceSection"
import ScorecardRulesScopeToolbar from "./ScorecardRulesScopeToolbar"
import ScorecardTradingScorecardCard from "./ScorecardTradingScorecardCard"
import TradingRulesConfiguredSummary from "./TradingRulesConfiguredSummary"

type Props = {
  result: ScorecardResult | null
  scopeLabel: string
  scopeFilters: ScorecardScopeFilters
  onScopeChange: (patch: Partial<ScorecardScopeFilters>) => void
  userId: string
  filteredTrades: readonly Record<string, unknown>[]
  totalTradesInScope: number
  proFeatureUnlocked: boolean
  accounts: DashboardAccountRow[]
  copyGroups?: CopyTradingGroup[]
}

function resolveAccountLabel(
  accountFilter: string,
  accounts: DashboardAccountRow[]
): string | null {
  if (!accountFilter || accountFilter === "all") return null
  const row = accounts.find((a) => String(a.id) === accountFilter)
  if (!row) return null
  return formatTradeAccountNameSizeLine(row)
}

export default function ScorecardRulesPageView({
  result,
  scopeLabel,
  scopeFilters,
  onScopeChange,
  userId,
  filteredTrades,
  totalTradesInScope,
  proFeatureUnlocked,
  accounts,
  copyGroups,
}: Props) {
  const complianceEnabled = totalTradesInScope > 0
  const rulesContext = useTradingRulesCompliance(userId, filteredTrades, complianceEnabled)
  const accountLabel = resolveAccountLabel(scopeFilters.accountFilter, accounts)

  return (
    <div className="tt-scorecard-v2-page-stack min-w-0" data-testid="scorecard.detail">
      <ScorecardRulesScopeToolbar
        scopeFilters={scopeFilters}
        onScopeChange={onScopeChange}
        scopeLabel={scopeLabel}
        accounts={accounts}
        copyGroups={copyGroups}
      />

      {result ? (
        <div className="tt-scorecard-v2-hero-split">
          <ScorecardTradingScorecardCard result={result} scopeLabel={scopeLabel} />
          <ScorecardDisciplineBreakdown result={result} />
        </div>
      ) : (
        <section className="tt-scorecard-v2-card" data-testid="scorecard.detail.emptyScope">
          <h2 className="text-sm font-semibold text-[color:var(--tt-text)]">Trading Scorecard</h2>
          <p className="mt-2 text-sm text-[color:var(--tt-text-secondary)]">
            No trades match this scope ({scopeLabel}). Adjust filters or log trades to unlock scorecard
            metrics. You can still review and edit your trading rules below.
          </p>
        </section>
      )}

      <ScorecardPsychologyNavCards proFeatureUnlocked={proFeatureUnlocked} />

      <ScorecardRulesComplianceSection
        userId={userId}
        trades={filteredTrades}
        enabled={complianceEnabled}
      />

      <TradingRulesConfiguredSummary
        context={rulesContext.context}
        loading={rulesContext.loading}
        accountFilter={scopeFilters.accountFilter}
        accountLabel={accountLabel}
      />
    </div>
  )
}