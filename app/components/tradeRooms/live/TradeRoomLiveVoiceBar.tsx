"use client"

import { ConnectionState } from "livekit-client"
import { useRouter } from "next/navigation"
import {
  ChevronDown,
  ChevronUp,
  Headphones,
  Users,
} from "lucide-react"
import { useMemo, useState } from "react"
import TradeRoomGeneralVoiceParticipantList from "./TradeRoomGeneralVoiceParticipantList.tsx"
import TradeRoomGeneralVoiceConnectedControls from "./TradeRoomGeneralVoiceConnectedControls.tsx"
import TradeRoomGeneralVoiceParticipantAvatar from "./TradeRoomGeneralVoiceParticipantAvatar.tsx"
import { tradeRoomGeneralVoiceConnectionLabel } from "@/lib/livekit/client/tradeRoomGeneralVoiceConnectionLabel.ts"
import { useTradeRoomLiveVoice } from "./useTradeRoomLiveVoice.ts"

type TradeRoomLiveVoiceBarProps = {
  placement?: "fixed" | "embedded" | "shell"
}

export default function TradeRoomLiveVoiceBar({
  placement = "fixed",
}: TradeRoomLiveVoiceBarProps) {
  const router = useRouter()
  const voice = useTradeRoomLiveVoice()
  const [minimized, setMinimized] = useState(false)
  const [membersOpen, setMembersOpen] = useState(false)

  const stackPreview = useMemo(() => {
    const list = voice.participants
    const maxCircles = 5
    return {
      shown: list.slice(0, maxCircles),
      overflow: Math.max(0, list.length - maxCircles),
    }
  }, [voice.participants])

  if (!voice.session) return null

  const status = tradeRoomGeneralVoiceConnectionLabel({
    connectionState: voice.connectionState,
    canPublish: voice.session.canPublish,
    isBusy: voice.isBusy,
    micPublishRestricted: voice.micPublishRestricted,
    isMicrophoneEnabled: voice.isMicrophoneEnabled,
  })

  const participantCount = voice.participants.length
  const inFlow = placement === "embedded" || placement === "shell"
  const panelPositionClasses = inFlow
    ? "relative z-auto w-full pointer-events-auto"
    : "fixed right-[max(0.5rem,env(safe-area-inset-right))] z-[9990] pointer-events-auto max-md:bottom-[calc(var(--app-tab-bar-offset,0px)+0.5rem)] md:bottom-[max(0.75rem,env(safe-area-inset-bottom))]"

  const openVoiceRoom = () => {
    const roomId = voice.session?.roomId
    if (!roomId) return
    router.push(`/community?room=${encodeURIComponent(roomId)}`)
  }

  if (minimized && !inFlow) {
    return (
      <div
        className={panelPositionClasses}
        style={inFlow ? { maxWidth: "100%" } : undefined}
      >
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="tt-general-voice-bar-minimized flex items-center gap-2.5 rounded-full py-2 pl-3 pr-2.5 text-left shadow-lg"
          aria-label="Expand General Voice panel"
        >
          <Headphones className="h-4 w-4 shrink-0" aria-hidden />
          <span className="max-w-[10rem] truncate text-sm font-medium">
            {voice.session.roomLabel}
          </span>
          <span className="flex -space-x-2">
            {stackPreview.shown.map((p) => (
              <TradeRoomGeneralVoiceParticipantAvatar
                key={p.identity}
                participant={p}
                sizeClass="h-7 w-7 text-[9px]"
                speaking={p.isSpeaking}
              />
            ))}
            {stackPreview.overflow > 0 ? (
              <VoiceStackOverflow count={stackPreview.overflow} />
            ) : null}
          </span>
          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums">
            {participantCount}
          </span>
          <ChevronUp className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
        </button>
      </div>
    )
  }

  return (
    <div
      className={panelPositionClasses}
      style={{
        maxWidth: inFlow ? "100%" : "min(calc(100vw - 1rem), 22rem)",
      }}
    >
      <div
        className="tt-general-voice-bar flex w-full flex-col rounded-xl border shadow-xl"
        role="region"
        aria-label="General Voice"
      >
        {membersOpen ? (
          <div className="border-b border-[color:var(--tt-border)] px-3 py-2">
            <TradeRoomGeneralVoiceParticipantList
              voiceSessionRoomId={voice.session.roomId}
              participants={voice.participants}
            />
          </div>
        ) : null}

        <div className="flex items-start gap-2.5 border-b border-[color:var(--tt-border)] px-3.5 py-2.5">
          <Headphones className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--tt-positive)]" aria-hidden />
          <div className="min-w-0 flex-1">
            {inFlow ? (
              <button
                type="button"
                onClick={openVoiceRoom}
                className="truncate text-left text-sm font-semibold text-[color:var(--tt-text)]"
              >
                {voice.session.roomLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={openVoiceRoom}
                className="truncate text-left text-sm font-semibold text-[color:var(--tt-text)] hover:underline"
              >
                {voice.session.roomLabel}
              </button>
            )}
            <p className="mt-0.5 truncate text-xs leading-tight text-[color:var(--tt-text-secondary)]">
              {status}
            </p>
            <p className="mt-0.5 text-xs text-[color:var(--tt-text-secondary)]">
              {participantCount === 1
                ? "1 in voice"
                : `${participantCount} in voice`}
            </p>
          </div>
          {inFlow ? null : (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="tt-general-voice-bar-icon-btn shrink-0"
              aria-label="Minimize General Voice panel"
            >
              <ChevronDown className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMembersOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-2 border-b border-[color:var(--tt-border)] px-3.5 py-2.5 text-left transition hover:bg-[color:var(--tt-surface-nested)]"
          aria-expanded={membersOpen}
          aria-label={membersOpen ? "Hide who is in voice" : "Show who is in voice"}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Users className="h-4 w-4 shrink-0" aria-hidden />
            <span className="text-xs font-medium">Who&apos;s here</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="flex -space-x-2">
              {stackPreview.shown.map((p) => (
                <TradeRoomGeneralVoiceParticipantAvatar
                  key={p.identity}
                  participant={p}
                  sizeClass="h-8 w-8 text-[10px]"
                  speaking={p.isSpeaking}
                />
              ))}
              {stackPreview.overflow > 0 ? (
                <VoiceStackOverflow count={stackPreview.overflow} />
              ) : null}
            </span>
            {membersOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
            )}
          </span>
        </button>

        <div className="px-3 py-2.5">
          <TradeRoomGeneralVoiceConnectedControls voice={voice} layout="bar" />
        </div>
      </div>
    </div>
  )
}

function VoiceStackOverflow({ count }: { count: number }) {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[10px] font-bold">
      +{count}
    </div>
  )
}