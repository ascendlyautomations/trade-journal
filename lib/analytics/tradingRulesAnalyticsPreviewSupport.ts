import { DEMO_TRADES } from "@/lib/demo/fixtures"
import type { PreferenceRuleContext } from "@/lib/analytics/preferenceCompliance"
import {
  buildTradingRulesComplianceAnalytics,
  complianceTradesFromRows,
  type TradingRulesComplianceAnalytics,
} from "@/lib/analytics/tradingRulesComplianceAnalytics"
import {
  emptyTradingPreferenceGlobal,
  type TradingPreferenceGlobal,
} from "@/lib/analytics/tradingPreferences"
import { TRADING_SESSION_LABELS } from "@/lib/tradingSession"

export function tradingRulesPreviewJournalTrades(): readonly Record<string, unknown>[] {
  return DEMO_TRADES.filter((row) => String(row.mode ?? "") !== "backtest")
}

export function tradingRulesPreviewPreferenceContext(
  userId: string
): PreferenceRuleContext {
  const global: TradingPreferenceGlobal = {
    ...emptyTradingPreferenceGlobal(userId),
    tradingStyle: "day_trader",
    preferredSessions: [TRADING_SESSION_LABELS.nyAM, TRADING_SESSION_LABELS.nyPM],
    primaryInstruments: ["NQ", "ES"],
    targetRr: 2,
    maxTradesPerDay: 4,
    dailyLossLimit: 600,
    maxContractsPerTrade: 4,
    maxRiskPerTrade: 400,
    minAcceptableRr: 1.5,
    allowedTradingDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
    plannedStartMinute: 9 * 60 + 30,
    plannedEndMinute: 15 * 60 + 30,
    applyRulesToPastTrades: true,
    maxTradesPerDayScope: "combined",
    dailyLossLimitScope: "combined",
    dailyProfitRulesScope: "combined",
    maxWeeklyLossScope: "combined",
  }
  return { revisions: [], global, overrides: [] }
}

export function buildTradingRulesPreviewAnalytics(
  userId: string
): TradingRulesComplianceAnalytics | null {
  const rows = complianceTradesFromRows(tradingRulesPreviewJournalTrades())
  if (rows.length === 0) return null
  return buildTradingRulesComplianceAnalytics(
    rows,
    tradingRulesPreviewPreferenceContext(userId)
  )
}