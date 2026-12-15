#!/usr/bin/env node
/**
 * Phase 4B storage B0/B1 — staging security regression (synthetic only).
 */
import { createClient } from "@supabase/supabase-js"
import { randomUUID } from "node:crypto"
import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"
import {
  testResult,
  summarize,
  STAGING_REF,
} from "./lib/entitlement-phase1-regression-helpers.mjs"
import { resolveStagingAppBaseUrl } from "./lib/staging-app-http.mjs"

loadStagingDotEnv()

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !anonKey || !serviceKey || !url.includes(STAGING_REF)) {
  console.error("Missing staging Supabase env")
  process.exit(2)
}

const runId = randomUUID().slice(0, 8)
const password = `St4b!${runId}Z9`
const results = []
const createdUserIds = []
const createdConversationIds = []
const createdPaths = []

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

function record(r) {
  results.push(r)
  const icon = r.status === "pass" ? "PASS" : r.status === "fail" ? "FAIL" : "SKIP"
  console.log(`[${icon}] ${r.id}: ${r.category}${r.detail ? ` — ${r.detail}` : ""}`)
}

async function createAuthUser(label) {
  const email = `stg4b-regression+${runId}+${label}@staging.tradetraxs.invalid`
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
  return { client, userId: data.user.id, jwt: data.session.access_token }
}

function tinyPng() {
  const b64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
  return Buffer.from(b64, "base64")
}

async function cleanup() {
  for (const p of createdPaths) {
    await admin.storage.from(p.bucket).remove([p.path])
  }
  for (const id of createdConversationIds) {
    await admin.from("private_media_objects").delete().eq("conversation_id", id)
    await admin.from("conversation_participants").delete().eq("conversation_id", id)
    await admin.from("messages").delete().eq("conversation_id", id)
    await admin.from("conversations").delete().eq("id", id)
  }
  for (const id of createdUserIds) {
    await admin.auth.admin.deleteUser(id)
  }
}

async function uploadPrivate(sess, convId, ownerId) {
  const fileId = randomUUID()
  const path = `${convId}/${ownerId}/${fileId}/media.png`
  const bucket = "dm-attachments"
  const { error } = await sess.client.storage.from(bucket).upload(path, tinyPng(), {
    contentType: "image/png",
    upsert: false,
  })
  if (error) throw error
  createdPaths.push({ bucket, path })
  const { error: regErr } = await sess.client.rpc("rpc_v1_register_private_media_object", {
    p_bucket: bucket,
    p_path: path,
    p_conversation_id: convId,
    p_room_id: null,
    p_content_type: "image/png",
  })
  if (regErr) throw regErr
  return { bucket, path }
}

