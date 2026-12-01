"use client"

import { useCallback, useEffect, useState } from "react"
import { isBackendV2Enabled } from "@/lib/backendV2/flags.ts"
import {
  getSessionBadges,
  patchSessionBadges,
  subscribeSessionBootstrapCache,
} from "@/lib/backendV2/sessionBootstrapCache.ts"
import { MESSAGING_DM_UNREAD_LOCAL_PATCH } from "@/lib/backendV2/messagingInboxLocalPatch.ts"
import { fetchTotalUnreadMessageCount } from "@/lib/messageUnread"
import { fetchSocialNotificationUnreadCount } from "@/lib/socialNotificationUnreadCount"
import { subscribeNotificationChanges } from "@/lib/notificationRealtime"
import { isDemoUserId } from "@/lib/demo/constants"
import { getDemoUnreadNotificationCount } from "@/lib/demo/demoNotifications"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"

export function useAppNavBadges(userId: string | null | undefined) {
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0)
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0)

  const fetchUnreadMessages = useCallback(async () => {
    if (!userId) return
    if (isBackendV2Enabled("session")) {
      const badges = getSessionBadges(userId)
      if (badges) {
        setUnreadMessagesCount(badges.dm_unread)
        return
      }
    }
    const count = await fetchTotalUnreadMessageCount(userId)
    setUnreadMessagesCount(count)
    if (isBackendV2Enabled("session")) {
      patchSessionBadges(userId, { dm_unread: count })
    }
  }, [userId])

  const fetchUnreadNotifications = useCallback(async () => {
    if (!userId) return
    if (isDemoUserId(userId)) {
      setUnreadNotificationsCount(getDemoUnreadNotificationCount(userId))
      return
    }
    if (isBackendV2Enabled("session")) {
      const badges = getSessionBadges(userId)
      if (badges) {
        setUnreadNotificationsCount(badges.notifications_unread)
        return
      }
    }
    const next = await fetchSocialNotificationUnreadCount(userId)
    setUnreadNotificationsCount(next)
    if (isBackendV2Enabled("session")) {
      patchSessionBadges(userId, { notifications_unread: next })
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    // Initial badge hydration mirrors Navbar mount fetches (presentation-only).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- badge counts are async-derived UI state
    void fetchUnreadMessages()
    void fetchUnreadNotifications()
  }, [userId, fetchUnreadMessages, fetchUnreadNotifications])

  useEffect(() => {
    if (!userId) return
    return subscribeSessionBootstrapCache(() => {
      const badges = getSessionBadges(userId)
      if (!badges) return
      setUnreadMessagesCount(badges.dm_unread)
      setUnreadNotificationsCount(badges.notifications_unread)
    })
  }, [userId])

  useEffect(() => {
    if (!userId || isDemoSupabaseBlocked()) return
    return subscribeNotificationChanges(userId, () => {
      void fetchUnreadNotifications()
    })
  }, [userId, fetchUnreadNotifications])

  useEffect(() => {
    const onMessagesRefresh = () => {
      if (isBackendV2Enabled("messageThreads")) return
      void fetchUnreadMessages()
    }
    window.addEventListener("tj-unread-messages-refresh", onMessagesRefresh)
    return () =>
      window.removeEventListener("tj-unread-messages-refresh", onMessagesRefresh)
  }, [fetchUnreadMessages])

  useEffect(() => {
    const onLocalDmUnread = (event: Event) => {
      const detail = (event as CustomEvent<{ userId?: string; dmUnread?: number }>)
        .detail
      if (!userId || detail?.userId !== userId) return
      if (typeof detail.dmUnread !== "number") return
      setUnreadMessagesCount(detail.dmUnread)
    }
    window.addEventListener(MESSAGING_DM_UNREAD_LOCAL_PATCH, onLocalDmUnread)
    return () =>
      window.removeEventListener(MESSAGING_DM_UNREAD_LOCAL_PATCH, onLocalDmUnread)
  }, [userId])

  return { unreadMessagesCount, unreadNotificationsCount }
}