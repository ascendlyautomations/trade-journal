import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const source = readFileSync(
  resolve("lib/progression/progressionMutationReconciliation.ts"),
  "utf8"
)

test("progression reconcile module wires achievement, streak, checklist, profile", () => {
  assert.match(source, /invalidateUserAchievementsCache/)
  assert.match(source, /invalidateUserStreaksCache/)
  assert.match(source, /dispatchGettingStartedSignalsRefresh/)
  assert.match(source, /invalidateProfileBootstrapCache/)
})

test("app data cache notifies achievements when trades invalidate", () => {
  const appCache = readFileSync(resolve("lib/appDataCache.ts"), "utf8")
  assert.match(appCache, /notifyAchievementsInvalidated/)
  assert.match(appCache, /invalidateUserAchievementsCache/)
})