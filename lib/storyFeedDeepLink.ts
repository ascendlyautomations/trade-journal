import type { ActiveStoryRow, StoriesByUserMap } from "@/lib/activeStories"

export type StoryFeedDeepLink = {
  storyId: string
  ownerUserId: string | null
}

export function buildStoryFeedDeepLinkHref(opts: {
  storyId: string
  ownerUserId?: string | null
}): string {
  const storyId = String(opts.storyId ?? "").trim()
  if (!storyId) return "/feed"

  const params = new URLSearchParams()
  params.set("story", storyId)
  const owner = opts.ownerUserId?.trim()
  if (owner) params.set("storyOwner", owner)
  return `/feed?${params.toString()}`
}

export function parseStoryFeedDeepLink(
  searchParams: Pick<URLSearchParams, "get">
): StoryFeedDeepLink | null {
  const storyId = searchParams.get("story")?.trim()
  if (!storyId) return null
  const ownerUserId = searchParams.get("storyOwner")?.trim() || null
  return { storyId, ownerUserId }
}

/** Resolve catalog owner when only story id is known (active stories bar data). */
export function findStoryOwnerInCatalog(
  storiesByUser: StoriesByUserMap,
  storyId: string
): string | null {
  const sid = String(storyId).trim()
  if (!sid) return null
  for (const [userId, rows] of Object.entries(storiesByUser)) {
    if (rows?.some((row) => String(row.id) === sid)) return userId
  }
  return null
}

export function indexOfStoryInUserCatalog(
  stories: ActiveStoryRow[],
  storyId: string
): number {
  const sid = String(storyId).trim()
  return stories.findIndex((row) => String(row.id) === sid)
}