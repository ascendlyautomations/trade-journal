import type {
  BroadcastObsHostUiPhase,
  ObsStudioState,
} from "./tradeRoomBroadcastStore.ts"

/** User-facing label for store-derived OBS host phase (authoritative). */
export function tradeRoomObsHostUiPhaseLabel(
  phase: BroadcastObsHostUiPhase | null | undefined
): string | null {
  if (!phase || phase === "idle") return null
  switch (phase) {
    case "preparing":
      return "Preparing broadcast"
    case "waiting_for_encoder":
      return "Waiting for OBS"
    case "preview_ready":
      return "OBS connected — not live yet"
    case "publishing":
      return "Going live to room…"
    case "public":
      return "Live to room"
    case "error":
      return "Setup needs attention"
    default:
      return null
  }
}

export function tradeRoomObsStudioPhaseLabel(
  phase: ObsStudioState["phase"] | undefined
): string {
  switch (phase) {
    case "creating_ingress":
      return "Retrieving credentials…"
    case "waiting_for_obs":
      return "Waiting for OBS encoder"
    case "connecting":
      return "Connecting…"
    case "preview_ready":
      return "Private preview ready"
    case "live":
      return "Broadcast live"
    case "encoder_disconnected":
      return "OBS disconnected"
    case "reconnecting":
      return "Reconnecting…"
    case "ended":
      return "Broadcast ended"
    case "off":
    default:
      return "Not broadcasting"
  }
}