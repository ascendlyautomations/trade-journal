"use client"

import "@/app/components/activity/activityV2Canvas.css"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import ActivityV2Workspace from "@/app/components/activity/ActivityV2Workspace"
import ActivityV2Header from "@/app/components/activity/ActivityV2Header"
import ActivityV2Toolbar from "@/app/components/activity/ActivityV2Toolbar"
import ActivityV2PreferencesModal from "@/app/components/activity/ActivityV2PreferencesModal"
import ActivityV2DateSection from "@/app/components/activity/ActivityV2DateSection"
import ActivityV2NotificationRow from "@/app/components/activity/ActivityV2NotificationRow"
import ActivityV2EmptyState from "@/app/components/activity/ActivityV2EmptyState"
import ActivityV2LoadingState from "@/app/components/activity/ActivityV2LoadingState"
import ActivityV2PreferencesPanel from "@/app/components/activity/ActivityV2PreferencesPanel"
import ActivityV2JoinRequestModal from "@/app/components/activity/ActivityV2JoinRequestModal"
import ActivityV2ClearAllModal from "@/app/components/activity/ActivityV2ClearAllModal"
import { unreadNotificationIdsAmong } from "@/lib/activityReadState"
import { useSocialNotificationUnreadCount } from "@/lib/useSocialNotificationUnreadCount"
import { activityV2EmptyCopy } from "@/lib/activityV2Presentation"
import { useActivityPreferencesRailEligible } from "@/lib/useActivityPreferencesRailEligible"
import { supabase } from "../../lib/supabaseClient"
import FollowRequestsPanel from "../components/FollowRequestsPanel"
import { usePlatformPresentation } from "@/app/components/platform/usePlatformPresentation"
import NativeIosPullToRefresh from "@/app/components/NativeIosPullToRefresh"
import { clearAllNotifications, dismissNotifications } from "@/lib/followNotifications"
import { NOTIFICATION_INBOX_TYPES } from "@/lib/notificationEngagementTypes"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { isDemoUserId } from "@/lib/demo/constants"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"
import { subscribeNotificationChanges } from "@/lib/notificationRealtime"
import {
  fetchDemoNotifications,
  getDemoNotificationSenderProfiles,
} from "@/lib/demo/demoNotifications"
import {
  buildGroupedNotificationCards,
  filterGroupedCardsByTab,
  getGroupedNotificationHref,
  groupCardsByTimeSection,
  groupedCardCreatedAt,
  groupedCardIsUnread,
  groupedCardNotificationIds,
  NOTIFICATION_TIME_SECTION_LABELS,
  NOTIFICATION_TIME_SECTION_ORDER,
  type GroupedNotificationCard,
  type NotificationCenterTab,
  type NotificationRecord,
  type SenderProfile,
} from "@/lib/notificationsDisplay"
import { parseTradeRoomJoinRequestContent } from "@/lib/tradeRoomJoinRequestContent"
import {
  readNotificationsSession,
  writeNotificationsSession,
} from "@/lib/notificationsSessionCache"
import { MOBILE_WEB_SOCIAL_PAGE_SHELL } from "@/lib/mobileWebPageSurface"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import { loadInboxNotificationsForUser } from "@/lib/backendV2/activityBootstrapNotifications"

const NOTIFICATIONS_TABLE = "notifications"

const NOTIFICATION_SELECT =
  "id, user_id, sender_id, type, post_id, trade_id, profile_post_id, achievement_post_id, reel_id, story_id, comment_id, room_id, content, read, created_at"

const INBOX_TYPES = NOTIFICATION_INBOX_TYPES

function isInboxNotification(row: NotificationRecord): boolean {
  return INBOX_TYPES.includes(row.type as (typeof INBOX_TYPES)[number])
}

function sortNotificationsDesc(rows: NotificationRecord[]): NotificationRecord[] {
  return [...rows].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )
}

