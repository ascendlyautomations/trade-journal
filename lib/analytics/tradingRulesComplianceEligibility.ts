import {
  complianceTradeFromRow,
  rulesActiveAt,
  type ComplianceTrade,
  type PreferenceRuleContext,
} from "@/lib/analytics/preferenceCompliance"
import {
  firstGlobalRuleEffectiveAtMs,
  resolveTradingPreferences,
  resolvedTradingPreferencesHasActiveChecks,
  type ResolvedTradingPreferences,
} from "@/lib/analytics/tradingPreferences"
import { hasConfiguredGlobalTradingRules } from "@/lib/analytics/tradingRulesConfigured"
import { SETTINGS_TRADING_RULES_RULE_APPLICATION_SECTION_ID } from "@/lib/settings/settingsHash"

export type TradingRulesComplianceEmptyReason =
  | "no_trades_in_scope"
  | "no_configured_rules"
  | "no_revision_history"
  | "historical_evaluation_disabled"
  | "missing_trade_fields"
  | "generic"

export type TradingRulesComplianceEligibilitySummary = {
  scopedTradeCount: number
  complianceTradeCount: number
  tradesWithActiveRulesAtEntry: number
  tradesBeforeFirstSavedRule: number
  firstGlobalRuleEffectiveAtMs: number | null
  usesRevisionHistory: boolean
  applyRulesToPastTrades: boolean
  retrospectivelyScoredTrades: number
  emptyReason: TradingRulesComplianceEmptyReason | null
  statusMessage: string | null
  showEnableHistoricalEvaluationAction: boolean
}

function usesRetrospectiveRuleApplication(
  context: PreferenceRuleContext,
  atMs: number,
  accountId: string | null
): boolean {
  if (!context.global?.applyRulesToPastTrades || context.revisions.length === 0) {
    return false
  }
  const firstGlobalMs = firstGlobalRuleEffectiveAtMs(context.revisions)
  if (firstGlobalMs == null || atMs >= firstGlobalMs) return false
  const override =
    context.overrides.find((row) => row.accountId === accountId) ?? null
  const current = resolveTradingPreferences(context.global, override)
  return resolvedTradingPreferencesHasActiveChecks(current)
}

function rulesHaveActiveChecks(rules: ResolvedTradingPreferences): boolean {
  return resolvedTradingPreferencesHasActiveChecks(rules)
}

