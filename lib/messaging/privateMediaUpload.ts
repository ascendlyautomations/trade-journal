import type { SupabaseClient } from "@supabase/supabase-js"

import { isPrivateDmMediaEnabledClient } from "@/lib/messaging/privateMediaFlags"
import {
  buildPrivateMediaObjectPath,
  dmAudioBucket,
  dmImageBucket,
  roomAttachmentBucket,
} from "@/lib/messaging/privateMediaPath"
import { shouldUsePrivateRoomAttachments } from "@/lib/messaging/privateMediaFlags"
import { registerPrivateMediaObject } from "@/lib/messaging/privateMediaResolver"

export type PrivateDmImageUploadResult =
  | {
      ok: true
      bucket: string
      path: string
      registrationId: string
    }
  | { ok: false; message: string }

export async function uploadPrivateDmImage(
  supabase: SupabaseClient,
  opts: {
    conversationId: string
    userId: string
    file: File
    contentType?: string
  }
): Promise<PrivateDmImageUploadResult> {
  if (!isPrivateDmMediaEnabledClient()) {
    return { ok: false, message: "Private DM media is disabled" }
  }

  const bucket = dmImageBucket()
  const path = buildPrivateMediaObjectPath(opts.conversationId, opts.userId, "jpg")
  const contentType = opts.contentType ?? opts.file.type ?? "image/jpeg"

  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, opts.file, {
    cacheControl: "0",
    upsert: false,
    contentType,
  })

  if (uploadError) {
    return { ok: false, message: uploadError.message }
  }

  const registrationId = await registerPrivateMediaObject(supabase, {
    bucket,
    path,
    conversationId: opts.conversationId,
    contentType,
  })

  if (!registrationId) {
    await supabase.storage.from(bucket).remove([path])
    return { ok: false, message: "Registration failed" }
  }

  return { ok: true, bucket, path, registrationId }
}

export async function uploadPrivateDmAudio(
  supabase: SupabaseClient,
  opts: {
    conversationId: string
    userId: string
    blob: Blob
    extension: string
    contentType: string
  }
): Promise<PrivateDmImageUploadResult> {
  if (!isPrivateDmMediaEnabledClient()) {
    return { ok: false, message: "Private DM media is disabled" }
  }

  const bucket = dmAudioBucket()
  const path = buildPrivateMediaObjectPath(
    opts.conversationId,
    opts.userId,
    opts.extension.replace(/^\./, "")
  )

  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, opts.blob, {
    cacheControl: "0",
    upsert: false,
    contentType: opts.contentType,
  })

  if (uploadError) {
    return { ok: false, message: uploadError.message }
  }

  const registrationId = await registerPrivateMediaObject(supabase, {
    bucket,
    path,
    conversationId: opts.conversationId,
    contentType: opts.contentType,
  })

  if (!registrationId) {
    await supabase.storage.from(bucket).remove([path])
    return { ok: false, message: "Registration failed" }
  }

  return { ok: true, bucket, path, registrationId }
}

export async function uploadPrivateRoomImage(
  supabase: SupabaseClient,
  opts: {
    room: { is_private?: boolean | null }
    roomId: string
    userId: string
    file: File
    contentType?: string
  }
): Promise<PrivateDmImageUploadResult> {
  if (!shouldUsePrivateRoomAttachments(opts.room)) {
    return { ok: false, message: "Private room media is disabled" }
  }

  const bucket = roomAttachmentBucket()
  const path = buildPrivateMediaObjectPath(opts.roomId, opts.userId, "jpg")
  const contentType = opts.contentType ?? opts.file.type ?? "image/jpeg"

  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, opts.file, {
    cacheControl: "0",
    upsert: false,
    contentType,
  })

  if (uploadError) {
    return { ok: false, message: uploadError.message }
  }

  const registrationId = await registerPrivateMediaObject(supabase, {
    bucket,
    path,
    roomId: opts.roomId,
    contentType,
  })

  if (!registrationId) {
    await supabase.storage.from(bucket).remove([path])
    return { ok: false, message: "Registration failed" }
  }

  return { ok: true, bucket, path, registrationId }
}

export async function uploadPrivateRoomAudio(
  supabase: SupabaseClient,
  opts: {
    room: { is_private?: boolean | null }
    roomId: string
    userId: string
    blob: Blob
    extension: string
    contentType: string
  }
): Promise<PrivateDmImageUploadResult> {
  if (!shouldUsePrivateRoomAttachments(opts.room)) {
    return { ok: false, message: "Private room media is disabled" }
  }

  const bucket = roomAttachmentBucket()
  const path = buildPrivateMediaObjectPath(
    opts.roomId,
    opts.userId,
    opts.extension.replace(/^\./, "")
  )

  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, opts.blob, {
    cacheControl: "0",
    upsert: false,
    contentType: opts.contentType,
  })

  if (uploadError) {
    return { ok: false, message: uploadError.message }
  }

  const registrationId = await registerPrivateMediaObject(supabase, {
    bucket,
    path,
    roomId: opts.roomId,
    contentType: opts.contentType,
  })

  if (!registrationId) {
    await supabase.storage.from(bucket).remove([path])
    return { ok: false, message: "Registration failed" }
  }

  return { ok: true, bucket, path, registrationId }
}