const PAGE_SHELL_CLASS = `tt-activity-v2-page w-full min-w-0 max-w-full overflow-x-hidden px-2.5 pb-3 pt-4 max-lg:px-2 max-lg:pb-2 max-lg:pt-1 md:pb-6 lg:pt-0 ${MOBILE_WEB_SOCIAL_PAGE_SHELL}`

const TABS: { id: NotificationCenterTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "rooms", label: "Trade Rooms" },
  { id: "likes", label: "Likes" },
  { id: "comments", label: "Comments" },
  { id: "followers", label: "Followers" },
]

type SupabaseErrorShape = {
  code?: string
  message?: string
  details?: string
  hint?: string
}

function logNotificationsQueryError(
  action: "fetch" | "mark read" | "mark all read" | "clear all" | "dismiss",
  error: SupabaseErrorShape | null,
  meta: { userId: string | null; columns?: string }
) {
  console.error(`[notifications] ${action} failed`, {
    table: NOTIFICATIONS_TABLE,
    columns: meta.columns ?? NOTIFICATION_SELECT,
    userId: meta.userId,
    error,
    code: error?.code,
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
  })
}

/** React list key — must be unique across like/comment/follow/room_join cards. */
function cardStableKey(card: GroupedNotificationCard): string {
  switch (card.kind) {
    case "like_group":
      return `like:${card.key}`
    case "comment_group":
      return `comment:${card.key}`
    case "follow_group":
    case "follow_request_group":
      return card.key
    case "follow_request_accepted":
      return `follow_request_accepted:${card.notification.id}`
    case "room_join":
      return `room_join:${card.notification.id}`
    case "trade_room_join_request":
      return `trade_room_join_request:${card.notification.id}`
    case "trade_room_join_accepted":
      return `trade_room_join_accepted:${card.notification.id}`
    case "trade_room_join_declined":
      return `trade_room_join_declined:${card.notification.id}`
    case "room_message_group":
      return `room_message_group:${card.key}`
    case "affiliate_notification":
      return `affiliate:${card.notification.id}`
    case "trading_report_notification":
      return `trading_report:${card.notification.id}`
  }
}


