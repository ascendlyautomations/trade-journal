#!/usr/bin/env node
/**
 * Broker Phase 3 — staging security regression (synthetic accounts, no live broker).
 */
import { createClient } from "@supabase/supabase-js"
import { randomUUID } from "node:crypto"
import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"
import {
  rpc,
  testResult,
  skipResult,
  summarize,
  STAGING_REF,
} from "./lib/entitlement-phase1-regression-helpers.mjs"
import { resolveStagingAppBaseUrl } from "./lib/staging-app-http.mjs"

loadStagingDotEnv()

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !anonKey || !serviceKey || !url.includes(STAGING_REF)) {
  console.error("Missing staging Supabase env")
  process.exit(2)
}

const runId = randomUUID().slice(0, 8)
const password = `BrkReg!${runId}Z9`
const results = []
const createdUserIds = []
const createdConnectionIds = []

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const service = admin

function record(r) {
  results.push(r)
  const icon = r.status === "pass" ? "PASS" : r.status === "fail" ? "FAIL" : "SKIP"
  console.log(`[${icon}] ${r.id}: ${r.category}${r.detail ? ` — ${r.detail}` : ""}`)
}

async function createAuthUser(label) {
  const email = `broker-regression+${runId}+${label}@staging.tradetraxs.invalid`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error || !data.user?.id) throw new Error(`createUser ${label}: ${error?.message}`)
  createdUserIds.push(data.user.id)
  return { id: data.user.id, email }
}

async function signIn(email) {
  const client = createClient(url, anonKey)
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || !data.session?.access_token) throw new Error(`signIn: ${error?.message}`)
  return { client, jwt: data.session.access_token, userId: data.user.id }
}

async function cleanup() {
  for (const id of createdConnectionIds) {
    await service.from("broker_integration_connections").delete().eq("id", id)
  }
  for (const id of createdUserIds) {
    await admin.auth.admin.deleteUser(id)
  }
}

