#!/usr/bin/env node
/**
 * E2-003 staging — vault, trading rules, journal isolation (read-only).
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

const vaultItems = await client
  .from("vault_items")
  .select("id, content_type, content_id", { count: "exact" })
  .order("created_at", { ascending: false })
  .limit(10)

const tradingPrefs = await client
  .from("trading_preferences")
  .select("user_id, apply_rules_to_past_trades, personal_compliance_target_percent")
  .maybeSingle()

const ownerRows = await rpcMs("rpc_v1_trades_owner_rows")
let backtestCount = 0
let liveCount = 0
if (ownerRows.ok) {
  const payload = ownerRows.data?.data ?? ownerRows.data
  const rows = Array.isArray(payload)
    ? payload
    : payload?.trades ?? payload?.rows ?? []
  for (const row of rows) {
    const mode = String(row.mode ?? row.trade_mode ?? "").toLowerCase()
    const accountType = String(row.account_type ?? "").toLowerCase()
    const isBacktest = mode === "backtest" || accountType === "backtest"
    if (isBacktest) backtestCount += 1
    else liveCount += 1
  }
}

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
  const { data, count } = await guestClient
    .from("vault_items")
    .select("id", { count: "exact", head: true })
  const primaryVault = await guestClient
    .from("vault_items")
    .select("id")
    .limit(1)
  return {
    guest_vault_count: count ?? data?.length ?? 0,
    guest_can_list_any: (primaryVault.data?.length ?? 0) > 0,
  }
})()

const result = {
  staging_ref: "vasclfbyzwlhngbiwiaq",
  anchors: manifest.expected_financial,
  dashboard_all_net_pnl: allPresetNet,
  vault_items: {
    count: vaultItems.count ?? null,
    error: vaultItems.error?.message ?? null,
    sample_types: (vaultItems.data ?? []).map((r) => r.content_type),
  },
  trading_preferences: {
    ok: !tradingPrefs.error,
    error: tradingPrefs.error?.message ?? null,
    has_row: tradingPrefs.data != null,
    apply_rules_to_past_trades: tradingPrefs.data?.apply_rules_to_past_trades ?? null,
  },
  owner_trade_rows: {
    ok: ownerRows.ok,
    error: ownerRows.error,
    ms: ownerRows.ms,
    live_like_count: liveCount,
    backtest_count: backtestCount,
  },
  unauthorized_guest_probe: unauthorized,
  ok:
    dashboard.ok &&
    allPresetNet != null &&
    Math.abs(allPresetNet - manifest.expected_financial.total_pnl) < 0.02 &&
    !vaultItems.error &&
    (vaultItems.count ?? 0) >= 1 &&
    ownerRows.ok &&
    liveCount + backtestCount >= manifest.expected_financial.trade_count - 2,
}

console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)