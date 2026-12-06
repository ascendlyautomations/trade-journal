import type { SupabaseClient } from "@supabase/supabase-js"
import type { PopularTradeRoom } from "@/lib/popularTradeRooms"
import { isPublicDiscoveryRoom } from "@/lib/betaHub"
import { isBackendV2Enabled } from "./flags.ts"
import {
  loadTradeRoomsHomeBootstrapForUser,
  TRADE_ROOMS_HOME_DEFAULT_LIMIT,
} from "./tradeRoomsHomeBootstrapRepository.ts"
import type { TradeRoomDiscoveryRoomV1 } from "./tradeRoomsHomeContracts.ts"
import { fetchPopularTradeRooms as fetchPopularTradeRoomsLegacy } from "@/lib/popularTradeRooms"
import { isBackendV2AuthorizationError } from "./roomRpcCompat.ts"

function toPopularTradeRoom(row: TradeRoomDiscoveryRoomV1): PopularTradeRoom | null {
  const stub = {
    id: row.id,
    name: row.name ?? "",
    show_on_profile: true,
    is_private: row.join_policy === "approval" || row.join_policy === "invite",
  }
  if (!isPublicDiscoveryRoom(stub)) return null
  return {
    id: row.id,
    name: row.name ?? "Trade Room",
    description: row.description,
    slug: row.slug,
    memberCount: row.member_count,
    imageUrl: row.image_url,
    avatarUrl: row.image_url,
  }
}

export async function fetchPopularTradeRoomsViaHomeBootstrap(
  supabase: SupabaseClient,
  userId: string | null,
  limit = TRADE_ROOMS_HOME_DEFAULT_LIMIT
): Promise<PopularTradeRoom[]> {
  if (!isBackendV2Enabled("rooms") || !userId) {
    return fetchPopularTradeRoomsLegacy(supabase, limit)
  }

  try {
    const { bootstrap } = await loadTradeRoomsHomeBootstrapForUser(
      supabase,
      userId,
      { limit }
    )
    const merged = [...bootstrap.data.suggested, ...bootstrap.data.popular]
    const seen = new Set<string>()
    const out: PopularTradeRoom[] = []
    for (const row of merged) {
      if (row.is_member || seen.has(row.id)) continue
      seen.add(row.id)
      const mapped = toPopularTradeRoom(row)
      if (mapped) out.push(mapped)
      if (out.length >= limit) break
    }
    if (out.length > 0) return out
  } catch (err) {
    if (isBackendV2AuthorizationError(err)) throw err
    console.warn("[trade_rooms_home] popular discovery fallback", err)
  }

  return fetchPopularTradeRoomsLegacy(supabase, limit)
}