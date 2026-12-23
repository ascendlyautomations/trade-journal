"use client"

import { useMemo } from "react"
import type { ScorecardResult } from "@/lib/scorecard"
import type { ScorecardScopeFilters } from "@/lib/scorecard/scorecardSessionStore"
import { analyzeTradingRulesComplianceEligibility } from "@/lib/analytics/tradingRulesComplianceEligibility"
import { useTradingRulesCompliance } from "@/lib/analytics/useTradingRulesCompliance"
import { buildTradingRulesPreviewAnalytics } from "@/lib/analytics/tradingRulesAnalyticsPreviewSupport"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"
import { formatTradeAccountNameSizeLine } from "@/lib/tradeAccountDisplay"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import TraxProPreviewBanner from "@/app/components/monetization/TraxProPreviewBanner"
import ScorecardCombinedHeroCard from "./ScorecardCombinedHeroCard"
import ScorecardRulesComplianceSection from "./ScorecardRulesComplianceSection"
import ScorecardRulesScopeToolbar from "./ScorecardRulesScopeToolbar"
import MobileWebScorecardScopeToolbar from "@/app/components/mobile/scorecard/MobileWebScorecardScopeToolbar"
import ScorecardTradingScorecardEmpty, {
  resolveScorecardEmptyVariant,
} from "./ScorecardTradingScorecardEmpty"
import TradingRulesConfiguredSummary from "./TradingRulesConfiguredSummary"
import TradingRulesPremiumAnalyticsLockedSection from "./TradingRulesPremiumAnalyticsLockedSection"
import ScorecardTradingRulesAdvancedAnalytics from "./ScorecardTradingRulesAdvancedAnalytics"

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

  const previewAnalytics = useMemo(() => {
    if (!tradingRulesPreviewActive) return null
    return buildTradingRulesPreviewAnalytics(userId)
  }, [tradingRulesPreviewActive, userId])

  const rulesHook = useTradingRulesCompliance(
    tradingRulesPreviewActive ? null : userId,
    tradingRulesPreviewActive ? [] : filteredTrades,
    complianceEnabled && !tradingRulesPreviewActive,
    {
      freeTierOnly: restrictsTradingRulesAnalytics && !tradingRulesPreviewActive,
    }
  )

  const complianceAnalytics = tradingRulesPreviewActive
    ? previewAnalytics
    : rulesHook.analytics
  const complianceLoading = tradingRulesPreviewActive ? false : rulesHook.loading
  const complianceError = tradingRulesPreviewActive ? null : rulesHook.error

  const complianceEligibility = useMemo(() => {
    if (tradingRulesPreviewActive) return null
    return analyzeTradingRulesComplianceEligibility(
      filteredTrades,
      rulesHook.context
    )
  }, [filteredTrades, rulesHook.context, tradingRulesPreviewActive])

  const accountLabel = resolveAccountLabel(scopeFilters.accountFilter, accounts)

  const showPremiumLocked =
    restrictsTradingRulesAnalytics && !tradingRulesPreviewActive
  const showAdvancedAnalytics =
    complianceAnalytics &&
    (!restrictsTradingRulesAnalytics || tradingRulesPreviewActive) &&
    complianceAnalytics.score.evaluated > 0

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

      {tradingRulesPreviewActive ? (
        <TraxProPreviewBanner feature="premium_analytics" />
      ) : null}

      <div className="tt-scorecard-v2-rules-duo">
        <ScorecardRulesComplianceSection
          analytics={complianceAnalytics}
          loading={complianceLoading}
          error={complianceError}
          enabled={complianceEnabled}
          tradingRulesPreviewActive={tradingRulesPreviewActive}
          eligibility={complianceEligibility}
        />
        <TradingRulesConfiguredSummary
          context={rulesHook.context}
          loading={rulesHook.loading}
          accountFilter={scopeFilters.accountFilter}
          accountLabel={accountLabel}
        />
      </div>

      {showPremiumLocked ? (
        <TradingRulesPremiumAnalyticsLockedSection />
      ) : null}

      {showAdvancedAnalytics && complianceAnalytics ? (
        <ScorecardTradingRulesAdvancedAnalytics
          analytics={complianceAnalytics}
          previewSampleActive={tradingRulesPreviewActive}
        />
      ) : null}
    </div>
  )
}