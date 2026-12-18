/** Desktop empty-member Trade Rooms marketing view vs phone list home. */
export function shouldShowTradeRoomsDiscoverView(input: {
  loadingRooms: boolean
  needsJoin: boolean
  roomParam: string | null | undefined
  createMode: boolean
  mobileWebTradeRooms: boolean
  memberRoomCount: number
}): boolean {
  if (input.loadingRooms) return false
  if (input.needsJoin) return false
  if (input.roomParam?.trim()) return false
  if (input.createMode) return true
  if (input.mobileWebTradeRooms) return false
  return input.memberRoomCount === 0
}