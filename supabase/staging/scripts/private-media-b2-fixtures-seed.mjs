#!/usr/bin/env node
/**
 * Disposable B2 synthetic legacy fixtures (staging only). Does not touch non-synthetic rows.
 */
import { createClient } from "@supabase/supabase-js"
import { randomUUID } from "node:crypto"
import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"
import { STAGING_REF } from "./lib/entitlement-phase1-regression-helpers.mjs"

loadStagingDotEnv()

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const runId =
  process.argv.find((a) => a.startsWith("--run-id="))?.split("=")[1] ??
  randomUUID().slice(0, 8)

if (!url?.includes(STAGING_REF) || !serviceKey) {
  console.error("Staging service env required")
  process.exit(2)
}

const tag = `b2-synthetic-${runId}`
const password = `B2Fx!${runId}Z9`
const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

function tinyPng() {
  const b64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
  return Buffer.from(b64, "base64")
}

function publicUrl(bucket, path) {
  return `${url}/storage/v1/object/public/${bucket}/${path}`
}

async function createUser(label) {
  const email = `b2-synthetic+${runId}+${label}@staging.tradetraxs.invalid`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error || !data.user?.id) throw new Error(error?.message ?? "createUser")
  return data.user.id
}

async function main() {
  const ownerId = await createUser("owner")
  const memberId = await createUser("member")

  const convId = randomUUID()
  await admin.from("conversations").insert({ id: convId, is_group: false })
  await admin.from("conversation_participants").insert([
    { conversation_id: convId, user_id: ownerId },
    { conversation_id: convId, user_id: memberId },
  ])

  const roomId = randomUUID()
  await admin.from("rooms").insert({
    id: roomId,
    name: `B2 ${runId}`,
    slug: `b2-${runId}`,
    owner_user_id: ownerId,
    is_private: true,
    room_kind: "community",
    join_policy: "open",
  })
  await admin.from("room_members").insert([
    { room_id: roomId, user_id: ownerId, role: "owner" },
    { room_id: roomId, user_id: memberId, role: "member" },
  ])

  const sharedShotPath = `${ownerId}/opt/b2-${runId}-shared.png`
  await admin.storage.from("screenshots").upload(sharedShotPath, tinyPng(), {
    contentType: "image/png",
    upsert: true,
  })
  const sharedShotUrl = publicUrl("screenshots", sharedShotPath)

  const dmShotPath = `${ownerId}/opt/b2-${runId}-dm.png`
  await admin.storage.from("screenshots").upload(dmShotPath, tinyPng(), {
    contentType: "image/png",
    upsert: true,
  })
  const dmShotUrl = publicUrl("screenshots", dmShotPath)

  const voicePath = `${ownerId}/b2-${runId}.m4a`
  await admin.storage.from("message-audio").upload(voicePath, tinyPng(), {
    contentType: "audio/mp4",
    upsert: true,
  })
  const voiceUrl = publicUrl("message-audio", voicePath)

  const roomShotPath = `${ownerId}/opt/b2-${runId}-room.png`
  await admin.storage.from("screenshots").upload(roomShotPath, tinyPng(), {
    contentType: "image/png",
    upsert: true,
  })
  const roomShotUrl = publicUrl("screenshots", roomShotPath)

  const privatePath = `${convId}/${ownerId}/${randomUUID()}/media.jpg`
  await admin.storage.from("dm-attachments").upload(privatePath, tinyPng(), {
    contentType: "image/jpeg",
    upsert: true,
  })
  await admin.from("private_media_objects").insert({
    bucket: "dm-attachments",
    object_path: privatePath,
    owner_user_id: ownerId,
    conversation_id: convId,
    content_type: "image/jpeg",
  })

  const fixtureIds = { messages: [], room_messages: [] }

  const rows = [
    {
      table: "messages",
      row: {
        conversation_id: convId,
        sender_id: ownerId,
        content: `[${tag}] dm-image`,
        image_url: dmShotUrl,
        type: "image",
      },
    },
    {
      table: "messages",
      row: {
        conversation_id: convId,
        sender_id: ownerId,
        content: `[${tag}] dm-voice`,
        audio_url: voiceUrl,
        type: "voice",
      },
    },
    {
      table: "messages",
      row: {
        conversation_id: convId,
        sender_id: ownerId,
        content: `[${tag}] shared-a`,
        image_url: sharedShotUrl,
        type: "image",
      },
    },
    {
      table: "messages",
      row: {
        conversation_id: convId,
        sender_id: memberId,
        content: `[${tag}] shared-b-dup`,
        image_url: sharedShotUrl,
        type: "image",
      },
    },
    {
      table: "messages",
      row: {
        conversation_id: convId,
        sender_id: ownerId,
        content: `[${tag}] missing-object`,
        image_url: publicUrl("screenshots", `${ownerId}/opt/b2-${runId}-missing.png`),
        type: "image",
      },
    },
    {
      table: "messages",
      row: {
        conversation_id: convId,
        sender_id: ownerId,
        content: `[${tag}] already-migrated`,
        private_media_bucket: "dm-attachments",
        private_media_path: privatePath,
        type: "image",
      },
    },
    {
      table: "room_messages",
      row: {
        room_id: roomId,
        user_id: ownerId,
        content: `[${tag}] room-attachment`,
        image_url: roomShotUrl,
        type: "image",
      },
    },
  ]

  for (const item of rows) {
    const { data, error } = await admin.from(item.table).insert(item.row).select("id").single()
    if (error) throw error
    fixtureIds[item.table === "messages" ? "messages" : "room_messages"].push(data.id)
  }

  const manifest = {
    captured_at: new Date().toISOString(),
    run_id: runId,
    tag,
    owner_id: ownerId,
    member_id: memberId,
    conversation_id: convId,
    room_id: roomId,
    fixture_ids: fixtureIds,
    shared_shot_path: sharedShotPath,
    cleanup_hint: `delete rows where content like '%${tag}%'; users b2-synthetic+${runId}+*`,
  }

  const out = resolve(
    stagingRootPath(),
    `artifacts/private-media-b2-fixtures-${runId}.json`
  )
  writeFileSync(out, JSON.stringify(manifest, null, 2))
  console.log(JSON.stringify(manifest, null, 2))
  console.log(`Wrote ${out}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})