/** Presence line for General Voice sidebar (connected count only; no speaking counter). */
export function formatGeneralVoicePresenceLabel(
  connectedCount: number | null | undefined
): string | null {
  if (connectedCount == null || connectedCount < 0) return null
  if (connectedCount === 0) return "No one in voice"
  return connectedCount === 1 ? "1 in voice" : `${connectedCount} in voice`
}

/** Occupancy phrase for compact mobile Join Voice button label. */
export function formatJoinVoiceOccupancySuffix(
  connectedCount: number | null | undefined
): string {
  return formatGeneralVoicePresenceLabel(connectedCount) ?? "No one in voice"
}
