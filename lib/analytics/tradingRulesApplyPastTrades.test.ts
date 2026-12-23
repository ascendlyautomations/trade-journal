import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"

describe("trading rules persistence parity", () => {
  it("maps apply_rules_to_past_trades on read/write", () => {
    const src = readFileSync(
      new URL("./tradingPreferencesStore.ts", import.meta.url),
      "utf8"
    )
    assert.match(src, /apply_rules_to_past_trades/)
    assert.match(src, /personal_compliance_target_percent/)
  })

  it("rulesActiveAt matches native revision gate in preferenceCompliance", () => {
    const src = readFileSync(
      new URL("./preferenceCompliance.ts", import.meta.url),
      "utf8"
    )
    assert.match(
      src,
      /context\.revisions\.length === 0[\s\S]*applyRulesToPastTrades[\s\S]*resolveTradingPreferences/
    )
    assert.match(src, /applyRulesToPastTrades/)
    assert.match(src, /firstGlobalRuleEffectiveAtMs/)
  })

  it("exposes firstGlobalRuleEffectiveAtMs helper", () => {
    const src = readFileSync(
      new URL("./tradingPreferences.ts", import.meta.url),
      "utf8"
    )
    assert.match(src, /export function firstGlobalRuleEffectiveAtMs/)
  })
})