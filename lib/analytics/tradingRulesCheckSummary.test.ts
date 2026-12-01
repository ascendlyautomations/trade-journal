import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { summarizeChecksByRule } from "./tradingRulesCheckSummary.ts"
import type { RuleCheckRecord } from "./tradingRulesComplianceAnalytics.ts"

function check(
  ruleId: RuleCheckRecord["ruleId"],
  outcome: RuleCheckRecord["outcome"]
): RuleCheckRecord {
  return {
    id: `${ruleId}-${outcome}`,
    ruleId,
    ruleLabel: ruleId,
    outcome,
    level: "trade",
    atMs: 0,
    dayKey: "2025-01-01",
    weekKey: null,
    monthKey: "2025-01",
    tradeId: "t1",
    accountId: null,
    scopeLabel: null,
    detail: "",
    pnl: null,
  }
}

describe("summarizeChecksByRule", () => {
  it("aggregates followed and violated counts", () => {
    const rows = summarizeChecksByRule([
      check("max_contracts", "followed"),
      check("max_contracts", "violated"),
      check("max_contracts", "followed"),
    ])
    assert.equal(rows.length, 1)
    assert.equal(rows[0]!.followed, 2)
    assert.equal(rows[0]!.violated, 1)
    assert.equal(rows[0]!.adherencePercent, 67)
  })
})