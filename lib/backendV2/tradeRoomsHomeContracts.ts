import {
  assertContractVersion,
  BACKEND_V2_CONTRACT_VERSION,
  type BootstrapMetaV1,
} from "./versioning.ts"

export type TradeRoomDiscoveryScope = "all" | "official" | "community"

export type TradeRoomDiscoveryRoomV1 = {
  id: string
  name: string | null
  description: string | null
  slug: string | null
  image_url: string | null
  member_count: number
  followed_member_count: number
  room_kind: string | null
  category: string | null
  discovery_tags: string[]
  join_policy: string | null
  owner_user_id: string | null
  owner_username: string | null
  owner_name: string | null
  owner_avatar_url: string | null
  viewer_join_request_status: string | null
  is_owner: boolean
  is_member: boolean
  is_favorited: boolean
  unread_count: number
}

export type TradeRoomsHomeBootstrapV1 = {
  meta: BootstrapMetaV1
  data: {
    scope: TradeRoomDiscoveryScope
    your_rooms: TradeRoomDiscoveryRoomV1[]
    suggested: TradeRoomDiscoveryRoomV1[]
    popular: TradeRoomDiscoveryRoomV1[]
    suggested_next_cursor: string | null
    popular_next_cursor: string | null
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function asString(value: unknown): string | null {
  if (value == null) return null
  const s = String(value).trim()
  return s || null
}

function asInt(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0
}

function asBool(value: unknown): boolean {
  return value === true
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((v) => String(v)).filter(Boolean)
}

function decodeDiscoveryRoom(raw: unknown): TradeRoomDiscoveryRoomV1 {
  const r = isObject(raw) ? raw : {}
  return {
    id: String(r.id ?? ""),
    name: asString(r.name),
    description: asString(r.description),
    slug: asString(r.slug),
    image_url: asString(r.image_url),
    member_count: asInt(r.member_count),
    followed_member_count: asInt(r.followed_member_count),
    room_kind: asString(r.room_kind),
    category: asString(r.category),
    discovery_tags: asStringArray(r.discovery_tags),
    join_policy: asString(r.join_policy),
    owner_user_id: asString(r.owner_user_id),
    owner_username: asString(r.owner_username),
    owner_name: asString(r.owner_name),
    owner_avatar_url: asString(r.owner_avatar_url),
    viewer_join_request_status: asString(r.viewer_join_request_status),
    is_owner: asBool(r.is_owner),
    is_member: asBool(r.is_member),
    is_favorited: asBool(r.is_favorited),
    unread_count: asInt(r.unread_count),
  }
}

function normalizeScope(value: unknown): TradeRoomDiscoveryScope {
  const s = String(value ?? "all").toLowerCase()
  if (s === "official" || s === "community") return s
  return "all"
}

export function decodeTradeRoomsHomeBootstrapV1(
  raw: unknown
): TradeRoomsHomeBootstrapV1 {
  if (!isObject(raw)) {
    throw new Error("TradeRoomsHomeBootstrapV1: expected object")
  }
  const meta = isObject(raw.meta) ? raw.meta : {}
  assertContractVersion(meta)
  const data = isObject(raw.data) ? raw.data : {}

  const mapRooms = (rows: unknown): TradeRoomDiscoveryRoomV1[] => {
    if (!Array.isArray(rows)) return []
    return rows.map(decodeDiscoveryRoom).filter((r) => r.id.length > 0)
  }

  return {
    meta: {
      contract_version: BACKEND_V2_CONTRACT_VERSION,
      server_time: String(meta.server_time ?? new Date().toISOString()),
      viewer_id: asString(meta.viewer_id),
    },
    data: {
      scope: normalizeScope(data.scope),
      your_rooms: mapRooms(data.your_rooms),
      suggested: mapRooms(data.suggested),
      popular: mapRooms(data.popular),
      suggested_next_cursor: asString(data.suggested_next_cursor),
      popular_next_cursor: asString(data.popular_next_cursor),
    },
  }
}