try {
  const userA = await createAuthUser("a")
  const userB = await createAuthUser("b")
  const userC = await createAuthUser("c")
  const sessA = await signIn(userA.email)
  const sessB = await signIn(userB.email)
  const sessC = await signIn(userC.email)

  const convId = randomUUID()
  createdConversationIds.push(convId)
  await admin.from("conversations").insert({ id: convId, is_group: false })
  await admin.from("conversation_participants").insert([
    { conversation_id: convId, user_id: userA.id },
    { conversation_id: convId, user_id: userB.id },
  ])

  const csvPath = `${userA.id}/synthetic-${runId}.csv`
  await admin.storage.from("csv-support").upload(csvPath, "a,b\n1,2\n", {
    contentType: "text/csv",
  })
  createdPaths.push({ bucket: "csv-support", path: csvPath })
  const { data: csvLeak, error: csvLeakErr } = await sessC.client.storage
    .from("csv-support")
    .download(csvPath)
  record(
    testResult(
      "b0.legacy_allow_reads_removed",
      "b0",
      "stranger cannot storage-download another user csv-support object",
      csvLeakErr?.message ?? `bytes=${csvLeak?.size ?? 0}`,
      Boolean(csvLeakErr) && !csvLeak
    )
  )

  const supportPath = `support/${userA.id}/opt/${Date.now()}.jpg`
  const { error: supportUp } = await sessA.client.storage
    .from("screenshots")
    .upload(supportPath, tinyPng(), { contentType: "image/jpeg", upsert: false })
  record(
    testResult(
      "b0.screenshots_support_path_upload",
      "b0",
      "support/{uid}/opt upload succeeds",
      supportUp?.message ?? "ok",
      !supportUp
    )
  )
  if (!supportUp) createdPaths.push({ bucket: "screenshots", path: supportPath })

  const tradePath = `${userA.id}/opt/${Date.now()}.jpg`
  const { error: tradeUp } = await sessA.client.storage
    .from("screenshots")
    .upload(tradePath, tinyPng(), { contentType: "image/jpeg", upsert: false })
  if (!tradeUp) {
    createdPaths.push({ bucket: "screenshots", path: tradePath })
    const publicUrl = `${url}/storage/v1/object/public/screenshots/${tradePath}`
    const anonGet = await fetch(publicUrl)
    record(
      testResult(
        "b0.public_screenshot_http_get",
        "b0",
        "anonymous public HTTP GET ok",
        `status=${anonGet.status}`,
        anonGet.ok
      )
    )
  }

  const { bucket, path } = await uploadPrivate(sessA, convId, userA.id)

  const { data: signOk, error: signErr } = await sessB.client.storage
    .from(bucket)
    .createSignedUrl(path, 900)
  record(
    testResult(
      "b1.participant_signed_read",
      "b1",
      "participant can createSignedUrl",
      signErr?.message ?? (signOk?.signedUrl ? "signed" : "missing"),
      !signErr && Boolean(signOk?.signedUrl)
    )
  )

  const strangerSign = await sessC.client.storage.from(bucket).createSignedUrl(path, 900)
  record(
    testResult(
      "b1.stranger_sign_denied",
      "b1",
      "stranger cannot sign",
      strangerSign.error?.message ?? "signed",
      Boolean(strangerSign.error)
    )
  )

  const wrongPath = `${convId}/${userC.id}/${randomUUID()}/media.png`
  const crossUp = await sessC.client.storage.from(bucket).upload(wrongPath, tinyPng(), {
    contentType: "image/png",
  })
  record(
    testResult(
      "b1.cross_user_upload_denied",
      "b1",
      "stranger cannot upload into conversation scope",
      crossUp.error?.message ?? "uploaded",
      Boolean(crossUp.error)
    )
  )

  const anonPrivateGet = `${url}/storage/v1/object/public/${bucket}/${path}`
  const anonRes = await fetch(anonPrivateGet)
  record(
    testResult(
      "b1.unauthenticated_private_http_denied",
      "b1",
      "private bucket not served on /object/public",
      `status=${anonRes.status}`,
      !anonRes.ok
    )
  )

  await sessC.client.storage.from(bucket).remove([path])
  const afterStrangerDelete = await sessA.client.storage.from(bucket).createSignedUrl(path, 900)
  record(
    testResult(
      "b1.stranger_delete_denied",
      "b1",
      "object remains after stranger delete attempt",
      afterStrangerDelete.error?.message ?? "still readable",
      !afterStrangerDelete.error && Boolean(afterStrangerDelete.data?.signedUrl)
    )
  )

  await admin
    .from("conversation_participants")
    .delete()
    .eq("conversation_id", convId)
    .eq("user_id", userB.id)
  const formerSign = await sessB.client.storage.from(bucket).createSignedUrl(path, 900)
  record(
    testResult(
      "b1.former_participant_denied",
      "b1",
      "removed member cannot sign",
      formerSign.error?.message ?? "signed",
      Boolean(formerSign.error)
    )
  )

  const { error: authzErr } = await sessC.client.rpc("rpc_v1_authorize_private_media_read", {
    p_bucket: bucket,
    p_path: path,
    p_conversation_id: convId,
    p_room_id: null,
  })
  record(
    testResult(
      "b1.private_rls_denies_stranger_rpc",
      "b1",
      "authorize RPC fails for stranger (flag-independent)",
      authzErr?.message ?? "authorized",
      Boolean(authzErr)
    )
  )

  if (signOk?.signedUrl) {
    const live = await fetch(signOk.signedUrl)
    record(
      testResult(
        "b1.signed_url_fetch_ok",
        "b1",
        "signed URL returns bytes for member",
        `status=${live.status}`,
        live.ok
      )
    )
  }

  const appBase = await resolveStagingAppBaseUrl()
  if (appBase) {
    const signHttp = await fetch(`${appBase}/api/messaging/private-media/sign`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sessA.jwt}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        bucket,
        path,
        conversationId: convId,
      }),
    })
    const signJson = await signHttp.json().catch(() => ({}))
    record(
      testResult(
        "b1.bff_sign_http_participant",
        "b1",
        "BFF sign route works without client upload flag",
        `${signHttp.status}`,
        signHttp.status === 200 && Boolean(signJson.signedUrl)
      )
    )
    const strangerHttp = await fetch(`${appBase}/api/messaging/private-media/sign`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sessC.jwt}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ bucket, path, conversationId: convId }),
    })
    record(
      testResult(
        "b1.bff_sign_http_stranger_denied",
        "b1",
        "BFF sign forbidden for stranger",
        String(strangerHttp.status),
        strangerHttp.status === 403
      )
    )
  } else {
    record(
      testResult(
        "b1.bff_sign_http_skipped",
        "b1",
        "local/staging app url",
        "unavailable",
        true
      )
    )
  }
} catch (err) {
  record(testResult("harness.fatal", "meta", "no throw", err.message, false))
} finally {
  await cleanup().catch((e) => console.error("cleanup:", e.message))
}

const counts = summarize(results)
const outPath = resolve(
  stagingRootPath(),
  `artifacts/storage-phase4b-regression-${runId}.json`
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