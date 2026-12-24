"use client"

import { ConnectionState } from "livekit-client"
import { tradeRoomGeneralVoiceConnectionLabel } from "@/lib/livekit/client/tradeRoomGeneralVoiceConnectionLabel.ts"
import { cn } from "@/app/components/ui/cn"

type Props = {
  connectionState: ConnectionState
  canPublish: boolean
  isBusy: boolean
  micPublishRestricted: boolean
  isMicrophoneEnabled: boolean
  className?: string
}

export default function TradeRoomGeneralVoiceConnectionStatus({
  connectionState,
  canPublish,
  isBusy,
  micPublishRestricted,
  isMicrophoneEnabled,
  className,
}: Props) {
  const label = tradeRoomGeneralVoiceConnectionLabel({
    connectionState,
    canPublish,
    isBusy,
    micPublishRestricted,
    isMicrophoneEnabled,
  })

  const connected = connectionState === ConnectionState.Connected && !isBusy
  const pending =
    connectionState === ConnectionState.Connecting ||
    connectionState === ConnectionState.Reconnecting ||
    connectionState === ConnectionState.SignalReconnecting ||
    isBusy
  const disconnected = connectionState === ConnectionState.Disconnected

  return (
    <p
      className={cn(
        "flex min-w-0 items-center gap-1.5 text-[11px] leading-snug text-[color:var(--tt-text-secondary)]",
        className
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 shrink-0 rounded-full",
          connected && "bg-[color:var(--tt-positive)]",
          pending && "bg-[color:var(--tt-warning)]",
          disconnected && "bg-[color:var(--tt-negative)]",
          !connected && !pending && !disconnected && "bg-[color:var(--tt-text-muted)]"
        )}
        aria-hidden
      />
      <span className="truncate">{label}</span>
    </p>
  )
}