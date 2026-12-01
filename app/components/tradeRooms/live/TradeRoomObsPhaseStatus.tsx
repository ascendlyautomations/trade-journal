"use client"

import { useTradeRoomBroadcast } from "./useTradeRoomBroadcast.ts"
import {
  tradeRoomObsHostUiPhaseLabel,
  tradeRoomObsStudioPhaseLabel,
} from "@/lib/livekit/client/tradeRoomObsHostUiLabels.ts"

type Props = {
  className?: string
}

/** Read-only OBS phase chip tied to `tradeRoomBroadcastStore` (no parallel lifecycle). */
export default function TradeRoomObsPhaseStatus({ className = "" }: Props) {
  const broadcast = useTradeRoomBroadcast()
  const primary = tradeRoomObsHostUiPhaseLabel(broadcast.obsHostUiPhase)
  const secondary = broadcast.obsStudio
    ? tradeRoomObsStudioPhaseLabel(broadcast.obsStudio.phase)
    : null

  if (!primary && !secondary) return null

  const isLive = broadcast.obsHostUiPhase === "public"
  const isError = broadcast.obsHostUiPhase === "error"

  return (
    <div className={`flex flex-col gap-1 text-xs ${className}`}>
      {primary ? (
        <span
          className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 font-semibold ${
            isLive
              ? "tt-broadcast-live-pill"
              : isError
                ? "tt-broadcast-obs-phase--error"
                : "tt-broadcast-prep-pill"
          }`}
        >
          {primary}
        </span>
      ) : null}
      {secondary && secondary !== primary ? (
        <span className="text-[color:var(--tt-text-secondary)]">{secondary}</span>
      ) : null}
    </div>
  )
}