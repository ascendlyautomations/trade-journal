import type { RealtimeChannel } from "@supabase/supabase-js"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"
import { supabase } from "@/lib/supabaseClient"
import { isPostgresChangesWatchEnabled } from "@/lib/realtimePublicationPolicy.ts"
import { realtimeChannelsToReplace } from "@/lib/messages/realtimeChannelTopic.ts"
import {
  dispatchUnreadMessagesRefresh,
} from "@/lib/messageUnread"
import {
  messagingBootstrapCacheKey,
  readMessagingBootstrapCache,
} from "@/lib/backendV2/messagingBootstrapCache.ts"
import { isBackendV2Enabled } from "@/lib/backendV2/flags.ts"
import { loadMessagingBootstrapForUser } from "@/lib/backendV2/messagingBootstrapRepository.ts"
import { patchSessionBadges } from "@/lib/backendV2/sessionBootstrapCache.ts"
import { MESSAGING_DM_UNREAD_LOCAL_PATCH } from "@/lib/backendV2/messagingInboxLocalPatch.ts"
import {
  patchMessagingInboxAfterIncomingMessage,
  patchMessagingInboxAfterThreadRead,
  shouldUseMessagingLocalUnreadPatch,
} from "@/lib/backendV2/messagingInboxLocalPatch.ts"
import { isConversationReadMarkInFlightOrRecent } from "@/lib/conversationReadMarking.ts"

export type MessagingInboxInsertRow = {
  conversation_id?: string
  sender_id?: string
  content?: string | null
  created_at?: string | null
  image_url?: string | null
  audio_url?: string | null
  type?: string | null
}

type InboxInsertListener = (row: MessagingInboxInsertRow) => void

type SessionEntry = {
  channel: RealtimeChannel
  retains: number
  inboxListeners: Set<InboxInsertListener>
  reconnectTimer: ReturnType<typeof setTimeout> | null
  lastReadSignatureByConversation: Map<string, string>
}

const sessionsByUser = new Map<string, SessionEntry>()
const activeConversationByUser = new Map<string, string | null>()

const RECONNECT_RECONCILE_MS = 1_500

/** Open DM thread — suppress unread bumps while the viewer is on that conversation. */
export function setMessagingRealtimeActiveConversation(
  userId: string,
  conversationId: string | null
): void {
  if (!userId) return
  activeConversationByUser.set(userId, conversationId)
}

function channelName(userId: string): string {
  return `messaging-realtime-${userId}`
}

function dispatchInboxInsert(userId: string, row: MessagingInboxInsertRow): void {
  sessionsByUser.get(userId)?.inboxListeners.forEach((listener) => {
    listener(row)
  })
}

function readCursorSignature(record: Record<string, unknown>): string {
  const at = String(record.last_read_at ?? "")
  const msg = String(record.last_read_message_id ?? "")
  const updated = String(record.updated_at ?? "")
  return `${at}|${msg}|${updated}`
}

function isReadCursorFieldChange(
  record: Record<string, unknown> | null | undefined,
  old: Record<string, unknown> | null | undefined
): boolean {
  if (!record) return false
  if (!old) {
    return (
      record.last_read_at != null || record.last_read_message_id != null
    )
  }
  return (
    record.last_read_at !== old.last_read_at ||
    record.last_read_message_id !== old.last_read_message_id
  )
}

function handleReadCursorChange(
  userId: string,
  record: Record<string, unknown>,
  entry: SessionEntry
): void {
  const rowUserId = String(record.user_id ?? "").trim()
  if (rowUserId !== userId) return

  const conversationId = String(record.conversation_id ?? "").trim()
  if (!conversationId) return

  const signature = readCursorSignature(record)
  const prevSig = entry.lastReadSignatureByConversation.get(conversationId)
  if (prevSig === signature) return
  entry.lastReadSignatureByConversation.set(conversationId, signature)

  if (!shouldUseMessagingLocalUnreadPatch()) {
    dispatchUnreadMessagesRefresh()
    return
  }

  const cacheKey = messagingBootstrapCacheKey({ userId })
  const cached = readMessagingBootstrapCache(cacheKey)
  const previous =
    cached?.data.conversations.find((c) => c.id === conversationId)
      ?.unread_count ?? 0

  const locallyCleared = previous === 0
  if (
    locallyCleared &&
    isConversationReadMarkInFlightOrRecent(userId, conversationId)
  ) {
    return
  }

  patchMessagingInboxAfterThreadRead({
    userId,
    conversationId,
    previousConversationUnread: previous,
  })
}

function handleInboxMessageInsert(userId: string, row: MessagingInboxInsertRow): void {
  const conversationId = row.conversation_id?.trim()
  if (!conversationId || row.sender_id === userId) return

  const incrementUnread =
    activeConversationByUser.get(userId) !== conversationId

  if (shouldUseMessagingLocalUnreadPatch()) {
    const cacheKey = messagingBootstrapCacheKey({ userId })
    const cached = readMessagingBootstrapCache(cacheKey)
    const inBootstrap = Boolean(
      cached?.data.conversations.some((c) => c.id === conversationId)
    )
    if (inBootstrap) {
      patchMessagingInboxAfterIncomingMessage({
        userId,
        conversationId,
        incrementUnread,
        lastMessageAt: row.created_at ?? null,
        lastMessagePreview: row.content ?? null,
      })
    } else if (cached) {
      patchMessagingInboxAfterIncomingMessage({
        userId,
        conversationId,
        incrementUnread,
        lastMessageAt: row.created_at ?? null,
        lastMessagePreview: row.content ?? null,
      })
    } else {
      patchMessagingInboxAfterIncomingMessage({
        userId,
        conversationId,
        incrementUnread,
        lastMessageAt: row.created_at ?? null,
        lastMessagePreview: row.content ?? null,
      })
    }
  } else {
    dispatchUnreadMessagesRefresh()
  }

  dispatchInboxInsert(userId, row)
}

