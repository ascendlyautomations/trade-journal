"use client"

import { ConnectionState } from "livekit-client"
import { Headphones } from "lucide-react"
import { useRouter } from "next/navigation"
import { TRADE_ROOM_GENERAL_VOICE_LABEL } from "@/lib/livekit/tradeRoomSharedLiveVoice.ts"
import { formatJoinVoiceOccupancySuffix } from "@/lib/livekit/client/formatGeneralVoicePresenceLabel.ts"
import { useTradeRoomLiveVoice } from "./useTradeRoomLiveVoice.ts"
import { useTradeRoomGeneralVoicePresence } from "./useTradeRoomGeneralVoicePresence.ts"
import TradeRoomGeneralVoiceParticipantList from "./TradeRoomGeneralVoiceParticipantList.tsx"
import TradeRoomGeneralVoiceConnectedControls from "./TradeRoomGeneralVoiceConnectedControls.tsx"
import TradeRoomLiveVoiceJoinButton from "./TradeRoomLiveVoiceJoinButton.tsx"
import { cn } from "@/app/components/ui/cn"

type Props = {
  roomId: string
  roomName: string | null
  accessToken?: string | null
  disabled?: boolean
  compactMobileWeb?: boolean
  fetchToken: () => Promise<{
    token: string
    livekitUrl: string
    canPublish: boolean
  }>
}

export default function TradeRoomGeneralVoiceSidebarSection({
  roomId,
  roomName,
  accessToken,
  disabled,
  compactMobileWeb = false,
  fetchToken,
}: Props) {
  const router = useRouter()
  const voice = useTradeRoomLiveVoice()
  const presence = useTradeRoomGeneralVoicePresence({
    roomId,
    accessToken: accessToken ?? null,
    enabled: !disabled,
  })

  const sessionRoomId = voice.session?.roomId ?? null
  const connectedHere =
    sessionRoomId === roomId &&
    (voice.isConnected || voice.connectionState === ConnectionState.Connecting)
  const engagedElsewhere =
    sessionRoomId != null &&
    sessionRoomId !== roomId &&
    (voice.isConnected || voice.isBusy)

  const occupancyCount = connectedHere
    ? voice.participants.length
    : presence.connectedCount
  const joinOccupancySuffix = formatJoinVoiceOccupancySuffix(occupancyCount)
  const headerCount = connectedHere
    ? voice.participants.length
    : presence.connectedCount

  return (
    <section
      className={cn(
        "tt-trade-rooms-v2-general-voice mb-2 flex min-w-0 flex-col gap-2 rounded-lg border px-2 py-2",
        compactMobileWeb && "tt-trade-rooms-v2-general-voice--mobile-compact"
      )}
      aria-label={TRADE_ROOM_GENERAL_VOICE_LABEL}
    >
      <div className="flex items-center gap-2 px-0.5">
        <Headphones
          className="tt-trade-rooms-v2-general-voice-icon h-4 w-4 shrink-0"
          aria-hidden
        />
        <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
          <span className="tt-trade-rooms-v2-general-voice-title truncate text-sm font-semibold">
            {TRADE_ROOM_GENERAL_VOICE_LABEL}
          </span>
          <span className="tt-trade-rooms-v2-general-voice-status shrink-0 text-[11px] tabular-nums">
            {connectedHere || (presence.connectedCount ?? 0) > 0
              ? headerCount === 1
                ? "1 in voice"
                : `${headerCount} in voice`
              : compactMobileWeb
                ? null
                : "Not connected"}
          </span>
        </div>
      </div>

      {engagedElsewhere && voice.session ? (
        <div className="rounded-md border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] px-2 py-2 text-xs">
          <p className="text-[color:var(--tt-text)]">
            Connected in{" "}
            <span className="font-medium">{voice.session.roomLabel}</span>
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="font-medium text-[color:var(--tt-accent)]"
              onClick={() =>
                router.push(
                  `/community?room=${encodeURIComponent(sessionRoomId!)}`
                )
              }
            >
              Go to room
            </button>
            <button
              type="button"
              className="tt-v2-btn-destructive px-2.5 py-1 text-xs font-semibold"
              onClick={() => void voice.leave()}
            >
              Leave
            </button>
          </div>
        </div>
      ) : null}

      {connectedHere && voice.session ? (
        <>
          <TradeRoomGeneralVoiceParticipantList
            voiceSessionRoomId={voice.session.roomId}
            participants={voice.participants}
            compact
          />
          <TradeRoomGeneralVoiceConnectedControls
            voice={voice}
            layout="sidebar"
          />
        </>
      ) : engagedElsewhere ? null : (
        <div className="px-0.5">
          <TradeRoomLiveVoiceJoinButton
            roomId={roomId}
            roomName={roomName}
            disabled={disabled}
            fetchToken={fetchToken}
            occupancySuffix={
              compactMobileWeb ? joinOccupancySuffix : undefined
            }
          />
        </div>
      )}
    </section>
  )
}