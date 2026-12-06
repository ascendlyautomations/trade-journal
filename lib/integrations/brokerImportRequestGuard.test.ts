import assert from "node:assert/strict"
import test from "node:test"
import { createBrokerImportRequestGuard } from "./brokerImportRequestGuard.ts"

test("import guard rejects stale generations after a newer import begins", () => {
  const guard = createBrokerImportRequestGuard()
  const gen1 = guard.beginImport("map-a")
  assert.equal(guard.isCurrent("map-a", gen1), true)
  const gen2 = guard.beginImport("map-a")
  assert.equal(guard.isCurrent("map-a", gen1), false)
  assert.equal(guard.isCurrent("map-a", gen2), true)
})

test("import guard scopes generation to active mapping id", () => {
  const guard = createBrokerImportRequestGuard()
  const genA = guard.beginImport("map-a")
  assert.equal(guard.isCurrent("map-b", genA), false)
  const genB = guard.beginImport("map-b")
  assert.equal(guard.isCurrent("map-a", genA), false)
  assert.equal(guard.isCurrent("map-b", genB), true)
})