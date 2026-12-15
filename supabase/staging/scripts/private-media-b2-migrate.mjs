#!/usr/bin/env node
/**
 * B2 private media backfill inventory — dry-run by default.
 */
import { createClient } from "@supabase/supabase-js"
import { createHash, randomUUID } from "node:crypto"
import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"
import { STAGING_REF } from "./lib/entitlement-phase1-regression-helpers.mjs"

loadStagingDotEnv()

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const fixtureRunId =
  process.argv.find((a) => a.startsWith("--fixture-run-id="))?.split("=")[1] ?? null
const executeFixturesOnly = process.argv.includes("--execute-fixtures-only")
const rollbackFixturesOnly = process.argv.includes("--rollback-fixtures-only")
const dryRun =
  !process.argv.includes("--execute") && !executeFixturesOnly && !rollbackFixturesOnly

if (!url?.includes(STAGING_REF) || !serviceKey) {
  console.error("Staging service env required")
  process.exit(2)
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const PUBLIC_DM_IMAGE = /\/storage\/v1\/object\/public\/screenshots\//i
const PUBLIC_DM_AUDIO = /\/storage\/v1\/object\/public\/message-audio\//i

function classifyUrl(u) {
  if (!u || typeof u !== "string") return "none"
  const t = u.trim()
  if (!t) return "none"
  if (PUBLIC_DM_IMAGE.test(t)) return "dm_image_public"
  if (PUBLIC_DM_AUDIO.test(t)) return "dm_voice_public"
  if (t.includes("/storage/v1/object/sign/")) return "signed"
  if (t.includes("/object/public/")) return "other_public"
  if (t.startsWith("http")) return "external_http"
  return "relative_or_path"
}

function storagePathFromPublicUrl(u, bucket) {
  const marker = `/storage/v1/object/public/${bucket}/`
  const i = u.indexOf(marker)
  if (i < 0) return null
  return decodeURIComponent(u.slice(i + marker.length).split("?")[0] ?? "")
}

function newPrivatePath(scopeId, ownerUserId, ext) {
  const fileId = randomUUID()
  return `${scopeId}/${ownerUserId}/${fileId}/media.${ext}`
}

async function rollbackFixtureRows(runId) {
  const tag = `b2-synthetic-${runId}`
  const rehearsal = {
    mode: "rollback-fixtures",
    fixture_run_id: runId,
    rolled_back: 0,
    rows: [],
    errors: [],
  }

  const { data: roomRows } = await admin
    .from("room_messages")
    .select("id")
    .ilike("content", `%${tag}%`)

  for (const row of roomRows ?? []) {
    const { data, error } = await admin.rpc("rpc_v1_b2_rollback_room_message_private_media_ref", {
      p_message_id: row.id,
      p_run_id: runId,
      p_fixture_tag: tag,
    })
    if (error) {
      rehearsal.errors.push(`${row.id}: ${error.message}`)
      continue
    }
    if (data?.status === "rolled_back") rehearsal.rolled_back += 1
    rehearsal.rows.push({ id: row.id, result: data })
  }

  const out = resolve(
    stagingRootPath(),
    `artifacts/private-media-b2-rollback-${runId}-${Date.now()}.json`
  )
  writeFileSync(out, JSON.stringify(rehearsal, null, 2))
  console.log(JSON.stringify(rehearsal, null, 2))
  if (rehearsal.errors.length) process.exit(1)
}

async function migrateFixtureRows(runId) {
  const tag = `b2-synthetic-${runId}`
  const pathRegistry = new Map()
  const rehearsal = {
    mode: executeFixturesOnly ? "execute-fixtures" : "dry-run-fixtures",
    fixture_run_id: runId,
    migrated: 0,
    skipped_already_private: 0,
    skipped_missing_object: 0,
    idempotent_hits: 0,
    errors: [],
    rows: [],
  }

  const { data: msgRows } = await admin
    .from("messages")
    .select(
      "id, conversation_id, sender_id, image_url, audio_url, private_media_bucket, private_media_path, content"
    )
    .ilike("content", `%${tag}%`)

  const { data: roomRows } = await admin
    .from("room_messages")
    .select(
      "id, room_id, user_id, image_url, audio_url, private_media_bucket, private_media_path, content"
    )
    .ilike("content", `%${tag}%`)

  const allRows = [
    ...(msgRows ?? []).map((r) => ({ kind: "messages", row: r })),
    ...(roomRows ?? []).map((r) => ({ kind: "room_messages", row: r })),
  ]

  for (const { kind, row } of allRows) {
    if (row.private_media_bucket && row.private_media_path) {
      rehearsal.skipped_already_private += 1
      rehearsal.rows.push({ id: row.id, kind, status: "already_private" })
      continue
    }

    const isRoom = kind === "room_messages"
    const scopeId = isRoom ? row.room_id : row.conversation_id
    const ownerId = isRoom ? row.user_id : row.sender_id
    const imageClass = classifyUrl(row.image_url)
    const audioClass = classifyUrl(row.audio_url)

    let sourceBucket = null
    let sourcePath = null
    let targetBucket = null
    let ext = "jpg"
  let contentType = "image/jpeg"

    if (imageClass === "dm_image_public") {
      sourceBucket = "screenshots"
      sourcePath = storagePathFromPublicUrl(String(row.image_url), "screenshots")
      targetBucket = isRoom ? "room-attachments" : "dm-attachments"
    } else if (audioClass === "dm_voice_public") {
      sourceBucket = "message-audio"
      sourcePath = storagePathFromPublicUrl(String(row.audio_url), "message-audio")
      targetBucket = isRoom ? "room-attachments" : "dm-audio"
      ext = "m4a"
      contentType = "audio/mp4"
    } else if (imageClass !== "none" && row.image_url) {
      sourceBucket = "screenshots"
      sourcePath = storagePathFromPublicUrl(String(row.image_url), "screenshots")
      targetBucket = isRoom ? "room-attachments" : "dm-attachments"
    }

    if (!sourceBucket || !sourcePath || !targetBucket) {
      rehearsal.rows.push({ id: row.id, kind, status: "no_candidate" })
      continue
    }

    const registryKey = `${sourceBucket}::${sourcePath}`
    let destPath = pathRegistry.get(registryKey)?.path
    if (destPath) {
      rehearsal.idempotent_hits += 1
    } else {
      const { data: blob, error: dlErr } = await admin.storage
        .from(sourceBucket)
        .download(sourcePath)
      if (dlErr || !blob) {
        rehearsal.skipped_missing_object += 1
        rehearsal.rows.push({ id: row.id, kind, status: "missing_object" })
        continue
      }
      destPath = newPrivatePath(scopeId, ownerId, ext)
      if (!executeFixturesOnly) {
        pathRegistry.set(registryKey, { path: destPath, bucket: targetBucket })
        rehearsal.rows.push({ id: row.id, kind, status: "would_migrate", destPath })
        continue
      }
      const buf = Buffer.from(await blob.arrayBuffer())
      const { error: upErr } = await admin.storage.from(targetBucket).upload(destPath, buf, {
        contentType,
        upsert: false,
      })
      if (upErr) {
        rehearsal.errors.push(`${row.id}: upload ${upErr.message}`)
        continue
      }
      const reg = {
        bucket: targetBucket,
        object_path: destPath,
        owner_user_id: ownerId,
        conversation_id: isRoom ? null : row.conversation_id,
        room_id: isRoom ? row.room_id : null,
        content_type: contentType,
      }
      const { error: regErr } = await admin.from("private_media_objects").upsert(reg, {
        onConflict: "bucket,object_path",
      })
      if (regErr) {
        rehearsal.errors.push(`${row.id}: registry ${regErr.message}`)
        continue
      }
      pathRegistry.set(registryKey, { path: destPath, bucket: targetBucket })
    }

    if (!executeFixturesOnly) continue

    const bucket = pathRegistry.get(registryKey).bucket
    const path = pathRegistry.get(registryKey).path

    if (isRoom) {
      const { data: rpcData, error: rpcErr } = await admin.rpc(
        "rpc_v1_b2_apply_room_message_private_media_ref",
        {
          p_message_id: row.id,
          p_run_id: runId,
          p_fixture_tag: tag,
          p_bucket: bucket,
          p_path: path,
          p_clear_image_url: imageClass !== "none" && Boolean(row.image_url),
          p_clear_audio_url: audioClass !== "none" && Boolean(row.audio_url),
        }
      )
      if (rpcErr) {
        rehearsal.errors.push(`${row.id}: ${rpcErr.message}`)
        continue
      }
      rehearsal.migrated += 1
      rehearsal.rows.push({
        id: row.id,
        kind,
        status: rpcData?.status ?? "migrated",
        path,
      })
      continue
    }

    const patch = {
      private_media_bucket: bucket,
      private_media_path: path,
      image_url: imageClass !== "none" && row.image_url ? null : row.image_url,
      audio_url: audioClass !== "none" && row.audio_url ? null : row.audio_url,
    }
    const { error: updErr } = await admin.from(kind).update(patch).eq("id", row.id)
    if (updErr) {
      rehearsal.errors.push(`${row.id}: update ${updErr.message}`)
      continue
    }
    rehearsal.migrated += 1
    rehearsal.rows.push({ id: row.id, kind, status: "migrated", path })
  }

  const out = resolve(
    stagingRootPath(),
    `artifacts/private-media-b2-rehearsal-${runId}-${Date.now()}.json`
  )
  writeFileSync(out, JSON.stringify(rehearsal, null, 2))
  console.log(JSON.stringify(rehearsal, null, 2))
  console.log(`Wrote ${out}`)
  if (rehearsal.errors.length) process.exit(1)
}

async function main() {
  if (fixtureRunId && rollbackFixturesOnly) {
    await rollbackFixtureRows(fixtureRunId)
    return
  }
  if (fixtureRunId) {
    await migrateFixtureRows(fixtureRunId)
    return
  }

  const stats = {
    mode: dryRun ? "dry-run" : "execute-blocked",
    dm_image_candidates: 0,
    dm_voice_candidates: 0,
    room_attachment_candidates: 0,
    already_private_refs: 0,
    unique_storage_paths_estimated: 0,
    shared_with_trades_estimated: 0,
    shared_with_profile_posts_estimated: 0,
    missing_object_probes: 0,
    unrecognized_url_formats: 0,
    manual_review: 0,
    messages_scanned: 0,
    room_messages_scanned: 0,
  }

  const pathSet = new Set()
  const tradeImagePaths = new Set()
  const postImagePaths = new Set()

  const { data: trades } = await admin
    .from("trades")
    .select("image_url")
    .not("image_url", "is", null)
    .limit(5000)
  for (const t of trades ?? []) {
    const p = storagePathFromPublicUrl(String(t.image_url), "screenshots")
    if (p) tradeImagePaths.add(p)
  }

  const { data: posts } = await admin
    .from("profile_posts")
    .select("image_url")
    .not("image_url", "is", null)
    .limit(5000)
  for (const p of posts ?? []) {
    const path = storagePathFromPublicUrl(String(p.image_url), "profile_posts")
    if (path) postImagePaths.add(path)
  }

  let offset = 0
  const page = 1000
  while (true) {
    const { data: rows } = await admin
      .from("messages")
      .select(
        "id, conversation_id, image_url, audio_url, private_media_bucket, private_media_path"
      )
      .not("conversation_id", "is", null)
      .order("created_at", { ascending: true })
      .range(offset, offset + page - 1)
    if (!rows?.length) break
    for (const row of rows) {
      stats.messages_scanned += 1
      if (row.private_media_bucket && row.private_media_path) {
        stats.already_private_refs += 1
        continue
      }
      const ic = classifyUrl(row.image_url)
      const ac = classifyUrl(row.audio_url)
      if (ic === "dm_image_public") stats.dm_image_candidates += 1
      if (ac === "dm_voice_public") stats.dm_voice_candidates += 1
      if (ic === "other_public" || ic === "external_http" || ic === "relative_or_path") {
        if (row.image_url) stats.unrecognized_url_formats += 1
      }
      if (ac === "other_public" || ac === "external_http") {
        if (row.audio_url) stats.unrecognized_url_formats += 1
      }
      const shotPath = row.image_url
        ? storagePathFromPublicUrl(String(row.image_url), "screenshots")
        : null
      if (shotPath) {
        const key = createHash("sha256").update(shotPath).digest("hex").slice(0, 16)
        pathSet.add(key)
        if (tradeImagePaths.has(shotPath)) stats.shared_with_trades_estimated += 1
        if (postImagePaths.has(shotPath)) stats.shared_with_profile_posts_estimated += 1
        if (tradeImagePaths.has(shotPath) || postImagePaths.has(shotPath)) {
          stats.manual_review += 1
        }
      }
    }
    offset += rows.length
    if (rows.length < page) break
  }

  offset = 0
  while (true) {
    const { data: rows } = await admin
      .from("room_messages")
      .select("id, room_id, image_url, audio_url, private_media_bucket, private_media_path")
      .order("created_at", { ascending: true })
      .range(offset, offset + page - 1)
    if (!rows?.length) break
    for (const row of rows) {
      stats.room_messages_scanned += 1
      if (row.private_media_bucket && row.private_media_path) {
        stats.already_private_refs += 1
        continue
      }
      const ic = classifyUrl(row.image_url)
      const ac = classifyUrl(row.audio_url)
      if (
        ic === "dm_image_public" ||
        ic === "other_public" ||
        ac === "dm_voice_public"
      ) {
        stats.room_attachment_candidates += 1
      }
    }
    offset += rows.length
    if (rows.length < page) break
  }

  stats.unique_storage_paths_estimated = pathSet.size

  if (dryRun && stats.dm_image_candidates > 0) {
    const sample = await admin
      .from("messages")
      .select("image_url")
      .not("conversation_id", "is", null)
      .like("image_url", "%/screenshots/%")
      .limit(3)
    for (const row of sample.data ?? []) {
      const p = storagePathFromPublicUrl(String(row.image_url), "screenshots")
      if (!p) continue
      const { error } = await admin.storage.from("screenshots").download(p)
      if (error) stats.missing_object_probes += 1
    }
  }

  const report = {
    captured_at: new Date().toISOString(),
    project_ref: STAGING_REF,
    aggregates: stats,
    notes: [
      "Counts only; no message bodies or URLs in this summary.",
      "shared_* counts are heuristic (same public path as trade/post).",
      "execute mode blocked until B2 approval.",
    ],
  }

  const out = resolve(
    stagingRootPath(),
    `artifacts/private-media-b2-inventory-${Date.now()}.json`
  )
  writeFileSync(out, JSON.stringify(report, null, 2))
  console.log(JSON.stringify(stats, null, 2))
  console.log(`Wrote ${out}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})