/** Pure suggested-trader selection (no Supabase / demo imports — node:test safe). */

export const SUGGESTED_TRADERS_POOL = 24
export const SUGGESTED_TRADERS_LIMIT = 6

export type SuggestedTrader = {
  id: string
  username: string | null
  name: string | null
  avatar_url: string | null
  is_private?: boolean | null
  trader_type?: string | null
  trading_style?: string | null
}

type BlockRow = {
  blocker_id: string
  blocked_id: string
}

export function blockedPeerIds(
  viewerId: string,
  rows: BlockRow[] | null | undefined
): string[] {
  const ids: string[] = []
  for (const row of rows ?? []) {
    const blocker = String(row.blocker_id ?? "")
    const blocked = String(row.blocked_id ?? "")
    if (blocker === viewerId && blocked) ids.push(blocked)
    else if (blocked === viewerId && blocker) ids.push(blocker)
  }
  return ids
}

export function selectSuggestedTraders(
  profiles: SuggestedTrader[],
  options: {
    viewerId: string
    followingIds: Iterable<string>
    blockedIds: Iterable<string>
    limit?: number
  }
): SuggestedTrader[] {
  const following = new Set(options.followingIds)
  const blocked = new Set(options.blockedIds)
  const seen = new Set<string>()
  const limit = options.limit ?? SUGGESTED_TRADERS_LIMIT
  const selected: SuggestedTrader[] = []

  for (const profile of profiles) {
    const id = String(profile?.id ?? "").trim()
    if (!id || seen.has(id)) continue
    if (id === options.viewerId) continue
    if (following.has(id)) continue
    if (blocked.has(id)) continue
    if (profile.is_private === true) continue
    if (!profile.username?.trim()) continue
    seen.add(id)
    selected.push(profile)
    if (selected.length >= limit) break
  }

  return selected
}