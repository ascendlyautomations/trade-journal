import type { SupabaseClient } from "@supabase/supabase-js"
import type { ActiveStoryRow } from "@/lib/activeStories"
import {
  fetchStoryDmMediaAccess,
  fetchStoryForViewer,
} from "@/lib/storyMediaAccess"

export type DmReferencedStoryLoadResult =
  | { ok: true; story: ActiveStoryRow; authorId: string }
  | { ok: false; reason: string }

/** Single-story DM entry — no following catalog fan-out. */
export async function loadDmReferencedStory(
  client: SupabaseClient,
  storyId: string
): Promise<DmReferencedStoryLoadResult> {
  const trimmed = storyId.trim()
  if (!trimmed) return { ok: false, reason: "invalid" }

  const access = await fetchStoryDmMediaAccess(client, trimmed)
  if (access.allowed && access.user_id) {
    return {
      ok: true,
      authorId: access.user_id,
      story: {
        id: access.id ?? trimmed,
        user_id: access.user_id,
        image_url: access.image_url ?? "",
        created_at: access.created_at ?? new Date().toISOString(),
        text_overlays: null,
      },
    }
  }

  const row = await fetchStoryForViewer(client, trimmed)
  if (!row?.user_id) {
    return { ok: false, reason: access.reason || "unavailable" }
  }

  return {
    ok: true,
    authorId: String(row.user_id),
    story: {
      id: String(row.id),
      user_id: String(row.user_id),
      image_url: row.image_url ?? "",
      storage_path: row.storage_path,
      created_at: row.created_at,
      text_overlays:
        (row.text_overlays as ActiveStoryRow["text_overlays"]) ?? null,
    },
  }
}