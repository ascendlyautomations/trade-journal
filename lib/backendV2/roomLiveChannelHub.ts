/**
 * Refcounted Trade Room live realtime hub — one channel per viewer + room.
 */

import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
  SupabaseClient,
} from "@supabase/supabase-js"
import {
  attachRoomRealtimePresence,
  type RoomPresenceUser,
} from "@/lib/roomRealtimePresence.ts"
import type { RoomMessageReactionRow } from "@/lib/roomMessageReactions.ts"
import { roomLiveChannelTopic } from "./roomLiveSubscriptionRegistry.ts"

export type RoomReactionChangeHandler = (payload: {
  eventType: string
  row: RoomMessageReactionRow
}) => void

export type RoomMessageInsertHandler = (payload: {
  id: string
  new: Record<string, unknown>
}) => void

export type RoomLiveChannelOptions = {
  supabase: SupabaseClient
  roomId: string
  onMessageInsert: RoomMessageInsertHandler
  onReactionChange: RoomReactionChangeHandler
  isMessageVisible: (messageId: string) => boolean
  useRoomScopedReactions?: boolean
  onRoomLiveBroadcastChange?: () => void
  presence?: {
    presenceKey: string
    userId: string
    username: string
    avatarUrl: string | null
    onActiveUsers: (users: RoomPresenceUser[]) => void
    onError?: (error: unknown) => void
  }
}

const RELEASE_DEFER_MS = 120

type HubEntry = {
  refCount: number
  releaseTimer: ReturnType<typeof setTimeout> | null
  supabase: SupabaseClient
  roomId: string
  channel: RealtimeChannel
  presenceAttach: ReturnType<typeof attachRoomRealtimePresence> | null
  messageHandlers: Set<RoomMessageInsertHandler>
  reactionHandlers: Set<RoomReactionChangeHandler>
  broadcastHandlers: Set<() => void>
  isMessageVisible: (messageId: string) => boolean
}

const GLOBAL_KEY = Symbol.for("tradetraxs.roomLiveChannel.hub")

function hubStore(): Map<string, HubEntry> {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: Map<string, HubEntry>
  }
  if (!g[GLOBAL_KEY]) g[GLOBAL_KEY] = new Map()
  return g[GLOBAL_KEY]
}

function hubKey(viewerId: string, roomId: string): string {
  return `${viewerId.trim()}|${roomId.trim()}`
}

function dispatchMessage(entry: HubEntry, payload: { id: string; new: Record<string, unknown> }) {
  for (const handler of entry.messageHandlers) {
    try {
      handler(payload)
    } catch (err) {
      console.error("[room-live] message handler", err)
    }
  }
}

function dispatchReaction(
  entry: HubEntry,
  payload: { eventType: string; row: RoomMessageReactionRow }
) {
  for (const handler of entry.reactionHandlers) {
    try {
      handler(payload)
    } catch (err) {
      console.error("[room-live] reaction handler", err)
    }
  }
}

