#!/usr/bin/env node
/**
 * I2-006 — reproducible staging performance + legacy vs Backend V2 RPC comparison.
 * Sanitized JSON only (no tokens). Not a substitute for production-mode browser HAR.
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

const REPS = Math.max(3, Math.min(15, Number(process.env.I2_006_REPS) || 5))
const repoRoot = resolve(stagingRootPath(), "../..")

function gitCommit() {
  try {
    return execSync("git rev-parse HEAD", { cwd: repoRoot, encoding: "utf8" }).trim()
  } catch {
    return "unknown"
  }
}

function median(nums) {
  const s = [...nums].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}

function summarizeMs(samples) {
  return {
    n: samples.length,
    median_ms: median(samples),
    min_ms: Math.min(...samples),
    max_ms: Math.max(...samples),
  }
}

async function timeRpc(client, name, args) {
  const t0 = performance.now()
  const { data, error } = await client.rpc(name, args ?? {})
  const ms = Math.round(performance.now() - t0)
  return {
    ok: !error,
    error: error?.message ?? null,
    ms,
    bytes: data != null ? JSON.stringify(data).length : 0,
    data,
  }
}

async function repeatRpc(client, name, args, reps = REPS) {
  const ms = []
  const bytes = []
  let last = null
  for (let i = 0; i < reps; i += 1) {
    const r = await timeRpc(client, name, args)
    if (!r.ok) return { ok: false, error: r.error, reps: i }
    ms.push(r.ms)
    bytes.push(r.bytes)
    last = r
  }
  return {
    ok: true,
    ...summarizeMs(ms),
    bytes_median: median(bytes),
    bytes_range: [Math.min(...bytes), Math.max(...bytes)],
    sample_bytes: last?.bytes ?? 0,
  }
}

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const wp000e = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const secondary = cred.accounts.find((a) => a.role === "secondary_pro")

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
const { data: signInData, error: signInError } = await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})
if (signInError || !signInData.user?.id) {
  console.log(JSON.stringify({ ok: false, error: signInError?.message ?? "sign_in" }, null, 2))
  process.exit(1)
}
const viewerId = signInData.user.id

const tradesListArgs = {
  p_limit: 40,
  p_cursor: null,
  p_sort: "newest",
  p_result: "any",
  p_direction: "any",
  p_visibility: "any",
  p_account_mode: "all",
  p_session: "all",
}

const calendarArgs = {
  p_year: 2025,
  p_month: 10,
}

const dailyRangeArgs = {
  p_start: "2025-10-01",
  p_end: "2025-10-31",
  p_mode: "all",
}

const rpcBench = {
  session_bootstrap: await repeatRpc(client, "rpc_v1_session_bootstrap"),
  analytics_dashboard_v3: await repeatRpc(client, "rpc_v1_analytics_dashboard_bootstrap_v3"),
  trades_list_v2_page1: await repeatRpc(client, "rpc_v1_trades_list_bootstrap_v2", tradesListArgs),
  calendar_bootstrap: await repeatRpc(client, "rpc_v1_calendar_bootstrap", calendarArgs),
  analytics_daily_range: await repeatRpc(client, "rpc_v1_analytics_daily_range_bootstrap", dailyRangeArgs),
  messaging_v2: await repeatRpc(client, "rpc_v2_messaging_bootstrap", {
    p_limit: 40,
    p_cursor: null,
    p_mark_message_notifications_read: false,
  }),
  feed_v1: await repeatRpc(client, "rpc_v1_feed_bootstrap", {
    p_scope: "following",
    p_content_filter: "all",
    p_limit: 20,
    p_cursor: null,
  }),
  prop_firm: await repeatRpc(client, "rpc_v1_prop_firm_bootstrap"),
  trade_rooms_home: await repeatRpc(client, "rpc_v1_trade_rooms_home_bootstrap"),
  activity: await repeatRpc(client, "rpc_v1_activity_bootstrap", { p_limit: 30, p_cursor: null }),
  profile_bootstrap: await repeatRpc(client, "rpc_v1_profile_bootstrap", {
    p_identifier: viewerId,
    p_limit: 20,
  }),
}

const legacyAnalyticsRows = await repeatRpc(client, "rpc_v1_trades_owner_rows", {
  p_trade_ids: null,
  p_limit: null,
})

const legacyProfile = await (async () => {
  const ms = []
  const bytes = []
  for (let i = 0; i < REPS; i += 1) {
    const t0 = performance.now()
    const { data, error } = await client
      .from("profiles")
      .select(
        "id,username,display_name,avatar_url,is_pro,subscription_status,onboarding_completed,active_trading_account_id"
      )
      .eq("id", viewerId)
      .single()
    const elapsed = Math.round(performance.now() - t0)
    if (error) return { ok: false, error: error.message }
    ms.push(elapsed)
    bytes.push(JSON.stringify(data).length)
  }
  return { ok: true, ...summarizeMs(ms), bytes_median: median(bytes) }
})()

const dashboardOne = await timeRpc(client, "rpc_v1_analytics_dashboard_bootstrap_v3")
function flex(v) {
  if (v == null) return null
  if (typeof v === "number") return v
  return v?.value != null ? Number(v.value) : null
}
let allPresetNet = null
let winRate = null
let tradeCountMetric = null
if (dashboardOne.ok) {
  const presets =
    dashboardOne.data?.data?.presets ??
    dashboardOne.data?.data?.scopes?.find((s) => !s.account_id)?.presets
  allPresetNet = flex(presets?.all?.metrics?.net_pnl)
  winRate = flex(presets?.all?.metrics?.win_rate)
  tradeCountMetric = flex(presets?.all?.metrics?.trade_count)
}

const mfId = wp000e.expected_financial.mf1_01_trade_id
const mfRead = await timeRpc(client, "rpc_v1_trade_owner_read", { p_trade_id: mfId })
let mfPnl = null
if (mfRead.ok && mfRead.data) {
  const row = mfRead.data
  mfPnl =
    typeof row.pnl === "number"
      ? row.pnl
      : row.pnl?.value != null
        ? Number(row.pnl.value)
        : Number(row.pnl) || null
}

// Secondary journal fixture (wp000f)
let secondaryJournal = { ok: false, skipped: !secondary }
if (secondary) {
  const secClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  await secClient.auth.signInWithPassword({
    email: secondary.email,
    password: secondary.password,
  })
  const dash = await timeRpc(secClient, "rpc_v1_analytics_dashboard_bootstrap_v3")
  if (dash.ok) {
    const presets =
      dash.data?.data?.presets ??
      dash.data?.data?.scopes?.find((s) => !s.account_id)?.presets
    secondaryJournal = {
      ok: true,
      net_pnl: flex(presets?.all?.metrics?.net_pnl),
      trade_count: flex(presets?.all?.metrics?.trade_count),
      rpc_ms: dash.ms,
      bytes: dash.bytes,
    }
  }
}

const legacyStartup = {
  profile_rest: legacyProfile,
  trades_owner_rows: legacyAnalyticsRows,
  combined_request_count: 2,
  combined_bytes_median:
    (legacyProfile.bytes_median ?? 0) + (legacyAnalyticsRows.bytes_median ?? 0),
  combined_median_ms:
    (legacyProfile.median_ms ?? 0) + (legacyAnalyticsRows.median_ms ?? 0),
}

const v2Startup = {
  session_bootstrap: rpcBench.session_bootstrap,
  analytics_dashboard_v3: rpcBench.analytics_dashboard_v3,
  combined_request_count: 2,
  combined_bytes_median:
    (rpcBench.session_bootstrap.bytes_median ?? 0) +
    (rpcBench.analytics_dashboard_v3.bytes_median ?? 0),
  combined_median_ms:
    (rpcBench.session_bootstrap.median_ms ?? 0) +
    (rpcBench.analytics_dashboard_v3.median_ms ?? 0),
}

const tradesV2FirstPage = rpcBench.trades_list_v2_page1

const comparison = {
  legacy_vs_v2_dashboard_path: {
    legacy: legacyStartup,
    backend_v2: v2Startup,
    byte_reduction:
      legacyStartup.combined_bytes_median > 0
        ? legacyStartup.combined_bytes_median - v2Startup.combined_bytes_median
        : null,
    note:
      "RPC-layer comparison only; browser page load includes JS, charts, and additional routes.",
  },
  legacy_full_journal_vs_trades_list_page1: {
    trades_owner_rows_bytes: legacyAnalyticsRows.bytes_median,
    trades_list_v2_page1_bytes: tradesV2FirstPage.bytes_median,
    trades_owner_rows_ms: legacyAnalyticsRows.median_ms,
    trades_list_v2_page1_ms: tradesV2FirstPage.median_ms,
  },
}

const financial = {
  anchors: wp000e.expected_financial,
  dashboard_v3_all_net_pnl: allPresetNet,
  dashboard_v3_trade_count: tradeCountMetric,
  dashboard_v3_win_rate: winRate,
  mf1_01_pnl: mfPnl,
  secondary_journal: secondaryJournal,
  ok:
    allPresetNet != null &&
    Math.abs(allPresetNet - wp000e.expected_financial.total_pnl) < 0.02 &&
    tradeCountMetric != null &&
    Math.abs(tradeCountMetric - wp000e.expected_financial.trade_count) < 0.5 &&
    mfPnl != null &&
    Math.abs(mfPnl - wp000e.expected_financial.mf1_01_pnl) < 0.02,
}

const report = {
  package: "I2-006",
  staging_ref: stagingRef,
  commit: gitCommit(),
  measurement_timestamp_utc: new Date().toISOString(),
  methodology: {
    transport: "Supabase JS authenticated RPC (Node 22 performance.now)",
    repetitions: REPS,
    cache_state: "warm client session; cold RPC per repetition on shared connection",
    network: "developer machine to staging Supabase (not throttled)",
    fixture_identity: "wp000e primary_pro",
    feature_flags: "not applicable at RPC layer",
    viewport: "n/a",
    browser: "n/a — browser matrix deferred",
  },
  rpc_benchmarks: rpcBench,
  legacy_vs_backend_v2: comparison,
  financial_parity: financial,
  ok: financial.ok && Object.values(rpcBench).every((r) => r.ok),
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)