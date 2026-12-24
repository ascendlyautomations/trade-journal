"use client"

import { useCallback, useState } from "react"
import { MonitorOff, UserX, Timer, WifiOff } from "lucide-react"
import { useTradeRoomBroadcast } from "./useTradeRoomBroadcast.ts"
import {
  acknowledgeTradeRoomBroadcastStreamEnded,
  acknowledgeTradeRoomBroadcastViewerRemoval,
  acknowledgeViewerBroadcastConnectionLost,
  presentTradeRoomBroadcastStreamEndedNotice,
} from "@/lib/livekit/client/tradeRoomBroadcastStore.ts"
import { BroadcastNoActiveStreamError } from "@/lib/livekit/client/tradeRoomBroadcastErrors.ts"
import { openTradeRoomBroadcastViewerStudio } from "@/lib/livekit/client/tradeRoomBroadcastStudioNavigation.ts"
import {
  BROADCAST_DURATION_LIMIT_VIEWER_MESSAGE,
  VIEWER_BROADCAST_ENDED_TITLE,
  VIEWER_BROADCAST_REMOVAL_BLOCKED_MESSAGE,
  VIEWER_BROADCAST_REMOVAL_MESSAGE,
  VIEWER_BROADCAST_REMOVAL_TITLE,
  isViewerBroadcastDurationEndedMessage,
  viewerBroadcastEndedMessage,
} from "@/lib/livekit/client/tradeRoomBroadcastViewerTerminationCopy.ts"
import TradeRoomBroadcastViewerTerminationModal from "./TradeRoomBroadcastViewerTerminationModal.tsx"
import TradeRoomBroadcastViewerConnectionLostModal from "./TradeRoomBroadcastViewerConnectionLostModal.tsx"

type Props = {
  accessToken: string | null
}

/**
 * App-scoped viewer lifecycle modals (stream ended, removal, connection retry).
 * Shown above studio/mini chrome; survives studio dismiss.
 */
export default function TradeRoomBroadcastViewerTerminationOverlay({
  accessToken,
}: Props) {
  const broadcast = useTradeRoomBroadcast()
  const [reconnectBusy, setReconnectBusy] = useState(false)

  const removal = broadcast.viewerStreamRemovalNotice
  const streamEnded = broadcast.viewerStreamEndedNotice
  const connectionLost = broadcast.viewerBroadcastConnectionLost

  const onAckRemoval = useCallback(() => {
    acknowledgeTradeRoomBroadcastViewerRemoval()
  }, [])

  const onAckStreamEnded = useCallback(() => {
    acknowledgeTradeRoomBroadcastStreamEnded()
  }, [])

  const onRetryConnection = useCallback(async () => {
    if (!connectionLost || !accessToken || reconnectBusy) return
    const { roomId, sessionId } = connectionLost
    setReconnectBusy(true)
    acknowledgeViewerBroadcastConnectionLost()
    try {
      await openTradeRoomBroadcastViewerStudio({
        roomId,
        accessToken,
        viewerUserId: broadcast.viewerUserId,
      })
    } catch (err) {
      if (err instanceof BroadcastNoActiveStreamError) {
        presentTradeRoomBroadcastStreamEndedNotice(sessionId)
      }
    } finally {
      setReconnectBusy(false)
    }
  }, [
    accessToken,
    broadcast.viewerUserId,
    connectionLost,
    reconnectBusy,
  ])

  if (removal) {
    const blocked = removal.kind === "banned"
    return (
      <TradeRoomBroadcastViewerTerminationModal
        open
        title={VIEWER_BROADCAST_REMOVAL_TITLE}
        message={
          blocked
            ? VIEWER_BROADCAST_REMOVAL_BLOCKED_MESSAGE
            : VIEWER_BROADCAST_REMOVAL_MESSAGE
        }
        icon={<UserX size={22} strokeWidth={2} />}
        onAck={onAckRemoval}
      />
    )
  }

  if (streamEnded) {
    const msg = viewerBroadcastEndedMessage(streamEnded.message)
    const duration = isViewerBroadcastDurationEndedMessage(streamEnded.message)
    return (
      <TradeRoomBroadcastViewerTerminationModal
        open
        title={VIEWER_BROADCAST_ENDED_TITLE}
        message={duration ? BROADCAST_DURATION_LIMIT_VIEWER_MESSAGE : msg}
        icon={
          duration ? (
            <Timer size={22} strokeWidth={2} />
          ) : (
            <MonitorOff size={22} strokeWidth={2} />
          )
        }
        onAck={onAckStreamEnded}
      />
    )
  }

  if (connectionLost) {
    return (
      <TradeRoomBroadcastViewerConnectionLostModal
        open
        busy={reconnectBusy}
        hasToken={Boolean(accessToken)}
        onRetry={() => void onRetryConnection()}
        onClose={() => acknowledgeViewerBroadcastConnectionLost()}
        icon={<WifiOff size={22} strokeWidth={2} />}
      />
    )
  }

  return null
}