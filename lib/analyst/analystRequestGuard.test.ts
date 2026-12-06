import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { createAnalystTradeRequestGuard } from "./analystRequestGuard.ts"

describe("analystRequestGuard", () => {
  it("invalidates prior generation when trade changes", () => {
    const guard = createAnalystTradeRequestGuard()
    const genA = guard.beginTrade("a")
    assert.equal(guard.isCurrent("a", genA), true)
  guard.beginTrade("b")
    assert.equal(guard.isCurrent("a", genA), false)
  })

  it("invalidates when same trade is restarted", () => {
    const guard = createAnalystTradeRequestGuard()
    const gen1 = guard.beginTrade("42")
    const gen2 = guard.beginTrade("42")
    assert.equal(guard.isCurrent("42", gen1), false)
    assert.equal(guard.isCurrent("42", gen2), true)
  })
})