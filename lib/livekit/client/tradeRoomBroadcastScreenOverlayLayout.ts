import type { ScreenCameraOverlayPosition } from "./tradeRoomBroadcastScreenOverlayTypes.ts"

/** PiP width as a fraction of the fixed broadcast output canvas width (~20–23%). */
export const SCREEN_OVERLAY_PIP_WIDTH_RATIO = 0.215
/** Outer margin as a fraction of the shorter canvas edge. */
export const SCREEN_OVERLAY_MARGIN_RATIO = 0.025
export const SCREEN_OVERLAY_CORNER_RADIUS_PX = 10

/** Fixed 16:9 program canvas long edge (matches compositor output cap). */
export const BROADCAST_COMPOSITE_MAX_LONG_EDGE = 1920

export function broadcastCompositeCanvasSize(): { width: number; height: number } {
  const width = BROADCAST_COMPOSITE_MAX_LONG_EDGE
  const height = Math.round(width * (9 / 16))
  return { width, height }
}

/** Letterbox shared screen content inside the fixed output canvas (contain, no crop). */
export function screenContentLetterboxRect(options: {
  canvasWidth: number
  canvasHeight: number
  sourceWidth: number
  sourceHeight: number
}): { x: number; y: number; width: number; height: number } {
  const { canvasWidth, canvasHeight, sourceWidth, sourceHeight } = options
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    return { x: 0, y: 0, width: canvasWidth, height: canvasHeight }
  }
  const scale = Math.min(canvasWidth / sourceWidth, canvasHeight / sourceHeight)
  const width = Math.max(1, Math.round(sourceWidth * scale))
  const height = Math.max(1, Math.round(sourceHeight * scale))
  return {
    x: Math.round((canvasWidth - width) / 2),
    y: Math.round((canvasHeight - height) / 2),
    width,
    height,
  }
}

export function screenOverlayPipRect(options: {
  canvasWidth: number
  canvasHeight: number
  pipWidth: number
  pipHeight: number
  position: ScreenCameraOverlayPosition
}): { x: number; y: number } {
  const margin =
    Math.min(options.canvasWidth, options.canvasHeight) *
    SCREEN_OVERLAY_MARGIN_RATIO
  const { pipWidth: w, pipHeight: h } = options

  switch (options.position) {
    case "top-left":
      return { x: margin, y: margin }
    case "top-right":
      return { x: options.canvasWidth - w - margin, y: margin }
    case "bottom-left":
      return { x: margin, y: options.canvasHeight - h - margin }
    case "bottom-right":
    default:
      return {
        x: options.canvasWidth - w - margin,
        y: options.canvasHeight - h - margin,
      }
  }
}

export function screenOverlayPipSize(options: {
  canvasWidth: number
  cameraWidth: number
  cameraHeight: number
}): { width: number; height: number } {
  const width = Math.round(options.canvasWidth * SCREEN_OVERLAY_PIP_WIDTH_RATIO)
  const aspect =
    options.cameraWidth > 0 && options.cameraHeight > 0
      ? options.cameraWidth / options.cameraHeight
      : 16 / 9
  const height = Math.round(width / aspect)
  return { width, height }
}
