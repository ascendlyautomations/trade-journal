#!/usr/bin/env node
/**
 * S2-004 staging: explore + leaderboard + trade room search RPC probes.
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

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})

const exploreBootstrap = await rpcProbe(client, "rpc_v1_explore_bootstrap", {
  p_trader_limit: 16,
  p_room_limit: 8,
  p_trader_offset: 0,
})

const exploreBootstrapPage2 = await rpcProbe(client, "rpc_v1_explore_bootstrap", {
  p_trader_limit: 16,
  p_room_limit: 8,
  p_trader_offset: 16,
})

const leaderboardBootstrap = await rpcProbe(client, "rpc_v1_leaderboard_bootstrap", {
  p_timeframe: "month",
  p_category: "pnl",
  p_audience: "all",
  p_limit: 50,
  p_cursor: null,
})

const searchTradeRooms = await rpcProbe(client, "rpc_v1_search_trade_rooms", {
  p_query: "trade",
  p_limit: 8,
})

const tradeRoomDiscovery = await rpcProbe(client, "rpc_v1_trade_room_discovery", {
  p_mode: "suggested",
  p_scope: "all",
  p_limit: 8,
})

const report = {
  staging_ref: stagingRef,
  explore_bootstrap: exploreBootstrap,
  explore_bootstrap_page_2: exploreBootstrapPage2,
  leaderboard_bootstrap: leaderboardBootstrap,
  search_trade_rooms: searchTradeRooms,
  trade_room_discovery: tradeRoomDiscovery,
  ok:
    stagingRef === "vasclfbyzwlhngbiwiaq" &&
    exploreBootstrap.ok &&
    leaderboardBootstrap.ok,
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)