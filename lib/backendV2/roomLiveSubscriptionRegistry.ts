/**
 * Viewer-scoped refcount registry for Trade Room live realtime topics.
 * Prevents duplicate `room-live-{roomId}` channels per user session.
 *
 * Integration: `subscribeCommunityRoomLiveChannel` should acquire before
 * subscribing and call release on cleanup / logout / room switch.
 * Global notification realtime remains owned elsewhere.
 */

export type RoomLiveSubscriptionKey = {
  viewerId: string
  roomId: string
}

function registryKey(input: RoomLiveSubscriptionKey): string {
  return `${input.viewerId.trim()}|${input.roomId.trim()}`
}

type Entry = {
  refCount: number
  topic: string
}

const GLOBAL_KEY = Symbol.for("tradetraxs.roomLiveSubscription.registry")

type RegistryStore = { byKey: Map<string, Entry> }

function store(): RegistryStore {
  const g = globalThis as typeof globalThis & { [GLOBAL_KEY]?: RegistryStore }
  if (!g[GLOBAL_KEY]) g[GLOBAL_KEY] = { byKey: new Map() }
  return g[GLOBAL_KEY]
}

export function roomLiveChannelTopic(roomId: string): string {
  return `room-live-${roomId.trim()}`
}

export type RoomLiveSubscriptionAcquireResult =
  | { ok: true; release: () => void; topic: string; refCount: number }
  | { ok: false; reason: "duplicate"; topic: string; refCount: number }

export function acquireRoomLiveSubscription(
  input: RoomLiveSubscriptionKey
): RoomLiveSubscriptionAcquireResult {
  const viewerId = input.viewerId.trim()
  const roomId = input.roomId.trim()
  if (!viewerId || !roomId) {
    throw new Error("acquireRoomLiveSubscription requires viewerId and roomId")
  }
  const key = registryKey({ viewerId, roomId })
  const topic = roomLiveChannelTopic(roomId)
  const s = store()
  const existing = s.byKey.get(key)
  if (existing && existing.refCount > 0) {
    return {
      ok: false,
      reason: "duplicate",
      topic,
      refCount: existing.refCount,
    }
  }
  s.byKey.set(key, { refCount: 1, topic })
  let released = false
  const release = () => {
    if (released) return
    released = true
    const entry = s.byKey.get(key)
    if (!entry) return
    entry.refCount -= 1
    if (entry.refCount <= 0) s.byKey.delete(key)
  }
  return { ok: true, release, topic, refCount: 1 }
}

export function forceReleaseRoomLiveSubscription(
  input: RoomLiveSubscriptionKey
): void {
  const key = registryKey(input)
  store().byKey.delete(key)
}

export function clearRoomLiveSubscriptionsForViewer(viewerId: string): void {
  const prefix = `${viewerId.trim()}|`
  const s = store()
  for (const key of s.byKey.keys()) {
    if (key.startsWith(prefix)) s.byKey.delete(key)
  }
}

export function countActiveRoomLiveSubscriptions(viewerId?: string): number {
  const s = store()
  if (!viewerId) return s.byKey.size
  const prefix = `${viewerId.trim()}|`
  let n = 0
  for (const key of s.byKey.keys()) {
    if (key.startsWith(prefix)) n += 1
  }
  return n
}