import {
  decodeStoryReplyContent,
  STORY_REPLY_MESSAGE_TYPE,
  storyReplyPreviewText,
} from "./storyReplyMessage.ts"
import {
  decodeStoryShareContent,
  storySharePreviewText,
} from "./storyShareMessage.ts"
function looksLikeJsonObject(raw: string): boolean {
  const t = raw.trim()
  return t.startsWith("{") && t.endsWith("}")
}

/**
 * Human-readable inbox preview from `conversations.last_message` (+ optional type).
 * Never surfaces raw JSON payloads.
 */
export function sanitizeInboxLastMessagePreview(
  storedContent: string | null | undefined,
  messageType?: string | null
): string {
  const trimmed = storedContent?.trim() ?? ""
  if (!trimmed) return storedContent ?? ""
  if (trimmed === "Message deleted") return ""

  const type = messageType?.trim().toLowerCase() ?? null

  if (type === STORY_REPLY_MESSAGE_TYPE || decodeStoryReplyContent(trimmed)) {
    return storyReplyPreviewText(trimmed, "Replied to a story")
  }

  if (
    type === "story_share" ||
    decodeStoryShareContent(trimmed)
  ) {
    return storySharePreviewText(trimmed)
  }

  if (type === "voice") return "Voice message"
  if (type === "trade") return "Shared a trade"
  if (type === "post" || type === "profile_post") return "Shared a post"
  if (type === "reel") return "Shared a clip"
  if (type === "achievement_post") return "Shared an achievement"

  if (looksLikeJsonObject(trimmed)) {
    const storyReply = decodeStoryReplyContent(trimmed)
    if (storyReply) return storyReplyPreviewText(trimmed, "Replied to a story")
    const storyShare = decodeStoryShareContent(trimmed)
    if (storyShare) return storySharePreviewText(trimmed)
    return "New message"
  }

  return trimmed
}
