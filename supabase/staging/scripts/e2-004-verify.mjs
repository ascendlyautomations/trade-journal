#!/usr/bin/env node
/**
 * E2-004 staging — broker metadata, accounts, copy-trading, financial anchors (read-only).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import {
  assertStagingSupabaseUrl,
  loadStagingDotEnv,
  stagingRootPath,
} from "./lib/load-staging-env.mjs"

loadStagingDotEnv()
assertStagingSupabaseUrl()

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const manifest = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})

async function rpcMs(name, args) {
  const t0 = performance.now()
  const { data, error } = await client.rpc(name, args ?? {})
  return {
    ok: !error,
    error: error?.message ?? null,
    ms: Math.round(performance.now() - t0),
    data,
  }
}

const dashboard = await rpcMs("rpc_v1_analytics_dashboard_bootstrap_v3")

function flex(v) {
  if (v == null) return null
  if (typeof v === "number") return v
  return v?.value != null ? Number(v.value) : null
}

let allPresetNet = null
if (dashboard.ok) {
  const presets =
    dashboard.data?.data?.presets ??
    dashboard.data?.data?.scopes?.find((s) => !s.account_id)?.presets
  allPresetNet = flex(presets?.all?.metrics?.net_pnl)
}

const accounts = await client
  .from("accounts")
  .select("id, name", { count: "exact" })
  .order("created_at", { ascending: true })

const copyGroups = await client
  .from("copy_trading_groups")
  .select("id, name", { count: "exact" })

const copyMembers = await client.from("copy_trading_group_accounts").select("group_id, account_id", {
  count: "exact",
})

const brokerConnections = await client
  .from("broker_integration_connections")
  .select("id, provider, user_id", { count: "exact" })

const brokerAutoSync = await client
  .from("broker_integration_account_sync")
  .select("auto_sync_enabled", { count: "exact" })

const mfTrade = await client
  .from("trades")
  .select("id, pnl")
  .eq("id", manifest.expected_financial.mf1_01_trade_id)
  .maybeSingle()

const unauthorized = await (async () => {
  const guest = cred.accounts.find((a) => a.role === "showcase_guest")
  if (!guest) return { skipped: true }
  const guestClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  await guestClient.auth.signInWithPassword({
    email: guest.email,
    password: guest.password,
  })
  const { count, error } = await guestClient
    .from("broker_integration_connections")
    .select("id", { count: "exact", head: true })
    .eq("user_id", manifest.owners.primary_data)
  const leakProbe = await guestClient
    .from("accounts")
    .select("id")
    .eq("user_id", manifest.owners.primary_data)
    .limit(1)
  return {
    guest_broker_connection_count: count ?? 0,
    guest_broker_error: error?.message ?? null,
    guest_lists_primary_account: (leakProbe.data?.length ?? 0) > 0,
  }
})()

const autoSyncEnabled =
  brokerAutoSync.data?.some((r) => r.auto_sync_enabled === true) ?? false

const result = {
  staging_ref: "vasclfbyzwlhngbiwiaq",
  production_blocked_ref: "fobudrkniacatvilbofw",
  anchors: manifest.expected_financial,
  dashboard_all_net_pnl: allPresetNet,
  mf1_01_trade: {
    ok: Boolean(mfTrade.data),
    pnl: mfTrade.data?.pnl != null ? Number(mfTrade.data.pnl) : null,
    error: mfTrade.error?.message ?? null,
  },
  accounts: {
    count: accounts.count ?? null,
    error: accounts.error?.message ?? null,
    expected: manifest.counts.accounts,
  },
  copy_trading: {
    groups: copyGroups.count ?? null,
    members: copyMembers.count ?? null,
    errors: [copyGroups.error?.message, copyMembers.error?.message].filter(Boolean),
  },
  broker_integrations: {
    connection_count: brokerConnections.count ?? 0,
    connection_error: brokerConnections.error?.message ?? null,
    auto_sync_any_enabled: autoSyncEnabled,
    note: "WP-000E does not seed live broker OAuth connections",
  },
  unauthorized_guest_probe: unauthorized,
  ok:
    dashboard.ok &&
    allPresetNet != null &&
    Math.abs(allPresetNet - manifest.expected_financial.total_pnl) < 0.02 &&
    accounts.count === manifest.counts.accounts &&
    mfTrade.data != null &&
    Math.abs(Number(mfTrade.data.pnl) - manifest.expected_financial.mf1_01_pnl) < 0.02 &&
    !autoSyncEnabled &&
    unauthorized.guest_lists_primary_account !== true &&
    (unauthorized.guest_broker_connection_count ?? 0) === 0,
}

console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)