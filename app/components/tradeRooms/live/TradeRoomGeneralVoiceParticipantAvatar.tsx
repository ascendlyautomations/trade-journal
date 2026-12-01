"use client"

import { SafeProfileAvatar } from "@/app/components/SafeProfileAvatar.tsx"
import type { LiveVoiceParticipantView } from "@/lib/livekit/client/tradeRoomLiveVoiceStore.ts"
import { cn } from "@/app/components/ui/cn"

function initialsFromDisplayName(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return "?"
  const parts = trimmed.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  const a = parts[0][0] ?? ""
  const b = parts[parts.length - 1][0] ?? ""
  return (a + b).toUpperCase() || "?"
}

function avatarHueFromIdentity(identity: string): number {
  let h = 0
  for (let i = 0; i < identity.length; i += 1) {
    h = (h + identity.charCodeAt(i) * (i + 1)) % 360
  }
  return h
}

type Props = {
  participant: LiveVoiceParticipantView
  avatarUrl?: string | null
  sizeClass: string
  speaking?: boolean
}

export default function TradeRoomGeneralVoiceParticipantAvatar({
  participant,
  avatarUrl,
  sizeClass,
  speaking = false,
}: Props) {
  const initials = initialsFromDisplayName(participant.name)
  const hue = avatarHueFromIdentity(participant.identity)
  const fallback = (
    <div
      className="flex h-full w-full items-center justify-center font-semibold text-white/95"
      style={{ backgroundColor: `hsla(${hue}, 42%, 38%, 0.9)` }}
    >
      <span className="select-none leading-none">{initials}</span>
    </div>
  )

  return (
    <div
      className={cn(
        "shrink-0",
        sizeClass,
        speaking && "tt-general-voice-participant--speaking"
      )}
      title={participant.name}
      aria-hidden
    >
      <SafeProfileAvatar
        src={avatarUrl ?? null}
        alt=""
        className={cn(
          sizeClass,
          "rounded-full object-cover ring-2 ring-[color:var(--tt-border)] ring-offset-1 ring-offset-[color:var(--tt-surface-nested)]"
        )}
        fallback={fallback}
      />
    </div>
  )
}