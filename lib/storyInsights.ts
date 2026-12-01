import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js"

export type StoryInsightsViewer = {
  id: string
  username: string | null
  displayName: string | null
  avatarUrl: string | null
  viewedAt: string | null
  liked: boolean
  replied: boolean
}

export type StoryInsights = {
  storyId: string
  viewCount: number
  likeCount: number
  replyCount: number
  viewers: StoryInsightsViewer[]
}

type ViewerRow = {
  id?: string
  username?: string
  display_name?: string
  avatar_url?: string
  viewed_at?: string
  liked?: boolean
  replied?: boolean
}

type Payload = {
  story_id?: string
  view_count?: number
  like_count?: number
  reply_count?: number
  viewers?: ViewerRow[]
  likers?: ViewerRow[]
  repliers?: ViewerRow[]
}

type Envelope = {
  data?: Payload
}

export function parseStoryInsightsJson(raw: unknown): StoryInsights | null {
  if (!raw || typeof raw !== "object") return null
  const envelope = raw as Envelope
  const payload = envelope.data
  if (!payload?.story_id) return null

  const storyId = String(payload.story_id).trim()
  if (!storyId) return null

  const likedById = new Set<string>()
  for (const row of payload.likers ?? []) {
    const id = row.id?.trim()
    if (id) likedById.add(id)
  }

  const repliedById = new Set<string>()
  for (const row of payload.repliers ?? []) {
    const id = row.id?.trim()
    if (id) repliedById.add(id)
  }

  const mapViewer = (row: ViewerRow): StoryInsightsViewer | null => {
    const id = row.id?.trim()
    if (!id) return null
    return {
      id,
      username: row.username ?? null,
      displayName: row.display_name ?? null,
      avatarUrl: row.avatar_url ?? null,
      viewedAt: row.viewed_at ?? null,
      liked: row.liked ?? likedById.has(id),
      replied: row.replied ?? repliedById.has(id),
    }
  }

  const viewers: StoryInsightsViewer[] = []
  const known = new Set<string>()

  for (const row of payload.viewers ?? []) {
    const viewer = mapViewer(row)
    if (!viewer || known.has(viewer.id)) continue
    viewers.push(viewer)
    known.add(viewer.id)
  }

  for (const row of payload.likers ?? []) {
    const mapped = mapViewer({ ...row, liked: true })
    if (!mapped || known.has(mapped.id)) continue
    viewers.push(mapped)
    known.add(mapped.id)
  }

  for (const row of payload.repliers ?? []) {
    const mapped = mapViewer({ ...row, replied: true })
    if (!mapped || known.has(mapped.id)) continue
    viewers.push(mapped)
    known.add(mapped.id)
  }

  return {
    storyId,
    viewCount: payload.view_count ?? 0,
    likeCount: payload.like_count ?? 0,
    replyCount: payload.reply_count ?? 0,
    viewers,
  }
}

export async function fetchStoryInsights(
  client: SupabaseClient,
  storyId: string
): Promise<{ insights: StoryInsights | null; error: PostgrestError | null }> {
  const id = storyId.trim()
  if (!id) {
    return { insights: null, error: null }
  }

  const { data, error } = await client.rpc("rpc_v1_story_insights", {
    p_story_id: id,
  })

  if (error) {
    return { insights: null, error }
  }

  return { insights: parseStoryInsightsJson(data), error: null }
}