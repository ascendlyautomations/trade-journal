import type { StoryTextOverlay as ViewOverlay } from "./storyTextOverlay"

/** Row shape stored in `stories.text_overlays` (matches native `StoryTextOverlayRecord`). */
export type PersistedStoryTextOverlay = {
  id: string
  text: string
  x: number
  y: number
  scale: number
  rotation: number
  red: number
  green: number
  blue: number
  alpha: number
  alignment: string
  background: boolean
  background_style?: string
}

export function serializeStoryTextOverlays(
  overlays: ViewOverlay[]
): PersistedStoryTextOverlay[] {
  return overlays
    .filter((o) => o.text.trim().length > 0)
    .map((overlay) => ({
      id: overlay.id,
      text: overlay.text,
      x: overlay.normalizedCenter.x,
      y: overlay.normalizedCenter.y,
      scale: overlay.scale,
      rotation: overlay.rotationRadians,
      red: overlay.textFill.red,
      green: overlay.textFill.green,
      blue: overlay.textFill.blue,
      alpha: overlay.textFill.alpha,
      alignment: overlay.alignment,
      background: overlay.showsBackground,
      background_style: overlay.showsBackground ? "black" : undefined,
    }))
}