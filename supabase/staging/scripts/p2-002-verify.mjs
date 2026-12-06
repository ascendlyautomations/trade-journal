#!/usr/bin/env node
/**
 * P2-002 staging read-only: Analytics V3 + Calendar V2 RPCs, MF-001 anchors (WP-000E primary).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { execSync } from "node:child_process"
import { createClient } from "@supabase/supabase-js"
import {
  assertStagingSupabaseUrl,
  loadStagingDotEnv,
  stagingRootPath,
} from "./lib/load-staging-env.mjs"

loadStagingDotEnv()
const stagingRef = assertStagingSupabaseUrl()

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
    bytes: data ? JSON.stringify(data).length : 0,
    data,
  }
}

const dashboard = await rpcMs("rpc_v1_analytics_dashboard_bootstrap_v3")
const calendar = await rpcMs("rpc_v1_analytics_daily_range_bootstrap", {
  p_start: "2025-01-01",
  p_end: "2025-01-31",
})
const revision = await rpcMs("rpc_v1_analytics_revision")

let mfAnchors = { trade_count: null, net_pnl: null, d30_net_pnl: null }
if (dashboard.ok && dashboard.data?.data) {
  const presets =
    dashboard.data.data.presets ??
    dashboard.data.data.scopes?.find((s) => !s.account_id)?.presets
  const all = presets?.all?.metrics ?? presets?.all?.metrics
  const d30 = presets?.d30?.metrics
  if (all) {
    mfAnchors.trade_count = all.trade_count
    const np = all.net_pnl
    mfAnchors.net_pnl =
      typeof np === "number" ? np : np?.value != null ? Number(np.value) : null
  }
  if (d30?.net_pnl != null) {
    const np = d30.net_pnl
    mfAnchors.d30_net_pnl =
      typeof np === "number" ? np : np?.value != null ? Number(np.value) : null
  }
}

const mig17 = execSync(
  `psql "${process.env.TRADETRAXS_STAGING_DATABASE_URL}" -X -t -A -c "SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='analytics_dashboard_metrics_multi_preset_bundles';"`,
  { encoding: "utf8" }
).trim()

const report = {
  staging_ref: stagingRef,
  rpc: {
    dashboard_bootstrap_v3: {
      ok: dashboard.ok,
      ms: dashboard.ms,
      bytes: dashboard.bytes,
      error: dashboard.error,
    },
    daily_range_bootstrap: {
      ok: calendar.ok,
      ms: calendar.ms,
      bytes: calendar.bytes,
      error: calendar.error,
    },
    analytics_revision: {
      ok: revision.ok,
      ms: revision.ms,
      bytes: revision.bytes,
    },
  },
  mf001: {
    manifest_expected_trades: manifest?.expected_financial?.trade_count ?? 87,
    manifest_expected_pnl: manifest?.expected_financial?.total_pnl ?? 6769.73,
    rpc_all_preset_trade_count: mfAnchors.trade_count,
    rpc_all_preset_net_pnl: mfAnchors.net_pnl,
    note: "Compare under all-accounts / all preset scope; fixture trades dated 2025.",
  },
  forward_migrations: {
    entries_17_18: {
      analytics_dashboard_metrics_multi_preset_bundles_present: mig17 === "1",
      approval_required_before_apply: mig17 !== "1",
    },
  },
  ok:
    dashboard.ok &&
    calendar.ok &&
    revision.ok &&
    stagingRef === "vasclfbyzwlhngbiwiaq",
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)