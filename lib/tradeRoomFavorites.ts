import type { SupabaseClient } from "@supabase/supabase-js"

export async function fetchFavoritedRoomIds(
  supabase: SupabaseClient,
  userId: string
): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("room_members")
    .select("room_id")
    .eq("user_id", userId)
    .eq("is_favorited", true)
    .is("left_at", null)

  if (error) {
    console.error("fetchFavoritedRoomIds:", error)
    return new Set()
  }

  const ids = new Set<string>()
  for (const row of data ?? []) {
    const roomId =
      typeof (row as { room_id?: unknown }).room_id === "string"
        ? (row as { room_id: string }).room_id.trim()
        : ""
    if (roomId) ids.add(roomId)
  }
  return ids
}

export async function setTradeRoomFavorited(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  favorited: boolean
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from("room_members")
    .update({ is_favorited: favorited })
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .is("left_at", null)

  if (error) {
    console.error("setTradeRoomFavorited:", error)
    return { ok: false, error: error.message ?? "Could not update favorite." }
  }
  return { ok: true }
}