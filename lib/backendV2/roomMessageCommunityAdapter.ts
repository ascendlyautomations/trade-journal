import type { RoomMessageV1 } from "./roomContracts.ts"
import type { RoomMessageReactionRow } from "@/lib/roomMessageReactions"

export type CommunityRoomMessage = {
  id: string
  room_id: string
  user_id: string
  seen_by?: unknown
  pinned?: boolean | null
  section_id?: string | null
  parent_message_id?: string | null
  type?: string | null
  trade_id?: string | null
  content: string
  image_url?: string | null
  audio_url?: string | null
  audio_duration_ms?: number | null
  created_at: string
  trades?: RoomMessageV1["trades"]
  profiles?: RoomMessageV1["profiles"]
  room_message_reactions?: RoomMessageReactionRow[] | null
}

export function roomMessageV1ToCommunityMessage(
  row: RoomMessageV1
): CommunityRoomMessage {
  return {
    id: String(row.id),
    room_id: String(row.room_id),
    user_id: String(row.user_id),
    seen_by: row.seen_by,
    pinned: row.pinned,
    section_id: row.section_id,
    parent_message_id: row.parent_message_id,
    type: row.type,
    trade_id: row.trade_id,
    content: row.content ?? "",
    image_url: row.image_url,
    audio_url: row.audio_url,
    audio_duration_ms: row.audio_duration_ms,
    created_at: row.created_at ?? new Date(0).toISOString(),
    trades: row.trades ?? null,
    profiles: row.profiles ?? null,
    room_message_reactions: row.room_message_reactions ?? null,
  }
}