import type { PopularTradeRoom } from "./popularTradeRooms.ts"

/** Discover tab Trade Rooms preview — up to three recommendations. */
export const EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT = 3

export function exploreDiscoverEligibleTradeRooms(
  rooms: readonly PopularTradeRoom[],
  memberRoomIds: ReadonlySet<string>
): PopularTradeRoom[] {
  return rooms.filter((room) => !memberRoomIds.has(room.id))
}

export function exploreDiscoverTradeRoomsPreview(
  rooms: readonly PopularTradeRoom[],
  memberRoomIds: ReadonlySet<string>,
  limit = EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT
): PopularTradeRoom[] {
  return exploreDiscoverEligibleTradeRooms(rooms, memberRoomIds).slice(
    0,
    limit
  )
}

/** Bootstrap seeds are optional; discovery RPC is the source of truth when absent. */
export function exploreDiscoverRoomsShouldUseDiscoveryFetch(
  seedRooms: PopularTradeRoom[] | null | undefined
): boolean {
  return !seedRooms || seedRooms.length === 0
}

/** Seed rows may all be rooms the viewer already joined — try discovery before empty state. */
export function exploreDiscoverRoomsShouldRetryWithDiscovery(
  seedRooms: PopularTradeRoom[] | null | undefined,
  eligibleCount: number,
  alreadyRetried: boolean
): boolean {
  if (alreadyRetried) return false
  if (!seedRooms || seedRooms.length === 0) return false
  return eligibleCount === 0
}