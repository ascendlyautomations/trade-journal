import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { rulesActiveAt } from "./preferenceCompliance.ts"
import type { PreferenceRuleContext } from "./preferenceCompliance.ts"
import type {
  TradingPreferenceAccountOverride,
  TradingPreferenceGlobal,
  TradingPreferenceRevision,
} from "./tradingPreferences.ts"

function minimalGlobal(
  patch: Partial<TradingPreferenceGlobal> = {}
): TradingPreferenceGlobal {
  return {
    userId: "user-1",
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

function globalRevision(
  effectiveFrom: string,
  patch: Partial<TradingPreferenceRevision> = {}
): TradingPreferenceRevision {
  return {
    id: `rev-${effectiveFrom}`,
    userId: "user-1",
    accountId: null,
    effectiveFrom,
    tradingStyle: null,
    preferredSessions: [],
    primaryInstruments: [],
    targetRr: null,
    maxTradesPerDay: 2,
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
    ...patch,
  }
}

function accountOverride(
  accountId: string,
  patch: Partial<TradingPreferenceAccountOverride> = {}
): TradingPreferenceAccountOverride {
  return {
    userId: "user-1",
    accountId,
    overridesDailyLoss: true,
    dailyLossLimit: 400,
    overridesDailyProfitTarget: false,
    dailyProfitTarget: null,
    overridesMaxDrawdownGoal: false,
    maxDrawdownGoal: null,
    updatedAt: null,
    ...patch,
  }
}

const MS = {
  nov1: Date.parse("2025-11-01T14:00:00.000Z"),
  dec1: Date.parse("2025-12-01T14:00:00.000Z"),
  dec15: Date.parse("2025-12-15T14:00:00.000Z"),
}

describe("rulesActiveAt", () => {
  it("returns empty when revision history is missing and retroactive application is off", () => {
    const context: PreferenceRuleContext = {
      revisions: [],
      global: minimalGlobal({ maxTradesPerDay: 5, applyRulesToPastTrades: false }),
      overrides: [],
    }
    const rules = rulesActiveAt(context, MS.nov1, null)
    assert.equal(rules.maxTradesPerDay, null)
    assert.equal(rules.source, "unset")
  })

  it("uses current globals when revision history is missing and retroactive application is on", () => {
    const context: PreferenceRuleContext = {
      revisions: [],
      global: minimalGlobal({ maxTradesPerDay: 5, applyRulesToPastTrades: true }),
      overrides: [],
    }
    const rules = rulesActiveAt(context, MS.nov1, "acct-a")
    assert.equal(rules.maxTradesPerDay, 5)
  })

  it("does not apply current globals to trades before the first revision when retroactive is off", () => {
    const firstSave = "2025-12-01T12:00:00.000Z"
    const context: PreferenceRuleContext = {
      revisions: [
        globalRevision(firstSave, { maxTradesPerDay: 2 }),
        globalRevision("2025-12-10T12:00:00.000Z", { maxTradesPerDay: 4 }),
      ],
      global: minimalGlobal({ maxTradesPerDay: 10, applyRulesToPastTrades: false }),
      overrides: [],
    }
    const rules = rulesActiveAt(context, MS.nov1, null)
    assert.equal(rules.maxTradesPerDay, null)
  })

  it("applies current globals to trades before the first revision when retroactive is on", () => {
    const firstSave = "2025-12-01T12:00:00.000Z"
    const context: PreferenceRuleContext = {
      revisions: [globalRevision(firstSave, { maxTradesPerDay: 2 })],
      global: minimalGlobal({ maxTradesPerDay: 10, applyRulesToPastTrades: true }),
      overrides: [],
    }
    const rules = rulesActiveAt(context, MS.nov1, null)
    assert.equal(rules.maxTradesPerDay, 10)
  })

  it("uses revision snapshots at trade time when multiple revisions exist", () => {
    const context: PreferenceRuleContext = {
      revisions: [
        globalRevision("2025-11-01T12:00:00.000Z", { maxTradesPerDay: 2 }),
        globalRevision("2025-12-01T12:00:00.000Z", { maxTradesPerDay: 4 }),
      ],
      global: minimalGlobal({ maxTradesPerDay: 99, applyRulesToPastTrades: false }),
      overrides: [],
    }
    const early = rulesActiveAt(context, MS.nov1, null)
    const late = rulesActiveAt(context, MS.dec15, null)
    assert.equal(early.maxTradesPerDay, 2)
    assert.equal(late.maxTradesPerDay, 4)
  })

  it("merges account overrides into current globals for retroactive scoring", () => {
    const context: PreferenceRuleContext = {
      revisions: [],
      global: minimalGlobal({
        maxTradesPerDay: 5,
        dailyLossLimit: 200,
        applyRulesToPastTrades: true,
      }),
      overrides: [accountOverride("acct-a", { dailyLossLimit: 400 })],
    }
    const rules = rulesActiveAt(context, MS.nov1, "acct-a")
    assert.equal(rules.maxTradesPerDay, 5)
    assert.equal(rules.dailyLossLimit, 400)
    assert.equal(rules.source, "account")
  })

  it("does not apply another account override when scoring a different account", () => {
    const context: PreferenceRuleContext = {
      revisions: [],
      global: minimalGlobal({
        dailyLossLimit: 200,
        applyRulesToPastTrades: true,
      }),
      overrides: [accountOverride("acct-a", { dailyLossLimit: 400 })],
    }
    const rules = rulesActiveAt(context, MS.nov1, "acct-b")
    assert.equal(rules.dailyLossLimit, 200)
    assert.equal(rules.source, "global")
  })
})