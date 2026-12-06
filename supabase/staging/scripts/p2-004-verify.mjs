#!/usr/bin/env node
/**
 * P2-004 staging: journal architecture — scoped daily range + dashboard copy/custom anchors.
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
const yearRange = await rpcMs("rpc_v1_analytics_daily_range_bootstrap", {
  p_start: "2025-01-01",
  p_end: "2025-12-31",
})
const customRange = await rpcMs("rpc_v1_analytics_daily_range_bootstrap", {
  p_start: "2024-06-01",
  p_end: "2026-12-31",
})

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

let yearSummaryNet = null
let yearDayCount = 0
if (yearRange.ok) {
  yearDayCount = yearRange.data?.days?.length ?? 0
  yearSummaryNet = flex(yearRange.data?.summary?.net_pnl)
}

let customSummaryNet = null
if (customRange.ok) {
  customSummaryNet = flex(customRange.data?.summary?.net_pnl)
}

const report = {
  staging_ref: stagingRef,
  dashboard_v3_all_net_pnl: allPresetNet,
  expected_total_pnl: manifest.expected_financial.total_pnl,
  year_daily_range: {
    days: yearDayCount,
    summary_net_pnl: yearSummaryNet,
    rpc_ms: yearRange.ms,
    bytes: yearRange.bytes,
  },
  custom_wide_range: {
    summary_net_pnl: customSummaryNet,
    rpc_ms: customRange.ms,
  },
  ok:
    stagingRef === "vasclfbyzwlhngbiwiaq" &&
    dashboard.ok &&
    allPresetNet === manifest.expected_financial.total_pnl &&
    customRange.ok &&
    yearRange.ok,
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)