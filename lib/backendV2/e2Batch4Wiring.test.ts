import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const root = resolve("lib")

function read(rel: string): string {
  return readFileSync(resolve(root, rel), "utf8")
}

test("Batch 4 logout clears tools, settings, and progression caches", () => {
  const batch = read("backendV2/e2Batch4CacheInvalidation.ts")
  assert.match(batch, /invalidateBackendV2ToolsCaches/)
  assert.match(batch, /invalidateBackendV2SettingsCaches/)
  assert.match(batch, /invalidateBackendV2ProgressionCaches/)
  const provider = readFileSync(resolve("lib/UserProfileProvider.tsx"), "utf8")
  assert.match(provider, /invalidateBackendV2Batch4Caches/)
})

test("broker import reconciliation fans out to financial, tools, AI, and progression", () => {
  const broker = read("integrations/brokerImportReconciliation.ts")
  assert.match(broker, /invalidateBackendV2FinancialCaches/)
  assert.match(broker, /invalidateBackendV2ToolsCaches/)
  assert.match(broker, /invalidateBackendV2AiCaches/)
  assert.match(broker, /reconcileUserProgressionMutation/)
})

test("trade cache invalidation notifies achievements and streaks", () => {
  const app = read("appDataCache.ts")
  assert.match(app, /notifyAchievementsInvalidated/)
  assert.match(app, /notifyStreaksInvalidated/)
})