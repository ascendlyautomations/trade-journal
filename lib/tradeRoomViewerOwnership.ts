import type { TradeRoomRow } from "@/lib/tradeRoomClient"

export type TradeRoomOwnershipFields = Pick<TradeRoomRow, "owner_user_id"> & {
  /** Set when sourced from trade_rooms_home bootstrap (`is_owner`). */
  viewer_is_owner?: boolean | null
}

export function viewerOwnsTradeRoom(
  room: TradeRoomOwnershipFields | null | undefined,
  viewerId: string | null | undefined,
): boolean {
  if (!room || !viewerId) return false
  if (room.viewer_is_owner === true) return true
  const ownerId = room.owner_user_id
  return typeof ownerId === "string" && ownerId.length > 0 && ownerId === viewerId
}

export function roomsIncludeViewerOwnership(
  rooms: readonly TradeRoomOwnershipFields[],
  viewerId: string | null | undefined,
): boolean {
  if (!viewerId) return false
  return rooms.some((room) => viewerOwnsTradeRoom(room, viewerId))
}