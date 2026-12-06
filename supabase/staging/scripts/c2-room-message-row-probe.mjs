#!/usr/bin/env node
/**
 * C2-009 — read-only staging probe for rpc_v1_room_bootstrap_message_row exposure.
 * Does not mutate data. Skips leak scenario when no cross-room message anchor exists.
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

async function signIn(email, password) {
  const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || !data.session) throw new Error(`sign-in failed: ${error?.message}`)
  await client.auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  })
  return client
}

const primaryClient = await signIn(primary.email, primary.password)
const secondaryClient = await signIn(secondary.email, secondary.password)

const results = {}

let anchorMessageId = null
let anchorRoomId = null
try {
  const wp000f = JSON.parse(
    readFileSync(resolve(stagingRoot, "fixtures/wp000f/manifest.json"), "utf8")
  )
  anchorMessageId =
    wp000f?.fixtures?.rooms?.authorization?.private_room_anchor_message_id
  anchorRoomId = wp000f?.fixtures?.rooms?.private_room_id
} catch {
  /* wp000f not applied */
}

const primaryMsgs = anchorMessageId
  ? [{ id: anchorMessageId, room_id: anchorRoomId }]
  : (await primaryClient.from("room_messages").select("id, room_id").limit(1))
      .data

if (!primaryMsgs?.length) {
  results.cross_room_message_row_leak = {
    ok: true,
    skipped: true,
    reason: anchorMessageId
      ? "wp000f anchor missing on server"
      : "no room_messages anchor — apply wp000f expansion",
  }
} else {
  const messageId = primaryMsgs[0].id
  const roomId = primaryMsgs[0].room_id
  const { data: secondaryMember } = await secondaryClient
    .from("room_members")
    .select("left_at")
    .eq("room_id", roomId)
    .eq("user_id", secondary.user_id)
    .maybeSingle()

  const secondaryIsMember =
    secondaryMember && secondaryMember.left_at == null

  const { data: rowJson, error: rowErr } = await secondaryClient.rpc(
    "rpc_v1_room_bootstrap_message_row",
    { p_message_id: messageId }
  )

  const leaked =
    !rowErr &&
    rowJson != null &&
    typeof rowJson === "object" &&
    rowJson.id === messageId &&
    !secondaryIsMember

  results.cross_room_message_row_leak = {
    ok: !leaked,
    skipped: false,
    secondaryIsMember,
    messageId,
    roomId,
    hasPayload: rowJson != null,
    error: rowErr?.message ?? null,
  }
}

const bogusId = "00000000-0000-0000-0000-0000000000aa"
const { data: bogusRow, error: bogusErr } = await secondaryClient.rpc(
  "rpc_v1_room_bootstrap_message_row",
  { p_message_id: bogusId }
)
results.bogus_message_row = {
  ok: !bogusErr && (bogusRow == null || bogusRow === null),
  error: bogusErr?.message ?? null,
}

const failed = Object.values(results).filter((r) => r.ok === false).length
console.log(
  JSON.stringify(
    { projectRef: EXPECTED_REF, results, failed, evidence: "authenticated-staging" },
    null,
    2
  )
)
if (failed > 0) process.exit(1)