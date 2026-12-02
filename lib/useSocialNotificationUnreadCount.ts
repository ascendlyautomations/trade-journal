"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { isBackendV2Enabled } from "@/lib/backendV2/flags.ts"
import {
  getSessionBadges,
  patchSessionBadges,
  subscribeSessionBootstrapCache,
} from "@/lib/backendV2/sessionBootstrapCache.ts"
import { fetchSocialNotificationUnreadCount } from "@/lib/socialNotificationUnreadCount"
import { subscribeNotificationChanges } from "@/lib/notificationRealtime"
import { isDemoUserId } from "@/lib/demo/constants"
import { getDemoUnreadNotificationCount } from "@/lib/demo/demoNotifications"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"

export type SocialUnreadRefreshSource = "mount" | "event"

/**
 * Authoritative social Activity unread count (unread notification rows, inbox types).
 * Not grouped cards or the 200-row inbox slice.
 */
export function useSocialNotificationUnreadCount(
  userId: string | null | undefined
) {
  const [count, setCount] = useState(0)
  const refreshGenerationRef = useRef(0)

  const refresh = useCallback(
    async (source: SocialUnreadRefreshSource = "event") => {
      if (!userId) {
        setCount(0)
        return
      }

      const requestGen = ++refreshGenerationRef.current

      if (isDemoUserId(userId)) {
        if (requestGen !== refreshGenerationRef.current) return
        setCount(getDemoUnreadNotificationCount(userId))
        return
      }

      if (
        source === "mount" &&
        isBackendV2Enabled("session")
      ) {
        const badges = getSessionBadges(userId)
        if (badges) {
          if (requestGen !== refreshGenerationRef.current) return
          setCount(badges.notifications_unread)
          return
        }
      }

      const next = await fetchSocialNotificationUnreadCount(userId)
      if (requestGen !== refreshGenerationRef.current) return
      setCount(next)
      if (isBackendV2Enabled("session")) {
        patchSessionBadges(userId, { notifications_unread: next })
      }
    },
    [userId]
  )

  useEffect(() => {
    refreshGenerationRef.current = 0
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async badge hydration
    void refresh("mount")
  }, [refresh])

  useEffect(() => {
    if (!userId) return
    return subscribeSessionBootstrapCache(() => {
      const badges = getSessionBadges(userId)
      if (!badges) return
      refreshGenerationRef.current += 1
      setCount(badges.notifications_unread)
    })
  }, [userId])

  useEffect(() => {
    if (!userId || isDemoSupabaseBlocked()) return
    return subscribeNotificationChanges(userId, () => {
      void refresh("event")
    })
  }, [userId, refresh])

  useEffect(() => {
    const onRefresh = () => {
      void refresh("event")
    }
    window.addEventListener("tj-unread-notifications-refresh", onRefresh)
    window.addEventListener("notification-update", onRefresh)
    return () => {
      window.removeEventListener("tj-unread-notifications-refresh", onRefresh)
      window.removeEventListener("notification-update", onRefresh)
    }
  }, [refresh])

  return { count, refresh }
}