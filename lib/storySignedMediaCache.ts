import type { SupabaseClient } from "@supabase/supabase-js"
import { resolveStoryStoragePath } from "@/lib/storyStoragePath"
import { createStorySignedMediaUrl } from "@/lib/storySignedMedia"

type CacheEntry = {
  url: string
  expiresAtMs: number
}

const cache = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<string | null>>()

/** Refresh signed URLs before Supabase expiry (default 1h). */
const REFRESH_BUFFER_MS = 5 * 60_000

type StoryLike = {
  storage_path?: string | null
  image_url?: string | null
}

export function storySignedMediaCacheKey(story: StoryLike): string | null {
  const path = resolveStoryStoragePath(story)
  return path ? `path:${path}` : null
}

export async function getStorySignedMediaUrlCached(
  client: SupabaseClient,
  story: StoryLike,
  expiresInSec = 3600
): Promise<string | null> {
  const key = storySignedMediaCacheKey(story)
  if (!key) {
    return createStorySignedMediaUrl(client, story, expiresInSec)
  }

  const now = Date.now()
  const hit = cache.get(key)
  if (hit && hit.expiresAtMs - REFRESH_BUFFER_MS > now) {
    return hit.url
  }

  const pending = inflight.get(key)
  if (pending) return pending

  const flight = (async () => {
    try {
      const url = await createStorySignedMediaUrl(client, story, expiresInSec)
      if (url) {
        cache.set(key, {
          url,
          expiresAtMs: now + expiresInSec * 1000,
        })
      }
      return url
    } finally {
      inflight.delete(key)
    }
  })()

  inflight.set(key, flight)
  return flight
}

export function clearStorySignedMediaCache(): void {
  cache.clear()
  inflight.clear()
}