function formatFirstSavedDate(ms: number): string {
  return new Date(ms).toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function analyzeTradingRulesComplianceEligibility(
  trades: readonly Record<string, unknown>[],
  context: PreferenceRuleContext | null | undefined
): TradingRulesComplianceEligibilitySummary {
  const complianceTrades: ComplianceTrade[] = trades.flatMap((row) => {
    const mapped = complianceTradeFromRow(row as Parameters<typeof complianceTradeFromRow>[0])
    return mapped ? [mapped] : []
  })

  const scopedTradeCount = trades.length
  const complianceTradeCount = complianceTrades.length
  const usesRevisionHistory = (context?.revisions.length ?? 0) > 0
  const applyRulesToPastTrades = context?.global?.applyRulesToPastTrades === true
  const firstGlobalRuleEffectiveAtMsValue = context
    ? firstGlobalRuleEffectiveAtMs(context.revisions)
    : null

  let tradesWithActiveRulesAtEntry = 0
  let tradesBeforeFirstSavedRule = 0
  let retrospectivelyScoredTrades = 0
  let missingFieldTradeTally = 0

  if (context) {
    for (const trade of complianceTrades) {
      const rules = rulesActiveAt(context, trade.atMs, trade.accountId)
      if (!rulesHaveActiveChecks(rules)) {
        if (
          firstGlobalRuleEffectiveAtMsValue != null &&
          trade.atMs < firstGlobalRuleEffectiveAtMsValue
        ) {
          tradesBeforeFirstSavedRule += 1
        }
        continue
      }
      tradesWithActiveRulesAtEntry += 1
      if (usesRetrospectiveRuleApplication(context, trade.atMs, trade.accountId)) {
        retrospectivelyScoredTrades += 1
      }
      if (rules.preferredSessions.length > 0 && !trade.session) missingFieldTradeTally += 1
      if (rules.primaryInstruments.length > 0 && !trade.symbol) missingFieldTradeTally += 1
      if (rules.plannedHours && trade.easternMinute == null) missingFieldTradeTally += 1
      if (rules.minAcceptableRr != null && trade.plannedRr == null) missingFieldTradeTally += 1
      if (rules.maxContractsPerTrade != null && trade.contracts == null) missingFieldTradeTally += 1
      if (rules.maxRiskPerTrade != null && trade.dollarRisk == null) missingFieldTradeTally += 1
      if (rules.targetRr != null && trade.maxRr == null) missingFieldTradeTally += 1
    }
  }

  const configured = hasConfiguredGlobalTradingRules(context?.global)

  let emptyReason: TradingRulesComplianceEmptyReason | null = null
  let statusMessage: string | null = null
  let showEnableHistoricalEvaluationAction = false

  if (scopedTradeCount === 0 || complianceTradeCount === 0) {
    emptyReason = "no_trades_in_scope"
    statusMessage =
      scopedTradeCount === 0
        ? "Log trades in this scope to calculate compliance."
        : "Trades in this scope need a valid entry time before compliance can run."
  } else if (!configured) {
    emptyReason = "no_configured_rules"
    statusMessage =
      "No trading rules are configured yet. Set your limits and sessions in Settings to start compliance checks."
  } else if (!usesRevisionHistory) {
    emptyReason = "no_revision_history"
    statusMessage =
      "Rules are configured, but there is no saved rule history yet. Save Trading Rules in Settings once to record a revision snapshot."
  } else if (
    !applyRulesToPastTrades &&
    firstGlobalRuleEffectiveAtMsValue != null &&
    tradesWithActiveRulesAtEntry === 0 &&
    tradesBeforeFirstSavedRule > 0
  ) {
    emptyReason = "historical_evaluation_disabled"
    const formatted = formatFirstSavedDate(firstGlobalRuleEffectiveAtMsValue)
    if (tradesBeforeFirstSavedRule === complianceTradeCount) {
      statusMessage = `Your rules were first saved on ${formatted}. All ${complianceTradeCount} trades in this scope are from before that date, so none are scored yet.`
    } else {
      statusMessage = `${tradesBeforeFirstSavedRule} of ${complianceTradeCount} trades are before your first saved rules (${formatted}) and are excluded from scoring.`
    }
    showEnableHistoricalEvaluationAction = true
  } else if (tradesWithActiveRulesAtEntry > 0 && missingFieldTradeTally > 0) {
    emptyReason = "missing_trade_fields"
    statusMessage =
      "Some trades can be checked, but many entries are missing session, symbol, planned R:R, contracts, or dollar risk. Add those fields to evaluate more rules."
  } else if (tradesWithActiveRulesAtEntry === 0) {
    emptyReason = "generic"
    statusMessage =
      "No rule checks could be evaluated for this scope with your current configuration and trade data."
  }

  return {
    scopedTradeCount,
    complianceTradeCount,
    tradesWithActiveRulesAtEntry,
    tradesBeforeFirstSavedRule,
    firstGlobalRuleEffectiveAtMs: firstGlobalRuleEffectiveAtMsValue,
    usesRevisionHistory,
    applyRulesToPastTrades,
    retrospectivelyScoredTrades,
    emptyReason,
    statusMessage,
    showEnableHistoricalEvaluationAction,
  }
}

export const TRADING_RULES_HISTORICAL_EVALUATION_SETTINGS_HREF = `/settings#${SETTINGS_TRADING_RULES_RULE_APPLICATION_SECTION_ID}`