"use client"

import { useEffect, useMemo, useState } from "react"
import {
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  MonitorUp,
  CircleStop,
} from "lucide-react"
import { useTradeRoomBroadcast } from "./useTradeRoomBroadcast.ts"
import {
  setTradeRoomBroadcastScreenCameraOverlayEnabled,
  setTradeRoomBroadcastScreenCameraOverlayPosition,
  setTradeRoomBroadcastScreenOverlayCameraDevice,
  startTradeRoomBroadcastScreenShareWhileLive,
  stopTradeRoomBroadcastScreenShareWhileLive,
  switchTradeRoomBroadcastScreenShareSurface,
  toggleTradeRoomBroadcastMicMuted,
  tradeRoomBroadcastScreenOverlayAvailable,
  tradeRoomBroadcastScreenShareProgramActive,
  tradeRoomBroadcastShareScreenWhileLiveAvailable,
} from "@/lib/livekit/client/tradeRoomBroadcastStore.ts"
import TradeRoomBroadcastOverlayControlGroup from "./TradeRoomBroadcastOverlayControlGroup.tsx"

type Props = {
  showRetry?: boolean
  onRetry?: () => void
  onRequestEnd: () => void
}

const TOOLBAR_BTN =
  "tt-v2-btn-secondary tt-broadcast-host-toolbar__btn inline-flex items-center gap-1.5 px-2.5 py-0 text-xs"

export default function TradeRoomBroadcastHostToolbar({
  showRetry = false,
  onRetry,
  onRequestEnd,
}: Props) {
  const broadcast = useTradeRoomBroadcast()
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([])

  const canShare = tradeRoomBroadcastShareScreenWhileLiveAvailable(broadcast)
  const onScreenProgram = tradeRoomBroadcastScreenShareProgramActive(broadcast)
  const overlayAvailable = tradeRoomBroadcastScreenOverlayAvailable(broadcast)
  const overlayOn = broadcast.screenCameraOverlayEnabled

  const busy =
    broadcast.isBusy ||
    broadcast.screenShareWhileLiveBusy ||
    broadcast.screenCameraOverlayBusy

  const showScreenTools = canShare || onScreenProgram
  const showOverlayTools = overlayAvailable

  useEffect(() => {
    if (!showOverlayTools) return
    let cancelled = false
    const refresh = async () => {
      if (!navigator.mediaDevices?.enumerateDevices) return
      const all = await navigator.mediaDevices.enumerateDevices()
      if (!cancelled) {
        setCameraDevices(all.filter((d) => d.kind === "videoinput"))
      }
    }
    void refresh()
    navigator.mediaDevices?.addEventListener("devicechange", refresh)
    return () => {
      cancelled = true
      navigator.mediaDevices?.removeEventListener("devicechange", refresh)
    }
  }, [showOverlayTools, overlayOn])

  const errors = useMemo(() => {
    const items: string[] = []
    if (broadcast.screenShareWhileLiveError) {
      items.push(broadcast.screenShareWhileLiveError)
    }
    if (broadcast.screenCameraOverlayError) {
      items.push(broadcast.screenCameraOverlayError)
    }
    return items
  }, [broadcast.screenCameraOverlayError, broadcast.screenShareWhileLiveError])

  return (
    <div className="tt-broadcast-host-toolbar">
      <div className="tt-broadcast-host-toolbar__left">
        {showScreenTools ? (
          <div className="tt-broadcast-host-toolbar__group">
            {canShare && !onScreenProgram ? (
              <button
                type="button"
                disabled={busy}
                title="Share your screen with webcam in the corner"
                onClick={() => void startTradeRoomBroadcastScreenShareWhileLive()}
                className="tt-v2-btn-accent-soft tt-broadcast-host-toolbar__btn inline-flex items-center gap-1.5 px-2.5 py-0 text-xs font-semibold"
              >
                <Monitor size={14} />
                Share screen
              </button>
            ) : null}
            {onScreenProgram ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  title="Pick a different window, tab, or screen"
                  onClick={() => void switchTradeRoomBroadcastScreenShareSurface()}
                  className={TOOLBAR_BTN}
                >
                  <MonitorUp size={14} />
                  Change share
                </button>
                <button
                  type="button"
                  disabled={busy}
                  title="Stop screen share and return to camera broadcast"
                  onClick={() => void stopTradeRoomBroadcastScreenShareWhileLive()}
                  className={TOOLBAR_BTN}
                >
                  <MonitorOff size={14} />
                  Stop sharing
                </button>
              </>
            ) : null}
          </div>
        ) : null}

        {showScreenTools && showOverlayTools ? (
          <span className="tt-broadcast-host-toolbar__divider" aria-hidden />
        ) : null}

        {showOverlayTools ? (
          <TradeRoomBroadcastOverlayControlGroup
            layout="toolbar"
            overlayOn={overlayOn}
            busy={busy}
            deviceId={broadcast.screenCameraOverlayDeviceId}
            cameraDevices={cameraDevices}
            position={broadcast.screenCameraOverlayPosition}
            onToggle={(next) =>
              void setTradeRoomBroadcastScreenCameraOverlayEnabled(next)
            }
            onDeviceChange={(id) =>
              void setTradeRoomBroadcastScreenOverlayCameraDevice(id)
            }
            onPositionChange={(pos) =>
              void setTradeRoomBroadcastScreenCameraOverlayPosition(pos)
            }
          />
        ) : null}

        {errors.length > 0 ? (
          <p className="tt-broadcast-host-toolbar__error w-full text-xs">
            {errors.join(" · ")}
          </p>
        ) : null}
      </div>

      <div className="tt-broadcast-host-toolbar__right">
        {showRetry && onRetry ? (
          <button
            type="button"
            disabled={broadcast.isBusy}
            className={TOOLBAR_BTN}
            onClick={() => void onRetry()}
          >
            Retry
          </button>
        ) : null}
        <button
          type="button"
          className={TOOLBAR_BTN}
          onClick={() => void toggleTradeRoomBroadcastMicMuted()}
          title="Browser moderation microphone — does not mute OBS program audio"
        >
          {broadcast.broadcasterMicMuted ? <MicOff size={16} /> : <Mic size={16} />}
          {broadcast.broadcasterMicMuted ? "Mic off" : "Mic on"}
        </button>
        <button
          type="button"
          disabled={broadcast.isBusy}
          className="tt-v2-btn-destructive tt-broadcast-host-toolbar__btn inline-flex items-center gap-1.5 px-2.5 py-0 text-xs font-semibold"
          onClick={onRequestEnd}
        >
          <CircleStop size={16} aria-hidden />
          End broadcast
        </button>
      </div>
    </div>
  )
}