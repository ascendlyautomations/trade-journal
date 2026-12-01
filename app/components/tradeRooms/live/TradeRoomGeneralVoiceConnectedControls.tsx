"use client"

import { ConnectionState } from "livekit-client"
import {
  TRADE_ROOMS_V2_HEADER_ICON_ACTION_CLASS,
  TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS,
} from "@/app/components/tradeRooms/tradeRoomsV2Chrome"
import { shouldShowLiveVoicePlaybackUnlock } from "@/lib/livekit/mobileWebLivePolicy.ts"
import { Mic, MicOff, PhoneOff, Volume2 } from "lucide-react"
import { tradeRoomGeneralVoiceConnectionLabel } from "@/lib/livekit/client/tradeRoomGeneralVoiceConnectionLabel.ts"
import type { LiveVoiceStableSnapshot } from "@/lib/livekit/client/tradeRoomLiveVoiceStore.ts"
import {
  leaveTradeRoomLiveVoice,
  resumeTradeRoomLiveVoicePlayback,
  setTradeRoomLiveVoiceMuted,
} from "@/lib/livekit/client/tradeRoomLiveVoiceStore.ts"
import { cn } from "@/app/components/ui/cn"

type VoiceActions = {
  setMuted: typeof setTradeRoomLiveVoiceMuted
  leave: typeof leaveTradeRoomLiveVoice
  resumePlayback: typeof resumeTradeRoomLiveVoicePlayback
}

type Props = {
  voice: LiveVoiceStableSnapshot & VoiceActions
  className?: string
  layout?: "sidebar" | "bar"
}

export default function TradeRoomGeneralVoiceConnectedControls({
  voice,
  className,
  layout = "sidebar",
}: Props) {
  if (!voice.session) return null

  const connecting =
    voice.connectionState === ConnectionState.Connecting ||
    voice.connectionState === ConnectionState.Reconnecting ||
    voice.connectionState === ConnectionState.SignalReconnecting

  const muted =
    voice.micPublishRestricted ||
    (voice.session.canPublish && !voice.isMicrophoneEnabled)

  const status = tradeRoomGeneralVoiceConnectionLabel({
    connectionState: voice.connectionState,
    canPublish: voice.session.canPublish,
    isBusy: voice.isBusy,
    micPublishRestricted: voice.micPublishRestricted,
    isMicrophoneEnabled: voice.isMicrophoneEnabled,
  })

  const showPlaybackUnlock = shouldShowLiveVoicePlaybackUnlock({
    hasSession: true,
    canPlaybackAudio: voice.canPlaybackAudio,
  })

  const iconBtn =
    layout === "sidebar"
      ? TRADE_ROOMS_V2_HEADER_ICON_ACTION_CLASS
      : "tt-general-voice-bar-icon-btn"
  const iconGlyph = TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="text-[11px] leading-snug text-[color:var(--tt-text-secondary)]">
        {status}
      </p>
      {voice.error ? (
        <p className="text-[11px] leading-snug text-[color:var(--tt-danger)]">
          {voice.error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-1.5">
        {showPlaybackUnlock ? (
          <button
            type="button"
            className="tt-v2-btn-secondary inline-flex items-center gap-1 px-2 py-1 text-xs"
            onClick={() => void voice.resumePlayback()}
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden />
            Enable audio
          </button>
        ) : null}
        {voice.session.canPublish ? (
          <button
            type="button"
            aria-label={
              voice.micPublishRestricted
                ? "Microphone muted by a moderator"
                : muted
                  ? "Unmute microphone"
                  : "Mute microphone"
            }
            disabled={voice.isBusy || connecting || voice.micPublishRestricted}
            onClick={() => void voice.setMuted(!muted)}
            className={cn(iconBtn, muted && "text-[color:var(--tt-text-muted)]")}
          >
            {muted ? (
              <MicOff className={iconGlyph} aria-hidden />
            ) : (
              <Mic className={iconGlyph} aria-hidden />
            )}
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Leave General Voice"
          disabled={voice.isBusy}
          onClick={() => void voice.leave()}
          className="tt-general-voice-leave-btn inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
        >
          <PhoneOff className="h-4 w-4" aria-hidden />
          Leave
        </button>
      </div>
    </div>
  )
}