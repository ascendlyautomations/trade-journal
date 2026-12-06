import type { SupabaseClient } from "@supabase/supabase-js"
import {
  BackendV2RpcClient,
  createSupabaseBackendV2Transport,
} from "./rpcClient.ts"
import { BackendV2RpcNames } from "./versioning.ts"
import {
  decodeExploreBootstrapV1,
  type ExploreBootstrapV1,
} from "./contracts.ts"
import { isBackendV2Enabled } from "./flags.ts"
import type { ExploreProfile } from "../exploreDiscover.ts"
import type { PopularTradeRoom } from "../popularTradeRooms.ts"

export type ExploreBootstrapLoadResult = {
  bootstrap: ExploreBootstrapV1
  durationMs: number
  payloadBytes: number
}

export async function loadExploreBootstrap(
  client: SupabaseClient,
  params?: {
    traderLimit?: number
    roomLimit?: number
    traderOffset?: number
    signal?: AbortSignal
  }
): Promise<ExploreBootstrapLoadResult> {
  if (!isBackendV2Enabled("explore")) {
    throw new Error("loadExploreBootstrap requires backendV2.explore flag ON")
  }
  const args: Record<string, unknown> = {
    p_trader_limit: params?.traderLimit ?? 16,
    p_room_limit: params?.roomLimit ?? 8,
    p_trader_offset: params?.traderOffset ?? 0,
  }
  const rpc = new BackendV2RpcClient({
    transport: createSupabaseBackendV2Transport(client),
  })
  const t0 = performance.now()
  const bootstrap = await rpc.call(
    BackendV2RpcNames.explore,
    decodeExploreBootstrapV1,
    {
      args,
      signal: params?.signal,
      flagName: "backendV2.explore",
      cacheMiss: true,
    }
  )
  const durationMs = Math.round(performance.now() - t0)
  let payloadBytes = 0
  try {
    payloadBytes = JSON.stringify(bootstrap).length
  } catch {
    payloadBytes = 0
  }
  return { bootstrap, durationMs, payloadBytes }
}

export function mapExploreTraderWire(row: Record<string, unknown>): ExploreProfile | null {
  const id = String(row.id ?? "").trim()
  if (!id) return null
  return {
    id,
    username: row.username != null ? String(row.username) : null,
    name: row.name != null ? String(row.name) : null,
    avatar_url: row.avatar_url != null ? String(row.avatar_url) : null,
    bio: row.bio != null ? String(row.bio) : null,
    created_at:
      row.created_at != null ? String(row.created_at) : new Date(0).toISOString(),
    is_private: row.is_private === true,
    trader_type: row.trader_type != null ? String(row.trader_type) : null,
    trading_style: row.trading_style != null ? String(row.trading_style) : null,
    trading_model: row.trading_model != null ? String(row.trading_model) : null,
    primary_market: row.primary_market != null ? String(row.primary_market) : null,
    started_trading:
      row.started_trading != null ? String(row.started_trading) : null,
  }
}

export function exploreBootstrapEligible(): boolean {
  return isBackendV2Enabled("explore")
}

export function exploreTradersNextCursor(
  data: ExploreBootstrapV1["data"]
): string | null {
  const raw = data.traders_next_cursor
  if (raw == null) return null
  const trimmed = String(raw).trim()
  return trimmed.length > 0 ? trimmed : null
}

/** RPC returns numeric string offset for the next trader page. */
export function exploreTraderOffsetFromCursor(cursor: string | null): number {
  if (!cursor) return 0
  const n = Number.parseInt(cursor, 10)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

export function mapExploreRoomWire(
  row: Record<string, unknown>
): PopularTradeRoom | null {
  const id = String(row.id ?? "").trim()
  const name = String(row.name ?? "").trim()
  if (!id || !name) return null
  const memberRaw = row.member_count
  const memberCount =
    typeof memberRaw === "number"
      ? memberRaw
      : Number(memberRaw) || 0
  const image =
    row.image_url != null ? String(row.image_url).trim() : ""
  return {
    id,
    name,
    description: row.description != null ? String(row.description) : null,
    slug: row.slug != null ? String(row.slug) : null,
    memberCount,
    imageUrl: image || null,
    avatarUrl: image || null,
  }
}