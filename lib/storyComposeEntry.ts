import { isStoryVideoFile } from "@/lib/storyEditor/storyMediaKind"
import {
  readStoryVideoDurationSeconds,
  storyVideoDurationExceedsLimit,
  STORY_VIDEO_DURATION_MESSAGE,
} from "@/lib/storyMediaDuration"

export async function validateStoryVideoDurationForPreview(
  file: File,
  previewUrl: string
): Promise<string | null> {
  if (!isStoryVideoFile(file)) return null
  try {
    const seconds = await readStoryVideoDurationSeconds(previewUrl)
    if (storyVideoDurationExceedsLimit(seconds)) {
      return STORY_VIDEO_DURATION_MESSAGE
    }
    return null
  } catch {
    return "Couldn't read this video."
  }
}