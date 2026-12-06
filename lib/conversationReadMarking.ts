import { supabase } from "./supabaseClient"
import { isDemoSupabaseBlocked } from "./demo/demoSupabaseGuard"
import {
  dispatchUnreadMessagesRefresh,
} from "./messageUnread"
import { isBackendV2Enabled } from "./backendV2/flags.ts"
import {
  messagingBootstrapCacheKey,
  readMessagingBootstrapCache,
} from "./backendV2/messagingBootstrapCache.ts"
import { patchMessagingInboxAfterThreadRead } from "./backendV2/messagingInboxLocalPatch.ts"

const RECENT_MARK_MS = 8_000
const recentMarks = new Map<string, number>()
const inFlight = new Map<string, Promise<void>>()

function isMissingReadCursorRpc(error: {
  code?: string
  message?: string
}): boolean {
  const message = String(error.message ?? "").toLowerCase()
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    message.includes("could not find the function") ||
    message.includes("schema cache")
  )
}

function markKey(userId: string, conversationId: string): string {
  return `${userId}:${conversationId}`
}

function shouldPatchLocalUnreadAfterMarkRead(): boolean {
  return (
    isBackendV2Enabled("messageThreads") || isBackendV2Enabled("messages")
  )
}

/** Mark inbound conversation messages as seen by the viewer (deduped per conversation). */
export async function markConversationMessagesSeen(
  userId: string,
  conversationId: string
): Promise<void> {
  if (!userId || !conversationId) return
  if (isDemoSupabaseBlocked()) return

  const key = markKey(userId, conversationId)
  const last = recentMarks.get(key)
  if (last != null && Date.now() - last < RECENT_MARK_MS) {
    const pendingRecent = inFlight.get(key)
    if (pendingRecent) return pendingRecent
    if (!shouldPatchLocalUnreadAfterMarkRead()) {
      dispatchUnreadMessagesRefresh()
    }
    return
  }

  const pending = (async () => {
    const { error: cursorError } = await supabase.rpc("mark_conversation_read", {
      p_conversation_id: conversationId,
    })

    if (cursorError) {
      if (!isMissingReadCursorRpc(cursorError)) {
        console.error("[conversationReadMarking] cursor error:", cursorError)
        return
      }

      // Cursor RPC unavailable: fail closed. Never SELECT/update unbounded
      // conversation history via seen_by (Phase 2 Disk IO safety).
      console.error(
        "[conversationReadMarking] mark_conversation_read unavailable; skipping mark-read"
      )
      return
    }

    recentMarks.set(key, Date.now())
    if (shouldPatchLocalUnreadAfterMarkRead()) {
      const cacheKey = messagingBootstrapCacheKey({ userId })
      const cached = readMessagingBootstrapCache(cacheKey)
      const previous =
        cached?.data.conversations.find((c) => c.id === conversationId)
          ?.unread_count ?? 0
      patchMessagingInboxAfterThreadRead({
        userId,
        conversationId,
        previousConversationUnread: previous,
      })
    } else {
      dispatchUnreadMessagesRefresh()
    }
  })()

  inFlight.set(key, pending)
  try {
    await pending
  } finally {
    inFlight.delete(key)
  }
}

export function isConversationReadMarkInFlightOrRecent(
  userId: string,
  conversationId: string
): boolean {
  if (!userId || !conversationId) return false
  const key = markKey(userId, conversationId)
  if (inFlight.has(key)) return true
  const last = recentMarks.get(key)
  return last != null && Date.now() - last < RECENT_MARK_MS
}

export function resetConversationReadMarkingForTests() {
  recentMarks.clear()
  inFlight.clear()
}
