import type { StoryCanvasState } from "./storyTextOverlay"

/** Local draft has meaningful edits beyond the picked file defaults. */
export function storyEditorHasUnsavedDraft(canvas: StoryCanvasState): boolean {
  if (
    canvas.textOverlays.some((overlay) => overlay.text.trim().length > 0)
  ) {
    return true
  }
  if (Math.abs(canvas.imageScale - 1) > 0.001) return true
  if (
    Math.abs(canvas.imageOffset.width) > 0.5 ||
    Math.abs(canvas.imageOffset.height) > 0.5
  ) {
    return true
  }
  return false
}