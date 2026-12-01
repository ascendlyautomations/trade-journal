import { ConnectionState } from "livekit-client"

export function tradeRoomGeneralVoiceConnectionLabel(options: {
  connectionState: ConnectionState
  canPublish: boolean
  isBusy: boolean
  micPublishRestricted: boolean
  isMicrophoneEnabled: boolean
}): string {
  if (options.isBusy) return "Updating…"
  switch (options.connectionState) {
    case ConnectionState.Connected: {
      if (!options.canPublish) return "Connected · Listen only"
      if (options.micPublishRestricted) return "Connected · Muted by moderator"
      return options.isMicrophoneEnabled
        ? "Connected · Mic on"
        : "Connected · Mic off"
    }
    case ConnectionState.Connecting:
      return "Connecting…"
    case ConnectionState.Reconnecting:
    case ConnectionState.SignalReconnecting:
      return "Reconnecting…"
    case ConnectionState.Disconnected:
      return "Disconnected"
    default:
      return "Voice"
  }
}