import assert from "node:assert/strict"
import test from "node:test"
import { createBacktestLabLoadGuard } from "./backtestLabLoadGuard"

test("createBacktestLabLoadGuard discards stale tokens", () => {
  const guard = createBacktestLabLoadGuard()
  const first = guard.bump()
  assert.equal(guard.isCurrent(first), true)
  guard.bump()
  assert.equal(guard.isCurrent(first), false)
})