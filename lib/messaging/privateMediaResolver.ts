import type { SupabaseClient } from "@supabase/supabase-js"

import { isPrivateDmBucket } from "@/lib/messaging/privateMediaFlags"
import {
  getPrivateMediaViewerGeneration,
  readPrivateMediaSignedCache,
  writePrivateMediaSignedCache,
} from "@/lib/messaging/privateMediaSignedCache"

export type MessageMediaRow = {
  image_url?: string | null
  audio_url?: string | null
  private_media_bucket?: string | null
  private_media_path?: string | null
}

export function messageUsesPrivateMedia(row: MessageMediaRow): boolean {
  const bucket = row.private_media_bucket?.trim()
  const path = row.private_media_path?.trim()
  return Boolean(bucket && path && isPrivateDmBucket(bucket))
}

export function messageHasPrivateImage(row: MessageMediaRow): boolean {
  if (!messageUsesPrivateMedia(row)) return false
  const bucket = row.private_media_bucket!.trim()
  return bucket === "dm-attachments" || bucket === "room-attachments"
}

export function messageHasPrivateAudio(row: MessageMediaRow): boolean {
  if (!messageUsesPrivateMedia(row)) return false
  const bucket = row.private_media_bucket!.trim()
  return bucket === "dm-audio" || bucket === "room-attachments"
}

/**
 * Dual-stack: legacy public URLs pass through; private refs never fall back to image_url/audio_url.
 */
export async function resolveMessageImageSrc(
  supabase: SupabaseClient,
  row: MessageMediaRow,
  viewerUserId: string,
  legacyPublicResolver: (imageUrl: string | null | undefined) => string | null,
  scope?: { conversationId?: string | null; roomId?: string | null },
  generation = getPrivateMediaViewerGeneration()
): Promise<string | null> {
  if (messageHasPrivateImage(row)) {
    return resolvePrivateMediaSignedUrl(supabase, row, viewerUserId, scope, generation)
  }
  if (messageUsesPrivateMedia(row)) return null
  return legacyPublicResolver(row.image_url ?? null)
}

export async function resolveMessageAudioSrc(
  supabase: SupabaseClient,
  row: MessageMediaRow,
  viewerUserId: string,
  legacyPublicResolver: (audioUrl: string | null | undefined) => string | null,
  scope?: { conversationId?: string | null; roomId?: string | null },
  generation = getPrivateMediaViewerGeneration()
): Promise<string | null> {
  if (messageHasPrivateAudio(row)) {
    return resolvePrivateMediaSignedUrl(supabase, row, viewerUserId, scope, generation)
  }
  if (messageUsesPrivateMedia(row)) return null
  return legacyPublicResolver(row.audio_url ?? null)
}

async function resolvePrivateMediaSignedUrl(
  supabase: SupabaseClient,
  row: MessageMediaRow,
  viewerUserId: string,
  scope: { conversationId?: string | null; roomId?: string | null } | undefined,
  generation: number
): Promise<string | null> {
  const bucket = row.private_media_bucket!.trim()
  const path = row.private_media_path!.trim()
  const cached = readPrivateMediaSignedCache(bucket, path, viewerUserId, generation)
  if (cached) return cached
  const signed = await fetchPrivateMediaSignedUrl(
    supabase,
    {
      bucket,
      path,
      conversationId: scope?.conversationId ?? null,
      roomId: scope?.roomId ?? null,
    },
    generation
  )
  if (signed && generation === getPrivateMediaViewerGeneration()) {
    writePrivateMediaSignedCache(bucket, path, viewerUserId, signed, undefined, generation)
  }
  return signed
}

export async function fetchPrivateMediaSignedUrl(
  supabase: SupabaseClient,
  opts: {
    bucket: string
    path: string
    conversationId?: string | null
    roomId?: string | null
  },
  generation = getPrivateMediaViewerGeneration()
): Promise<string | null> {
  const { data: sessionData } = await supabase.auth.getSession()
  const token = sessionData.session?.access_token
  if (!token) return null

  const res = await fetch("/api/messaging/private-media/sign", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      bucket: opts.bucket,
      path: opts.path,
      conversationId: opts.conversationId ?? undefined,
      roomId: opts.roomId ?? undefined,
    }),
  })
  if (generation !== getPrivateMediaViewerGeneration()) return null
  if (res.status === 401 || res.status === 403) return null
  if (!res.ok) return null
  const json = (await res.json()) as { signedUrl?: string; expiresInSec?: number }
  if (generation !== getPrivateMediaViewerGeneration()) return null
  const url = json.signedUrl?.trim() || null
  if (url && json.expiresInSec) {
    writePrivateMediaSignedCache(
      opts.bucket,
      opts.path,
      sessionData.session!.user.id,
      url,
      json.expiresInSec,
      generation
    )
  }
  return url
}

export async function registerPrivateMediaObject(
  supabase: SupabaseClient,
  opts: {
    bucket: string
    path: string
    conversationId?: string | null
    roomId?: string | null
    contentType?: string | null
  }
): Promise<string | null> {
  const { data, error } = await supabase.rpc("rpc_v1_register_private_media_object", {
    p_bucket: opts.bucket,
    p_path: opts.path,
    p_conversation_id: opts.conversationId ?? null,
    p_room_id: opts.roomId ?? null,
    p_content_type: opts.contentType ?? null,
  })
  if (error) {
    console.error("[privateMedia] register failed", error.message)
    return null
  }
  return typeof data === "string" ? data : null
}