"use client"

import { Video } from "lucide-react"
import TradeRoomBroadcastOverlayPositionPicker from "./TradeRoomBroadcastOverlayPositionPicker.tsx"
import type { ScreenCameraOverlayPosition } from "@/lib/livekit/client/tradeRoomBroadcastScreenOverlayTypes.ts"

type Props = {
  overlayOn: boolean
  busy: boolean
  deviceId: string | null
  cameraDevices: MediaDeviceInfo[]
  position: ScreenCameraOverlayPosition
  onToggle: (next: boolean) => void
  onDeviceChange: (deviceId: string | null) => void
  onPositionChange: (position: ScreenCameraOverlayPosition) => void
  /** `toolbar` — inline in host bar; `panel` — stacked in mini settings popover */
  layout?: "toolbar" | "panel"
}

export default function TradeRoomBroadcastOverlayControlGroup({
  overlayOn,
  busy,
  deviceId,
  cameraDevices,
  position,
  onToggle,
  onDeviceChange,
  onPositionChange,
  layout = "toolbar",
}: Props) {
  const isPanel = layout === "panel"

  return (
    <div
      className={
        isPanel
          ? "tt-broadcast-overlay-controls tt-broadcast-overlay-controls--panel"
          : "tt-broadcast-overlay-controls"
      }
    >
      <div className="tt-broadcast-overlay-controls__head">
        <Video
          size={14}
          className="shrink-0 text-[color:var(--tt-text-secondary)]"
          aria-hidden
        />
        <span className="tt-broadcast-host-toolbar__label whitespace-nowrap">
          Camera overlay
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={overlayOn}
          aria-label="Camera overlay"
          disabled={busy}
          className="tt-broadcast-toolbar-switch tt-broadcast-toolbar-switch--app"
          onClick={() => onToggle(!overlayOn)}
        >
          <span className="tt-broadcast-toolbar-switch-thumb" aria-hidden />
        </button>
      </div>
      {overlayOn ? (
        <div className="tt-broadcast-overlay-controls__config">
          <label className="tt-broadcast-host-toolbar__select-wrap">
            <span className="sr-only">Camera device</span>
            <select
              className="tt-broadcast-host-toolbar__select"
              disabled={busy || cameraDevices.length === 0}
              value={deviceId ?? ""}
              onChange={(e) => onDeviceChange(e.target.value || null)}
            >
              <option value="">Default camera</option>
              {cameraDevices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label?.trim() || "Camera"}
                </option>
              ))}
            </select>
          </label>
          <TradeRoomBroadcastOverlayPositionPicker
            value={position}
            disabled={busy}
            onChange={onPositionChange}
          />
        </div>
      ) : null}
    </div>
  )
}