import type { RuleCheckId, TradingRulesComplianceAnalytics } from "./tradingRulesComplianceAnalytics.ts"

/**
 * Free-tier rule families — aligned with iOS `TradingRulesPlanTier.freeRuleIDs`.
 */
export const FREE_TIER_TRADING_RULE_IDS: ReadonlySet<RuleCheckId> = new Set([
  "preferred_session",
  "allowed_trading_day",
  "max_trades_per_day",
  "max_contracts",
  "primary_instrument",
])

export function filterTradingRulesComplianceForFreeTier(
  analytics: TradingRulesComplianceAnalytics
): TradingRulesComplianceAnalytics {
  const allowed = FREE_TIER_TRADING_RULE_IDS
  const checks = analytics.checks.filter((row) => allowed.has(row.ruleId))
  const impacts = analytics.impacts.filter((row) => allowed.has(row.ruleId))
  const violations = analytics.violations.filter((row) => allowed.has(row.ruleId))
  const followed = checks.filter((row) => row.outcome === "followed").length
  const violated = checks.filter((row) => row.outcome === "violated").length
  const evaluated = followed + violated
  return {
    ...analytics,
    checks,
    impacts,
    violations,
    score: {
      ...analytics.score,
      followed,
      violated,
      evaluated,
      unevaluated: Math.max(0, analytics.score.unevaluated),
      adherencePercent:
        evaluated > 0 ? Math.round((followed / evaluated) * 1000) / 10 : null,
    },
  }
}