function scheduleReconnectReconcile(userId: string, entry: SessionEntry): void {
  if (entry.reconnectTimer) clearTimeout(entry.reconnectTimer)
  entry.reconnectTimer = setTimeout(() => {
    entry.reconnectTimer = null
    void reconcileMessagingAfterReconnect(userId)
  }, RECONNECT_RECONCILE_MS)
}

async function reconcileMessagingAfterReconnect(userId: string): Promise<void> {
  if (!shouldUseMessagingLocalUnreadPatch()) return
  if (!isBackendV2Enabled("messages")) return
  if (isDemoSupabaseBlocked()) return
  try {
    const result = await loadMessagingBootstrapForUser(supabase, userId, {
      force: true,
      markMessageNotificationsRead: false,
      caller: "messagingRealtimeSession.reconnect",
    })
    const total = result.bootstrap.data.dm_unread_total ?? 0
    patchSessionBadges(userId, { dm_unread: total })
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(MESSAGING_DM_UNREAD_LOCAL_PATCH, {
          detail: { userId, dmUnread: total },
        })
      )
    }
  } catch (error) {
    console.error("[messagingRealtimeSession] reconnect reconcile failed:", error)
  }
}

function ensureChannel(userId: string): SessionEntry {
  let entry = sessionsByUser.get(userId)
  if (entry) return entry

  const topic = channelName(userId)
  const channel = supabase.channel(topic)

  channel.on(
    "postgres_changes",
    { event: "INSERT", schema: "public", table: "messages" },
    (payload) => {
      handleInboxMessageInsert(userId, payload.new as MessagingInboxInsertRow)
    }
  )

  if (isPostgresChangesWatchEnabled("conversation_member_preferences")) {
    const applyPrefs = (payload: {
      new: Record<string, unknown>
      old?: Record<string, unknown>
    }) => {
      if (!isReadCursorFieldChange(payload.new, payload.old)) return
      const current = sessionsByUser.get(userId)
      if (!current) return
      handleReadCursorChange(userId, payload.new, current)
    }

    channel.on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "conversation_member_preferences",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        applyPrefs({
          new: (payload.new ?? {}) as Record<string, unknown>,
          old: (payload.old ?? {}) as Record<string, unknown>,
        })
      }
    )

    channel.on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "conversation_member_preferences",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        const record = (payload.new ?? {}) as Record<string, unknown>
        if (!isReadCursorFieldChange(record, null)) return
        const current = sessionsByUser.get(userId)
        if (!current) return
        handleReadCursorChange(userId, record, current)
      }
    )
  }

  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      const current = sessionsByUser.get(userId)
      if (current) scheduleReconnectReconcile(userId, current)
    }
  })

  entry = {
    channel,
    retains: 0,
    inboxListeners: new Set(),
    reconnectTimer: null,
    lastReadSignatureByConversation: new Map(),
  }
  sessionsByUser.set(userId, entry)
  return entry
}

function maybeTeardown(userId: string): void {
  const entry = sessionsByUser.get(userId)
  if (!entry) return
  if (entry.retains > 0 || entry.inboxListeners.size > 0) return
  if (entry.reconnectTimer) clearTimeout(entry.reconnectTimer)
  void supabase.removeChannel(entry.channel)
  sessionsByUser.delete(userId)
}

/**
 * Keeps one messaging realtime channel alive for nav badges + dm-read sync
 * (matches iOS `dm-read:{userId}` intent; inbox INSERT for off-route badges).
 */
export function retainMessagingRealtimeSession(userId: string): () => void {
  if (!userId || isDemoSupabaseBlocked()) return () => {}
  if (!shouldUseMessagingLocalUnreadPatch()) return () => {}

  const entry = ensureChannel(userId)
  entry.retains += 1

  void (async () => {
    const stale = realtimeChannelsToReplace(
      supabase.getChannels(),
      channelName(userId)
    )
    await Promise.all(stale.map((ch) => supabase.removeChannel(ch)))
  })()

  let released = false
  return () => {
    if (released) return
    released = true
    const current = sessionsByUser.get(userId)
    if (!current) return
    current.retains = Math.max(0, current.retains - 1)
    maybeTeardown(userId)
  }
}

/** UI consumers (MessagesShell) — core patch runs before listeners fire. */
export function subscribeMessagingInboxMessageInserts(
  userId: string,
  listener: InboxInsertListener
): () => void {
  if (!userId || isDemoSupabaseBlocked()) return () => {}

  const entry = ensureChannel(userId)
  entry.inboxListeners.add(listener)
  return () => {
    entry.inboxListeners.delete(listener)
    maybeTeardown(userId)
  }
}

export function resetMessagingRealtimeSession(userId?: string | null): void {
  if (userId) {
    activeConversationByUser.delete(userId)
    const entry = sessionsByUser.get(userId)
    if (!entry) return
    if (entry.reconnectTimer) clearTimeout(entry.reconnectTimer)
    void supabase.removeChannel(entry.channel)
    sessionsByUser.delete(userId)
    return
  }
  activeConversationByUser.clear()
  for (const [, entry] of sessionsByUser) {
    if (entry.reconnectTimer) clearTimeout(entry.reconnectTimer)
    void supabase.removeChannel(entry.channel)
  }
  sessionsByUser.clear()
}