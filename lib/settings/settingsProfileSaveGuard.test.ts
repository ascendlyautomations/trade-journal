import assert from "node:assert/strict"
import test from "node:test"
import { createSettingsProfileSaveGuard } from "./settingsProfileSaveGuard.ts"

test("profile save guard rejects stale tokens after a newer save begins", () => {
  const guard = createSettingsProfileSaveGuard()
  const first = guard.begin()
  assert.equal(guard.isCurrent(first), true)
  const second = guard.begin()
  assert.equal(guard.isCurrent(first), false)
  assert.equal(guard.isCurrent(second), true)
})