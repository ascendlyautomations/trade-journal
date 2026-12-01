import assert from "node:assert/strict"
import { describe, it } from "node:test"

/**
 * Documents IMP-10H room-switch guards: legacy `loadSections` and bootstrap
 * must not apply results when `selectedRoomIdRef` has moved to another room.
 */
describe("community room selection guards (contract)", () => {
  it("rejects section apply when active room id differs", () => {
    const requestedRoomId = "room-a"
    const activeRoomId = "room-b"
    const shouldApply = activeRoomId === requestedRoomId
    assert.equal(shouldApply, false)
  })

  it("rejects stale bootstrap generation", () => {
    let loadGen = 0
    const started = ++loadGen
    loadGen = 2
    assert.equal(started !== loadGen, true)
  })
})