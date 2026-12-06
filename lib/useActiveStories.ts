"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import {
  getSoonestStoryExpiryMs,
  pruneExpiredStories,
  fetchActiveStoriesForUserIds,
  type StoriesByUserMap,
} from "@/lib/activeStories"
import {
  readStoriesSession,
  writeStoriesSession,
} from "@/lib/storiesSessionCache"

function normalizeUserIds(userIds: string[]): string[] {
  return [...new Set(userIds.map((id) => String(id).trim()).filter(Boolean))]
}

/**
 * Shared active-story state: fetch, client-side expiry pruning, and session cache.
 *
 * Phase 3: no postgres_changes on `stories` (table not in `supabase_realtime`).
 * Feed/profile bootstrap + `loadStories` + local create/delete keep state correct.
 */
export type UseActiveStoriesOptions = {
  /** Feed carousel: use `rpc_v1_viewer_active_stories` when author count is large. */
  preferFollowingCatalog?: boolean
}

export function useActiveStories(
  userIds: string[],
  enabled = true,
  autoLoad = true,
  options?: UseActiveStoriesOptions
) {
  const userIdsKey = useMemo(
    () => normalizeUserIds(userIds).sort().join(","),
    [userIds]
  )

  const [storiesByUser, setStoriesByUser] = useState<StoriesByUserMap>(() => {
    if (!enabled) return {}
    return readStoriesSession(userIdsKey) ?? {}
  })

  const loadStories = useCallback(async (): Promise<StoriesByUserMap> => {
    const ids = normalizeUserIds(userIdsRef.current)
    if (ids.length === 0) {
      setStoriesByUser({})
      return {}
    }

    const { storiesByUser: next, error } = await fetchActiveStoriesForUserIds(
      supabase,
      ids,
      { preferFollowingCatalog: options?.preferFollowingCatalog }
    )

    if (error) {
      console.error("[useActiveStories] fetch failed:", error)
      return {}
    }

    setStoriesByUser(next)
    writeStoriesSession(userIdsKey, next)
    return next
  }, [options?.preferFollowingCatalog, userIdsKey])

  const userIdsRef = useRef(userIds)
  userIdsRef.current = userIds

  useEffect(() => {
    if (!enabled) {
      setStoriesByUser({})
      return
    }
    const warm = readStoriesSession(userIdsKey)
    if (warm) {
      setStoriesByUser(warm)
      return
    }
    if (!autoLoad) return
    void loadStories()
  }, [autoLoad, enabled, loadStories, userIdsKey])

  useEffect(() => {
    if (!enabled) return

    let timeoutId: number | undefined

    const scheduleExpiry = (map: StoriesByUserMap) => {
      if (timeoutId != null) {
        window.clearTimeout(timeoutId)
      }

      const expiresAt = getSoonestStoryExpiryMs(map)
      if (expiresAt == null) return

      const delay = Math.max(0, expiresAt - Date.now()) + 100
      timeoutId = window.setTimeout(() => {
        setStoriesByUser((current) => {
          const pruned = pruneExpiredStories(current)
          scheduleExpiry(pruned)
          return pruned
        })
      }, delay)
    }

    scheduleExpiry(storiesByUser)

    return () => {
      if (timeoutId != null) {
        window.clearTimeout(timeoutId)
      }
    }
  }, [enabled, storiesByUser])

  return { storiesByUser, loadStories, setStoriesByUser }
}
