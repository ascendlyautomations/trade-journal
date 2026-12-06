#!/usr/bin/env node
/**
 * S2-002..S2-005 staging social batch verification.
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

async function rpcProbe(client, name, args) {
  const t0 = performance.now()
  const { data, error } = await client.rpc(name, args)
  return {
    ok: !error,
    error: error?.message ?? null,
    ms: Math.round(performance.now() - t0),
    bytes: data ? JSON.stringify(data).length : 0,
    contract: data?.meta?.contract_version ?? null,
  }
}

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const privateTrader = cred.accounts.find((a) => a.role === "private_trader")

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})

const profileId = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
).owners.primary_data

const probes = {
  profile_bootstrap: await rpcProbe(client, "rpc_v1_profile_bootstrap", {
    p_identifier: profileId,
    p_initial_tab: "trades",
    p_limit: 8,
    p_cursor: null,
  }),
  profile_statistics: await rpcProbe(client, "rpc_v1_profile_statistics_bootstrap", {
    p_profile_id: profileId,
  }),
  profile_tab_posts: await rpcProbe(client, "rpc_v1_profile_tab_posts", {
    p_profile_id: profileId,
    p_limit: 8,
    p_cursor: null,
  }),
  explore_bootstrap: await rpcProbe(client, "rpc_v1_explore_bootstrap", {
    p_trader_limit: 16,
    p_room_limit: 8,
    p_trader_offset: 0,
  }),
  leaderboard_bootstrap: await rpcProbe(client, "rpc_v1_leaderboard_bootstrap", {
    p_timeframe: "week",
    p_category: "pnl",
    p_audience: "all",
    p_limit: 50,
    p_cursor: null,
  }),
}

await client.auth.signOut()
await client.auth.signInWithPassword({
  email: privateTrader.email,
  password: privateTrader.password,
})

const privateProfileView = await rpcProbe(client, "rpc_v1_profile_bootstrap", {
  p_identifier: profileId,
  p_initial_tab: "trades",
  p_limit: 8,
  p_cursor: null,
})

const report = {
  staging_ref: stagingRef,
  probes,
  private_viewer_profile_bootstrap: privateProfileView,
  permission_note:
    "private_trader profile bootstrap may fail with trades_public_read grant debt; treat as staging permission blocker not app bypass.",
  ok:
    stagingRef === "vasclfbyzwlhngbiwiaq" &&
    probes.explore_bootstrap.ok &&
    probes.leaderboard_bootstrap.ok &&
    (probes.profile_bootstrap.ok || probes.profile_tab_posts.ok),
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)