import { BROADCAST_DURATION_LIMIT_VIEWER_MESSAGE } from "../tradeRoomBroadcastDurationLimit.ts"

/** Default when the host ends the broadcast (not duration limit). */
export const VIEWER_BROADCAST_HOST_ENDED_MESSAGE =
  "The host has ended this livestream."

export const VIEWER_BROADCAST_REMOVAL_TITLE = "Removed from broadcast"

export const VIEWER_BROADCAST_REMOVAL_MESSAGE =
  "The host has removed you from this livestream."

export const VIEWER_BROADCAST_REMOVAL_BLOCKED_MESSAGE =
  "The host has removed you from this livestream. You cannot rejoin this broadcast session."

export const VIEWER_BROADCAST_ENDED_TITLE = "Broadcast ended"

export function viewerBroadcastEndedMessage(
  customMessage?: string | null
): string {
  const trimmed = customMessage?.trim()
  if (trimmed) return trimmed
  return VIEWER_BROADCAST_HOST_ENDED_MESSAGE
}

export function isViewerBroadcastDurationEndedMessage(
  message: string | null | undefined
): boolean {
  return message?.trim() === BROADCAST_DURATION_LIMIT_VIEWER_MESSAGE
}

export { BROADCAST_DURATION_LIMIT_VIEWER_MESSAGE }