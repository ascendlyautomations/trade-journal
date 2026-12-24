/**
 * Bounded Trade Room message pages — channel filter, pagination, membership gate.
 * Does not replace room bootstrap first paint; use for refresh and older loads.
 */

import type { SupabaseClient } from "@supabase/supabase-js"
import { mapProjectedRows } from "@/lib/supabaseProjectedQuery"
import { getRoomMessageSelectCompact } from "@/lib/roomMessageSelect"
import { decodeRoomMessageV1, type RoomMessageV1 } from "./roomContracts.ts"
import {
  applyRoomSectionMessageFilter,
  buildOlderRoomMessagesOrFilter,
  DEFAULT_ROOM_MESSAGE_PAGE_SIZE,
  type RoomSectionRef,
} from "./roomSectionMessageQuery.ts"
import { mergeRoomMessagePages } from "./roomMessagePageMerge.ts"

export class RoomMessagesAccessError extends Error {
  constructor(code: "room_access_denied" | "room_not_found") {
    super(code)
    this.name = "RoomMessagesAccessError"
  }
}

export type RoomMessagesPageResult = {
  pinned: RoomMessageV1[]
  main: RoomMessageV1[]
  hasOlder: boolean
}

async function assertActiveRoomMember(
  client: SupabaseClient,
  roomId: string,
  userId: string
): Promise<void> {
  const { data, error } = await client
    .from("room_members")
    .select("left_at")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .maybeSingle()
  if (error) throw error
  if (!data || data.left_at != null) {
    throw new RoomMessagesAccessError("room_access_denied")
  }
}

export async function loadRoomMessagesFirstPage(
  client: SupabaseClient,
  userId: string,
  input: {
    roomId: string
    sections: RoomSectionRef[]
    activeSectionId: string | null
    pageSize?: number
  }
): Promise<RoomMessagesPageResult> {
  const roomId = input.roomId.trim()
  const uid = userId.trim()
  if (!roomId || !uid) throw new Error("loadRoomMessagesFirstPage requires room and user")

  await assertActiveRoomMember(client, roomId, uid)

  const limit = Math.max(
    1,
    Math.min(input.pageSize ?? DEFAULT_ROOM_MESSAGE_PAGE_SIZE, 50)
  )

  let pinnedQ = client
    .from("room_messages")
    .select(getRoomMessageSelectCompact())
    .eq("pinned", true)
    .order("created_at", { ascending: false })
    .limit(100)
  pinnedQ = applyRoomSectionMessageFilter(
    pinnedQ,
    roomId,
    input.sections,
    input.activeSectionId
  )

  let mainQ = client
    .from("room_messages")
    .select(getRoomMessageSelectCompact())
    .eq("pinned", false)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1)
  mainQ = applyRoomSectionMessageFilter(
    mainQ,
    roomId,
    input.sections,
    input.activeSectionId
  )

  const [pinnedRes, mainRes] = await Promise.all([
    pinnedQ.overrideTypes<Record<string, unknown>[], { merge: false }>(),
    mainQ.overrideTypes<Record<string, unknown>[], { merge: false }>(),
  ])
  if (pinnedRes.error) throw pinnedRes.error
  if (mainRes.error) throw mainRes.error

  const pinnedRaw = mapProjectedRows(pinnedRes.data, (row) => row)
    .slice()
    .reverse()
  const mainRows = mapProjectedRows(mainRes.data, (row) => row)
  const hasOlder = mainRows.length > limit
  const mainRaw = mainRows.slice(0, limit).reverse()

  return {
    pinned: pinnedRaw.map(decodeRoomMessageV1),
    main: mainRaw.map(decodeRoomMessageV1),
    hasOlder,
  }
}

export async function loadOlderRoomMessagesPage(
  client: SupabaseClient,
  userId: string,
  input: {
    roomId: string
    sections: RoomSectionRef[]
    activeSectionId: string | null
    oldest: { created_at: string; id: string }
    currentMessages: RoomMessageV1[]
    pageSize?: number
  }
): Promise<{ merged: RoomMessageV1[]; hasOlder: boolean }> {
  const roomId = input.roomId.trim()
  const uid = userId.trim()
  if (!roomId || !uid) throw new Error("loadOlderRoomMessagesPage requires room and user")

  await assertActiveRoomMember(client, roomId, uid)

  const limit = Math.max(
    1,
    Math.min(input.pageSize ?? DEFAULT_ROOM_MESSAGE_PAGE_SIZE, 50)
  )

  let query = client
    .from("room_messages")
    .select(getRoomMessageSelectCompact())
    .eq("pinned", false)
    .or(buildOlderRoomMessagesOrFilter(input.oldest))
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1)

  query = applyRoomSectionMessageFilter(
    query,
    roomId,
    input.sections,
    input.activeSectionId
  )

  const { data, error } = await query.overrideTypes<
    Record<string, unknown>[],
    { merge: false }
  >()
  if (error) throw error

  const rows = mapProjectedRows(data, (row) => row)
  const hasOlder = rows.length > limit
  const olderRaw = rows.slice(0, limit).reverse().map(decodeRoomMessageV1)
  const merged = mergeRoomMessagePages(olderRaw, input.currentMessages)
  return { merged, hasOlder }
}