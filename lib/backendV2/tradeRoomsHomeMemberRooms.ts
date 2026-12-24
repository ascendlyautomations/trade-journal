/**
 * Trade Rooms sidebar member list — home bootstrap when `backendV2.rooms` ON.
 */

import type { SupabaseClient } from "@supabase/supabase-js"
import {
  fetchMemberRoomsForSidebar,
  type MemberRoomRow,
  type MemberRoomsFetchResult,
} from "@/lib/memberRoomsSidebar"
import { sortMemberRoomsWithFavorites } from "@/lib/tradeRoomFavoriteOrdering"
import { isBackendV2Enabled } from "./flags.ts"
import {
  loadTradeRoomsHomeBootstrapForUser,
  TradeRoomsHomeBootstrapLoadError,
} from "./tradeRoomsHomeBootstrapRepository.ts"
import type { TradeRoomDiscoveryRoomV1 } from "./tradeRoomsHomeContracts.ts"
import {
  isTradeRoomsHomeTransientError,
} from "./tradeRoomsHomeRpcCompat.ts"
import { isBackendV2AuthorizationError } from "./roomRpcCompat.ts"
import { invalidateTradeRoomsHomeBootstrapForUser } from "./roomCommunityCacheInvalidation.ts"

function mapDiscoveryRoomToMemberRow(
  row: TradeRoomDiscoveryRoomV1
): MemberRoomRow | null {
  if (!row.id.trim()) return null
  const joinPolicy = row.join_policy ?? "open"
  const isPrivate =
    joinPolicy === "approval" ||
    joinPolicy === "invite" ||
    row.room_kind === "private"
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    slug: row.slug,
    image_url: row.image_url,
    owner_user_id: row.owner_user_id,
    viewer_is_owner: row.is_owner === true,
    category: row.category,
    discovery_tags: row.discovery_tags,
    join_policy: joinPolicy,
    room_kind: row.room_kind,
    is_private: isPrivate,
  }
}

export function memberRoomsResultFromTradeRoomsHome(
  bootstrap: Awaited<
    ReturnType<typeof loadTradeRoomsHomeBootstrapForUser>
  >["bootstrap"],
  userId: string
): MemberRoomsFetchResult {
  const rooms: MemberRoomRow[] = []
  const favoritedRoomIds: string[] = []
  for (const row of bootstrap.data.your_rooms) {
  const mapped = mapDiscoveryRoomToMemberRow(row)
    if (mapped) rooms.push(mapped)
    if (row.is_favorited) favoritedRoomIds.push(row.id)
  }
  const favoriteSet = new Set(favoritedRoomIds)
  const sorted = sortMemberRoomsWithFavorites(rooms, userId, favoriteSet)
  return {
    rooms: sorted,
    favoritedRoomIds: [...favoriteSet],
    failed: false,
    incomplete: false,
    errorMessage: null,
    membershipRowCount: sorted.length,
  }
}

export async function fetchMemberRoomsForCommunity(
  supabase: SupabaseClient,
  userId: string,
  options?: { force?: boolean }
): Promise<MemberRoomsFetchResult> {
  if (!isBackendV2Enabled("rooms")) {
    return fetchMemberRoomsForSidebar(supabase, userId)
  }

  try {
    const { bootstrap, source } = await loadTradeRoomsHomeBootstrapForUser(
      supabase,
      userId,
      { force: options?.force === true }
    )
    if (source === "rpc" || source === "cache") {
      return memberRoomsResultFromTradeRoomsHome(bootstrap, userId)
    }
    return memberRoomsResultFromTradeRoomsHome(bootstrap, userId)
  } catch (err) {
    if (isBackendV2AuthorizationError(err)) throw err
    if (
      err instanceof TradeRoomsHomeBootstrapLoadError &&
      isTradeRoomsHomeTransientError(err.causeError)
    ) {
      throw err
    }
    console.warn("[trade_rooms_home] falling back to legacy member rooms", err)
    invalidateTradeRoomsHomeBootstrapForUser(userId)
    return fetchMemberRoomsForSidebar(supabase, userId)
  }
}