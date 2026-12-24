"use client"

import {
  ProfileAvatarLink,
  ProfileUsernameLink,
} from "@/app/components/ProfileLink"
import { cn } from "@/app/components/ui/cn"
import TradeRoomLiveModerationErrorNote from "./TradeRoomLiveModerationErrorNote.tsx"
import TradeRoomLiveParticipantModerationMenu from "./TradeRoomLiveParticipantModerationMenu.tsx"
import type { LiveVoiceParticipantView } from "@/lib/livekit/client/tradeRoomLiveVoiceStore.ts"
import {
  getTradeRoomLiveModerationUiContextSnapshot,
  moderationUiCanActOnMember,
  subscribeTradeRoomLiveModerationUiContext,
} from "@/lib/livekit/client/tradeRoomLiveModerationUiContext.ts"
import { supabase } from "@/lib/supabaseClient.ts"
import { AudioLines, MicOff } from "lucide-react"
import { useEffect, useMemo, useState, useSyncExternalStore } from "react"

type Props = {
  voiceSessionRoomId: string
  participants: LiveVoiceParticipantView[]
  compact?: boolean
  maxListHeightClass?: string
}

export default function TradeRoomGeneralVoiceParticipantList({
  voiceSessionRoomId,
  participants,
  compact = false,
  maxListHeightClass = "max-h-52",
}: Props) {
  const moderationCtx = useSyncExternalStore(
    subscribeTradeRoomLiveModerationUiContext,
    getTradeRoomLiveModerationUiContextSnapshot,
    getTradeRoomLiveModerationUiContextSnapshot
  )
  const [moderationError, setModerationError] = useState<string | null>(null)
  const [avatarByUserId, setAvatarByUserId] = useState<
    Record<string, string | null>
  >({})

  const sorted = useMemo(() => {
    return [...participants].sort((a, b) => {
      if (a.isLocal !== b.isLocal) return a.isLocal ? -1 : 1
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    })
  }, [participants])

  const participantIdSignature = useMemo(() => {
    const ids = [
      ...new Set(sorted.map((p) => p.identity).filter(Boolean)),
    ].sort()
    return ids.join("\u0001")
  }, [sorted])

  useEffect(() => {
    const ids = participantIdSignature
      ? participantIdSignature.split("\u0001").filter(Boolean)
      : []
    if (ids.length === 0) {
      setAvatarByUserId({})
      return
    }
    let cancelled = false
    void (async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, avatar_url")
        .in("id", ids)
      if (cancelled) return
      if (error) {
        console.warn("[live-voice] profile avatars", error.message)
        return
      }
      setAvatarByUserId((prev) => {
        const next = { ...prev }
        for (const row of data ?? []) {
          next[row.id] = row.avatar_url ?? null
        }
        return next
      })
    })()
    return () => {
      cancelled = true
    }
  }, [participantIdSignature])

  if (sorted.length === 0) {
    return (
      <p className="px-1 py-2 text-xs text-[color:var(--tt-text-secondary)]">
        No one in voice yet.
      </p>
    )
  }

  const rowPad = compact ? "py-1" : "py-1.5"
  const avatarSize = "h-8 w-8 text-[10px]"

  return (
    <div className={maxListHeightClass + " overflow-y-auto overscroll-contain"}>
      <TradeRoomLiveModerationErrorNote
        className="mb-1.5"
        message={moderationError}
        onDismiss={() => setModerationError(null)}
      />
      <ul className="space-y-0.5">
        {sorted.map((p) => {
          const showMod =
            !p.isLocal &&
            moderationCtx.accessToken &&
            moderationCtx.roomId === voiceSessionRoomId &&
            (moderationCtx.canModerateRoom || moderationCtx.canManageRoom) &&
            moderationUiCanActOnMember(moderationCtx, p.identity)

          return (
            <li
              key={p.identity}
              className={`tt-general-voice-participant-row flex items-center gap-2 rounded-md px-1 ${rowPad}`}
            >
              <ProfileAvatarLink
                userId={p.identity}
                username={p.name}
                className="shrink-0"
                imgClassName={cn(
                  avatarSize,
                  "rounded-full object-cover ring-2 ring-[color:var(--tt-border)]",
                  p.isSpeaking && "tt-general-voice-participant--speaking"
                )}
                src={avatarByUserId[p.identity]}
              />
              <div className="min-w-0 flex-1">
                <ProfileUsernameLink
                  userId={p.identity}
                  username={p.name}
                  className="block truncate text-sm font-medium leading-tight"
                />
                {p.isLocal ? (
                  <p className="truncate text-[10px] font-medium text-[color:var(--tt-accent)]">
                    You
                  </p>
                ) : null}
              </div>
              <span className="flex w-9 shrink-0 items-center justify-end gap-0.5">
                {p.isSpeaking ? (
                  <AudioLines
                    className="h-3.5 w-3.5 text-[color:var(--tt-accent)]"
                    aria-label="Speaking"
                  />
                ) : null}
                {p.isMuted ? (
                  <MicOff
                    className="h-3.5 w-3.5 text-[color:var(--tt-text-muted)]"
                    aria-label="Muted"
                  />
                ) : null}
              </span>
              {showMod ? (
                <TradeRoomLiveParticipantModerationMenu
                  surface="general-voice"
                  roomId={voiceSessionRoomId}
                  accessToken={moderationCtx.accessToken!}
                  targetUserId={p.identity}
                  targetDisplayName={p.name}
                  liveVoiceKind={moderationCtx.liveVoiceKind}
                  isTargetMuted={p.isMuted}
                  onError={setModerationError}
                  onSuccess={() => setModerationError(null)}
                />
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}