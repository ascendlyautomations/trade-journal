export const STORY_MAX_VIDEO_SECONDS = 10

export const STORY_VIDEO_DURATION_MESSAGE =
  "Story videos can be up to 10 seconds."

/** Resolve duration from a local object URL or blob file (browser editor preflight). */
export function readStoryVideoDurationSeconds(
  mediaUrl: string
): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video")
    video.preload = "metadata"
    video.muted = true
    video.playsInline = true

    const cleanup = () => {
      video.removeAttribute("src")
      video.load()
    }

    video.onloadedmetadata = () => {
      const seconds = video.duration
      cleanup()
      if (!Number.isFinite(seconds) || seconds <= 0) {
        reject(new Error("Couldn't read this video."))
        return
      }
      resolve(seconds)
    }
    video.onerror = () => {
      cleanup()
      reject(new Error("Couldn't read this video."))
    }
    video.src = mediaUrl
  })
}

export function storyVideoDurationExceedsLimit(seconds: number): boolean {
  return seconds > STORY_MAX_VIDEO_SECONDS + 0.05
}