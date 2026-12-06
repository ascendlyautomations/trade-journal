import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { createAiCoachRequestGuard } from "./aiCoachRequestGuard.ts"

describe("aiCoachRequestGuard", () => {
  it("drops stale responses after conversation switch", () => {
    const guard = createAiCoachRequestGuard()
    const genA = guard.beginConversation("conv-a")
    guard.beginConversation("conv-b")
    assert.equal(guard.isCurrent("conv-a", genA), false)
  })

  it("drops stale responses after new conversation", () => {
    const guard = createAiCoachRequestGuard()
    const gen1 = guard.beginConversation("conv-a")
    const gen2 = guard.beginConversation(null)
    assert.equal(guard.isCurrent("conv-a", gen1), false)
    assert.equal(guard.isCurrent(null, gen2), true)
  })
})