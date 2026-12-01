import type { SupabaseClient } from "@supabase/supabase-js"
import {
  decodeStoryReplyContent,
  storyReplyPreviewText,
} from "./storyReplyMessage.ts"
import {
  decodeStoryShareContent,
  storySharePreviewText,
} from "./storyShareMessage.ts"
import { sanitizeInboxLastMessagePreview } from "./conversationListPreview.ts"

export const CONVERSATION_UPDATED_EVENT = "tj-conversation-updated"
export const INBOX_PATCHES_STORAGE_KEY = "tj-conversation-inbox-patches"

export type ConversationInboxPatch = {
  conversationId: string
  last_message: string
  last_message_at: string
}

export function conversationTimestampMs(value: string | null | undefined): number {
  if (!value) return 0
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? ms : 0
}

/** True when incoming is newer than or equal to current (never downgrade sort order). */
export function isIncomingInboxTimestampNewerOrEqual(
  incoming: string | null | undefined,
  current: string | null | undefined
): boolean {
  return conversationTimestampMs(incoming) >= conversationTimestampMs(current)
}

export function mergeConversationInboxFields<
  T extends { lastMessage?: string; last_message_at?: string | null },
>(
  current: T,
  incoming: { last_message?: string; last_message_at?: string | null }
): T {
  const incomingAt = incoming.last_message_at
  if (
    incomingAt &&
    !isIncomingInboxTimestampNewerOrEqual(incomingAt, current.last_message_at)
  ) {
    return current
  }

  return {
    ...current,
    ...(incoming.last_message != null
      ? {
          lastMessage: sanitizeInboxLastMessagePreview(incoming.last_message),
        }
      : {}),
    ...(incomingAt ? { last_message_at: incomingAt } : {}),
  }
}

/** Same preview rules as `app/(app)/messages/page.tsx` realtime handler. */
export const DELETED_DM_MESSAGE_PREVIEW = "Message deleted"

export function previewFromMessage(row: {
  content?: string | null
  image_url?: string | null
  audio_url?: string | null
  type?: string | null
  deleted_for_everyone?: boolean | null
  is_system?: boolean | null
}): string {
  if (row.deleted_for_everyone) return ""
  const type = row.type?.trim().toLowerCase() ?? null
  let preview: string
  if (
    type === "story_reply" ||
    ((type === null || type === "text") && decodeStoryReplyContent(row.content))
  ) {
    preview = storyReplyPreviewText(row.content)
  } else if (type === "story_share" || decodeStoryShareContent(row.content)) {
    preview = storySharePreviewText(row.content)
  } else if (type === "voice" || row.audio_url?.trim()) {
    preview = "Voice message"
  } else if (row.image_url) {
    preview = "Image"
  } else if (type === "trade") {
    preview = "Shared a trade"
  } else if (type === "post" || type === "profile_post") {
    preview = "Shared a post"
  } else if (row.content?.trim()) {
    preview = row.content.trim()
  } else {
    preview = "New message"
  }
  return sanitizeInboxLastMessagePreview(preview, type ?? row.type)
}

/** Last non-deleted, non-system message for inbox preview after a delete. */
export function latestConversationPreviewFromMessages(
  messages: readonly {
    deleted_for_everyone?: boolean | null
    is_system?: boolean | null
    created_at?: string | null
    content?: string | null
    image_url?: string | null
    audio_url?: string | null
    type?: string | null
  }[]
): { text: string; at: string } | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]
    if (!msg || msg.deleted_for_everyone || msg.is_system) continue
    const text = previewFromMessage(msg)
    if (!text.trim()) continue
    const at = String(msg.created_at ?? "").trim()
    if (!at) continue
    return { text, at }
  }
  return null
}

export async function updateConversationPreview(
  supabase: SupabaseClient,
  conversationId: string,
  lastMessage: string,
  lastMessageAt?: string
): Promise<string> {
  const at = lastMessageAt ?? new Date().toISOString()
  const { error } = await supabase
    .from("conversations")
    .update({
      last_message: lastMessage,
      last_message_at: at,
    })
    .eq("id", conversationId)

  if (error) {
    console.error("[conversationInboxSync] updateConversationPreview:", error)
  }
  return at
}

function persistInboxPatch(patch: ConversationInboxPatch): boolean {
  if (typeof window === "undefined") return false
  try {
    const patches = readInboxPatches()
    const existing = patches[patch.conversationId]
    if (
      existing &&
      !isIncomingInboxTimestampNewerOrEqual(
        patch.last_message_at,
        existing.last_message_at
      )
    ) {
      return false
    }
    patches[patch.conversationId] = patch
    sessionStorage.setItem(INBOX_PATCHES_STORAGE_KEY, JSON.stringify(patches))
    return true
  } catch {
    /* ignore quota / private mode */
    return false
  }
}

export function readInboxPatches(): Record<string, ConversationInboxPatch> {
  if (typeof window === "undefined") return {}
  try {
    const raw = sessionStorage.getItem(INBOX_PATCHES_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, ConversationInboxPatch>
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

export function clearInboxPatch(conversationId: string) {
  if (typeof window === "undefined") return
  try {
    const patches = readInboxPatches()
    if (!patches[conversationId]) return
    delete patches[conversationId]
    sessionStorage.setItem(INBOX_PATCHES_STORAGE_KEY, JSON.stringify(patches))
  } catch {
    /* ignore */
  }
}

/** Notify inbox list (mounted or later via sessionStorage patches). */
export function dispatchConversationInboxPatch(patch: ConversationInboxPatch) {
  if (!persistInboxPatch(patch)) return
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent(CONVERSATION_UPDATED_EVENT, { detail: patch })
  )
}

export function applyInboxPatchesToConversations<
  T extends {
    id: string
    lastMessage?: string
    last_message_at?: string | null
  },
>(list: T[], patches?: Record<string, ConversationInboxPatch>): T[] {
  const map = patches ?? readInboxPatches()
  if (Object.keys(map).length === 0) return list

  return list.map((c) => {
    const patch = map[String(c.id)]
    if (!patch) return c
    return mergeConversationInboxFields(c, {
      last_message: patch.last_message,
      last_message_at: patch.last_message_at,
    })
  })
}
