import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { createVaultHomeLoadGuard } from "./vaultHomeLoadGuard.ts"

describe("createVaultHomeLoadGuard", () => {
  it("invalidates prior tokens when bumped", () => {
    const guard = createVaultHomeLoadGuard()
    const first = guard.bump()
    assert.equal(guard.isCurrent(first), true)
    guard.bump()
    assert.equal(guard.isCurrent(first), false)
  })
})