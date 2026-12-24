"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  MonitorUp,
  Radio,
  Settings2,
  CircleStop,
  Maximize2,
  Video,
  VideoOff,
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
  streamTitle: string
  connLabel: string
  connectionClass: string
  elapsedDisplay: string
  obsHostPrivatePrep: boolean
  statusBanner: string | null
  showRetry: boolean
  onRetry: () => void
  onExpand: () => void
  onRequestEnd: () => void
  confirmEnd: boolean
  onConfirmEnd: () => void
  onCancelEnd: () => void
  isBusy: boolean
  bindPreview: (el: HTMLVideoElement | null) => void
  className?: string
}

export default function TradeRoomBroadcastHostMiniPlayer({
  streamTitle,
  connLabel,
  connectionClass,
  elapsedDisplay,
  obsHostPrivatePrep,
  statusBanner,
  showRetry,
  onRetry,
  onExpand,
  onRequestEnd,
  confirmEnd,
  onConfirmEnd,
  onCancelEnd,
  isBusy,
  bindPreview,
  className = "",
}: Props) {
  const broadcast = useTradeRoomBroadcast()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([])
  const settingsRef = useRef<HTMLDivElement>(null)

  const canShare = tradeRoomBroadcastShareScreenWhileLiveAvailable(broadcast)
  const onScreenProgram = tradeRoomBroadcastScreenShareProgramActive(broadcast)
  const overlayAvailable = tradeRoomBroadcastScreenOverlayAvailable(broadcast)
  const overlayOn = broadcast.screenCameraOverlayEnabled

  const busy =
    isBusy ||
    broadcast.screenShareWhileLiveBusy ||
    broadcast.screenCameraOverlayBusy

  useEffect(() => {
    if (!settingsOpen) return
    const onDoc = (e: MouseEvent) => {
      if (!settingsRef.current?.contains(e.target as Node)) {
        setSettingsOpen(false)
      }
    }
    document.addEventListener("mousedown", onDoc)
    return () => document.removeEventListener("mousedown", onDoc)
  }, [settingsOpen])

  useEffect(() => {
    if (!settingsOpen || !overlayAvailable) return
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
  }, [settingsOpen, overlayAvailable])

  const errors = useMemo(() => {
    const items: string[] = []
    if (broadcast.screenShareWhileLiveError) items.push(broadcast.screenShareWhileLiveError)
    if (broadcast.screenCameraOverlayError) items.push(broadcast.screenCameraOverlayError)
    return items
  }, [broadcast.screenCameraOverlayError, broadcast.screenShareWhileLiveError])

  return (
    <div className={`tt-broadcast-host-mini ${className}`}>
      <div className="relative aspect-video bg-black">
        <video
          ref={bindPreview}
          data-tt-broadcast-media="true"
          className="h-full w-full object-contain"
          autoPlay
          muted
          playsInline
        />
        <span
          className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
            obsHostPrivatePrep
              ? "tt-broadcast-prep-pill"
              : "bg-[color:var(--tt-danger)] text-white"
          }`}
        >
          {!obsHostPrivatePrep ? <Radio className="h-3 w-3" aria-hidden /> : null}
          {obsHostPrivatePrep ? "PREP" : "LIVE"}
        </span>
        <span className="absolute right-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white/90">
          {broadcast.localViewerCount} watching
        </span>
        {statusBanner ? (
          <div className="absolute inset-x-0 bottom-0 bg-black/85 px-2 py-1.5 text-[10px] leading-snug text-amber-100">
            {statusBanner}
          </div>
        ) : null}
      </div>

      <div className="tt-broadcast-mini-meta border-t border-[color:var(--tt-border)] px-2.5 py-2">
        <p className="truncate text-xs font-semibold text-[color:var(--tt-text)]">
          {streamTitle}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]">
          <span className={connectionClass}>{connLabel}</span>
          <span className="text-[color:var(--tt-text-muted)]">{elapsedDisplay}</span>
        </p>
      </div>

      <div className="flex items-center gap-1.5 border-t border-[color:var(--tt-border)] px-2 py-1.5">
        <button
          type="button"
          disabled={busy}
          className="tt-v2-btn-secondary tt-broadcast-mini-icon-btn"
          aria-label={broadcast.broadcasterMicMuted ? "Unmute host mic" : "Mute host mic"}
          onClick={() => void toggleTradeRoomBroadcastMicMuted()}
        >
          {broadcast.broadcasterMicMuted ? <MicOff size={16} /> : <Mic size={16} />}
        </button>

        {overlayAvailable ? (
          <button
            type="button"
            disabled={busy}
            aria-label={overlayOn ? "Camera overlay on" : "Camera overlay off"}
            title="Camera overlay"
            className={`tt-v2-btn-secondary tt-broadcast-mini-icon-btn ${
              overlayOn ? "tt-broadcast-mini-overlay-btn--on" : ""
            }`}
            onClick={() =>
              void setTradeRoomBroadcastScreenCameraOverlayEnabled(!overlayOn)
            }
          >
            {overlayOn ? <Video size={16} /> : <VideoOff size={16} />}
          </button>
        ) : null}

        {canShare && !onScreenProgram ? (
          <button
            type="button"
            disabled={busy}
            title="Share your screen"
            className="tt-v2-btn-secondary tt-broadcast-mini-icon-btn"
            onClick={() => void startTradeRoomBroadcastScreenShareWhileLive()}
          >
            <Monitor size={16} />
          </button>
        ) : null}
        {onScreenProgram ? (
          <>
            <button
              type="button"
              disabled={busy}
              title="Change shared screen"
              className="tt-v2-btn-secondary tt-broadcast-mini-icon-btn"
              onClick={() => void switchTradeRoomBroadcastScreenShareSurface()}
            >
              <MonitorUp size={16} />
            </button>
            <button
              type="button"
              disabled={busy}
              title="Stop screen share and return to camera"
              className="tt-v2-btn-secondary tt-broadcast-mini-icon-btn"
              onClick={() => void stopTradeRoomBroadcastScreenShareWhileLive()}
            >
              <MonitorOff size={16} />
            </button>
          </>
        ) : null}

        {showRetry ? (
          <button
            type="button"
            disabled={busy}
            className="tt-v2-btn-secondary ml-auto px-2 py-1 text-[10px]"
            onClick={() => void onRetry()}
          >
            Retry
          </button>
        ) : null}

        <div className={`relative ${showRetry ? "" : "ml-auto"}`} ref={settingsRef}>
          <button
            type="button"
            className="tt-v2-btn-secondary tt-broadcast-mini-icon-btn"
            aria-expanded={settingsOpen}
            aria-label="Broadcast settings"
            onClick={() => setSettingsOpen((v) => !v)}
          >
            <Settings2 size={16} />
          </button>
          {settingsOpen ? (
            <div className="tt-broadcast-host-toolbar__overflow tt-broadcast-mini-settings">
              {overlayAvailable ? (
                <TradeRoomBroadcastOverlayControlGroup
                  layout="panel"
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
              ) : (
                <p className="text-[10px] text-[color:var(--tt-text-muted)]">
                  Start screen sharing to use camera overlay settings.
                </p>
              )}
              {onScreenProgram ? (
                <button
                  type="button"
                  disabled={busy}
                  className="tt-v2-btn-secondary w-full justify-center px-2 py-1 text-[10px]"
                  onClick={() => {
                    void switchTradeRoomBroadcastScreenShareSurface()
                    setSettingsOpen(false)
                  }}
                >
                  Change share…
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {errors.length > 0 ? (
        <p className="px-2.5 pb-1 text-[10px] text-[color:var(--tt-accent)]">
          {errors.join(" · ")}
        </p>
      ) : null}

      <div className="flex gap-2 border-t border-[color:var(--tt-border)] px-2 py-2">
        <button
          type="button"
          className="tt-v2-btn-secondary tt-broadcast-mini-footer-btn flex-1"
          onClick={onExpand}
        >
          <Maximize2 size={14} />
          Expand
        </button>
        <button
          type="button"
          disabled={isBusy}
          className="tt-v2-btn-destructive tt-broadcast-mini-footer-btn flex-1 font-semibold"
          onClick={onRequestEnd}
        >
          <CircleStop size={14} />
          End
        </button>
      </div>

      {confirmEnd ? (
        <div className="tt-broadcast-host-end-confirm border-t p-2.5 text-xs">
          End broadcast for everyone? Stops the server session and revokes streaming
          credentials.
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={isBusy}
              className="tt-v2-btn-destructive flex-1 px-2 py-1.5 disabled:opacity-50"
              onClick={() => void onConfirmEnd()}
            >
              End broadcast
            </button>
            <button
              type="button"
              className="tt-v2-btn-secondary flex-1 px-2 py-1.5"
              onClick={onCancelEnd}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}