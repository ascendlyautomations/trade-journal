"use client"

import type { ScreenCameraOverlayPosition } from "@/lib/livekit/client/tradeRoomBroadcastScreenOverlayTypes.ts"
import { SCREEN_CAMERA_OVERLAY_POSITIONS } from "@/lib/livekit/client/tradeRoomBroadcastScreenOverlayTypes.ts"

const CORNER_CLASS: Record<ScreenCameraOverlayPosition, string> = {
  "top-left": "tt-broadcast-overlay-corner--tl",
  "top-right": "tt-broadcast-overlay-corner--tr",
  "bottom-left": "tt-broadcast-overlay-corner--bl",
  "bottom-right": "tt-broadcast-overlay-corner--br",
}

const CORNER_TITLE: Record<ScreenCameraOverlayPosition, string> = {
  "top-left": "Top left",
  "top-right": "Top right",
  "bottom-left": "Bottom left",
  "bottom-right": "Bottom right",
}

type Props = {
  value: ScreenCameraOverlayPosition
  disabled?: boolean
  onChange: (position: ScreenCameraOverlayPosition) => void
  className?: string
}

export default function TradeRoomBroadcastOverlayPositionPicker({
  value,
  disabled,
  onChange,
  className = "",
}: Props) {
  return (
    <div
      className={`tt-broadcast-overlay-position-picker ${className}`}
      role="radiogroup"
      aria-label="Camera overlay position"
    >
      <div className="tt-broadcast-overlay-position-picker__frame" aria-hidden>
        {SCREEN_CAMERA_OVERLAY_POSITIONS.map((pos) => {
          const selected = value === pos
          return (
            <button
              key={pos}
              type="button"
              role="radio"
              aria-checked={selected}
              title={CORNER_TITLE[pos]}
              disabled={disabled}
              onClick={() => onChange(pos)}
              className={`tt-broadcast-overlay-corner ${CORNER_CLASS[pos]} ${
                selected ? "tt-broadcast-overlay-corner--active" : ""
              }`}
            />
          )
        })}
      </div>
    </div>
  )
}