function createHubEntry(
  options: RoomLiveChannelOptions & { viewerId: string }
): HubEntry {
  const {
    supabase,
    roomId,
    onMessageInsert,
    onReactionChange,
    isMessageVisible,
    useRoomScopedReactions = true,
    onRoomLiveBroadcastChange,
    presence,
  } = options

  const topic = roomLiveChannelTopic(roomId)

  supabase.getChannels().forEach((c) => {
    if (c.topic === topic) void supabase.removeChannel(c)
  })

  const channel = presence
    ? supabase.channel(topic, {
        config: {
          presence: { key: presence.presenceKey, enabled: true },
        },
      })
    : supabase.channel(topic)

  const entry: HubEntry = {
    refCount: 0,
    releaseTimer: null,
    supabase,
    roomId,
    channel,
    presenceAttach: null,
    messageHandlers: new Set(),
    reactionHandlers: new Set(),
    broadcastHandlers: new Set(),
    isMessageVisible,
  }

  entry.messageHandlers.add(onMessageInsert)
  entry.reactionHandlers.add(onReactionChange)
  if (onRoomLiveBroadcastChange) {
    entry.broadcastHandlers.add(onRoomLiveBroadcastChange)
  }

  channel.on(
    "postgres_changes",
    {
      event: "INSERT",
      schema: "public",
      table: "room_messages",
      filter: `room_id=eq.${roomId}`,
    },
    (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
      const id = (payload.new as { id?: string })?.id
      if (!id) return
      dispatchMessage(entry, { id, new: payload.new as Record<string, unknown> })
    }
  )

  if (entry.broadcastHandlers.size > 0) {
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "room_live_broadcasts",
        filter: `room_id=eq.${roomId}`,
      },
      (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
        const eventType = payload.eventType
        const notify = () => {
          for (const fn of entry.broadcastHandlers) fn()
        }
        if (eventType === "INSERT" || eventType === "DELETE") {
          notify()
          return
        }
        if (eventType === "UPDATE") {
          const row = payload.new as Record<string, unknown> | undefined
          if (!row) {
            notify()
            return
          }
          if (typeof row.ended_at === "string" && row.ended_at.trim()) {
            notify()
            return
          }
          if (
            "visibility" in row ||
            "host_connected" in row ||
            "primary_media_publisher_connected" in row
          ) {
            notify()
          }
        }
      }
    )
  }

  if (useRoomScopedReactions) {
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "room_message_reactions",
        filter: `room_id=eq.${roomId}`,
      },
      (payload: RealtimePostgresChangesPayload<RoomMessageReactionRow>) => {
        const eventType = payload.eventType
        const row = (payload.new ?? payload.old) as
          | RoomMessageReactionRow
          | undefined
        if (!row?.message_id || !entry.isMessageVisible(row.message_id)) return

        if (eventType === "INSERT" && payload.new) {
          dispatchReaction(entry, {
            eventType,
            row: payload.new as RoomMessageReactionRow,
          })
        } else if (eventType === "DELETE" && payload.old) {
          dispatchReaction(entry, {
            eventType,
            row: payload.old as RoomMessageReactionRow,
          })
        }
      }
    )
  }

  const presenceAttach = presence
    ? attachRoomRealtimePresence(channel, {
        presenceKey: presence.presenceKey,
        userId: presence.userId,
        username: presence.username,
        avatarUrl: presence.avatarUrl,
        onActiveUsers: presence.onActiveUsers,
        onError: presence.onError,
      })
    : null
  entry.presenceAttach = presenceAttach

  channel.subscribe(async (status) => {
    if (status === "SUBSCRIBED" && presenceAttach) {
      await presenceAttach.trackOnce()
    }
  })

  return entry
}

function teardownEntry(key: string, entry: HubEntry): void {
  if (entry.releaseTimer) clearTimeout(entry.releaseTimer)
  void entry.presenceAttach?.untrack()
  void entry.supabase.removeChannel(entry.channel)
  entry.messageHandlers.clear()
  entry.reactionHandlers.clear()
  entry.broadcastHandlers.clear()
  hubStore().delete(key)
}

export function acquireCommunityRoomLiveChannel(
  options: RoomLiveChannelOptions & { viewerId: string }
): () => void {
  const key = hubKey(options.viewerId, options.roomId)
  const store = hubStore()
  let entry = store.get(key)

  if (!entry) {
    entry = createHubEntry(options)
    store.set(key, entry)
  } else {
    entry.messageHandlers.add(options.onMessageInsert)
    entry.reactionHandlers.add(options.onReactionChange)
    if (options.onRoomLiveBroadcastChange) {
      entry.broadcastHandlers.add(options.onRoomLiveBroadcastChange)
    }
  }

  if (entry.releaseTimer) {
    clearTimeout(entry.releaseTimer)
    entry.releaseTimer = null
  }

  entry.refCount += 1

  return () => {
    const current = store.get(key)
    if (!current) return

    current.messageHandlers.delete(options.onMessageInsert)
    current.reactionHandlers.delete(options.onReactionChange)
    if (options.onRoomLiveBroadcastChange) {
      current.broadcastHandlers.delete(options.onRoomLiveBroadcastChange)
    }

    current.refCount = Math.max(0, current.refCount - 1)
    if (current.refCount > 0) return

    current.releaseTimer = setTimeout(() => {
      const latest = store.get(key)
      if (!latest || latest.refCount > 0) return
      teardownEntry(key, latest)
    }, RELEASE_DEFER_MS)
  }
}

export function clearCommunityRoomLiveChannel(
  viewerId: string,
  roomId: string
): void {
  const key = hubKey(viewerId, roomId)
  const entry = hubStore().get(key)
  if (entry) teardownEntry(key, entry)
}

export function clearCommunityRoomLiveChannelsForViewer(viewerId: string): void {
  const prefix = `${viewerId.trim()}|`
  const store = hubStore()
  for (const [key, entry] of store) {
    if (key.startsWith(prefix)) {
      teardownEntry(key, entry)
    }
  }
}

export function countCommunityRoomLiveChannelRefs(viewerId?: string): number {
  const store = hubStore()
  if (!viewerId) return store.size
  const prefix = `${viewerId.trim()}|`
  let n = 0
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) n += 1
  }
  return n
}