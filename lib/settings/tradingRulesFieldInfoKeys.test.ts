import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { TRADING_RULES_FIELD_INFO } from "../analytics/tradingRulesFieldInfo.ts"

/** Every native-aligned info key must have non-empty copy for Settings V2. */
describe("trading rules field info inventory", () => {
  it("defines help copy for each supported field key", () => {
    for (const [key, row] of Object.entries(TRADING_RULES_FIELD_INFO)) {
      assert.ok(row.title.trim().length > 0, key)
      assert.ok(row.body.trim().length > 20, key)
    }
  })
})