import { PRIVATE_MEDIA_SIGNED_URL_TTL_SEC } from "@/lib/messaging/privateMediaFlags"

type CacheEntry = {
  signedUrl: string
  expiresAtMs: number
  generation: number
}

const cache = new Map<string, CacheEntry>()
let viewerGeneration = 0

function cacheKey(bucket: string, path: string, viewerUserId: string): string {
  return `${viewerUserId}::${bucket}::${path}`
}

/** Refresh when within 2 minutes of expiry. */
const REFRESH_SKEW_MS = 120_000

export function getPrivateMediaViewerGeneration(): number {
  return viewerGeneration
}

/** Call on logout / account switch before clearing user id. */
export function bumpPrivateMediaViewerGeneration(): void {
  viewerGeneration += 1
  cache.clear()
}

export function readPrivateMediaSignedCache(
  bucket: string,
  path: string,
  viewerUserId: string,
  generation = viewerGeneration
): string | null {
  const entry = cache.get(cacheKey(bucket, path, viewerUserId))
  if (!entry || entry.generation !== generation) return null
  if (Date.now() >= entry.expiresAtMs - REFRESH_SKEW_MS) return null
  return entry.signedUrl
}

export function writePrivateMediaSignedCache(
  bucket: string,
  path: string,
  viewerUserId: string,
  signedUrl: string,
  expiresInSec = PRIVATE_MEDIA_SIGNED_URL_TTL_SEC,
  generation = viewerGeneration
): void {
  if (generation !== viewerGeneration) return
  cache.set(cacheKey(bucket, path, viewerUserId), {
    signedUrl,
    expiresAtMs: Date.now() + expiresInSec * 1000,
    generation,
  })
}

export function clearPrivateMediaSignedCacheForUser(userId: string | null | undefined): void {
  bumpPrivateMediaViewerGeneration()
  if (!userId) return
  const prefix = `${userId}::`
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key)
  }
}

export function clearAllPrivateMediaSignedCache(): void {
  bumpPrivateMediaViewerGeneration()
}