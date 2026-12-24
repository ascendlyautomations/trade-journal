"use client"

import TradeRoomBroadcastViewerTerminationOverlay from "@/app/components/tradeRooms/live/TradeRoomBroadcastViewerTerminationOverlay.tsx"

type Props = {
  accessToken: string | null
}

/** Global mount for viewer broadcast termination + connection-retry modals (all viewports). */
export default function TradeRoomBroadcastGlobalLifecycleOverlay(props: Props) {
  return <TradeRoomBroadcastViewerTerminationOverlay {...props} />
}