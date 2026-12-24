"use client"

import { useRouter } from "next/navigation"
import {
  ChevronDown,
  ChevronUp,
  Headphones,
} from "lucide-react"
import { useMemo, useState } from "react"
import { TRADE_ROOM_GENERAL_VOICE_LABEL } from "@/lib/livekit/tradeRoomSharedLiveVoice.ts"
import TradeRoomGeneralVoiceParticipantList from "./TradeRoomGeneralVoiceParticipantList.tsx"
import TradeRoomGeneralVoiceConnectedControls from "./TradeRoomGeneralVoiceConnectedControls.tsx"
import TradeRoomGeneralVoiceParticipantAvatar from "./TradeRoomGeneralVoiceParticipantAvatar.tsx"
import { useTradeRoomLiveVoice } from "./useTradeRoomLiveVoice.ts"
import { cn } from "@/app/components/ui/cn"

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

  const participantCount = voice.participants.length
  const inFlow = placement === "embedded" || placement === "shell"
  const panelPositionClasses = inFlow
    ? "relative z-auto w-full pointer-events-auto"
    : cn(
        "fixed right-[max(0.5rem,env(safe-area-inset-right))] z-[9990] pointer-events-auto",
        "max-lg:w-[min(calc(100vw-1rem),280px)]",
        "lg:bottom-[max(0.75rem,env(safe-area-inset-bottom))]",
        "max-lg:bottom-[calc(var(--app-tab-bar-offset,0px)+max(0.5rem,env(safe-area-inset-bottom)))]"
      )

  const panelWidthClasses = inFlow
    ? "w-full max-w-full"
    : "w-[min(280px,calc(100vw-1rem))] min-w-[min(240px,calc(100vw-1rem))]"

  const openVoiceRoom = () => {
    const roomId = voice.session?.roomId
    if (!roomId) return
    router.push(`/community?room=${encodeURIComponent(roomId)}`)
  }

  if (minimized && !inFlow) {
    return (
      <div className={panelPositionClasses}>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="tt-general-voice-bar-minimized flex max-w-[min(280px,calc(100vw-1rem))] items-center gap-2 rounded-full py-2 pl-3 pr-2.5 text-left shadow-lg"
          aria-label="Expand General Voice panel"
        >
          <Headphones className="h-4 w-4 shrink-0" aria-hidden />
          <span className="max-w-[7rem] truncate text-sm font-medium">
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
              <VoiceStackOverflow count={stackPreview.overflow} size="sm" />
            ) : null}
          </span>
          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[color:var(--tt-text-secondary)]">
            {participantCount}
          </span>
          <ChevronUp className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
        </button>
      </div>
    )
  }

  return (
    <div className={panelPositionClasses}>
      <div
        className={cn(
          "tt-general-voice-bar flex flex-col rounded-xl border shadow-xl",
          panelWidthClasses
        )}
        role="region"
        aria-label="General Voice"
      >
        <div className="flex items-start gap-2 border-b border-[color:var(--tt-border)] px-3 py-2.5">
          <Headphones
            className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--tt-text-secondary)]"
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={openVoiceRoom}
              className={cn(
                "block w-full truncate text-left text-sm font-semibold text-[color:var(--tt-text)]",
                !inFlow && "hover:underline"
              )}
            >
              {voice.session.roomLabel}
            </button>
            <p className="mt-0.5 truncate text-[11px] text-[color:var(--tt-text-secondary)]">
              {TRADE_ROOM_GENERAL_VOICE_LABEL}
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
          className="flex w-full items-center gap-2 border-b border-[color:var(--tt-border)] px-3 py-2 text-left transition hover:bg-[color:var(--tt-surface-nested)]"
          aria-expanded={membersOpen}
          aria-label={
            membersOpen ? "Hide participants" : "Show all participants"
          }
        >
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <span className="flex -space-x-2 shrink-0">
              {stackPreview.shown.map((p) => (
                <TradeRoomGeneralVoiceParticipantAvatar
                  key={p.identity}
                  participant={p}
                  sizeClass="h-7 w-7 text-[9px]"
                  speaking={p.isSpeaking}
                />
              ))}
              {stackPreview.overflow > 0 ? (
                <VoiceStackOverflow count={stackPreview.overflow} size="sm" />
              ) : null}
            </span>
            <span className="truncate text-xs font-medium text-[color:var(--tt-text-secondary)]">
              {participantCount === 1
                ? "1 in voice"
                : `${participantCount} in voice`}
            </span>
          </span>
          {membersOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
          )}
        </button>

        {membersOpen ? (
          <div className="border-b border-[color:var(--tt-border)] px-2 py-1.5">
            <TradeRoomGeneralVoiceParticipantList
              voiceSessionRoomId={voice.session.roomId}
              participants={voice.participants}
              compact
              maxListHeightClass="max-h-40"
            />
          </div>
        ) : null}

        <div className="px-3 py-2.5">
          <TradeRoomGeneralVoiceConnectedControls voice={voice} layout="bar" />
        </div>
      </div>
    </div>
  )
}

function VoiceStackOverflow({
  count,
  size = "md",
}: {
  count: number
  size?: "sm" | "md"
}) {
  const dim = size === "sm" ? "h-7 w-7 text-[9px]" : "h-8 w-8 text-[10px]"
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] font-bold text-[color:var(--tt-text-secondary)]",
        dim
      )}
    >
      +{count}
    </div>
  )
}