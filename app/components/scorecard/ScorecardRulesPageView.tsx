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
  result: ScorecardResult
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
  const rulesEnabled = totalTradesInScope > 0
  const rulesContext = useTradingRulesCompliance(userId, filteredTrades, rulesEnabled)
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

      <div className="tt-scorecard-v2-hero-split">
        <ScorecardTradingScorecardCard result={result} scopeLabel={scopeLabel} />
        <ScorecardDisciplineBreakdown result={result} />
      </div>

      <ScorecardPsychologyNavCards proFeatureUnlocked={proFeatureUnlocked} />

      <ScorecardRulesComplianceSection
        userId={userId}
        trades={filteredTrades}
        enabled={rulesEnabled}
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