try {
  const userA = await createAuthUser("owner")
  const userB = await createAuthUser("peer")
  const sessA = await signIn(userA.email)
  const sessB = await signIn(userB.email)

  await service.from("profiles").upsert([
    {
      id: userA.id,
      name: "Broker A",
      referral_code: `BRK${runId}A`.slice(0, 20),
    },
    {
      id: userB.id,
      name: "Broker B",
      referral_code: `BRK${runId}B`.slice(0, 20),
    },
  ])

  const { data: connRow, error: connErr } = await service
    .from("broker_integration_connections")
    .insert({
      user_id: userA.id,
      provider: "tradovate",
      status: "connected",
      provider_user_id: `syn-${runId}`,
      api_environment: "demo",
      credentials_ciphertext: "v1:fakeiv:fakecipher:faketag",
    })
    .select("id")
    .single()

  if (connErr || !connRow?.id) throw new Error(`connection insert: ${connErr?.message}`)
  createdConnectionIds.push(connRow.id)

  const { data: mapRow } = await service
    .from("broker_integration_accounts")
    .insert({
      user_id: userA.id,
      connection_id: connRow.id,
      provider: "tradovate",
      external_account_id: `ext-${runId}`,
      status: "linked",
      tradetraxs_account_id: null,
    })
    .select("id")
    .single()

  const mappingId = mapRow?.id
  if (!mappingId) throw new Error("mapping insert failed")

  await service.from("broker_integration_account_sync").upsert({
    broker_integration_account_id: mappingId,
    user_id: userA.id,
    connection_id: connRow.id,
    provider_sync_state: {
      manualImportHoldUntil: new Date(Date.now() + 600_000).toISOString(),
      manualImportPreviewLifecycleKeys: ["lifecycle:test"],
    },
    last_sync_status: "never",
  })

  const { data: connLeak, error: leakErr } = await sessB.client
    .from("broker_integration_connections")
    .select("id, credentials_ciphertext")
    .limit(5)

  const leakPass =
    Boolean(leakErr) || !connLeak?.length || connLeak.every((r) => !r.credentials_ciphertext)
  record(
    testResult(
      "broker.connections.client_select_isolated",
      "credential_isolation",
      "no peer credentials via client SELECT",
      leakErr?.message ?? JSON.stringify(connLeak ?? []),
      leakPass
    )
  )

  const { data: _peerMaps, error: peerMapErr } = await sessB.client
    .from("broker_integration_accounts")
    .select("id")
    .eq("id", mappingId)

  record(
    testResult(
      "broker.accounts.cross_user_mapping_hidden",
      "isolation",
      "peer cannot SELECT owner mapping row",
      peerMapErr?.message ?? String((_peerMaps ?? []).length),
      peerMapErr || (_peerMaps ?? []).length === 0
    )
  )

  const { data: peerSyncRows, error: peerSyncUpd } = await sessB.client
    .from("broker_integration_account_sync")
    .update({ provider_sync_state: { peerTamper: true } })
    .eq("broker_integration_account_id", mappingId)
    .select("broker_integration_account_id")

  const { data: ownerSyncAfter } = await service
    .from("broker_integration_account_sync")
    .select("provider_sync_state")
    .eq("broker_integration_account_id", mappingId)
    .maybeSingle()

  const peerCouldMutate =
    !peerSyncUpd &&
    Array.isArray(peerSyncRows) &&
    peerSyncRows.length > 0 &&
    ownerSyncAfter?.provider_sync_state?.peerTamper === true

  record(
    testResult(
      "broker.sync_state.cross_user_update_denied",
      "preview_cancel",
      "peer cannot mutate owner sync row",
      peerSyncUpd?.message ??
        `rows=${peerSyncRows?.length ?? 0} tamper=${Boolean(ownerSyncAfter?.provider_sync_state?.peerTamper)}`,
      !peerCouldMutate
    )
  )

  const statusRpc = await rpc(url, anonKey, sessA.jwt, "rpc_v1_broker_integration_status", {
    p_provider: "tradovate",
  })
  const safeStatus =
    statusRpc.status >= 200 &&
    statusRpc.status < 300 &&
    !String(statusRpc.raw).includes("credentials_ciphertext")
  record(
    testResult(
      "broker.rpc.integration_status_safe",
      "api_schema",
      "status RPC returns without credential fields",
      `${statusRpc.status} ${String(statusRpc.raw).slice(0, 120)}`,
      safeStatus
    )
  )

  const { data: importTargets } = await service.rpc("profile_is_pro_user", {
    p_user_id: userB.id,
  })
  record(
    skipResult(
      "broker.import.allowlist",
      "import_validation",
      "listLinkedBrokerImportTargets enforced in BFF; covered by unit tests + manual BFF when URL configured"
    )
  )
  void importTargets

  const appBase = await resolveStagingAppBaseUrl()
  if (appBase) {
    const peerCancel = await fetch(
      `${appBase}/api/integrations/tradovate/connections/${connRow.id}/accounts/${mappingId}/sync`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessB.jwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mode: "cancel_preview" }),
      }
    )
    record(
      testResult(
        "broker.bff.cancel_preview_http",
        "preview_cancel",
        "peer cancel_preview → 404 not owned",
        String(peerCancel.status),
        peerCancel.status === 404
      )
    )
    const ownerCancel = await fetch(
      `${appBase}/api/integrations/tradovate/connections/${connRow.id}/accounts/${mappingId}/sync`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessA.jwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mode: "cancel_preview" }),
      }
    )
    record(
      testResult(
        "broker.bff.cancel_preview_owner_http",
        "preview_cancel",
        "owner cancel_preview allowed",
        String(ownerCancel.status),
        ownerCancel.status === 200
      )
    )
  } else {
    record(
      skipResult(
        "broker.bff.cancel_preview_http",
        "preview_cancel",
        "Set TRADETRAXS_STAGING_APP_LOCAL_URL or TRADETRAXS_STAGING_APP_URL"
      )
    )
  }

  record(
    skipResult(
      "broker.rate_limit.mocked_burst",
      "rate_limit",
      "consumeDurableUserRateLimit covered by lib/server/durableUserRateLimit pattern; mock burst in CI optional"
    )
  )

  record(
    skipResult(
      "broker.disconnect.credential_clear",
      "lifecycle",
      "disconnectBrokerIntegrationById unit/integration via service role cleanup in teardown"
    )
  )
} catch (err) {
  record(testResult("harness.fatal", "meta", "no throw", err.message, false))
} finally {
  await cleanup().catch((e) => console.error("cleanup:", e.message))
}

const counts = summarize(results)
const outPath = resolve(stagingRootPath(), `artifacts/broker-phase3-regression-${runId}.json`)
writeFileSync(
  outPath,
  JSON.stringify(
    {
      run_id: runId,
      captured_at: new Date().toISOString(),
      project_ref: STAGING_REF,
      counts,
      results,
    },
    null,
    2
  )
)

console.log("\nSummary:", counts)
console.log("Report:", outPath)
process.exit(counts.fail > 0 ? 1 : 0)