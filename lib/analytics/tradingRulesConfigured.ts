import type { TradingPreferenceGlobal } from "@/lib/analytics/tradingPreferences"

/** Whether any global trading rule field is set (scorecard configured-rules summary). */
export function hasConfiguredGlobalTradingRules(
  global: TradingPreferenceGlobal | null | undefined
): boolean {
  if (!global) return false
  return (
    global.tradingStyle != null ||
    global.preferredSessions.length > 0 ||
    global.primaryInstruments.length > 0 ||
    global.targetRr != null ||
    global.maxTradesPerDay != null ||
    global.dailyLossLimit != null ||
    global.dailyProfitTarget != null ||
    global.maxDrawdownGoal != null ||
    global.plannedStartMinute != null ||
    global.plannedEndMinute != null ||
    global.maxRiskPerTrade != null ||
    global.minAcceptableRr != null ||
    global.maxContractsPerTrade != null ||
    global.maxWeeklyLoss != null ||
    global.allowedTradingDays.length > 0 ||
    global.consecutiveLossPause != null ||
    global.waitAfterLossMinutes != null ||
    global.breakevenTolerance != null
  )
}