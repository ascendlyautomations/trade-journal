import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  buildTradingRulesComplianceAnalytics,
  complianceTradesFromRows,
} from "./tradingRulesComplianceAnalytics.ts"
import { analyzeTradingRulesComplianceEligibility } from "./tradingRulesComplianceEligibility.ts"
import type { PreferenceRuleContext } from "./preferenceCompliance.ts"
import type { TradingPreferenceGlobal, TradingPreferenceRevision } from "./tradingPreferences.ts"

function globalPrefs(
  patch: Partial<TradingPreferenceGlobal> = {}
): TradingPreferenceGlobal {
  return {
    userId: "u1",
    tradingStyle: null,
    preferredSessions: [],
    primaryInstruments: [],
    targetRr: null,
    maxTradesPerDay: 3,
    dailyLossLimit: null,
    consecutiveLossPause: null,
    breakevenTolerance: null,
    dailyProfitTarget: null,
    maxDrawdownGoal: null,
    plannedStartMinute: null,
    plannedEndMinute: null,
    waitAfterLossMinutes: null,
    maxRiskPerTrade: null,
    minAcceptableRr: null,
    allowedTradingDays: [],
    maxContractsPerTrade: null,
    maxWeeklyLoss: null,
    stopAfterDailyProfitTarget: false,
    maxTradesPerDayScope: "global",
    dailyLossLimitScope: "global",
    dailyProfitRulesScope: "global",
    maxWeeklyLossScope: "global",
    applyRulesToPastTrades: false,
    personalComplianceTargetPercent: null,
    updatedAt: null,
    ...patch,
  }
}

function revision(
  effectiveFrom: string,
  maxTradesPerDay: number
): TradingPreferenceRevision {
  return {
    id: effectiveFrom,
    userId: "u1",
    accountId: null,
    effectiveFrom,
    tradingStyle: null,
    preferredSessions: [],
    primaryInstruments: [],
    targetRr: null,
    maxTradesPerDay,
    dailyLossLimit: null,
    consecutiveLossPause: null,
    breakevenTolerance: null,
    dailyProfitTarget: null,
    maxDrawdownGoal: null,
    plannedStartMinute: null,
    plannedEndMinute: null,
    waitAfterLossMinutes: null,
    maxRiskPerTrade: null,
    minAcceptableRr: null,
    allowedTradingDays: [],
    maxContractsPerTrade: null,
    maxWeeklyLoss: null,
    stopAfterDailyProfitTarget: false,
    maxTradesPerDayScope: "global",
    dailyLossLimitScope: "global",
    dailyProfitRulesScope: "global",
    maxWeeklyLossScope: "global",
    overridesDailyLoss: false,
    overridesDailyProfitTarget: false,
    overridesMaxDrawdownGoal: false,
  }
}

const tradeRow = (entry: string) => ({
  entry_time: entry,
  trade_date: entry.slice(0, 10),
  pnl: 10,
})

describe("analyzeTradingRulesComplianceEligibility", () => {
  it("flags historical evaluation disabled when all trades predate first revision", () => {
    const context: PreferenceRuleContext = {
      global: globalPrefs({ applyRulesToPastTrades: false }),
      revisions: [revision("2025-12-01T12:00:00.000Z", 3)],
      overrides: [],
    }
    const trades = [tradeRow("2025-11-15T14:00:00.000Z")]
    const summary = analyzeTradingRulesComplianceEligibility(trades, context)
    assert.equal(summary.emptyReason, "historical_evaluation_disabled")
    assert.equal(summary.showEnableHistoricalEvaluationAction, true)
    assert.equal(summary.tradesWithActiveRulesAtEntry, 0)
  })

  it("reports no revision history separately from missing configuration", () => {
    const context: PreferenceRuleContext = {
      global: globalPrefs(),
      revisions: [],
      overrides: [],
    }
    const summary = analyzeTradingRulesComplianceEligibility(
      [tradeRow("2025-11-15T14:00:00.000Z")],
      context
    )
    assert.equal(summary.emptyReason, "no_revision_history")
    assert.equal(summary.showEnableHistoricalEvaluationAction, false)
  })

  it("evaluates compliance when retroactive application is enabled for pre-revision trades", () => {
    const context: PreferenceRuleContext = {
      global: globalPrefs({ maxTradesPerDay: 2, applyRulesToPastTrades: true }),
      revisions: [revision("2025-12-01T12:00:00.000Z", 2)],
      overrides: [],
    }
    const rows = [tradeRow("2025-11-15T14:00:00.000Z")]
    const complianceTrades = complianceTradesFromRows(rows)
    const analytics = buildTradingRulesComplianceAnalytics(complianceTrades, context)
    assert.ok(analytics.score.evaluated > 0)
    assert.equal(analytics.score.followed, 1)
  })
})