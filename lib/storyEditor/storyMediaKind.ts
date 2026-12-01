import { storyMediaIsVideo } from "@/lib/activeStories"

const STORY_VIDEO_MIME = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
])

export function isStoryVideoFile(file: File): boolean {
  const mime = file.type?.toLowerCase() ?? ""
  if (STORY_VIDEO_MIME.has(mime)) return true
  return storyMediaIsVideo(file.name)
}

export function isStoryImageFile(file: File): boolean {
  return !isStoryVideoFile(file)
}