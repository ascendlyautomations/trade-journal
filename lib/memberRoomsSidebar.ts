import type { SupabaseClient } from "@supabase/supabase-js"
import { sortMemberRoomsWithFavorites } from "@/lib/tradeRoomFavoriteOrdering"
import {
  TRADE_ROOM_DETAIL_SELECT,
  type TradeRoomRow,
} from "@/lib/tradeRoomClient"

/** Matches native `DefaultRoomRepository.memberRoomSelect` (compact field list). */
const MEMBER_ROOM_DETAIL_COMPACT = TRADE_ROOM_DETAIL_SELECT.replace(/,\s+/g, ",")
const MEMBER_ROOM_EMBED_SELECT = `room_id,is_favorited,room:rooms!room_members_room_id_fkey(${MEMBER_ROOM_DETAIL_COMPACT})`

export type MemberRoomRow = TradeRoomRow & {
  avatar_url?: string | null
  /** From `trade_rooms_home` bootstrap when `is_owner` is set for the viewer. */
  viewer_is_owner?: boolean | null
}

export type MemberRoomsFetchResult = {
  rooms: MemberRoomRow[]
  favoritedRoomIds: string[]
  failed: boolean
  /** Member rows returned but no rooms decoded (embed/RLS); do not wipe cached list. */
  incomplete: boolean
  errorMessage: string | null
  membershipRowCount: number
}

function parseEmbeddedRoom(
  embed: MemberRoomRow | MemberRoomRow[] | null | undefined
): MemberRoomRow | null {
  if (embed == null) return null
  const row = Array.isArray(embed) ? embed[0] : embed
  if (row == null || typeof row !== "object") return null
  const id = (row as { id?: unknown }).id
  if (typeof id !== "string" || !id.trim()) return null
  return row as MemberRoomRow
}

async function fetchRoomsByIds(
  supabase: SupabaseClient,
  roomIds: string[]
): Promise<MemberRoomRow[]> {
  const unique = [...new Set(roomIds.map((id) => id.trim()).filter(Boolean))]
  if (unique.length === 0) return []

  const { data, error } = await supabase
    .from("rooms")
    .select(TRADE_ROOM_DETAIL_SELECT)
    .in("id", unique)

  if (error) {
    console.error("member rooms by id fetch:", error)
    return []
  }

  return (data ?? []) as MemberRoomRow[]
}


/** Native iOS `memberRooms`: embed from `room_members`, merge owned `rooms`, owner-first sort. */
export async function fetchMemberRoomsForSidebar(
  supabase: SupabaseClient,
  userId: string
): Promise<MemberRoomsFetchResult> {
  const { data, error } = await supabase
    .from("room_members")
    .select(MEMBER_ROOM_EMBED_SELECT)
    .eq("user_id", userId)
    .is("left_at", null)

  if (error) {
    console.error("member rooms fetch:", error)
    return {
      rooms: [],
      favoritedRoomIds: [],
      failed: true,
      incomplete: false,
      errorMessage: error.message ?? "Could not load your Trade Rooms.",
      membershipRowCount: 0,
    }
  }

  type MembershipRow = {
    room_id?: string | null
    is_favorited?: boolean | null
    room?: MemberRoomRow | MemberRoomRow[] | null
  }

  const memberships = (data ?? []) as MembershipRow[]
  const items: MemberRoomRow[] = []
  const favoritedRoomIds: string[] = []
  const seen = new Set<string>()
  const embedMissingIds: string[] = []

  for (const membership of memberships) {
    const roomId =
      typeof membership.room_id === "string" ? membership.room_id.trim() : ""
    if (membership.is_favorited === true && roomId) {
      favoritedRoomIds.push(roomId)
    }
    const room = parseEmbeddedRoom(membership.room)
    if (room) {
      if (!seen.has(room.id)) {
        seen.add(room.id)
        items.push(room)
      }
      continue
    }
    if (roomId) embedMissingIds.push(roomId)
  }

  if (embedMissingIds.length > 0) {
    const fallback = await fetchRoomsByIds(supabase, embedMissingIds)
    for (const room of fallback) {
      if (typeof room.id === "string" && room.id.trim() && !seen.has(room.id)) {
        seen.add(room.id)
        items.push(room)
      }
    }
  }

  const { data: ownedRows, error: ownedError } = await supabase
    .from("rooms")
    .select(TRADE_ROOM_DETAIL_SELECT)
    .eq("owner_user_id", userId)

  if (ownedError) {
    console.error("owned rooms fetch:", ownedError)
  } else if (ownedRows?.length) {
    for (const row of ownedRows) {
      const owned = row as MemberRoomRow
      if (typeof owned.id === "string" && owned.id.trim() && !seen.has(owned.id)) {
        seen.add(owned.id)
        items.push(owned)
      }
    }
  }

  const favoriteSet = new Set(favoritedRoomIds)
  const sorted = sortMemberRoomsWithFavorites(items, userId, favoriteSet)
  const membershipRowCount = memberships.length
  const incomplete = membershipRowCount > 0 && sorted.length === 0

  return {
    rooms: sorted,
    favoritedRoomIds: [...favoriteSet],
    failed: false,
    incomplete,
    errorMessage: incomplete
      ? "Could not load your Trade Rooms."
      : null,
    membershipRowCount,
  }
}

export function upsertMemberRoomInList(
  rooms: MemberRoomRow[],
  room: MemberRoomRow,
  userId: string,
  favoriteRoomIds: ReadonlySet<string>
): MemberRoomRow[] {
  if (typeof room.id !== "string" || !room.id.trim()) return rooms
  const next = rooms.filter((r) => r.id !== room.id)
  next.push(room)
  return sortMemberRoomsWithFavorites(next, userId, favoriteRoomIds)
}

export function removeMemberRoomFromList(
  rooms: MemberRoomRow[],
  roomId: string
): MemberRoomRow[] {
  return rooms.filter((r) => r.id !== roomId)
}
