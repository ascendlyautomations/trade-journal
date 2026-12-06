#!/usr/bin/env node
/**
 * P2-003 staging: trades_list_bootstrap_v2 pagination + MF-001 trade IDs.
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

const ids = new Set()
let cursor = null
let pages = 0
let totalBytes = 0
let totalMs = 0
let mfTrade = null

while (pages < 10) {
  const t0 = performance.now()
  const { data, error } = await client.rpc("rpc_v1_trades_list_bootstrap_v2", {
    p_limit: 40,
    p_cursor: cursor,
    p_sort: "newest",
    p_result: "any",
    p_direction: "any",
    p_visibility: "any",
    p_account_mode: "all",
    p_session: "all",
  })
  const ms = Math.round(performance.now() - t0)
  totalMs += ms
  if (error) {
    console.log(JSON.stringify({ ok: false, error: error.message, pages }, null, 2))
    process.exit(1)
  }
  const bytes = JSON.stringify(data).length
  totalBytes += bytes
  const trades = data?.data?.trades ?? []
  for (const row of trades) {
    ids.add(row.id)
    if (row.id === manifest.expected_financial.mf1_01_trade_id) {
      const pnl =
        typeof row.pnl === "number" ? row.pnl : row.pnl?.value != null ? Number(row.pnl.value) : null
      mfTrade = { id: row.id, pnl }
    }
  }
  pages += 1
  if (!data?.data?.page_meta?.has_more) break
  cursor = data.data.next_cursor
  if (!cursor) break
}

const v1Overload = await client.rpc("rpc_v1_trades_list_bootstrap", {})
const overloadFails = Boolean(v1Overload.error)

const mig15 = execSync(
  `psql "${process.env.TRADETRAXS_STAGING_DATABASE_URL}" -X -t -A -c "SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='rpc_v1_trades_list_bootstrap_v2';"`,
  { encoding: "utf8" }
).trim()

const report = {
  staging_ref: stagingRef,
  pagination: {
    pages,
    unique_ids: ids.size,
    expected_trades: manifest.expected_financial.trade_count,
    total_rpc_ms: totalMs,
    total_bytes: totalBytes,
  },
  mf001: {
    mf1_01_expected_pnl: manifest.expected_financial.mf1_01_pnl,
    mf1_01_rpc: mfTrade,
  },
  rpc_v1_trades_list_bootstrap_overload_ambiguous: overloadFails,
  forward_migration_15: { v2_present: mig15 === "1" },
  ok:
    ids.size === manifest.expected_financial.trade_count &&
    mfTrade?.pnl === manifest.expected_financial.mf1_01_pnl &&
    stagingRef === "vasclfbyzwlhngbiwiaq",
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)