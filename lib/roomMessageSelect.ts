/**
 * PostgREST select shape for room_messages with embedded reactions.
 *
 * Explicit embed hint avoids PGRST201 when multiple FKs exist and keeps
 * queries stable if a redundant FK is ever reintroduced.
 *
 * Release B `private_media_*` columns are projected only when
 * `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA=1` so production schemas without
 * those columns keep working.
 */
import {
  privateMediaInsertFields,
  privateMediaSchemaProjectionEnabled,
  PRIVATE_MEDIA_SELECT_FRAGMENT,
} from "@/lib/messaging/privateMediaSchemaCompat"

export const ROOM_MESSAGE_REACTIONS_FKEY =
  "room_message_reactions_message_room_fkey"

export const ROOM_MESSAGE_REACTIONS_EMBED = `room_message_reactions!${ROOM_MESSAGE_REACTIONS_FKEY}`

const ROOM_MESSAGE_BASE_COLUMNS = `
  id,
  room_id,
  user_id,
  seen_by,
  pinned,
  section_id,
  parent_message_id,
  type,
  trade_id,
  content,
  image_url,
  audio_url,
  audio_duration_ms`

const ROOM_MESSAGE_PRIVATE_MEDIA_COLUMNS = PRIVATE_MEDIA_SELECT_FRAGMENT

const TRADES_EMBED_FULL = `
  trades!room_messages_trade_id_fkey (
    id
  )`

const TRADES_EMBED_COMPACT = `trades!room_messages_trade_id_fkey ( id )`

const PROFILES_EMBED_FULL = `
  profiles (
    username,
    avatar_url
  )`

const PROFILES_EMBED_COMPACT = `profiles ( username, avatar_url )`

const REACTIONS_EMBED_FULL = `
  ${ROOM_MESSAGE_REACTIONS_EMBED} (
    id,
    message_id,
    user_id,
    reaction
  )`

const REACTIONS_EMBED_COMPACT = `${ROOM_MESSAGE_REACTIONS_EMBED} ( id, message_id, user_id, reaction )`

export function buildRoomMessageSelectShape(options?: {
  compact?: boolean
  includePrivateMedia?: boolean
}): string {
  const compact = options?.compact ?? false
  const includePrivateMedia =
    options?.includePrivateMedia ?? privateMediaSchemaProjectionEnabled()

  const columnBlock = [
    ROOM_MESSAGE_BASE_COLUMNS.trim(),
    includePrivateMedia ? ROOM_MESSAGE_PRIVATE_MEDIA_COLUMNS.trim() : null,
    "created_at",
  ]
    .filter(Boolean)
    .join(",\n  ")

  if (compact) {
    return `
  ${columnBlock},
  ${TRADES_EMBED_COMPACT},
  ${PROFILES_EMBED_COMPACT},
  ${REACTIONS_EMBED_COMPACT}
`.trim()
  }

  return `
  ${columnBlock},
  ${TRADES_EMBED_FULL},
  ${PROFILES_EMBED_FULL},
  ${REACTIONS_EMBED_FULL}
`.trim()
}

export const ROOM_MESSAGE_SELECT_SHAPE = buildRoomMessageSelectShape()

export const ROOM_MESSAGE_SELECT_COMPACT = buildRoomMessageSelectShape({
  compact: true,
})

/** PostgREST select for room_messages (Trade Room channels / subrooms). Evaluates flag at call time. */
export function getRoomMessageSelectCompact(): string {
  return buildRoomMessageSelectShape({ compact: true })
}

export function getRoomMessageSelectShape(): string {
  return buildRoomMessageSelectShape()
}

export { privateMediaInsertFields }
/** @deprecated Use `privateMediaInsertFields`. */
export const roomMessagePrivateMediaInsertFields = privateMediaInsertFields

/** Runtime-validated room_messages row for ROOM_MESSAGE_SELECT_SHAPE queries. */
export type RoomMessageProjectedRow = Record<string, unknown> & {
  id: string
}