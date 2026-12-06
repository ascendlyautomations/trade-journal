#!/usr/bin/env node
/**
 * P2-005 staging: owner comparison RPC + journal anchors.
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
const manifest = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})

const tradeId = manifest.expected_financial.mf1_01_trade_id
const t0 = performance.now()
const { data, error } = await client.rpc("rpc_v1_trade_detail_owner_comparison", {
  p_trade_id: tradeId,
})
const ms = Math.round(performance.now() - t0)

let cohortCount = null
if (data?.data?.cohorts?.all) {
  cohortCount = data.data.cohorts.all.trade_count
} else if (data?.data?.cohort) {
  cohortCount = data.data.cohort.trade_count
}

const report = {
  staging_ref: stagingRef,
  owner_comparison: {
    ok: !error,
    error: error?.message ?? null,
    ms,
    bytes: data ? JSON.stringify(data).length : 0,
    mf1_01_trade_id: tradeId,
    cohort_trade_count: cohortCount,
  },
  ok: stagingRef === "vasclfbyzwlhngbiwiaq" && !error && data?.meta?.contract_version,
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)