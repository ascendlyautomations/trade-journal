"use client"

import { ConnectionState } from "livekit-client"
import { Headphones } from "lucide-react"
import { useRouter } from "next/navigation"
import { TRADE_ROOM_GENERAL_VOICE_LABEL } from "@/lib/livekit/tradeRoomSharedLiveVoice.ts"
import {
  formatGeneralVoicePresenceLabel,
  formatJoinVoiceOccupancySuffix,
} from "@/lib/livekit/client/formatGeneralVoicePresenceLabel.ts"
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

  const presenceLabel = formatGeneralVoicePresenceLabel(presence.connectedCount)
  const occupancyCount = connectedHere
    ? voice.participants.length
    : presence.connectedCount
  const joinOccupancySuffix = formatJoinVoiceOccupancySuffix(occupancyCount)
  const active = connectedHere || engagedElsewhere

  return (
    <section
      className={cn(
        "tt-trade-rooms-v2-general-voice mb-2 flex min-w-0 flex-col gap-2 rounded-lg border px-2 py-2",
        compactMobileWeb && "tt-trade-rooms-v2-general-voice--mobile-compact",
        active && "tt-trade-rooms-v2-general-voice--active"
      )}
      aria-label={TRADE_ROOM_GENERAL_VOICE_LABEL}
    >
      <div
        className={cn(
          "flex gap-2 px-0.5",
          compactMobileWeb ? "items-center" : "items-start"
        )}
      >
        <Headphones
          className={cn(
            "tt-trade-rooms-v2-general-voice-icon h-4 w-4 shrink-0",
            !compactMobileWeb && "mt-0.5"
          )}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <span className="tt-trade-rooms-v2-general-voice-title block text-sm font-semibold">
            {TRADE_ROOM_GENERAL_VOICE_LABEL}
          </span>
          {!compactMobileWeb ? (
            <span className="tt-trade-rooms-v2-general-voice-status block text-[11px]">
              {connectedHere
                ? `${voice.participants.length} in voice`
                : presenceLabel || "Not connected"}
            </span>
          ) : null}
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
              className="text-[color:var(--tt-danger)] font-medium"
              onClick={() => void voice.leave()}
            >
              Leave voice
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