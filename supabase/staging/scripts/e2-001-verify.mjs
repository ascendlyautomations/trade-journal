#!/usr/bin/env node
/**
 * E2-001 staging — prop firm bootstrap + WP-000E financial anchors (read-only).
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
    code: error?.code ?? null,
    ms: Math.round(performance.now() - t0),
    bytes: data ? JSON.stringify(data).length : 0,
    data,
  }
}

const dashboard = await rpcMs("rpc_v1_analytics_dashboard_bootstrap_v3")
const propFirm = await rpcMs("rpc_v1_prop_firm_bootstrap")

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

let propAccountCount = 0
let propTradeCount = 0
let propTradePnlSum = 0
let payoutCycleCount = 0
if (propFirm.ok) {
  const data = propFirm.data?.data ?? propFirm.data
  const accounts = data?.accounts ?? []
  const trades = data?.trades ?? []
  const cycles = data?.payout_cycles ?? []
  propAccountCount = accounts.length
  propTradeCount = trades.length
  payoutCycleCount = cycles.length
  for (const row of trades) {
    propTradePnlSum += Number(row.pnl) || 0
  }
  propTradePnlSum = Math.round(propTradePnlSum * 100) / 100
}

const expenses = await client
  .from("prop_firm_expenses")
  .select("id", { count: "exact", head: true })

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
  const t0 = performance.now()
  const { data, error } = await guestClient.rpc("rpc_v1_prop_firm_bootstrap")
  const guestAccounts = data?.data?.accounts?.length ?? 0
  return {
    guestPropAccounts: guestAccounts,
    guestRpcOk: !error,
    guestRpcError: error?.message ?? null,
    guestMs: Math.round(performance.now() - t0),
  }
})()

const result = {
  staging_ref: "vasclfbyzwlhngbiwiaq",
  anchors: manifest.expected_financial,
  dashboard_all_net_pnl: allPresetNet,
  prop_firm_bootstrap: {
    ok: propFirm.ok,
    error: propFirm.error,
    ms: propFirm.ms,
    bytes: propFirm.bytes,
    account_count: propAccountCount,
    trade_count: propTradeCount,
    trade_pnl_sum: propTradePnlSum,
    payout_cycle_count: payoutCycleCount,
  },
  expense_rows_manifest: manifest.counts.prop_firm_expenses,
  expense_rows_db: expenses.count ?? null,
  unauthorized_guest_probe: unauthorized,
  ok:
    dashboard.ok &&
    propFirm.ok &&
    allPresetNet != null &&
    Math.abs(allPresetNet - manifest.expected_financial.total_pnl) < 0.02 &&
    propAccountCount >= 1,
}

console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)