export default function NotificationsPage() {
  const router = useRouter()
  const { isNativeIos } = usePlatformPresentation()
  const { user, profile, loading: profileLoading } = useUserProfile()
  const userId = user?.id ?? null
  const ownerUsername = profile?.username ?? null
  const ownerIsPrivate = profile?.is_private === true
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [sendersById, setSendersById] = useState<Record<string, SenderProfile>>(
    {}
  )
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [prefsModalOpen, setPrefsModalOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)
  const markAllGenerationRef = useRef(0)
  const { count: authoritativeUnreadCount } = useSocialNotificationUnreadCount(
    userId
  )
  const [dismissingIds, setDismissingIds] = useState<Set<string>>(new Set())
  const [activeTab, setActiveTab] = useState<NotificationCenterTab>("all")
  const searchParams = useSearchParams()
  const joinRequestId = searchParams.get("joinRequest")?.trim() ?? ""
  const [joinAction, setJoinAction] = useState<"approve" | "decline" | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [joinResolvedStatus, setJoinResolvedStatus] = useState<
    "approved" | "rejected" | null
  >(null)
  const focusedJoinRequestRef = useRef<string | null>(null)
  const markedJoinRequestRef = useRef<string | null>(null)
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set())
  const paintedFromCacheRef = useRef(false)
  const activityColumnRef = useRef<HTMLDivElement>(null)
  const prefsRailEligible = useActivityPreferencesRailEligible(activityColumnRef)

  useEffect(() => {
    if (!profileLoading && !user && !isDemoModeActive()) {
      router.push("/login")
    }
  }, [profileLoading, user, router])

  // Instant paint from session / durable cache, then sync in background.
  useEffect(() => {
    if (!userId) return
    paintedFromCacheRef.current = false
    const cached = readNotificationsSession(userId)
    if (cached?.notifications?.length) {
      setNotifications(cached.notifications as NotificationRecord[])
      if (cached.senderProfiles) {
        setSendersById(cached.senderProfiles as Record<string, SenderProfile>)
      }
      setLoading(false)
      paintedFromCacheRef.current = true
    }
  }, [userId])

  const ensureSenderProfiles = useCallback(async (senderIds: string[]) => {
    const missing = senderIds.filter((id) => id && !sendersByIdRef.current[id])
    if (missing.length === 0) return

    if (isDemoModeActive() && userId && isDemoUserId(userId)) {
      const demoProfiles = getDemoNotificationSenderProfiles(missing)
      setSendersById((prev) => ({ ...prev, ...demoProfiles }))
      return
    }

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, name, avatar_url")
      .in("id", missing)

    if (!profiles?.length) return

    setSendersById((prev) => {
      const next = { ...prev }
      for (const row of profiles) {
        next[String(row.id)] = row as SenderProfile
      }
      return next
    })
  }, [])

  const sendersByIdRef = useRef(sendersById)
  sendersByIdRef.current = sendersById

  const fetchNotifications = useCallback(async () => {
    if (!userId) return
    const hadCachedPaint =
      paintedFromCacheRef.current ||
      (readNotificationsSession(userId)?.notifications?.length ?? 0) > 0
    if (!hadCachedPaint) setLoading(true)
    setLoadError(null)

    if (isDemoUserId(userId)) {
      const rows = fetchDemoNotifications(userId)
      setNotifications(rows)
      const senderIds = Array.from(
        new Set(
          rows
            .map((row) => row.sender_id)
            .filter((id): id is string => typeof id === "string" && id.length > 0)
        )
      )
      const demoProfiles =
        senderIds.length > 0
          ? getDemoNotificationSenderProfiles(senderIds)
          : {}
      setSendersById(demoProfiles)
      writeNotificationsSession(userId, rows, demoProfiles)
      setLoading(false)
      return
    }

    const useActivityBootstrap = isBackendV2Enabled("activity")

    if (useActivityBootstrap) {
      try {
        const result = await loadInboxNotificationsForUser(supabase, userId)
        setNotifications(result.notifications)
        setSendersById(result.sendersById)
        writeNotificationsSession(
          userId,
          result.notifications,
          result.sendersById
        )
      } catch (err) {
        console.error("[notifications] activity bootstrap:", err)
        if (!hadCachedPaint) setNotifications([])
        setLoadError("Could not load notifications right now.")
      } finally {
        setLoading(false)
      }
      return
    }

    const { data, error } = await supabase
      .from("notifications")
      .select(NOTIFICATION_SELECT)
      .eq("user_id", userId)
      .in("type", [...INBOX_TYPES])
      .order("created_at", { ascending: false })
      .limit(200)

    if (error) {
      logNotificationsQueryError("fetch", error, { userId })
      if (!hadCachedPaint) setNotifications([])
      setLoadError("Could not load notifications right now.")
      setLoading(false)
      return
    }

    const rows = (data || []) as NotificationRecord[]
    setNotifications(rows)

    const senderIds = Array.from(
      new Set(
        rows
          .map((row) => row.sender_id)
          .filter((id): id is string => typeof id === "string" && id.length > 0)
      )
    )

    if (senderIds.length > 0) {
      void ensureSenderProfiles(senderIds).then(() => {
        writeNotificationsSession(userId, rows, sendersByIdRef.current)
      })
    } else {
      setSendersById({})
      writeNotificationsSession(userId, rows, {})
    }

    setLoading(false)
  }, [userId, ensureSenderProfiles])

  useEffect(() => {
    if (!userId) return
    void fetchNotifications()
  }, [userId, fetchNotifications])

  useEffect(() => {
    if (!userId) return
    if (isDemoSupabaseBlocked()) return

    return subscribeNotificationChanges(userId, (payload) => {
      if (payload.eventType === "DELETE" && payload.old?.id) {
        setNotifications((prev) =>
          prev.filter((row) => row.id !== payload.old?.id)
        )
        return
      }
      if (payload.eventType === "INSERT" && payload.new) {
        const row = payload.new as NotificationRecord
        if (!isInboxNotification(row)) return
        setNotifications((prev) => {
          if (prev.some((existing) => existing.id === row.id)) return prev
          return sortNotificationsDesc([row, ...prev]).slice(
            0,
            isBackendV2Enabled("activity") ? 2000 : 200
          )
        })
        if (row.sender_id) {
          void ensureSenderProfiles([row.sender_id])
        }
        return
      }
      if (payload.eventType === "UPDATE" && payload.new) {
        const row = payload.new as NotificationRecord
        if (!isInboxNotification(row)) {
          setNotifications((prev) =>
            prev.filter((existing) => existing.id !== row.id)
          )
          return
        }
        setNotifications((prev) => {
          const index = prev.findIndex((existing) => existing.id === row.id)
          if (index < 0) {
            return sortNotificationsDesc([row, ...prev]).slice(
            0,
            isBackendV2Enabled("activity") ? 2000 : 200
          )
          }
          const next = [...prev]
          next[index] = row
          return sortNotificationsDesc(next)
        })
        if (row.sender_id) {
          void ensureSenderProfiles([row.sender_id])
        }
      }
    })
  }, [userId, ensureSenderProfiles])

  useEffect(() => {
    const onInboxRefresh = () => {
      void fetchNotifications()
    }
    window.addEventListener("notification-update", onInboxRefresh)
    return () => {
      window.removeEventListener("notification-update", onInboxRefresh)
    }
  }, [fetchNotifications])

  const groupedCards = useMemo(
    () => buildGroupedNotificationCards(notifications),
    [notifications]
  )

  const joinRequestCard = useMemo(() => {
    if (!joinRequestId) return null
    return (
      groupedCards.find((card) => {
        if (card.kind !== "trade_room_join_request") return false
        const meta = parseTradeRoomJoinRequestContent(card.notification.content)
        return meta?.join_request_id === joinRequestId
      }) ?? null
    )
  }, [groupedCards, joinRequestId])

  const openJoinRequest =
    joinRequestCard?.kind === "trade_room_join_request" ? joinRequestCard : null
  const joinRequestMeta = openJoinRequest
    ? parseTradeRoomJoinRequestContent(openJoinRequest.notification.content)
    : null
  const joinRequestSender = openJoinRequest?.notification.sender_id
    ? sendersById[openJoinRequest.notification.sender_id]
    : undefined
  const joinRequestStatus =
    joinResolvedStatus ?? joinRequestMeta?.request_status ?? "pending"

  useEffect(() => {
    setJoinError(null)
    setJoinResolvedStatus(null)
  }, [joinRequestId])

  useEffect(() => {
    if (!joinRequestId) {
      focusedJoinRequestRef.current = null
      return
    }
    if (focusedJoinRequestRef.current === joinRequestId) return
    focusedJoinRequestRef.current = joinRequestId
    setActiveTab("rooms")
  }, [joinRequestId])

  useEffect(() => {
    if (!joinRequestId || loading || !openJoinRequest) return
    document.getElementById("join-request-target")?.scrollIntoView({
      block: "nearest",
    })
  }, [joinRequestId, loading, openJoinRequest, activeTab])

  function closeJoinRequest() {
    if (joinAction) return
    const params = new URLSearchParams(searchParams.toString())
    params.delete("joinRequest")
    const next = params.toString()
    router.replace(next ? `/notifications?${next}` : "/notifications", {
      scroll: false,
    })
  }

  async function respondToJoinRequest(action: "approve" | "decline") {
    if (!joinRequestId || joinAction) return
    if (joinRequestStatus !== "pending" || !openJoinRequest) return
    const requestIdAtSubmit = joinRequestId
    if (isExploreWriteBlocked()) {
      requestDemoSignup("save")
      return
    }

    setJoinAction(action)
    setJoinError(null)
    try {
      const response = await fetch(`/api/trade-room-join-requests/${action}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: requestIdAtSubmit }),
      })
      const body = (await response.json().catch(() => ({}))) as {
        error?: string
      }
      if (searchParams.get("joinRequest")?.trim() !== requestIdAtSubmit) {
        return
      }
      if (!response.ok) {
        setJoinError(
          typeof body.error === "string" && body.error.trim()
            ? body.error
            : "Could not update this join request."
        )
        return
      }
      setJoinResolvedStatus(action === "approve" ? "approved" : "rejected")
      await fetchNotifications()
      window.dispatchEvent(new CustomEvent("tj-unread-notifications-refresh"))
    } catch {
      if (searchParams.get("joinRequest")?.trim() === requestIdAtSubmit) {
        setJoinError("Could not update this join request.")
      }
    } finally {
      setJoinAction(null)
    }
  }

  const tabCards = useMemo(
    () => filterGroupedCardsByTab(groupedCards, activeTab),
    [groupedCards, activeTab]
  )

  const sections = useMemo(
    () => groupCardsByTimeSection(tabCards),
    [tabCards]
  )

  const ownerIsPrivateKnown = profile?.is_private != null
  const showFollowRequestsPanel = Boolean(
    userId &&
      ownerIsPrivateKnown &&
      ownerIsPrivate &&
      (activeTab === "all" || activeTab === "followers")
  )

  useEffect(() => {
    console.info("[follow-requests] panel mount decision", {
      userId,
      profileIsPrivate: profile?.is_private ?? null,
      activeTab,
      mounted: showFollowRequestsPanel,
      reason: !userId
        ? "no_user"
        : !ownerIsPrivateKnown
          ? "profile_not_loaded"
          : !ownerIsPrivate
            ? "not_private_account"
            : activeTab !== "all" && activeTab !== "followers"
              ? "tab_not_followers"
              : "mounted",
    })
  }, [userId, ownerIsPrivate, activeTab, showFollowRequestsPanel])

  const tabCounts = useMemo(() => {
    const likes = groupedCards.filter((c) => c.kind === "like_group").length
    const comments = groupedCards.filter((c) => c.kind === "comment_group").length
    const followers = groupedCards.filter(
      (c) =>
        c.kind === "follow_group" ||
        c.kind === "follow_request_group" ||
        c.kind === "follow_request_accepted"
    ).length
    const rooms = groupedCards.filter((c) => c.kind === "room_message_group").length
    return { all: groupedCards.length, likes, comments, followers, rooms }
  }, [groupedCards])

  function toggleExpanded(key: string) {
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function markIdsRead(ids: string[]) {
    if (!userId || ids.length === 0) return

    const unreadIds = unreadNotificationIdsAmong(notifications, ids)
    if (unreadIds.length === 0) return

    const idSet = new Set(unreadIds)
    const snapshot = notifications
    setNotifications((prev) =>
      prev.map((row) => (idSet.has(row.id) ? { ...row, read: true } : row))
    )
    window.dispatchEvent(new CustomEvent("tj-unread-notifications-refresh"))

    if (isDemoUserId(userId)) return

    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userId)
      .in("id", unreadIds)
      .eq("read", false)

    if (error) {
      logNotificationsQueryError("mark read", error, {
        userId,
        columns: "update read = true",
      })
      setNotifications(snapshot)
      window.dispatchEvent(new CustomEvent("tj-unread-notifications-refresh"))
    }
  }

  async function markAllAsRead() {
    if (!userId || markingAll) return

    const generation = ++markAllGenerationRef.current
    setMarkingAll(true)
    const snapshot = notifications
    setNotifications((prev) => prev.map((row) => ({ ...row, read: true })))
    window.dispatchEvent(new CustomEvent("tj-unread-notifications-refresh"))

    if (isDemoUserId(userId)) {
      setMarkingAll(false)
      return
    }

    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userId)
      .in("type", [...INBOX_TYPES])
      .eq("read", false)

    if (generation !== markAllGenerationRef.current) {
      setMarkingAll(false)
      return
    }

    if (error) {
      logNotificationsQueryError("mark all read", error, {
        userId,
        columns: "update read = true",
      })
      setNotifications(snapshot)
      window.dispatchEvent(new CustomEvent("tj-unread-notifications-refresh"))
    }

    setMarkingAll(false)
  }

  async function clearAll() {
    if (!userId || clearing) return
    setClearing(true)
    const snapshot = notifications
    const sendersSnapshot = sendersById
    setNotifications([])
    setSendersById({})
    setShowClearConfirm(false)

    if (isDemoUserId(userId)) {
      setClearing(false)
      window.dispatchEvent(new CustomEvent("tj-unread-notifications-refresh"))
      return
    }

    const ok = await clearAllNotifications(supabase)
    if (!ok) {
      setNotifications(snapshot)
      setSendersById(sendersSnapshot)
      setClearing(false)
      window.dispatchEvent(new CustomEvent("tj-unread-notifications-refresh"))
      return
    }

    setClearing(false)
    window.dispatchEvent(new CustomEvent("tj-unread-notifications-refresh"))
  }

  async function dismissIds(ids: string[]) {
    if (!userId || ids.length === 0) return

    const idSet = new Set(ids)
    const snapshot = notifications
    setDismissingIds((prev) => new Set([...prev, ...ids]))
    setNotifications((prev) => prev.filter((row) => !idSet.has(row.id)))

    if (isDemoUserId(userId)) {
      setDismissingIds((prev) => {
        const next = new Set(prev)
        for (const id of ids) next.delete(id)
        return next
      })
      return
    }

    const ok = await dismissNotifications(supabase, ids)
    setDismissingIds((prev) => {
      const next = new Set(prev)
      for (const id of ids) next.delete(id)
      return next
    })

    if (!ok) {
      setNotifications(snapshot)
    }
  }

  function renderCard(card: GroupedNotificationCard) {
    const key = cardStableKey(card)
    const ids = groupedCardNotificationIds(card)
    const href = getGroupedNotificationHref(
      card,
      { id: userId ?? "", username: ownerUsername },
      sendersById
    )

    const isOpenJoinRequest =
      Boolean(joinRequestId) &&
      card.kind === "trade_room_join_request" &&
      parseTradeRoomJoinRequestContent(card.notification.content)
        ?.join_request_id === joinRequestId

    return (
      <div
        key={key}
        id={isOpenJoinRequest ? "join-request-target" : undefined}
      >
      <ActivityV2NotificationRow
        card={card}
        sendersById={sendersById}
        expanded={expandedKeys.has(key)}
        onToggleExpand={() => toggleExpanded(key)}
        unread={groupedCardIsUnread(card)}
        timestamp={groupedCardCreatedAt(card)}
        dismissing={ids.some((id) => dismissingIds.has(id))}
        onNavigate={() => {
          void markIdsRead(ids)
          router.push(href)
        }}
        onDismiss={() => void dismissIds(ids)}
      />
      </div>
    )
  }

  const hasAnyItems = useMemo(
    () =>
      NOTIFICATION_TIME_SECTION_ORDER.some(
        (section) => sections[section].length > 0
      ),
    [sections]
  )

  useEffect(() => {
    if (!joinRequestId || !openJoinRequest) return
    if (openJoinRequest.notification.read) return
    if (markedJoinRequestRef.current === joinRequestId) return
    markedJoinRequestRef.current = joinRequestId
    void markIdsRead([openJoinRequest.notification.id])
  }, [joinRequestId, openJoinRequest])

  const showPreferencesPanel = Boolean(userId) && !isNativeIos
  const prefsInRail = showPreferencesPanel && prefsRailEligible

  function openNotificationSettings() {
    if (prefsInRail) {
      activityColumnRef.current
        ?.querySelector<HTMLElement>("[data-tt-activity-prefs]")
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" })
      return
    }
    setPrefsModalOpen(true)
  }

  const emptyCopy = activityV2EmptyCopy({
    activeTab,
    loadError,
    tabLabel: TABS.find((t) => t.id === activeTab)?.label ?? activeTab,
  })

  if ((profileLoading && !profile) || (loading && notifications.length === 0)) {
    return (
      <div
        data-tt-activity-v2
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
        className={PAGE_SHELL_CLASS}
      >
        <div className={AUTH_PAGE_CONTAINER_CLASS}>
          <ActivityV2Workspace
            columnRef={activityColumnRef}
            isNativeIos={isNativeIos}
            prefsEligible={prefsRailEligible}
            prefs={
              showPreferencesPanel && userId && prefsRailEligible ? (
                <ActivityV2PreferencesPanel userId={userId} />
              ) : null
            }
          >
            <ActivityV2LoadingState />
          </ActivityV2Workspace>
        </div>
      </div>
    )
  }

  return (
    <>

      <NativeIosPullToRefresh
        onRefresh={async () => {
          await fetchNotifications()
        }}
      >
      <div
        data-tt-activity-v2
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
        className={PAGE_SHELL_CLASS}
      >
        <div className={AUTH_PAGE_CONTAINER_CLASS}>
          <ActivityV2Workspace
            columnRef={activityColumnRef}
            isNativeIos={isNativeIos}
            prefsEligible={prefsRailEligible}
            prefs={
              showPreferencesPanel && userId && prefsRailEligible ? (
                <ActivityV2PreferencesPanel userId={userId} />
              ) : null
            }
          >
            <ActivityV2Header />

            <ActivityV2Toolbar
              tabs={TABS}
              activeTab={activeTab}
              tabCounts={tabCounts}
              onSelectTab={setActiveTab}
              authoritativeUnreadCount={authoritativeUnreadCount}
              markingAll={markingAll}
              onMarkAllAsRead={() => void markAllAsRead()}
              onClearAll={() => setShowClearConfirm(true)}
              showClearAll={hasAnyItems}
              showNotificationSettings={showPreferencesPanel}
              onOpenNotificationSettings={openNotificationSettings}
            />

          {showFollowRequestsPanel && userId ? (
            <FollowRequestsPanel
              userId={userId}
              isPrivate={ownerIsPrivate === true}
              onResolved={() => void fetchNotifications()}
            />
          ) : null}

          {!hasAnyItems ? (
            <ActivityV2EmptyState
              title={emptyCopy.title}
              description={emptyCopy.description}
              showFeedLink={activeTab === "all" && !loadError}
              onRetry={
                loadError
                  ? () => {
                      void fetchNotifications()
                    }
                  : undefined
              }
            />
          ) : (
            <>
              {NOTIFICATION_TIME_SECTION_ORDER.map((section) =>
                sections[section].length > 0 ? (
                  <ActivityV2DateSection
                    key={section}
                    label={NOTIFICATION_TIME_SECTION_LABELS[section]}
                  >
                    {sections[section].map((card) => renderCard(card))}
                  </ActivityV2DateSection>
                ) : null
              )}
            </>
          )}
          </ActivityV2Workspace>
        </div>
      </div>
      </NativeIosPullToRefresh>

      <ActivityV2PreferencesModal
        open={prefsModalOpen}
        userId={userId}
        onClose={() => setPrefsModalOpen(false)}
      />

      <ActivityV2JoinRequestModal
        open={Boolean(joinRequestId)}
        onClose={closeJoinRequest}
        loading={loading}
        hasRequest={Boolean(openJoinRequest)}
        status={joinRequestStatus}
        sender={joinRequestSender}
        roomName={joinRequestMeta?.room_name}
        joinError={joinError}
        joinAction={joinAction}
        onApprove={() => void respondToJoinRequest("approve")}
        onDecline={() => void respondToJoinRequest("decline")}
      />

      <ActivityV2ClearAllModal
        open={showClearConfirm}
        onClose={() => {
          if (!clearing) setShowClearConfirm(false)
        }}
        clearing={clearing}
        onConfirm={() => void clearAll()}
      />
    </>
  )
}
