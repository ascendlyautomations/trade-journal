#!/usr/bin/env node
/**
 * S2-001 staging: social RPC contracts, rotation readiness, messaging + security probes.
 */
import { readFileSync, existsSync } from "node:fs"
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

const WP000E_DM_CONVERSATION = "825c3ca3-a457-4ee2-8856-c0c6299eaeef"
const WP000E_GROUP_CONVERSATION = "aeb90219-7a26-44ed-8570-9a715f1bc5aa"

async function rpcProbe(client, name, args) {
  const t0 = performance.now()
  const { data, error } = await client.rpc(name, args)
  const ms = Math.round(performance.now() - t0)
  return {
    ok: !error,
    error: error?.message ?? null,
    ms,
    bytes: data ? JSON.stringify(data).length : 0,
    contract: data?.meta?.contract_version ?? null,
    item_count: Array.isArray(data?.data?.items)
      ? data.data.items.length
      : Array.isArray(data?.data?.conversations)
        ? data.data.conversations.length
        : null,
    has_more: data?.data?.page_meta?.has_more ?? null,
    engagement_keys:
      data?.data?.engagement && typeof data.data.engagement === "object"
        ? Object.keys(data.data.engagement).length
        : null,
  }
}

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const nonParticipant = cred.accounts.find((a) => a.role === "free_trader")

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})

const feedV1Following = await rpcProbe(client, "rpc_v1_feed_bootstrap", {
  p_scope: "following",
  p_content_filter: "all",
  p_limit: 8,
  p_cursor: null,
})

const rankSeed = crypto.randomUUID()
const rankFrozen = new Date().toISOString()
let feedV2 = { ok: false, error: "not_attempted" }
try {
  feedV2 = await rpcProbe(client, "rpc_v2_feed_bootstrap", {
    p_scope: "following",
    p_content_filter: "all",
    p_limit: 8,
    p_cursor: null,
    p_session_seed: rankSeed,
    p_rank_frozen_at: rankFrozen,
    p_scan_cursor: null,
  })
} catch (err) {
  feedV2 = { ok: false, error: String(err) }
}

const impressions = await rpcProbe(client, "rpc_v1_feed_record_impressions", {
  p_items: [],
})

const messagingV2 = await rpcProbe(client, "rpc_v2_messaging_bootstrap", {
  p_limit: 40,
  p_cursor: null,
  p_mark_message_notifications_read: false,
})

const threadOwn = await rpcProbe(client, "rpc_v1_conversation_thread_bootstrap", {
  p_conversation_id: WP000E_DM_CONVERSATION,
  p_message_limit: 20,
  p_cursor: null,
  p_mark_read: false,
})

await client.auth.signOut()
if (!nonParticipant) {
  console.error("missing free_trader fixture account for security probe")
  process.exit(1)
}
await client.auth.signInWithPassword({
  email: nonParticipant.email,
  password: nonParticipant.password,
})

const threadForeign = await rpcProbe(client, "rpc_v1_conversation_thread_bootstrap", {
  p_conversation_id: WP000E_DM_CONVERSATION,
  p_message_limit: 20,
  p_cursor: null,
  p_mark_read: false,
})

const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
let dbObjects = {}
if (dbUrl) {
  const fnRows = execSync(
    `psql "${dbUrl}" -X -t -A -c "SELECT proname||'|'||pronargs FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND proname IN ('rpc_v2_feed_bootstrap','rpc_v1_feed_record_impressions') ORDER BY proname, pronargs;"`,
    { encoding: "utf8" }
  ).trim()
  const tableRows = execSync(
    `psql "${dbUrl}" -X -t -A -c "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename IN ('feed_content_impressions','feed_rank_impression_snapshots') ORDER BY tablename;"`,
    { encoding: "utf8" }
  ).trim()
  dbObjects = {
    rpc_overloads: fnRows ? fnRows.split("\n").filter(Boolean) : [],
    ranking_tables: tableRows ? tableRows.split("\n").filter(Boolean) : [],
  }
}

const forwardManifest = resolve(process.cwd(), "supabase/staging/forward_migrations.manifest")
const forwardText = existsSync(forwardManifest)
  ? readFileSync(forwardManifest, "utf8")
  : ""
const rotatingMigrationsInRepo = [
  "20261126001500_feed_content_impressions.sql",
  "20261126003000_rpc_v2_feed_bootstrap.sql",
  "20261126010000_feed_rotating_rank_v2_hardening.sql",
  "20261128120000_profile_insights.sql",
].map((f) => ({
  file: f,
  listed_in_forward_manifest: forwardText.includes(f),
}))

const report = {
  staging_ref: stagingRef,
  feed_v1_following: feedV1Following,
  feed_v2_rotating: feedV2,
  feed_impressions_empty_batch: impressions,
  messaging_v2_inbox: messagingV2,
  thread_bootstrap_participant: threadOwn,
  thread_bootstrap_non_participant: threadForeign,
  wp000e_fixture: {
    dm_conversation_id: WP000E_DM_CONVERSATION,
    group_conversation_id: WP000E_GROUP_CONVERSATION,
  },
  db_objects: dbObjects,
  rotating_rank_migrations_repo: rotatingMigrationsInRepo,
  forward_manifest_note:
    "Entries 11–14 in PO docs map to 20261126* feed rank SQL; not all are listed in forward_migrations.manifest (production apply gate). Staging DB inventory confirms v2 overload when db_objects populated.",
  ok:
    stagingRef === "vasclfbyzwlhngbiwiaq" &&
    feedV1Following.ok &&
    feedV1Following.contract &&
    messagingV2.ok &&
    threadOwn.ok &&
    !threadForeign.ok,
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)