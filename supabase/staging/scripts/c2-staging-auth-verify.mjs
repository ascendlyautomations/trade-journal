#!/usr/bin/env node
/**
 * C2-008 — authenticated staging authorization probes (anon JWT, RLS via PostgREST).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

loadStagingDotEnv()

const stagingRoot = stagingRootPath()
const EXPECTED_REF = process.env.TRADETRAXS_STAGING_PROJECT_REF || "vasclfbyzwlhngbiwiaq"
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
if (!url.includes(EXPECTED_REF)) throw new Error("staging project ref mismatch")

const cred = JSON.parse(
  readFileSync(resolve(stagingRoot, "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const secondary = cred.accounts.find((a) => a.role === "secondary_pro")
if (!primary?.user_id || !secondary?.user_id) {
  throw new Error("fixture accounts missing user_id anchors")
}

async function signIn(email, password) {
  const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || !data.session) throw new Error(`sign-in failed: ${error?.message}`)
  await client.auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  })
  return { client, userId: data.user.id }
}

const primarySession = await signIn(primary.email, primary.password)
const results = {}

const { error: anonRpcError } = await createClient(
  url,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
).rpc("rpc_v1_room_bootstrap", {
  p_room_id: "00000000-0000-0000-0000-000000000001",
  p_message_limit: 1,
  p_mark_read: false,
})
const anonClient = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

results.anon_room_bootstrap_denied = {
  ok: Boolean(anonRpcError),
  code: anonRpcError?.code ?? null,
}

const { data: anonHomeData, error: anonHomeError } = await anonClient.rpc(
  "rpc_v1_trade_rooms_home_bootstrap",
  {
    p_limit: 5,
    p_scope: "all",
    p_suggested_cursor: null,
    p_popular_cursor: null,
    p_category: null,
  }
)
const anonYourRooms = anonHomeData?.data?.your_rooms
results.anon_trade_rooms_home_no_member_rooms = {
  ok:
    !anonHomeError &&
    Array.isArray(anonYourRooms) &&
    anonYourRooms.length === 0,
  error: anonHomeError?.message ?? null,
  yourRooms: Array.isArray(anonYourRooms) ? anonYourRooms.length : null,
  viewerId: anonHomeData?.meta?.viewer_id ?? null,
}

const { error: anonActivityError } = await anonClient.rpc(
  "rpc_v1_activity_bootstrap",
  {
    p_limit: 5,
    p_cursor: null,
    p_types: null,
    p_created_after: null,
    p_created_before: null,
    p_achievement_posts_only: false,
    p_exclude_achievement_posts: false,
  }
)
results.anon_activity_bootstrap_handled = {
  ok: Boolean(anonActivityError),
  code: anonActivityError?.code ?? null,
}

const { count: peerNotificationCount, error: peerErr } =
  await primarySession.client
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", secondary.user_id)

results.notifications_rls_blocks_other_user = {
  ok: !peerErr && (peerNotificationCount ?? 0) === 0,
  peerCount: peerNotificationCount ?? 0,
  error: peerErr?.message ?? null,
}

const bogusRoom = "00000000-0000-0000-0000-000000000099"
const { data: roomMsgs, error: roomMsgErr } = await primarySession.client
  .from("room_messages")
  .select("id")
  .eq("room_id", bogusRoom)
  .limit(5)

results.room_messages_rls_nonmember = {
  ok: !roomMsgErr && (roomMsgs?.length ?? 0) === 0,
  rows: roomMsgs?.length ?? 0,
}

const secondarySession = await signIn(secondary.email, secondary.password)
const { error: messagingErr } = await secondarySession.client.rpc(
  "rpc_v2_messaging_bootstrap",
  { p_limit: 5, p_cursor: null, p_mark_message_notifications_read: false }
)
results.secondary_messaging_bootstrap = {
  ok: !messagingErr,
  code: messagingErr?.code ?? null,
}

const failed = Object.values(results).filter((r) => r.ok === false).length
console.log(
  JSON.stringify(
    {
      projectRef: EXPECTED_REF,
      results,
      failed,
      evidence: "authenticated-staging",
    },
    null,
    2
  )
)
if (failed > 0) process.exit(1)