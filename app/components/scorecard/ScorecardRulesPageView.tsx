"use client"

import type { ScorecardResult } from "@/lib/scorecard"
import type { ScorecardScopeFilters } from "@/lib/scorecard/scorecardSessionStore"
import { useTradingRulesCompliance } from "@/lib/analytics/useTradingRulesCompliance"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"
import { formatTradeAccountNameSizeLine } from "@/lib/tradeAccountDisplay"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import ScorecardCombinedHeroCard from "./ScorecardCombinedHeroCard"
import ScorecardRulesComplianceSection from "./ScorecardRulesComplianceSection"
import ScorecardRulesScopeToolbar from "./ScorecardRulesScopeToolbar"
import MobileWebScorecardScopeToolbar from "@/app/components/mobile/scorecard/MobileWebScorecardScopeToolbar"
import ScorecardTradingScorecardEmpty, {
  resolveScorecardEmptyVariant,
} from "./ScorecardTradingScorecardEmpty"
import TradingRulesConfiguredSummary from "./TradingRulesConfiguredSummary"

type Props = {
  result: ScorecardResult | null
  scopeLabel: string
  scopeFilters: ScorecardScopeFilters
  onScopeChange: (patch: Partial<ScorecardScopeFilters>) => void
  userId: string
  filteredTrades: readonly Record<string, unknown>[]
  totalTradesInScope: number
  journalTradeCount: number
  accounts: DashboardAccountRow[]
  copyGroups?: CopyTradingGroup[]
  restrictsTradingRulesAnalytics: boolean
  tradingRulesPreviewActive: boolean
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
  journalTradeCount,
  accounts,
  copyGroups,
  restrictsTradingRulesAnalytics,
  tradingRulesPreviewActive,
}: Props) {
  const complianceEnabled =
    tradingRulesPreviewActive || totalTradesInScope > 0
  const rulesContext = useTradingRulesCompliance(
    tradingRulesPreviewActive ? null : userId,
    tradingRulesPreviewActive ? [] : filteredTrades,
    complianceEnabled && !tradingRulesPreviewActive,
    {
      freeTierOnly: restrictsTradingRulesAnalytics && !tradingRulesPreviewActive,
    }
  )
  const accountLabel = resolveAccountLabel(scopeFilters.accountFilter, accounts)

  return (
    <div className="tt-scorecard-v2-page-stack min-w-0" data-testid="scorecard.detail">
      <MobileWebScorecardScopeToolbar
        scopeFilters={scopeFilters}
        onScopeChange={onScopeChange}
        scopeLabel={scopeLabel}
        accounts={accounts}
        copyGroups={copyGroups}
      />
      <ScorecardRulesScopeToolbar
        scopeFilters={scopeFilters}
        onScopeChange={onScopeChange}
        scopeLabel={scopeLabel}
        accounts={accounts}
        copyGroups={copyGroups}
      />

      <div className="tt-scorecard-v2-primary-stack">
        {result ? (
          <ScorecardCombinedHeroCard result={result} scopeLabel={scopeLabel} />
        ) : (
          <ScorecardTradingScorecardEmpty
            variant={resolveScorecardEmptyVariant(journalTradeCount, totalTradesInScope)}
            scopeLabel={scopeLabel}
          />
        )}
      </div>

      <div className="tt-scorecard-v2-rules-duo">
        <ScorecardRulesComplianceSection
          userId={userId}
          trades={filteredTrades}
          enabled={complianceEnabled}
          restrictsFullAnalytics={restrictsTradingRulesAnalytics}
          tradingRulesPreviewActive={tradingRulesPreviewActive}
        />
        <TradingRulesConfiguredSummary
          context={rulesContext.context}
          loading={rulesContext.loading}
          accountFilter={scopeFilters.accountFilter}
          accountLabel={accountLabel}
        />
      </div>
    </div>
  )
}