#!/usr/bin/env node
/**
 * Messaging & social Phase 4A — staging security regression (synthetic only).
 */
import { createClient } from "@supabase/supabase-js"
import { randomUUID } from "node:crypto"
import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"
import {
  rpc,
  testResult,
  skipResult,
  summarize,
  STAGING_REF,
} from "./lib/entitlement-phase1-regression-helpers.mjs"
import {
  messageRowLeaksPrivateContent,
  rpcMessageRow,
} from "./lib/messaging-phase4-rpc.mjs"
import { resolveStagingAppBaseUrl } from "./lib/staging-app-http.mjs"

loadStagingDotEnv()

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !anonKey || !serviceKey || !url.includes(STAGING_REF)) {
  console.error("Missing staging Supabase env")
  process.exit(2)
}

if (serviceKey === anonKey) {
  console.error("Refusing to run: SUPABASE_SERVICE_ROLE_KEY equals anon key")
  process.exit(2)
}

const runId = randomUUID().slice(0, 8)
const secretToken = `synthetic-${runId}`
const password = `Msg4a!${runId}Z9`
const results = []
const createdUserIds = []
const createdConversationIds = []
const createdRoomIds = []

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const service = admin

function record(r) {
  results.push(r)
  const icon = r.status === "pass" ? "PASS" : r.status === "fail" ? "FAIL" : "SKIP"
  console.log(`[${icon}] ${r.id}: ${r.category}${r.detail ? ` — ${r.detail}` : ""}`)
}

async function createAuthUser(label) {
  const email = `msg4a-regression+${runId}+${label}@staging.tradetraxs.invalid`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error || !data.user?.id) throw new Error(`createUser ${label}: ${error?.message}`)
  createdUserIds.push(data.user.id)
  return { id: data.user.id, email }
}

async function signIn(email) {
  const client = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || !data.session?.access_token) throw new Error(`signIn: ${error?.message}`)
  return { client, jwt: data.session.access_token, userId: data.user.id }
}

async function cleanup() {
  for (const id of createdRoomIds) {
    await service.from("room_messages").delete().eq("room_id", id)
    await service.from("room_members").delete().eq("room_id", id)
    await service.from("rooms").delete().eq("id", id)
  }
  for (const id of createdConversationIds) {
    await service.from("conversation_participants").delete().eq("conversation_id", id)
    await service.from("messages").delete().eq("conversation_id", id)
    await service.from("conversations").delete().eq("id", id)
  }
  for (const id of createdUserIds) {
    await admin.auth.admin.deleteUser(id)
  }
}

