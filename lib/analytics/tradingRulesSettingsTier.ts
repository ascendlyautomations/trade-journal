import type { TradingPreferenceGlobal } from "@/lib/analytics/tradingPreferences"
import { FREE_TIER_TRADING_RULE_IDS } from "@/lib/analytics/tradingRulesPlanTier"
import type { RuleCheckId } from "@/lib/analytics/tradingRulesComplianceAnalytics"

export { FREE_TIER_TRADING_RULE_IDS }

export type TradingRulesPremiumCategory =
  | "Risk Management"
  | "Trading Discipline"
  | "Performance Targets"

export type TradingRulesPremiumSettingsCard = {
  id: string
  category: TradingRulesPremiumCategory
  title: string
  detail: string
}

/** Presentation cards — aligned with iOS `TradingRulesPlanTier.premiumRuleCards`. */
export const TRADING_RULES_PREMIUM_SETTINGS_CARDS: readonly TradingRulesPremiumSettingsCard[] =
  [
    {
      id: "max_risk_per_trade",
      category: "Risk Management",
      title: "Maximum risk per trade",
      detail: "Cap dollar risk on each entry against your plan.",
    },
    {
      id: "daily_loss_limit",
      category: "Risk Management",
      title: "Daily loss limit",
      detail: "Stop trading after your daily loss stop is breached.",
    },
    {
      id: "daily_profit_stop",
      category: "Risk Management",
      title: "Daily profit stop",
      detail: "Walk away after hitting your daily profit target.",
    },
    {
      id: "weekly_loss_limit",
      category: "Risk Management",
      title: "Maximum weekly loss",
      detail: "Weekly cumulative loss guardrails across your scope.",
    },
    {
      id: "consecutive_loss_pause",
      category: "Trading Discipline",
      title: "Consecutive loss pause",
      detail: "Pause entries after a streak of priced losses.",
    },
    {
      id: "wait_after_loss",
      category: "Trading Discipline",
      title: "Wait after loss",
      detail: "Cooling-off period before new entries after a loss.",
    },
    {
      id: "min_planned_rr",
      category: "Performance Targets",
      title: "Minimum planned R:R",
      detail: "Require a minimum reward-to-risk before entry.",
    },
    {
      id: "target_rr_max",
      category: "Performance Targets",
      title: "Target R:R",
      detail: "Compare max R reached against your target.",
    },
    {
      id: "planned_hours",
      category: "Performance Targets",
      title: "Planned trading hours",
      detail: "Score trades outside your planned start and end window.",
    },
  ]

const PREMIUM_CATEGORIES: TradingRulesPremiumCategory[] = [
  "Risk Management",
  "Trading Discipline",
  "Performance Targets",
]

export function premiumSettingsCardsForCategory(
  category: TradingRulesPremiumCategory
): TradingRulesPremiumSettingsCard[] {
  return TRADING_RULES_PREMIUM_SETTINGS_CARDS.filter((row) => row.category === category)
}

export const TRADING_RULES_PREMIUM_CATEGORIES = PREMIUM_CATEGORIES

export function pickFreeTierTradingPreferenceGlobal(
  source: TradingPreferenceGlobal
): Pick<
  TradingPreferenceGlobal,
  | "preferredSessions"
  | "primaryInstruments"
  | "allowedTradingDays"
  | "maxTradesPerDay"
  | "maxTradesPerDayScope"
  | "maxContractsPerTrade"
> {
  return {
    preferredSessions: source.preferredSessions,
    primaryInstruments: source.primaryInstruments,
    allowedTradingDays: source.allowedTradingDays,
    maxTradesPerDay: source.maxTradesPerDay,
    maxTradesPerDayScope: source.maxTradesPerDayScope,
    maxContractsPerTrade: source.maxContractsPerTrade,
  }
}

export function freeTierTradingPreferencesDirty(
  saved: TradingPreferenceGlobal,
  draft: TradingPreferenceGlobal
): boolean {
  return (
    JSON.stringify(pickFreeTierTradingPreferenceGlobal(saved)) !==
    JSON.stringify(pickFreeTierTradingPreferenceGlobal(draft))
  )
}

/** Merge editable Free fields onto the last saved row so premium values are never cleared on save. */
export function applyFreeTierTradingPreferenceDraft(
  saved: TradingPreferenceGlobal,
  draft: TradingPreferenceGlobal
): TradingPreferenceGlobal {
  return {
    ...saved,
    preferredSessions: draft.preferredSessions,
    primaryInstruments: draft.primaryInstruments,
    allowedTradingDays: draft.allowedTradingDays,
    maxTradesPerDay: draft.maxTradesPerDay,
    maxTradesPerDayScope: draft.maxTradesPerDayScope,
    maxContractsPerTrade: draft.maxContractsPerTrade,
  }
}

export function isFreeTierConfigurableRuleId(ruleId: RuleCheckId): boolean {
  return FREE_TIER_TRADING_RULE_IDS.has(ruleId)
}