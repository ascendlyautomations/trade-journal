import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  clearSessionBootstrapCache,
  readSessionBootstrapCache,
  writeSessionBootstrapCache,
  patchSessionProfileSlice,
} from "../backendV2/sessionBootstrapCache.ts"
import { __setBackendV2FlagForTests } from "../backendV2/flags.ts"

const reconciliationSource = readFileSync(
  resolve("lib/settings/settingsMutationReconciliation.ts"),
  "utf8"
)

test("settings mutation reconciliation exports profile and subscription helpers", () => {
  assert.match(reconciliationSource, /export function reconcileSettingsProfileMutation/)
  assert.match(reconciliationSource, /export function reconcileSubscriptionEntitlementMutation/)
  assert.match(reconciliationSource, /patchSessionProfileSlice/)
  assert.match(reconciliationSource, /loadBillingEntitlement/)
})

test("patchSessionProfileSlice updates is_private on session bootstrap cache", () => {
  __setBackendV2FlagForTests("session", true)
  const uid = "e2-settings-patch-user"
  clearSessionBootstrapCache()
  writeSessionBootstrapCache(uid, {
    ok: true,
    data: {
      session_profile: {
        id: uid,
        username: "before",
        is_private: false,
      },
      viewer: { username: "before", entitlement: { flags: {} } },
      badges: {},
      following_ids: [],
      accounts_summary: [],
      prefs_min: {},
      realtime: { channels: [] },
    },
  } as never)
  patchSessionProfileSlice(uid, { is_private: true })
  const boot = readSessionBootstrapCache(uid)
  assert.equal(boot?.data.session_profile?.is_private, true)
  clearSessionBootstrapCache()
})