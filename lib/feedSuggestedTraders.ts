import type { SupabaseClient } from "@supabase/supabase-js"
import { isDemoModeActive } from "./demo/demoMode.ts"
import { getDemoExploreProfiles } from "./demo/demoExplore.ts"
import {
  blockedPeerIds,
  SUGGESTED_TRADERS_POOL,
  SUGGESTED_TRADERS_LIMIT,
  selectSuggestedTraders,
  type SuggestedTrader,
} from "./feedSuggestedTradersSelection.ts"

export {
  blockedPeerIds,
  SUGGESTED_TRADERS_POOL,
  SUGGESTED_TRADERS_LIMIT,
  selectSuggestedTraders,
  type SuggestedTrader,
}

const SUGGESTED_TRADER_FIELDS =
  "id, username, name, avatar_url, is_private, trader_type, trading_style" as const

type BlockRow = {
  blocker_id: string
  blocked_id: string
}

export async function fetchSuggestedTraderPool(
  supabase: SupabaseClient,
  viewerId: string
): Promise<{
  profiles: SuggestedTrader[]
  blockedIds: string[]
  fetchFailed?: boolean
}> {
  if (isDemoModeActive()) {
    return {
      profiles: getDemoExploreProfiles(),
      blockedIds: [],
      fetchFailed: false,
    }
  }

  const [profilesRes, blocksRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(SUGGESTED_TRADER_FIELDS)
      .not("username", "is", null)
      .neq("id", viewerId)
      .order("created_at", { ascending: false })
      .limit(SUGGESTED_TRADERS_POOL),
    supabase
      .from("user_blocks")
      .select("blocker_id, blocked_id")
      .or(`blocker_id.eq.${viewerId},blocked_id.eq.${viewerId}`),
  ])

  if (profilesRes.error) {
    console.error("[feed] suggested traders:", profilesRes.error)
    return { profiles: [], blockedIds: [], fetchFailed: true }
  }

  if (blocksRes.error) {
    console.error("[feed] suggested traders blocks:", blocksRes.error)
    return {
      profiles: (profilesRes.data ?? []) as SuggestedTrader[],
      blockedIds: [],
      fetchFailed: false,
    }
  }

  return {
    profiles: (profilesRes.data ?? []) as SuggestedTrader[],
    blockedIds: blockedPeerIds(
      viewerId,
      (blocksRes.data ?? []) as BlockRow[]
    ),
    fetchFailed: false,
  }
}