try {
  const userA = await createAuthUser("owner")
  const userB = await createAuthUser("peer")
  const userC = await createAuthUser("stranger")
  const userBanned = await createAuthUser("banned")
  const sessA = await signIn(userA.email)
  const sessB = await signIn(userB.email)
  const sessC = await signIn(userC.email)
  const sessBanned = await signIn(userBanned.email)

  if (new Set([sessA.userId, sessB.userId, sessC.userId]).size !== 3) {
    throw new Error("sessions not distinct")
  }

  await service.from("profiles").upsert([
    { id: userA.id, name: "Msg A", referral_code: `M4A${runId}A`.slice(0, 20) },
    { id: userB.id, name: "Msg B", referral_code: `M4A${runId}B`.slice(0, 20) },
    { id: userC.id, name: "Msg C", referral_code: `M4A${runId}C`.slice(0, 20) },
    {
      id: userBanned.id,
      name: "Banned",
      referral_code: `M4A${runId}X`.slice(0, 20),
      is_banned: true,
    },
  ])

  const convId = randomUUID()
  createdConversationIds.push(convId)

  await service.from("conversations").insert({ id: convId, is_group: true, name: `g-${runId}` })
  await service.from("conversation_participants").insert([
    { conversation_id: convId, user_id: userA.id },
    { conversation_id: convId, user_id: userB.id },
  ])

  const { data: msgRow, error: msgErr } = await service
    .from("messages")
    .insert({
      conversation_id: convId,
      sender_id: userA.id,
      content: secretToken,
      type: "text",
    })
    .select("id, channel, conversation_id")
    .single()
  if (msgErr) throw new Error(`message insert failed: ${msgErr.message}`)

  const messageId = msgRow?.id
  if (!messageId) throw new Error("message insert failed")

  const { data: participantRows } = await service
    .from("conversation_participants")
    .select("user_id")
    .eq("conversation_id", convId)

  const participantIds = new Set((participantRows ?? []).map((r) => String(r.user_id)))
  const strangerIsParticipant = participantIds.has(sessC.userId)

  record(
    testResult(
      "dm.harness.distinct_sessions",
      "meta",
      "A/B/C distinct; stranger not in participant set",
      `subs=${sessA.userId.slice(0, 8)}/${sessB.userId.slice(0, 8)}/${sessC.userId.slice(0, 8)} strangerInConv=${strangerIsParticipant} channel=${msgRow.channel ?? "null"}`,
      !strangerIsParticipant && participantIds.has(sessA.userId) && participantIds.has(sessB.userId)
    )
  )

  const ownerRowRpc = await rpcMessageRow(url, anonKey, sessA.jwt, messageId)
  const memberRowRpc = await rpcMessageRow(url, anonKey, sessB.jwt, messageId)
  const strangerRowRpc = await rpcMessageRow(url, anonKey, sessC.jwt, messageId)

  record(
    testResult(
      "dm.message_row.participants_allowed",
      "dm_rpc",
      "conversation members can hydrate row",
      `owner=${messageRowLeaksPrivateContent(ownerRowRpc.body, messageId, secretToken)} member=${messageRowLeaksPrivateContent(memberRowRpc.body, messageId, secretToken)}`,
      messageRowLeaksPrivateContent(ownerRowRpc.body, messageId, secretToken) &&
        messageRowLeaksPrivateContent(memberRowRpc.body, messageId, secretToken)
    )
  )

  record(
    testResult(
      "dm.message_row.stranger_denied",
      "dm_rpc",
      "unrelated user gets no private content",
      `status=${strangerRowRpc.status} leaks=${messageRowLeaksPrivateContent(strangerRowRpc.body, messageId, secretToken)} raw=${strangerRowRpc.raw?.slice(0, 60)}`,
      !messageRowLeaksPrivateContent(strangerRowRpc.body, messageId, secretToken)
    )
  )

  const strangerDmRpc = await rpcMessageRow(url, anonKey, null, messageId)
  record(
    testResult(
      "dm.message_row.unauthenticated_denied",
      "dm_rpc",
      "no JWT",
      String(strangerDmRpc.status),
      strangerDmRpc.status === 401 || strangerDmRpc.status === 403
    )
  )

  const channelLeakId = randomUUID()
  const { data: leakRow } = await service
    .from("messages")
    .insert({
      id: channelLeakId,
      conversation_id: convId,
      sender_id: userA.id,
      content: `${secretToken}-channel-leak`,
      type: "text",
      channel: "random",
    })
    .select("id")
    .single()

  if (leakRow?.id) {
    const leakStranger = await rpcMessageRow(url, anonKey, sessC.jwt, leakRow.id)
    record(
      testResult(
        "dm.message_row.legacy_channel_nonnull_denied",
        "dm_rpc",
        "conversation row + channel set cannot bypass via lobby OR",
        `leaks=${messageRowLeaksPrivateContent(leakStranger.body, leakRow.id, `${secretToken}-channel-leak`)}`,
        !messageRowLeaksPrivateContent(
          leakStranger.body,
          leakRow.id,
          `${secretToken}-channel-leak`
        )
      )
    )
  }

  await service.from("messages").insert({
    conversation_id: convId,
    sender_id: userB.id,
    content: `peer-sent-${runId}`,
    type: "text",
  })

  const leaveRpc = await rpc(url, anonKey, sessB.jwt, "rpc_v1_leave_group_conversation", {
    p_conversation_id: convId,
  })

  const { count: bParticipantCount } = await service
    .from("conversation_participants")
    .select("user_id", { count: "exact", head: true })
    .eq("conversation_id", convId)
    .eq("user_id", userB.id)

  const bootAfterLeave = await rpc(url, anonKey, sessB.jwt, "rpc_v1_conversation_thread_bootstrap", {
    p_conversation_id: convId,
  })
  const bootstrapDenied =
    bootAfterLeave.status === 403 ||
    String(bootAfterLeave.raw ?? "").includes("conversation_access_denied")

  const formerRow = await rpcMessageRow(url, anonKey, sessB.jwt, messageId)

  record(
    testResult(
      "dm.rls.removed_participant_denied",
      "leave_group",
      "former participant denied bootstrap and message-row",
      `leave=${leaveRpc.status} participants=${bParticipantCount ?? "?"} bootstrapDenied=${bootstrapDenied} rowLeaks=${messageRowLeaksPrivateContent(formerRow.body, messageId, secretToken)}`,
      leaveRpc.status >= 200 &&
        leaveRpc.status < 300 &&
        (bParticipantCount ?? 1) === 0 &&
        bootstrapDenied &&
        !messageRowLeaksPrivateContent(formerRow.body, messageId, secretToken)
    )
  )

  const thirdPartyBlock = await rpc(url, anonKey, sessC.jwt, "users_have_active_block", {
    p_user_a: userA.id,
    p_user_b: userB.id,
  })
  record(
    testResult(
      "block.oracle.third_party_pair_not_leaked",
      "blocks",
      "legacy pair RPC returns false when caller not in pair",
      `${thirdPartyBlock.status} body=${JSON.stringify(thirdPartyBlock.body)}`,
      thirdPartyBlock.status >= 200 &&
        thirdPartyBlock.status < 300 &&
        thirdPartyBlock.body === false
    )
  )

  const selfInPair = await rpc(url, anonKey, sessA.jwt, "users_have_active_block", {
    p_user_a: userA.id,
    p_user_b: userB.id,
  })
  record(
    testResult(
      "block.legacy_pair_rpc_app_store_compatible",
      "blocks",
      "caller in pair may still call users_have_active_block",
      `${selfInPair.status} body=${JSON.stringify(selfInPair.body)}`,
      selfInPair.status >= 200 && selfInPair.status < 300
    )
  )

  const blockPeer = await rpc(url, anonKey, sessA.jwt, "users_have_active_block_with_peer", {
    p_peer_id: userB.id,
  })
  record(
    testResult(
      "block.peer_scoped_rpc_ok",
      "blocks",
      "users_have_active_block_with_peer executes",
      `${blockPeer.status} body=${JSON.stringify(blockPeer.body)}`,
      blockPeer.status >= 200 && blockPeer.status < 300
    )
  )

  const roomId = randomUUID()
  createdRoomIds.push(roomId)
  await service.from("rooms").insert({
    id: roomId,
    name: `reg-room-${runId}`,
    slug: `reg-room-${runId}`,
    owner_user_id: userA.id,
    room_kind: "community",
    is_private: true,
    join_policy: "approval",
  })

  const inviteSlug = `p4-invite-${runId}`
  const inviteRoomId = randomUUID()
  createdRoomIds.push(inviteRoomId)
  const { error: inviteRoomInsertErr } = await service.from("rooms").insert({
    id: inviteRoomId,
    name: `reg-invite-${runId}`,
    slug: inviteSlug,
    owner_user_id: userB.id,
    room_kind: "community",
    is_private: true,
    join_policy: "approval",
  })
  if (inviteRoomInsertErr) {
    record(
      testResult(
        "p4_11.invite_fixture_seed",
        "room_metadata",
        "invite room seed row",
        inviteRoomInsertErr.message,
        false
      )
    )
  }

  const strangerSlugSelect = await sessC.client
    .from("rooms")
    .select("id, slug")
    .eq("slug", inviteSlug)
    .maybeSingle()
  record(
    testResult(
      "p4_11.private_slug_direct_select_denied",
      "room_metadata",
      "non-member cannot SELECT private room by slug",
      strangerSlugSelect.data?.id ?? strangerSlugSelect.error?.message ?? "row",
      !strangerSlugSelect.data?.id
    )
  )

  const { data: inviteRoomRow } = await service
    .from("rooms")
    .select("id")
    .eq("id", inviteRoomId)
    .maybeSingle()

  const inviteLookup = await rpc(url, anonKey, sessC.jwt, "rpc_v1_trade_room_invite_lookup", {
    p_ref: inviteSlug,
  })
  const lookupBody =
    inviteLookup.body && typeof inviteLookup.body === "object"
      ? inviteLookup.body
      : null
  const lookupId = lookupBody?.id ?? null
  record(
    testResult(
      "p4_11.invite_lookup_rpc_ok",
      "room_metadata",
      "invite deep link RPC returns room for slug",
      `${inviteLookup.status} id=${lookupId ?? "null"} seeded=${inviteRoomRow?.id ?? "missing"}`,
      Boolean(inviteRoomRow?.id) &&
        inviteLookup.status >= 200 &&
        inviteLookup.status < 300 &&
        lookupId === inviteRoomId
    )
  )
  await service.from("room_members").insert({
    room_id: roomId,
    user_id: userBanned.id,
    role: "member",
  })

  const { error: bannedInsert } = await sessBanned.client.from("room_messages").insert({
    room_id: roomId,
    user_id: userBanned.id,
    content: `banned-post-${runId}`,
    type: "text",
  })

  record(
    testResult(
      "room.banned_member_insert_denied",
      "room_mutations",
      "platform-banned user cannot insert room_messages",
      bannedInsert?.message ?? "insert ok",
      Boolean(bannedInsert)
    )
  )

  const appBase = await resolveStagingAppBaseUrl()
  if (appBase) {
    const strangerMark = await fetch(`${appBase}/api/notifications/mark-read-target`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sessC.jwt}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        conversationId: convId,
        markConversationRead: true,
      }),
    })
    const strangerMarkBody = await strangerMark.text()
    const { data: seenBefore } = await service
      .from("messages")
      .select("seen_by")
      .eq("id", messageId)
      .maybeSingle()
    const seenArr = Array.isArray(seenBefore?.seen_by) ? seenBefore.seen_by : []
    const strangerInSeenBefore = seenArr.map(String).includes(sessC.userId)

    record(
      testResult(
        "mark_read.bff_http",
        "read_receipts",
        "stranger does not gain seen_by via BFF mark-read",
        `${strangerMark.status}`,
        strangerMark.status !== 401 &&
          !strangerInSeenBefore &&
          !(await (async () => {
            const { data: seenAfter } = await service
              .from("messages")
              .select("seen_by")
              .eq("id", messageId)
              .maybeSingle()
            const after = Array.isArray(seenAfter?.seen_by) ? seenAfter.seen_by : []
            return after.map(String).includes(sessC.userId)
          })())
      )
    )
    void strangerMarkBody

    const memberMark = await fetch(`${appBase}/api/notifications/mark-read-target`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sessA.jwt}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        conversationId: convId,
        markConversationRead: true,
      }),
    })
    record(
      testResult(
        "mark_read.bff_http_member",
        "read_receipts",
        "participant mark-read allowed",
        String(memberMark.status),
        memberMark.status === 200 || memberMark.status === 204
      )
    )
  } else {
    record(
      skipResult(
        "mark_read.bff_http",
        "read_receipts",
        "Set TRADETRAXS_STAGING_APP_URL or run local Next on :3001 with staging Supabase (TRADETRAXS_STAGING_APP_LOCAL_URL)"
      )
    )
  }
  record(
    skipResult(
      "dm.guest_showcase_session",
      "guest",
      "Guest showcase session requires dedicated fixture; RPC enforces guest_session_is_read_only()"
    )
  )
} catch (err) {
  record(testResult("harness.fatal", "meta", "no throw", err.message, false))
} finally {
  await cleanup().catch((e) => console.error("cleanup:", e.message))
}

const counts = summarize(results)
const outPath = resolve(
  stagingRootPath(),
  `artifacts/messaging-social-phase4-regression-${runId}.json`
)
writeFileSync(
  outPath,
  JSON.stringify(
    {
      run_id: runId,
      captured_at: new Date().toISOString(),
      project_ref: STAGING_REF,
      counts,
      results,
    },
    null,
    2
  )
)

console.log("\nSummary:", counts)
console.log("Report:", outPath)
process.exit(counts.fail > 0 ? 1 : 0)