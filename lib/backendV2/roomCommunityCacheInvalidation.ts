/**
 * Trade Room community caches — invalidate on membership / room mutations.
 */

import { invalidateRoomBootstrap } from "./roomBootstrapRepository.ts"
import { clearTradeRoomsHomeBootstrapCache } from "./tradeRoomsHomeBootstrapCache.ts"
import {
  clearCommunityRoomLiveChannel,
  clearCommunityRoomLiveChannelsForViewer,
} from "./roomLiveChannelHub.ts"
import { clearRoomSessionsForUser } from "@/lib/roomSessionCache"

export function invalidateTradeRoomsHomeBootstrapForUser(userId: string): void {
  clearTradeRoomsHomeBootstrapCache(userId)
}

export function invalidateRoomCommunityOnMembershipChange(input: {
  userId: string
  roomId?: string | null
}): void {
  const uid = input.userId.trim()
  if (!uid) return
  invalidateTradeRoomsHomeBootstrapForUser(uid)
  if (input.roomId?.trim()) {
    invalidateRoomBootstrap(uid, input.roomId.trim())
    clearCommunityRoomLiveChannel(uid, input.roomId.trim())
  }
}

export function invalidateRoomCommunityOnRoomStructureChange(input: {
  userId: string
  roomId: string
}): void {
  invalidateRoomCommunityOnMembershipChange(input)
}

export function clearRoomCommunityCachesOnLogout(userId: string): void {
  invalidateTradeRoomsHomeBootstrapForUser(userId)
  clearCommunityRoomLiveChannelsForViewer(userId)
  clearRoomSessionsForUser(userId)
}