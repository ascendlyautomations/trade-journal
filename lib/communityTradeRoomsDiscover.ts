/** Desktop empty-member Trade Rooms marketing view vs phone list home. */
export type TradeRoomsDiscoverPane = "create" | "explore"

export function resolveTradeRoomsDiscoverPane(input: {
  createMode: boolean
  exploreMode: boolean
  memberRoomCount: number
}): TradeRoomsDiscoverPane | null {
  if (input.createMode) return "create"
  if (input.exploreMode) return "explore"
  if (input.memberRoomCount === 0) return "explore"
  return null
}

export function shouldShowTradeRoomsDiscoverView(input: {
  loadingRooms: boolean
  needsJoin: boolean
  roomParam: string | null | undefined
  createMode: boolean
  exploreMode: boolean
  mobileWebTradeRooms: boolean
  memberRoomCount: number
}): boolean {
  if (input.loadingRooms) return false
  if (input.needsJoin) return false
  if (input.roomParam?.trim()) return false
  if (input.createMode) return true
  if (input.exploreMode) return true
  if (input.mobileWebTradeRooms) return false
  return input.memberRoomCount === 0
}

export function tradeRoomsCreateSidebarSelected(input: {
  showCreateDiscoverView: boolean
  createMode: boolean
}): boolean {
  return input.showCreateDiscoverView && input.createMode
}

export function tradeRoomsExploreSidebarSelected(input: {
  showCreateDiscoverView: boolean
  createMode: boolean
}): boolean {
  return input.showCreateDiscoverView && !input.createMode
}