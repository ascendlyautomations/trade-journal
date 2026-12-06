import type { RoomMessageReactionRow } from "./roomMessageReactions.ts"
import { isBackendV2Enabled } from "./backendV2/flags.ts"
import {
  acquireCommunityRoomLiveChannel,
  type RoomLiveChannelOptions,
} from "./backendV2/roomLiveChannelHub.ts"

export type { RoomMessageReactionRow }
export type {
  RoomLiveChannelOptions,
  RoomMessageInsertHandler,
  RoomReactionChangeHandler,
} from "./backendV2/roomLiveChannelHub.ts"

/**
 * Stable selected-room channel: messages + reactions (+ optional presence).
 * Refcounted per viewer + room (Strict Mode safe deferred teardown).
 */
export function subscribeCommunityRoomLiveChannel(
  options: RoomLiveChannelOptions & { viewerId?: string | null }
): () => void {
  const viewerId =
    options.viewerId?.trim() ||
    options.presence?.userId?.trim() ||
    "anonymous"
  return acquireCommunityRoomLiveChannel({
    ...options,
    viewerId,
  })
}

export function isRoomScopedReactionRealtimeEnabled(): boolean {
  return isBackendV2Enabled("rooms")
}