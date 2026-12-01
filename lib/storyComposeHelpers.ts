import { validateImageUpload, UPLOAD_MAX_IMAGE_BYTES } from "@/lib/uploadValidation"
import { isStoryVideoFile } from "@/lib/storyEditor/storyMediaKind"

export function createStoryPreviewUrl(file: File): string {
  return URL.createObjectURL(file)
}

export function revokeStoryPreviewUrl(url: string | null | undefined) {
  if (url?.startsWith("blob:")) {
    URL.revokeObjectURL(url)
  }
}

const STORY_VIDEO_MIME = new Set(["video/mp4", "video/quicktime", "video/webm"])

/** Validates and returns null, or an error message for the picker UI. */
export function validateStorySourceFile(file: File): string | null {
  if (isStoryVideoFile(file)) {
    if (!file || file.size === 0) return "File is empty."
    if (file.size > UPLOAD_MAX_IMAGE_BYTES) {
      const maxMb = Math.round(UPLOAD_MAX_IMAGE_BYTES / (1024 * 1024))
      return `Video must be ${maxMb} MB or smaller.`
    }
    const mime = file.type?.toLowerCase() ?? ""
    if (mime && STORY_VIDEO_MIME.has(mime)) return null
    const name = file.name.toLowerCase()
    if (name.endsWith(".mp4") || name.endsWith(".mov") || name.endsWith(".webm")) {
      return null
    }
    return "Unsupported video format. Use MP4 or MOV."
  }
  return validateImageUpload(file)
}
