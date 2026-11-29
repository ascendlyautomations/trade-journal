import type { SupabaseClient } from "@supabase/supabase-js"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"

export type FeedImpressionItem = {
  content_kind: string
  content_id: string
  surface?: string
}

const pending = new Map<string, FeedImpressionItem>()
let flushTimer: ReturnType<typeof setTimeout> | null = null
let flushInFlight: Promise<void> | null = null

const FLUSH_DEBOUNCE_MS = 4_000
const MAX_BATCH = 50

function queueKey(item: FeedImpressionItem): string {
  return `${item.content_kind}|${item.content_id}`
}

export function recordsCreatorContentViewsEnabled(): boolean {
  return (
    isBackendV2Enabled("feedRotatingRank") ||
    isBackendV2Enabled("profileInsights")
  )
}

export function queueFeedImpression(item: FeedImpressionItem): void {
  if (!recordsCreatorContentViewsEnabled()) return
  pending.set(queueKey(item), item)
  scheduleFlush()
}

function scheduleFlush(): void {
  if (flushTimer) return
  flushTimer = setTimeout(() => {
    flushTimer = null
    void flushFeedImpressionQueue()
  }, FLUSH_DEBOUNCE_MS)
}

export async function flushFeedImpressionQueue(
  client?: SupabaseClient
): Promise<void> {
  if (!client) return
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  if (flushInFlight) {
    await flushInFlight
  }
  if (pending.size === 0) return

  flushInFlight = (async () => {
    while (pending.size > 0) {
      const batch = [...pending.values()].slice(0, MAX_BATCH)
      const batchKeys = batch.map(queueKey)
      for (const key of batchKeys) pending.delete(key)
      try {
        const { error } = await client.rpc("rpc_v1_feed_record_impressions", {
          p_items: batch,
        })
        if (error) {
          for (const row of batch) pending.set(queueKey(row), row)
          console.warn("[feed.impressions] flush failed", error.message)
          break
        }
        if (process.env.NODE_ENV === "development") {
          console.debug("[FeedRotating] impression.uploaded", {
            count: batch.length,
          })
        }
      } catch (err) {
        for (const row of batch) pending.set(queueKey(row), row)
        console.warn("[feed.impressions] flush failed", err)
        break
      }
    }
    if (process.env.NODE_ENV === "development") {
      console.debug("[FeedRotating] impression.flushDrained", {
        remaining: pending.size,
      })
    }
  })().finally(() => {
    flushInFlight = null
  })
  await flushInFlight
}