import { publishableTextOverlays, type StoryCanvasState } from "./storyTextOverlay"
import { prepareStoryUploadFile } from "./prepareStoryUploadFile"
import { isStoryVideoFile } from "./storyMediaKind"
import {
  serializeStoryTextOverlays,
  type PersistedStoryTextOverlay,
} from "./storyOverlayPersistence"

export type StoryPublishPayload = {
  uploadFile: File
  textOverlays: PersistedStoryTextOverlay[]
}

/** Image: burn text into export; video: raw upload + JSON overlays (native parity). */
export async function prepareStoryForPublish(
  sourceFile: File,
  canvas: StoryCanvasState,
  canvasSize: { width: number; height: number }
): Promise<StoryPublishPayload> {
  if (canvasSize.width <= 0 || canvasSize.height <= 0) {
    throw new Error("Story editor is still loading")
  }

  const publishable = publishableTextOverlays(canvas.textOverlays)
  if (isStoryVideoFile(sourceFile)) {
    return {
      uploadFile: sourceFile,
      textOverlays: serializeStoryTextOverlays(publishable),
    }
  }

  const uploadFile = await prepareStoryUploadFile(
    sourceFile,
    canvas,
    canvasSize
  )
  return { uploadFile, textOverlays: [] }
}