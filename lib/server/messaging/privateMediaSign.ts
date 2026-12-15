import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { isPrivateDmBucket, PRIVATE_MEDIA_SIGNED_URL_TTL_SEC } from "@/lib/messaging/privateMediaFlags"
import { parsePrivateMediaObjectPath } from "@/lib/messaging/privateMediaPath"
import { instrumentedSupabaseFetch } from "@/lib/supabaseHttpTelemetry.ts"

export type PrivateMediaSignRequest = {
  bucket: string
  path: string
  conversationId?: string | null
  roomId?: string | null
}

export type PrivateMediaSignResult =
  | { ok: true; signedUrl: string; expiresInSec: number }
  | { ok: false; status: number; error: string }

function userScopedClient(accessToken: string): SupabaseClient<Database> {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: instrumentedSupabaseFetch,
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    }
  )
}

export async function signPrivateMediaForUser(
  user: User,
  accessToken: string,
  body: PrivateMediaSignRequest
): Promise<PrivateMediaSignResult> {
  const bucket = body.bucket?.trim()
  const path = body.path?.trim()
  if (!bucket || !path || !isPrivateDmBucket(bucket)) {
    return { ok: false, status: 400, error: "Invalid bucket or path" }
  }

  const parsed = parsePrivateMediaObjectPath(path)
  if (!parsed) {
    return { ok: false, status: 400, error: "Invalid object path shape" }
  }

  const client = userScopedClient(accessToken)

  const { data: authz, error: authzErr } = await client.rpc(
    "rpc_v1_authorize_private_media_read",
    {
      p_bucket: bucket,
      p_path: path,
      p_conversation_id: body.conversationId ?? null,
      p_room_id: body.roomId ?? null,
    }
  )

  if (authzErr) {
    const msg = authzErr.message ?? "Not authorized"
    const status = /unauthorized|participant|member|unknown/i.test(msg) ? 403 : 400
    return { ok: false, status, error: msg }
  }

  if (!authz || (authz as { ok?: boolean }).ok !== true) {
    return { ok: false, status: 403, error: "Not authorized" }
  }

  const { data: signed, error: signErr } = await client.storage
    .from(bucket)
    .createSignedUrl(path, PRIVATE_MEDIA_SIGNED_URL_TTL_SEC)

  if (signErr || !signed?.signedUrl) {
    return {
      ok: false,
      status: 502,
      error: signErr?.message ?? "Could not sign URL",
    }
  }

  void user

  return {
    ok: true,
    signedUrl: signed.signedUrl,
    expiresInSec: PRIVATE_MEDIA_SIGNED_URL_TTL_SEC,
  }
}