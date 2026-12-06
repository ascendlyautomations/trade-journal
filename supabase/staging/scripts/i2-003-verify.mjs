#!/usr/bin/env node
/**
 * I2-003 post-apply verification plan (read-only probes).
 * Run only after PO-approved SQL is applied to staging.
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
process.env.TRADETRAXS_ENV = "staging"

const BLOCKED_REF = "fobudrkniacatvilbofw"
const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL ?? ""
if (dbUrl.includes(BLOCKED_REF)) {
  console.error("Production database URL blocked")
  process.exit(1)
}

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const privateTrader = cred.accounts.find((a) => a.role === "private_trader")

async function rpc(client, name, args) {
  const { data, error } = await client.rpc(name, args ?? {})
  return { ok: !error, error: error?.message ?? null, bytes: data ? JSON.stringify(data).length : 0 }
}

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})

const manifest = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)

const probes = {
  profile_bootstrap: await rpc(client, "rpc_v1_profile_bootstrap", {
    p_identifier: manifest.owners.primary_data,
    p_initial_tab: "trades",
    p_limit: 8,
    p_cursor: null,
  }),
  profile_tab_trades_v2: await rpc(client, "rpc_v1_profile_tab_trades_v2", {
    p_profile_id: manifest.owners.primary_data,
    p_limit: 8,
    p_cursor: null,
  }),
  prop_firm_bootstrap: await rpc(client, "rpc_v1_prop_firm_bootstrap"),
}

const pubSql = `SELECT EXISTS (
  SELECT 1 FROM pg_publication_tables
  WHERE pubname = 'supabase_realtime'
    AND schemaname = 'public'
    AND tablename = 'conversation_member_preferences'
) AS on_pub;`

let prefsOnRealtime = null
try {
  const out = execSync(`psql "${dbUrl}" -X -t -A -v ON_ERROR_STOP=1 -c "${pubSql}"`, {
    encoding: "utf8",
  }).trim()
  prefsOnRealtime = out === "t"
} catch {
  prefsOnRealtime = null
}

const tradesPublicReadGrant = execSync(
  `psql "${dbUrl}" -X -t -A -v ON_ERROR_STOP=1 -c "SELECT has_table_privilege('authenticated','public.trades_public_read','SELECT');"`,
  { encoding: "utf8" }
).trim()

const roomFnDef = execSync(
  `psql "${dbUrl}" -X -t -A -v ON_ERROR_STOP=1 -c "SELECT strpos(pg_get_functiondef('public.rpc_v1_room_bootstrap_message_row(uuid)'::regprocedure), 'can_read_trade_room_messages') > 0;"`,
  { encoding: "utf8" }
).trim()

await client.auth.signOut()
await client.auth.signInWithPassword({
  email: privateTrader.email,
  password: privateTrader.password,
})
const crossView = await rpc(client, "rpc_v1_profile_bootstrap", {
  p_identifier: manifest.owners.primary_data,
  p_initial_tab: "trades",
  p_limit: 8,
  p_cursor: null,
})

const report = {
  staging_ref: stagingRef,
  isolation: { production_ref_blocked: !dbUrl.includes(BLOCKED_REF) },
  grants: {
    trades_public_read_select_authenticated: tradesPublicReadGrant === "t",
    room_message_row_has_read_predicate: roomFnDef === "t",
  },
  publication: { conversation_member_preferences_on_realtime: prefsOnRealtime },
  rpc_probes_primary_pro: probes,
  rpc_probe_private_trader_views_primary: crossView,
  fixture_dependent: {
    room_message_idor_matrix: "I2-004 — verify:c2-room-message-row with private-room anchor",
    dm_cross_device_unread: "I2-004 / manual dual-session after P2-RT-001",
  },
  ok:
    stagingRef === "vasclfbyzwlhngbiwiaq" &&
    tradesPublicReadGrant === "t" &&
    roomFnDef === "t" &&
    probes.profile_bootstrap.ok &&
    probes.prop_firm_bootstrap.ok &&
    prefsOnRealtime === true,
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)