"use client"

import { Headphones } from "lucide-react"
import { useTradeRoomLiveVoice } from "./useTradeRoomLiveVoice.ts"

type Props = {
  roomId: string | null
  roomName: string | null
  disabled?: boolean
  /** Shown in compact mobile UI, e.g. "No one in voice" or "2 in voice". */
  occupancySuffix?: string
  fetchToken: () => Promise<{
    token: string
    livekitUrl: string
    canPublish: boolean
  }>
}

export default function TradeRoomLiveVoiceJoinButton({
  roomId,
  roomName,
  disabled,
  occupancySuffix,
  fetchToken,
}: Props) {
  const voice = useTradeRoomLiveVoice()

  if (!roomId) {
    return null
  }

  const inThisRoom =
    voice.session?.roomId === roomId && voice.isConnected

  const engagedElsewhere =
    voice.session?.roomId != null &&
    voice.session.roomId !== roomId &&
    (voice.isConnected || voice.isBusy)

  if (inThisRoom) {
    return (
      <span className="tt-general-voice-joined-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium">
        <span className="tt-general-voice-pulse h-1.5 w-1.5 rounded-full" />
        In voice
      </span>
    )
  }

  const joinError = voice.error && !voice.session ? voice.error : null

  return (
    <span className="inline-flex w-full flex-col items-stretch gap-1">
      <button
        type="button"
        disabled={disabled || voice.isBusy || engagedElsewhere}
        onClick={() => {
          void voice.join({
            roomId,
            roomLabel: roomName?.trim() || "Trade Room",
            fetchToken,
          })
        }}
        className="tt-general-voice-join-btn inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Headphones className="h-3.5 w-3.5" aria-hidden />
        {voice.isBusy
          ? "Joining…"
          : engagedElsewhere
            ? "In another room"
            : occupancySuffix
              ? `Join Voice (${occupancySuffix})`
              : "Join Voice"}
      </button>
      {engagedElsewhere ? (
        <span className="text-[11px] leading-snug text-[color:var(--tt-text-secondary)]">
          Leave voice in the other room to join here.
        </span>
      ) : null}
      {joinError ? (
        <span className="max-w-xs text-[11px] leading-snug text-[color:var(--tt-danger)]">
          {joinError}
        </span>
      ) : null}
    </span>
  )
}
