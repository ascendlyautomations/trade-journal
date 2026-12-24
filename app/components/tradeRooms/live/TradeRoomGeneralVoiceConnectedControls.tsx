"use client"

import { ConnectionState } from "livekit-client"
import { shouldShowLiveVoicePlaybackUnlock } from "@/lib/livekit/mobileWebLivePolicy.ts"
import { Mic, MicOff, PhoneOff, Volume2 } from "lucide-react"
import type { LiveVoiceStableSnapshot } from "@/lib/livekit/client/tradeRoomLiveVoiceStore.ts"
import {
  leaveTradeRoomLiveVoice,
  resumeTradeRoomLiveVoicePlayback,
  setTradeRoomLiveVoiceMuted,
} from "@/lib/livekit/client/tradeRoomLiveVoiceStore.ts"
import TradeRoomGeneralVoiceConnectionStatus from "./TradeRoomGeneralVoiceConnectionStatus.tsx"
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
}: Props) {
  if (!voice.session) return null

  const connecting =
    voice.connectionState === ConnectionState.Connecting ||
    voice.connectionState === ConnectionState.Reconnecting ||
    voice.connectionState === ConnectionState.SignalReconnecting

  const muted =
    voice.micPublishRestricted ||
    (voice.session.canPublish && !voice.isMicrophoneEnabled)

  const showPlaybackUnlock = shouldShowLiveVoicePlaybackUnlock({
    hasSession: true,
    canPlaybackAudio: voice.canPlaybackAudio,
  })

  const micLabel = voice.micPublishRestricted
    ? "Muted by moderator"
    : muted
      ? "Unmute"
      : "Mute"

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <TradeRoomGeneralVoiceConnectionStatus
        connectionState={voice.connectionState}
        canPublish={voice.session.canPublish}
        isBusy={voice.isBusy}
        micPublishRestricted={voice.micPublishRestricted}
        isMicrophoneEnabled={voice.isMicrophoneEnabled}
      />
      {voice.error ? (
        <p className="text-[11px] leading-snug text-[color:var(--tt-negative)]">
          {voice.error}
        </p>
      ) : null}
      {showPlaybackUnlock ? (
        <button
          type="button"
          className="tt-v2-btn-secondary inline-flex w-full items-center justify-center gap-1.5 tt-general-voice-footer-btn"
          onClick={() => void voice.resumePlayback()}
        >
          <Volume2 className="h-3.5 w-3.5" aria-hidden />
          Enable audio
        </button>
      ) : null}
      <div className="flex gap-2">
        {voice.session.canPublish ? (
          <button
            type="button"
            aria-label={micLabel}
            disabled={voice.isBusy || connecting || voice.micPublishRestricted}
            onClick={() => void voice.setMuted(!muted)}
            className={cn(
              "tt-v2-btn-secondary tt-general-voice-footer-btn inline-flex flex-1 items-center justify-center gap-1.5 font-semibold",
              muted && "text-[color:var(--tt-text-muted)]"
            )}
          >
            {muted ? (
              <MicOff className="h-3.5 w-3.5 shrink-0" aria-hidden />
            ) : (
              <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden />
            )}
            <span>{micLabel}</span>
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Leave General Voice"
          disabled={voice.isBusy}
          onClick={() => void voice.leave()}
          className="tt-v2-btn-destructive tt-general-voice-footer-btn inline-flex flex-1 items-center justify-center gap-1.5 font-semibold"
        >
          <PhoneOff className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Leave
        </button>
      </div>
    </div>
  )
}