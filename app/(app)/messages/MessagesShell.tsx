"use client"

import "./messagesGlassTheme.css"
import "./messagesV2Canvas.css"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import Link from "next/link"
import { supabase } from "../../../lib/supabaseClient"
import NativeIosPullToRefresh from "@/app/components/NativeIosPullToRefresh"
import {
  isConversationParticipant,
  newConversationId,
} from "../../../lib/conversationAccess"
import { ensureDmConversation } from "@/lib/dmConversation"
import { devLog } from "@/lib/devLog"
import {
  buildDmThreadPath,
  groupThreadPath,
  isDmConversationPath,
  isMessagesInboxOnly,
} from "@/lib/messageRoutes"
import MessagesInboxComposeControl from "../../components/messages/MessagesInboxComposeControl"
import { previewFromMessage } from "@/lib/conversationInboxSync"
import { sanitizeInboxLastMessagePreview } from "@/lib/conversationListPreview"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import { normalizeProfileUsername } from "@/lib/profileUsername"
import { markMessageNotificationsRead } from "@/lib/messageNotificationReadSync"
import { markConversationMessagesSeen } from "@/lib/conversationReadMarking"
import {
  fetchUnreadCountForConversation as fetchUnreadCountForConversationShared,
  fetchUnreadCountsForConversations,
  markConversationUnread,
  dispatchUnreadMessagesRefresh,
} from "../../../lib/messageUnread"
import { logSupabaseError } from "@/lib/logSupabaseError"
import {
  fetchMutedConversationIds,
  setConversationPinned,
} from "@/lib/conversationMemberPreferences"
import { syncPersonalInboxPins } from "@/lib/messagingPersonalPins"
import {
  applyInboxPatchesToConversations,
  CONVERSATION_UPDATED_EVENT,
  INBOX_PATCHES_STORAGE_KEY,
  mergeConversationInboxFields,
  readInboxPatches,
} from "@/lib/conversationInboxSync"
import { markConversationOpenFromInbox } from "@/lib/conversationOpenIntent"
import { usePathname, useRouter } from "next/navigation"
import { realtimeChannelsToReplace } from "@/lib/messages/realtimeChannelTopic"
import MessagesConversationList from "../../components/messages/MessagesConversationList"
import MessagesDesktopInbox from "../../components/messages/MessagesDesktopInbox"
import { MobileWebViewport } from "@/app/components/mobile/MobileWebViewport"
import MobileWebMessagesInbox from "@/app/components/mobile/messages/MobileWebMessagesInbox"
import MobileWebMessagesInboxChrome from "@/app/components/mobile/messages/MobileWebMessagesInboxChrome"
import { MOBILE_WEB_OPEN_COMPOSE_EVENT } from "@/lib/mobileWebTabBar"
import PlatformMessagesHeader, {
  PlatformMessagesWebInboxActions,
} from "@/app/components/platform/PlatformMessagesHeader"
import EmptyState from "../../components/ui/EmptyState"
import {
  ConfirmModal,
  useDeleteChatConfirmation,
} from "../../components/ui"
import { SkeletonMessagesConversationList } from "../../components/ui/skeletons"
import { useUserProfile } from "@/lib/UserProfileProvider"
import {
  isOrphanedDirectConversation,
  ORPHANED_DM_HIDDEN_EVENT,
} from "@/lib/deletedUserDisplay"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import {
  fetchDemoConversations,
  fetchDemoDmSearchUsers,
} from "@/lib/demo/demoMessages"
import { isDemoUserId } from "@/lib/demo/constants"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import {
  readMessagesInboxSession,
  writeMessagesInboxSession,
} from "@/lib/messagesInboxSessionCache"
import {
  consumeMessagesInboxScrollY,
  saveMessagesInboxScrollY,
} from "@/lib/messagesInboxScroll"
import { isNativeIos } from "@/lib/nativePlatform"
import {
  fetchUserDmConversations,
  type DmConversationRow,
} from "@/lib/shareToConversations"
import { traceMessagesInbox } from "@/lib/messagesInboxTrace"
import { isBackendV2Enabled } from "@/lib/backendV2/flags.ts"
import { collectMessagingInboxConversations } from "@/lib/backendV2/messagingInboxPages.ts"
import {
  loadMessagingBootstrapForUser,
  messagingConversationToDmRow,
} from "@/lib/backendV2/messagingBootstrapRepository.ts"
import { patchSessionBadges } from "@/lib/backendV2/sessionBootstrapCache.ts"
import {
  MESSAGING_INBOX_CONVERSATION_UNREAD_PATCH,
  type MessagingInboxUnreadPatchDetail,
} from "@/lib/backendV2/messagingInboxLocalPatch.ts"

function mapDmRowToInboxConversation(
  conv: DmConversationRow,
  userId: string,
  unreadCount: number
) {
  const participants = conv.participants.map((p) => ({
    conversation_id: conv.id,
    user_id: p.user_id,
    profiles: p.profiles,
  }))

  const otherUser = conv.participants.find((p) => p.user_id !== userId)
  const profile = otherUser?.profiles ?? null

  const isGroup = conv.is_group
  const peerLabel = profile?.username?.trim() || "user"
  const displayName = isGroup ? conv.name || "Group Chat" : peerLabel
  const peerId = isGroup ? null : (profile?.id || otherUser?.user_id || null)

  return {
    id: conv.id,
    is_group: isGroup,
    is_pinned: conv.is_pinned,
    name: conv.name || null,
    displayName,
    username: peerLabel,
    otherUserId: peerId,
    profileUserId: peerId,
    avatar_url: isGroup ? conv.avatar_url ?? null : profile?.avatar_url ?? null,
    participants,
    lastMessage: sanitizeInboxLastMessagePreview(
      conv.last_message || "No messages yet"
    ),
    last_message_at: conv.last_message_at || null,
    unreadCount,
  }
}

function omitOrphanedDirectConversations(list: any[], viewerId: string) {
  return list.filter(
    (conversation) =>
      !isOrphanedDirectConversation(
        conversation?.is_group === true,
        conversation?.participants,
        viewerId
      )
  )
}

function sortConversationsDesc(list: any[]) {
  return [...list].sort(
    (a, b) => {
      const aPinned = a?.is_pinned === true
      const bPinned = b?.is_pinned === true
      if (aPinned !== bPinned) return aPinned ? -1 : 1
      return (
        new Date(b.last_message_at || 0).getTime() -
        new Date(a.last_message_at || 0).getTime()
      )
    }
  )
}

export default function MessagesShell({ children }: { children: ReactNode }) {
  const nativeIosWebview = useIsNativeIos()
  const { user: authUser, loading: profileLoading } = useUserProfile()
  const pathname = usePathname()
  const [conversations, setConversations] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [inboxLoadError, setInboxLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [showGroupModal, setShowGroupModal] = useState(false)
  const [showDMModal, setShowDMModal] = useState(false)
  const [allUsers, setAllUsers] = useState<any[]>([])
  const [groupSearchQuery, setGroupSearchQuery] = useState("")
  const [dmSearchQuery, setDmSearchQuery] = useState("")
  const [groupResults, setGroupResults] = useState<any[]>([])
  const [dmResults, setDmResults] = useState<any[]>([])
  const [groupSelectedUsers, setGroupSelectedUsers] = useState<any[]>([])
  const [dmSelectedUsers, setDmSelectedUsers] = useState<any[]>([])
  const [groupName, setGroupName] = useState("")
  const [creatingGroup, setCreatingGroup] = useState(false)
  const [creatingDM, setCreatingDM] = useState(false)
  const [openConvoMenuId, setOpenConvoMenuId] = useState<string | null>(null)

  const router = useRouter()
  const user = authUser
  const viewingConversationIdRef = useRef<string | null>(null)
  const conversationIdsRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    conversationIdsRef.current = new Set(conversations.map((item) => String(item.id)))
  }, [conversations])
  const inboxScrollRef = useRef<HTMLDivElement | null>(null)
  const pendingInboxScrollRef = useRef<number | null>(null)
  const inboxRequestGenerationRef = useRef(0)
  const pendingPinWritesRef = useRef<Map<string, boolean>>(new Map())

  useLayoutEffect(() => {
    if (!isNativeIos()) return
    pendingInboxScrollRef.current = consumeMessagesInboxScrollY()
  }, [])

  useLayoutEffect(() => {
    if (!isNativeIos()) return
    const y = pendingInboxScrollRef.current
    if (y == null || loading) return
    const el = inboxScrollRef.current
    if (!el) return
    el.scrollTop = y
    pendingInboxScrollRef.current = null
  }, [loading, conversations.length])

  function mergeNewConversation(prev: any[], newConversation: any) {
    if (prev.some((c) => c.id === newConversation.id)) return prev
    const updated = [newConversation, ...prev]
    return sortConversationsDesc(updated)
  }

  function openDMModal() {
    setDmSelectedUsers([])
    setDmSearchQuery("")
    setDmResults([])
    setShowDMModal(true)
  }

  useEffect(() => {
    function onCompose() {
      setDmSelectedUsers([])
      setDmSearchQuery("")
      setDmResults([])
      setShowDMModal(true)
    }
    window.addEventListener(MOBILE_WEB_OPEN_COMPOSE_EVENT, onCompose)
    return () => {
      window.removeEventListener(MOBILE_WEB_OPEN_COMPOSE_EVENT, onCompose)
    }
  }, [])

  useEffect(() => {
    if (!showGroupModal || !user?.id) return
    const query = groupSearchQuery.trim()
    if (!query) {
      setGroupResults([])
      return
    }

    const fetchUsers = async () => {
      if (isDemoUserId(user.id)) {
        setGroupResults(fetchDemoDmSearchUsers(query, user.id))
        return
      }
      const { data } = await supabase
        .from("profiles")
        .select("id, username, name, avatar_url")
        .neq("id", user.id)
        .or(`username.ilike.%${query}%,name.ilike.%${query}%`)
        .limit(10)

      setGroupResults(data || [])
    }

    void fetchUsers()
  }, [groupSearchQuery, showGroupModal, user?.id])

  useEffect(() => {
    if (!showDMModal || !user?.id) return
    const query = dmSearchQuery.trim()
    if (!query) {
      setDmResults([])
      return
    }

    const fetchUsers = async () => {
      if (isDemoUserId(user.id)) {
        setGroupResults(fetchDemoDmSearchUsers(query, user.id))
        return
      }
      const { data } = await supabase
        .from("profiles")
        .select("id, username, name, avatar_url")
        .neq("id", user.id)
        .or(`username.ilike.%${query}%,name.ilike.%${query}%`)
        .limit(10)

      setDmResults(data || [])
    }

    void fetchUsers()
  }, [dmSearchQuery, showDMModal, user?.id])

  const fetchAllUsers = useCallback(async (currentUserId: string) => {
    if (isDemoUserId(currentUserId)) {
      setAllUsers(fetchDemoDmSearchUsers("", currentUserId))
      return
    }
    const { data } = await supabase
      .from("profiles")
      .select("id, username, name, avatar_url")
      .neq("id", currentUserId)
      .order("username", { ascending: true })
      .limit(100)

    setAllUsers(data || [])
  }, [])

  useEffect(() => {
    if (!user?.id || (!showGroupModal && !showDMModal)) return
    void fetchAllUsers(user.id)
  }, [showGroupModal, showDMModal, user?.id, fetchAllUsers])

  const markConversationRead = useCallback(
    async (currentUserId: string, conversationId: string) => {
      if (isDemoSupabaseBlocked()) return
      await markConversationMessagesSeen(currentUserId, conversationId)
    },
    []
  )

  useEffect(() => {
    if (!user?.id) return
    if (isBackendV2Enabled("messages") && !isDemoModeActive()) return
    void markMessageNotificationsRead(user.id, "page-open")
  }, [user?.id])

  useEffect(() => {
    function onInboxUnreadPatch(event: Event) {
      const detail = (event as CustomEvent<MessagingInboxUnreadPatchDetail>).detail
      if (!detail?.conversationId) return
      setConversations((prev) =>
        prev.map((c) =>
          c.id === detail.conversationId
            ? { ...c, unreadCount: detail.unreadCount }
            : c
        )
      )
    }

    window.addEventListener(
      MESSAGING_INBOX_CONVERSATION_UNREAD_PATCH,
      onInboxUnreadPatch
    )
    return () => {
      window.removeEventListener(
        MESSAGING_INBOX_CONVERSATION_UNREAD_PATCH,
        onInboxUnreadPatch
      )
    }
  }, [])

  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{
        conversationId?: string
        last_message?: string
        last_message_at?: string
      }>
      const { conversationId, last_message, last_message_at } = ce.detail || {}
      if (!conversationId) return
      setConversations((prev) => {
        if (!prev.some((c) => c.id === conversationId)) return prev
        const updated = prev.map((c) =>
          c.id === conversationId
            ? mergeConversationInboxFields(c, {
                last_message,
                last_message_at,
              })
            : c
        )
        return sortConversationsDesc(updated)
      })
    }
    window.addEventListener(CONVERSATION_UPDATED_EVENT, handler)
    return () => window.removeEventListener(CONVERSATION_UPDATED_EVENT, handler)
  }, [])

  useEffect(() => {
    function applyStoredPatches() {
      const patches = readInboxPatches()
      if (Object.keys(patches).length === 0) return
      setConversations((prev) =>
        sortConversationsDesc(applyInboxPatchesToConversations(prev, patches))
      )
    }

    function onStorage(event: StorageEvent) {
      if (event.key === INBOX_PATCHES_STORAGE_KEY) applyStoredPatches()
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") applyStoredPatches()
    }

    window.addEventListener("storage", onStorage)
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => {
      window.removeEventListener("storage", onStorage)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [])

  const fetchConversations = useCallback(async (userId: string, source = "unknown") => {
    const requestGeneration = ++inboxRequestGenerationRef.current
    traceMessagesInbox("fetch:start", { userId, source })

    if (isDemoUserId(userId)) {
      const sorted = fetchDemoConversations(userId)
      traceMessagesInbox("fetch:demo-result", {
        userId,
        source,
        conversationsLength: sorted.length,
      })
      setConversations(sorted)
      writeMessagesInboxSession(userId, sorted)
      return sorted
    }

    // Backend V2: one Messaging RPC owns inbox hydrate. Soft refresh forces network.
    if (isBackendV2Enabled("messages") && !isDemoModeActive()) {
      try {
        const force =
          source !== "initial-load" && source !== "unknown"
        const markOnOpen =
          source === "initial-load" && requestGeneration === inboxRequestGenerationRef.current
        const result = await loadMessagingBootstrapForUser(supabase, userId, {
          force,
          limit: 80,
          caller: `messages.${source}`,
          markMessageNotificationsRead: markOnOpen,
        })
        if (requestGeneration !== inboxRequestGenerationRef.current) {
          traceMessagesInbox("fetch:stale", { userId, source, requestGeneration })
          return null
        }
        const { bootstrap } = result
        const inboxConversations = await collectMessagingInboxConversations(
          bootstrap,
          async (cursor) => {
            const page = await loadMessagingBootstrapForUser(supabase, userId, {
              cursor,
              limit: 80,
              caller: `messages.${source}.page`,
              markMessageNotificationsRead: false,
            })
            return page.bootstrap
          },
          () => requestGeneration === inboxRequestGenerationRef.current
        )
        if (requestGeneration !== inboxRequestGenerationRef.current) {
          traceMessagesInbox("fetch:stale", { userId, source, requestGeneration })
          return null
        }
        patchSessionBadges(userId, {
          dm_unread: bootstrap.data.dm_unread_total,
        })
        const marked = bootstrap.data.message_notifications_marked_read ?? 0
        if (marked > 0 && typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("tj-unread-notifications-refresh"))
        }

        const rows = inboxConversations.map(messagingConversationToDmRow)
        traceMessagesInbox("step:2-conversations", {
          source,
          backendV2: true,
          rpcSource: result.source,
          error: null,
          rowCount: rows.length,
          firstRow: rows[0] ?? null,
        })

        if (rows.length === 0) {
          setInboxLoadError(null)
          setConversations([])
          writeMessagesInboxSession(userId, [])
          return []
        }

        const convoData = inboxConversations.map((conv) =>
          mapDmRowToInboxConversation(
            messagingConversationToDmRow(conv),
            userId,
            conv.unread_count
          )
        )

        const { rows: pinSynced } = await syncPersonalInboxPins(
          userId,
          convoData,
          supabase,
          pendingPinWritesRef.current,
          (row) => mapDmRowToInboxConversation(row, userId, 0)
        )

        const sorted = omitOrphanedDirectConversations(
          sortConversationsDesc(applyInboxPatchesToConversations(pinSynced)),
          userId
        )
        setConversations(sorted)
        setInboxLoadError(null)
        writeMessagesInboxSession(userId, sorted)
        return sorted
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "messaging_bootstrap_failed"
        traceMessagesInbox("step:2-conversations:failed", {
          source,
          reason: "backend_v2_rpc",
          message,
        })
        setInboxLoadError("Couldn't load conversations. Please try again.")
        return null
      }
    }

    const { rows, error } = await fetchUserDmConversations(supabase, userId)

    traceMessagesInbox("step:2-conversations", {
      source,
      error: error?.message ?? null,
      rowCount: rows.length,
      firstRow: rows[0] ?? null,
    })

    if (error) {
      traceMessagesInbox("step:2-conversations:failed", {
        source,
        reason: "supabase_error",
        message: error.message,
      })
      setInboxLoadError("Couldn't load conversations. Please try again.")
      return null
    }

    if (rows.length === 0) {
      traceMessagesInbox("step:2-conversations:failed", {
        source,
        reason: "zero_rows",
      })
      setInboxLoadError(null)
      setConversations([])
      writeMessagesInboxSession(userId, [])
      return []
    }

    const convoIds = rows.map((c) => c.id)
    const [cursorCounts, mutedIds] = await Promise.all([
      fetchUnreadCountsForConversations(userId, convoIds),
      fetchMutedConversationIds(userId, convoIds),
    ])

    traceMessagesInbox("step:3-unread", {
      source,
      unreadConversationCount: Object.values(cursorCounts).filter(
        (count) => count > 0
      ).length,
      mutedConversationCount: mutedIds.size,
    })

    const unreadByConvo: Record<string, number> = {}
    for (const cid of convoIds) {
      unreadByConvo[cid] = mutedIds.has(cid) ? 0 : cursorCounts[cid] ?? 0
    }

    const convoData = rows.map((conv) =>
      mapDmRowToInboxConversation(conv, userId, unreadByConvo[conv.id] ?? 0)
    )

    const { rows: pinSynced } = await syncPersonalInboxPins(
      userId,
      convoData,
      supabase,
      pendingPinWritesRef.current,
      (row) => mapDmRowToInboxConversation(row, userId, 0)
    )

    const firstMapped = pinSynced[0]
    traceMessagesInbox("step:4-last-message", {
      source,
      conversationId: firstMapped?.id ?? null,
      lastMessageExists: Boolean(
        firstMapped?.lastMessage &&
          firstMapped.lastMessage !== "No messages yet"
      ),
      lastMessage: firstMapped?.lastMessage ?? null,
    })

    const sorted = omitOrphanedDirectConversations(
      sortConversationsDesc(applyInboxPatchesToConversations(pinSynced)),
      userId
    )

    traceMessagesInbox("step:5-before-setState", {
      source,
      conversationsLength: sorted.length,
      firstConversationId: sorted[0]?.id ?? null,
    })

    setConversations(sorted)
    setInboxLoadError(null)
    writeMessagesInboxSession(userId, sorted)
    return sorted
  }, [])

  useEffect(() => {
    traceMessagesInbox("effect:load", {
      profileLoading,
      authUserId: authUser?.id ?? null,
      demoMode: isDemoModeActive(),
    })

    if (!authUser?.id) {
      if (!profileLoading && !isDemoModeActive()) {
        router.push("/login")
      }
      return
    }

    const userId = authUser.id

    const cached = readMessagesInboxSession(userId)
    traceMessagesInbox("cache:read", {
      userId,
      cachedLength: cached?.conversations.length ?? 0,
    })

    if (cached) {
      const visible = omitOrphanedDirectConversations(
        cached.conversations,
        userId
      )
      if (visible.length !== cached.conversations.length) {
        writeMessagesInboxSession(userId, visible)
      }
      setConversations(visible)
      setLoading(false)
    }

    void fetchConversations(userId, "initial-load").finally(() => setLoading(false))
  }, [authUser?.id, profileLoading, fetchConversations, router])

  const fetchUnreadCountForConversation = useCallback(
    async (userId: string, conversationId: string) =>
      fetchUnreadCountForConversationShared(userId, conversationId),
    []
  )

  useEffect(() => {
    if (!user?.id) return
    const viewerId = user.id

    function hideOrphanedConversation(event: Event) {
      const conversationId = (
        event as CustomEvent<{ conversationId?: string }>
      ).detail?.conversationId
      if (!conversationId) return
      setConversations((prev) => {
        const next = prev.filter((conversation) => conversation.id !== conversationId)
        if (next.length !== prev.length) {
          writeMessagesInboxSession(viewerId, next)
        }
        return next
      })
    }

    window.addEventListener(ORPHANED_DM_HIDDEN_EVENT, hideOrphanedConversation)
    return () => {
      window.removeEventListener(ORPHANED_DM_HIDDEN_EVENT, hideOrphanedConversation)
    }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return

    const uid = user.id

    const refresh = () => {
      if (document.hidden) return
      void fetchConversations(uid, "refresh")
    }

    const onWindowFocus = () => refresh()

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refresh()
      }
    }

    window.addEventListener("focus", onWindowFocus)
    document.addEventListener("visibilitychange", onVisibilityChange)

    return () => {
      window.removeEventListener("focus", onWindowFocus)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [user?.id, fetchConversations])

  useEffect(() => {
    if (!user?.id || isDemoSupabaseBlocked()) return
    const uid = user.id
    const topic = `inbox-messages-${uid}`
    let cancelled = false
    let channel: ReturnType<typeof supabase.channel> | null = null

    void (async () => {
      const stale = realtimeChannelsToReplace(supabase.getChannels(), topic)
      await Promise.all(stale.map((existing) => supabase.removeChannel(existing)))
      if (cancelled) return

      channel = supabase.channel(topic)
      channel.on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const row = payload.new as {
            conversation_id?: string
            sender_id?: string
            content?: string | null
            created_at?: string | null
            image_url?: string | null
            audio_url?: string | null
            type?: string | null
          }
          const conversationId = row.conversation_id?.trim()
          if (!conversationId || row.sender_id === uid) return
          if (viewingConversationIdRef.current === conversationId) return
          if (!conversationIdsRef.current.has(conversationId)) {
            void fetchConversations(uid, "realtime-insert")
            dispatchUnreadMessagesRefresh()
            return
          }

          const preview = previewFromMessage(row)
          setConversations((prev) =>
            sortConversationsDesc(
              prev.map((item) =>
                item.id === conversationId
                  ? {
                      ...item,
                      unreadCount: (item.unreadCount ?? 0) + 1,
                      lastMessage: preview
                        ? sanitizeInboxLastMessagePreview(preview)
                        : item.lastMessage,
                      last_message_at: row.created_at ?? item.last_message_at,
                    }
                  : item
              )
            )
          )
          dispatchUnreadMessagesRefresh()
        }
      )
      if (cancelled) {
        void supabase.removeChannel(channel)
        channel = null
        return
      }
      channel.subscribe()
    })()

    return () => {
      cancelled = true
      if (channel) void supabase.removeChannel(channel)
    }
  }, [fetchConversations, user?.id])

  const openConversation = useCallback(
    (conversationId: string, options?: { replace?: boolean }) => {
      void import("@/lib/nativeHaptics").then(({ hapticLight }) => {
        hapticLight("open-messages")
      })
      const item = conversations.find((c) => c.id === conversationId)
      let path = groupThreadPath(conversationId)
      let urlSegment = conversationId
      if (item && !item.is_group) {
        const normalized = normalizeProfileUsername(item.username ?? "")
        urlSegment =
          normalized && item.username !== "user"
            ? normalized
            : conversationId
        path =
          normalized && item.username !== "user"
            ? buildDmThreadPath(normalized)
            : groupThreadPath(conversationId)
      }

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId ? { ...c, unreadCount: 0 } : c
        )
      )

      markConversationOpenFromInbox(conversationId, urlSegment)
      if (isNativeIos()) {
        saveMessagesInboxScrollY(inboxScrollRef.current?.scrollTop ?? 0)
      }
      if (options?.replace) router.replace(path)
      else router.push(path)

      if (!user?.id) return

      const userId = user.id
      if (isBackendV2Enabled("messageThreads")) {
        return
      }
      void (async () => {
        await markConversationRead(userId, conversationId)
        await markMessageNotificationsRead(userId, "chat-open")
      })()
    },
    [
      user,
      conversations,
      markConversationRead,
      router,
    ]
  )

  const handleOpenConversation = useCallback(
    (conversationId: string) => {
      void openConversation(conversationId)
    },
    [openConversation]
  )


  const handleToggleConvoMenu = useCallback((conversationId: string) => {
    setOpenConvoMenuId((prev) => (prev === conversationId ? null : conversationId))
  }, [])

  const handleDeleteConversation = useCallback(
    async (conversationId: string) => {
      if (!user) return

      await supabase
        .from("conversation_participants")
        .delete()
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id)

      setConversations((prev) => prev.filter((c) => c.id !== conversationId))
      setOpenConvoMenuId(null)
    },
    [user]
  )

  const { requestDelete: requestDeleteConversation, confirmModalProps: deleteChatConfirmProps } =
    useDeleteChatConfirmation(handleDeleteConversation)

  const handleRequestDeleteConversation = useCallback(
    (conversationId: string) => {
      setOpenConvoMenuId(null)
      requestDeleteConversation(conversationId)
    },
    [requestDeleteConversation]
  )

  const handlePinConversation = useCallback(
    async (conversationId: string, currentState: boolean) => {
      if (!user?.id) return

      const allowed = await isConversationParticipant(conversationId, user.id)
      if (!allowed) {
        setOpenConvoMenuId(null)
        return
      }

      const nextPinned = !currentState
      setOpenConvoMenuId(null)
      pendingPinWritesRef.current.set(conversationId, nextPinned)
      setConversations((prev) =>
        sortConversationsDesc(
          prev.map((c) =>
            c.id === conversationId ? { ...c, is_pinned: nextPinned } : c
          )
        )
      )

      try {
        const result = await setConversationPinned(
          user.id,
          conversationId,
          nextPinned
        )

        if (!result.ok) {
          setConversations((prev) =>
            sortConversationsDesc(
              prev.map((c) =>
                c.id === conversationId ? { ...c, is_pinned: currentState } : c
              )
            )
          )
        }
      } finally {
        pendingPinWritesRef.current.delete(conversationId)
      }
    },
    [user]
  )

  const handleMarkConversationUnread = useCallback(
    async (conversationId: string) => {
      if (!user?.id) return

      setOpenConvoMenuId(null)

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c
          const current = c.unreadCount ?? 0
          return {
            ...c,
            unreadCount: current === 0 ? 1 : current + 1,
          }
        })
      )
      dispatchUnreadMessagesRefresh()

      const result = await markConversationUnread(user.id, conversationId)
      if (!result.ok) {
        const count = await fetchUnreadCountForConversation(
          user.id,
          conversationId
        )
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId ? { ...c, unreadCount: count } : c
          )
        )
        dispatchUnreadMessagesRefresh()
        return
      }

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? { ...c, unreadCount: result.unreadCount }
            : c
        )
      )
      dispatchUnreadMessagesRefresh()
    },
    [user, fetchUnreadCountForConversation]
  )

  async function createGroupChat() {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("default")
      return
    }
    if (!user || groupSelectedUsers.length === 0 || !groupName.trim()) return

    setCreatingGroup(true)
    const conversationId = newConversationId()
    const convoPayload = {
      id: conversationId,
      is_group: true,
      name: groupName.trim(),
    }
    const { error: convoErr } = await supabase
      .from("conversations")
      .insert(convoPayload)

    if (convoErr) {
      logSupabaseError("createGroupChat conversations insert", convoErr, {
        table: "conversations",
        query: "insert",
        payload: convoPayload,
        userId: user.id,
      })
      setCreatingGroup(false)
      return
    }

    const participants = groupSelectedUsers.map((u) => ({
      conversation_id: conversationId,
      user_id: u.id
    }))

    participants.push({
      conversation_id: conversationId,
      user_id: user.id
    })

    const { error: participantsErr } = await supabase
      .from("conversation_participants")
      .insert(participants)
    if (participantsErr) {
      logSupabaseError("createGroupChat conversation_participants insert", participantsErr, {
        table: "conversation_participants",
        query: "insert",
        payload: participants,
        userId: user.id,
        conversationId,
      })
      setCreatingGroup(false)
      return
    }

    const now = new Date().toISOString()
    const newConversation = {
      id: conversationId,
      is_group: true,
      is_pinned: false,
      name: groupName.trim(),
      displayName: groupName.trim(),
      username: "user",
      avatar_url: null as string | null,
      participants: [],
      lastMessage: "No messages yet",
      last_message_at: now,
      unreadCount: 0,
    }

    setConversations((prev) => mergeNewConversation(prev, newConversation))

    setShowGroupModal(false)
    setGroupSelectedUsers([])
    setGroupSearchQuery("")
    setGroupResults([])
    setGroupName("")
    setCreatingGroup(false)
    router.push(groupThreadPath(conversationId))
  }

  async function startDMChat() {
    const selectedDmUserId = dmSelectedUsers[0]?.id
    if (!user || !selectedDmUserId) return

    if (isExploreWriteBlocked()) {
      const username = dmSelectedUsers[0]?.username
      if (username) {
        router.push(buildDmThreadPath(username))
        setShowDMModal(false)
      } else {
        requestDemoSignup("default")
      }
      return
    }

    setCreatingDM(true)
    const result = await ensureDmConversation(
      supabase,
      user.id,
      selectedDmUserId
    )

    if (!result.ok) {
      if (result.phase === "conversation") {
        logSupabaseError("startDMChat conversations insert", result.error, {
          table: "conversations",
          query: "insert",
          payload: { id: result.conversationId, is_group: false },
          userId: user.id,
          otherUserId: selectedDmUserId,
        })
      } else {
        logSupabaseError(
          "startDMChat conversation_participants insert",
          result.error,
          {
            table: "conversation_participants",
            query: "insert",
            payload: [
              { conversation_id: result.conversationId, user_id: user.id },
              {
                conversation_id: result.conversationId,
                user_id: selectedDmUserId,
              },
            ],
            userId: user.id,
            conversationId: result.conversationId,
            otherUserId: selectedDmUserId,
          }
        )
      }
      setCreatingDM(false)
      return
    }

    const { conversationId } = result

    if (!result.existing) {
      const other =
        dmSelectedUsers[0] ?? allUsers.find((u) => u.id === selectedDmUserId)
      const now = new Date().toISOString()
      const newConversation = {
        id: conversationId,
        is_group: false,
        is_pinned: false,
        name: null as string | null,
        displayName: other?.username || "user",
        username: other?.username || "user",
        otherUserId: selectedDmUserId,
        avatar_url: other?.avatar_url ?? null,
        participants: [],
        lastMessage: "No messages yet",
        last_message_at: now,
        unreadCount: 0,
      }

      setConversations((prev) => mergeNewConversation(prev, newConversation))
    }

    setShowDMModal(false)
    setDmSelectedUsers([])
    setDmSearchQuery("")
    setDmResults([])
    setCreatingDM(false)
    const other =
      dmSelectedUsers[0] ?? allUsers.find((u) => u.id === selectedDmUserId)
    const normalized = normalizeProfileUsername(other?.username ?? "")
    router.push(
      normalized
        ? buildDmThreadPath(normalized)
        : groupThreadPath(conversationId)
    )
  }

  const visibleConversations = useMemo(() => {
    if (!authUser?.id) return conversations
    return omitOrphanedDirectConversations(conversations, authUser.id)
  }, [conversations, authUser?.id])

  const filteredConversations = useMemo(() => {
    const query = search.trim().toLowerCase()
    const list = query
      ? visibleConversations.filter((c) =>
          (c.displayName || c.username).toLowerCase().includes(query)
        )
      : visibleConversations

    return list.map((c) => ({
      id: c.id,
      is_group: c.is_group === true,
      is_pinned: c.is_pinned === true,
      name: c.name ?? null,
      displayName: c.displayName,
      username: c.username,
      profileUserId: c.profileUserId ?? null,
      lastMessage: c.lastMessage,
      lastMessageAt: c.last_message_at ?? null,
      avatar_url: c.avatar_url ?? null,
      unreadCount: c.unreadCount ?? 0,
    }))
  }, [visibleConversations, search])

  const showSkeleton =
    !authUser?.id || (loading && visibleConversations.length === 0)
  const showEmptyNoConversations =
    !showSkeleton &&
    !inboxLoadError &&
    filteredConversations.length === 0 &&
    visibleConversations.length === 0
  const showInboxLoadError =
    !showSkeleton && !!inboxLoadError && visibleConversations.length === 0
  const showEmptySearch =
    !showSkeleton &&
    filteredConversations.length === 0 &&
    visibleConversations.length > 0

  useEffect(() => {
    traceMessagesInbox("step:6-after-render", {
      authUserId: authUser?.id ?? null,
      profileLoading,
      loading,
      conversationsLength: conversations.length,
      filteredConversationsLength: filteredConversations.length,
      search: search.trim(),
      showSkeleton,
      showEmptyNoConversations,
      showEmptySearch,
    })
  }, [
    authUser?.id,
    profileLoading,
    loading,
    conversations.length,
    filteredConversations.length,
    search,
    showSkeleton,
    showEmptyNoConversations,
    showEmptySearch,
  ])

  const onThread = isDmConversationPath(pathname)
  const activeSegment = onThread
    ? decodeURIComponent(pathname.split("/").filter(Boolean)[1] ?? "")
    : ""
  const selectedConversationId =
    conversations.find((conversation) => {
      if (!activeSegment) return false
      if (conversation.id === activeSegment) return true
      const username = normalizeProfileUsername(conversation.username ?? "")
      return (
        username.length > 0 &&
        username === normalizeProfileUsername(activeSegment)
      )
    })?.id ?? null
  viewingConversationIdRef.current = selectedConversationId

  return (
    <>
      <div
        className="tt-messages mx-auto flex min-h-0 w-full min-w-0 max-w-[1600px] flex-col px-4 py-2 md:px-6 lg:h-[var(--app-viewport-height)] lg:px-6 lg:py-3 xl:px-8 2xl:px-10"
        data-tt-messages-v2
      >
      <div className="tt-messages-v2-workspace flex min-h-0 w-full flex-1 flex-col lg:flex-row">
      <div
        className={
          onThread
            ? "tt-messages-v2-inbox-column hidden w-full min-w-0 lg:flex lg:h-full lg:w-[min(100%,360px)] lg:min-w-[300px] lg:max-w-[360px] lg:shrink-0"
            : "tt-messages-v2-inbox-column flex w-full min-w-0 lg:h-full lg:w-[min(100%,360px)] lg:min-w-[300px] lg:max-w-[360px] lg:shrink-0"
        }
      >
      <div
        className="tt-messages-pane flex h-[var(--app-viewport-height)] min-h-0 w-full min-w-0 flex-col overflow-hidden text-[color:var(--tt-text)] lg:h-full"
      >
        <div
          data-tt-native-surface="messages"
          data-tt-messages-inbox
          className={`mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-hidden px-6 pb-6 pt-0${
            nativeIosWebview ? "" : " max-md:px-0 max-md:pb-0"
          }`}
        >
          <PlatformMessagesHeader
            onPersonalChat={openDMModal}
            onGroupChat={() => setShowGroupModal(true)}
          />

          <MobileWebViewport>
            <MobileWebMessagesInboxChrome
              search={search}
              onSearchChange={setSearch}
              onCompose={openDMModal}
            />
          </MobileWebViewport>

          <div
            className={`mb-3 mt-4 flex w-full shrink-0 items-center gap-2${
              nativeIosWebview ? "" : " hidden md:flex"
            }`}
          >
            <input
              data-tt-messages-inbox-search
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations..."
              className="tt-messages-search tt-messages-v2-search-input min-h-[var(--tt-control-height,2.5rem)] min-w-0 flex-1 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 text-sm text-[color:var(--tt-text)] placeholder:text-[color:var(--tt-text-muted)] focus:border-[color:var(--tt-accent)] focus:outline-none focus:ring-2 focus:ring-[color:var(--tt-ring)]"
            />
            <MessagesInboxComposeControl
              onNewChat={openDMModal}
              onNewGroup={() => setShowGroupModal(true)}
            />
          </div>

          <PlatformMessagesWebInboxActions>
            <div className="hidden" data-tt-messages-inbox-actions />
          </PlatformMessagesWebInboxActions>

          <NativeIosPullToRefresh
            scrollRef={inboxScrollRef}
            className="min-h-0 flex-1 overflow-y-auto"
            onRefresh={async () => {
              if (!authUser?.id) return
              await fetchConversations(authUser.id, "pull-to-refresh")
            }}
          >
            {showSkeleton ? (
              <SkeletonMessagesConversationList />
            ) : showInboxLoadError ? (
              <EmptyState
                title="Couldn't Load Conversations"
                description={inboxLoadError}
                className="py-10"
                action={
                  authUser?.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        setLoading(true)
                        setInboxLoadError(null)
                        void fetchConversations(authUser.id, "retry").finally(
                          () => setLoading(false)
                        )
                      }}
                      className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-600"
                    >
                      Retry
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <>
                {!nativeIosWebview ? (
                  <MobileWebViewport>
                    <MobileWebMessagesInbox
                      conversations={filteredConversations}
                      search={search}
                      selectedConversationId={selectedConversationId}
                      openConvoMenuId={openConvoMenuId}
                      onOpen={handleOpenConversation}
                      onToggleMenu={handleToggleConvoMenu}
                      onPin={handlePinConversation}
                      onMarkUnread={handleMarkConversationUnread}
                      onDelete={handleRequestDeleteConversation}
                    />
                  </MobileWebViewport>
                ) : null}
                <div className={nativeIosWebview ? undefined : "hidden lg:block"}>
                  {showEmptyNoConversations ? (
                    <EmptyState
                      title="No Conversations Yet"
                      description="Start chatting with traders in the community."
                      action={
                        <Link
                          href="/explore"
                          prefetch={false}
                          className="text-sm font-medium text-blue-300 hover:text-blue-200"
                        >
                          Explore Traders →
                        </Link>
                      }
                      className="py-10"
                    />
                  ) : showEmptySearch ? (
                    <EmptyState
                      title="No Conversations Found"
                      description="Try adjusting your search."
                      className="py-10"
                    />
                  ) : (
                    <MessagesDesktopInbox
                      conversations={filteredConversations}
                      search={search}
                      selectedConversationId={selectedConversationId}
                      openConvoMenuId={openConvoMenuId}
                      onOpen={handleOpenConversation}
                      onToggleMenu={handleToggleConvoMenu}
                      onPin={handlePinConversation}
                      onMarkUnread={handleMarkConversationUnread}
                      onDelete={handleRequestDeleteConversation}
                    />
                  )}
                </div>
                <div className={nativeIosWebview ? undefined : "hidden md:block lg:hidden"}>
                  {showEmptyNoConversations ? (
                    <EmptyState
                      title="No Conversations Yet"
                      description="Start chatting with traders in the community."
                      action={
                        <Link
                          href="/explore"
                          prefetch={false}
                          className="text-sm font-medium text-blue-300 hover:text-blue-200"
                        >
                          Explore Traders →
                        </Link>
                      }
                      className="py-10"
                    />
                  ) : showEmptySearch ? (
                    <EmptyState
                      title="No Conversations Found"
                      description="Try adjusting your search."
                      className="py-10"
                    />
                  ) : (
                    <MessagesConversationList
                      conversations={filteredConversations}
                      selectedConversationId={selectedConversationId}
                      openConvoMenuId={openConvoMenuId}
                      onOpen={handleOpenConversation}
                      onToggleMenu={handleToggleConvoMenu}
                      onPin={handlePinConversation}
                      onMarkUnread={handleMarkConversationUnread}
                      onDelete={handleRequestDeleteConversation}
                    />
                  )}
                </div>
              </>
            )}
          </NativeIosPullToRefresh>

        </div>

      </div>
      </div>

      <div
        className={
          onThread
            ? "tt-messages-v2-thread-column flex min-h-0 w-full min-w-0 flex-1 flex-col lg:h-full"
            : "tt-messages-v2-thread-column hidden min-h-0 min-w-0 flex-1 flex-col lg:flex lg:h-full"
        }
      >
        {children}
      </div>
      </div>

      {showGroupModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 text-white backdrop-blur-sm"
          onClick={() => setShowGroupModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-white/10 bg-card/90 p-6 text-white shadow-xl backdrop-blur-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="mb-4 text-xl font-semibold text-blue-300">
              Create Group Chat
            </h2>

            <input
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name"
              className="w-full mb-3 p-3 rounded-lg bg-white/10 text-white border border-white/10 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />

            <input
              type="text"
              placeholder="Search users..."
              value={groupSearchQuery}
              onChange={(e) => setGroupSearchQuery(e.target.value)}
              className="w-full mb-3 p-3 rounded-lg bg-white/10 text-white border border-white/10 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />

            <div className="max-h-64 overflow-y-auto space-y-2 mb-4">
              {(groupSearchQuery.trim() ? groupResults : allUsers).map((u) => {
                const selected = groupSelectedUsers.some((su) => su.id === u.id)
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      setGroupSelectedUsers((prev) =>
                        selected
                          ? prev.filter((entry) => entry.id !== u.id)
                          : [...prev, u]
                      )
                    }
                    className={`flex w-full items-center gap-3 rounded-lg p-3 cursor-pointer transition ${
                      selected
                        ? "bg-blue-500/20 ring-1 ring-blue-400/40"
                        : "hover:bg-white/10"
                    }`}
                  >
                    <ProfileAvatarImg
                      src={u.avatar_url}
                      className="h-8 w-8 shrink-0 transition hover:scale-105"
                    />
                    <div className="flex flex-col text-left">
                      <span
                        className={`text-sm font-medium ${
                          selected ? "text-blue-300" : "text-white"
                        }`}
                      >
                        {u.name || u.username}
                      </span>
                      <span className="text-xs text-gray-400">@{u.username}</span>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="mt-2 flex flex-wrap gap-2">
              {groupSelectedUsers.map((selectedUser) => (
                <div
                  key={selectedUser.id}
                  className="flex items-center gap-1 rounded-lg bg-blue-500 px-2 py-1 text-xs"
                >
                  {selectedUser.username}
                  <button
                    type="button"
                    onClick={() =>
                      setGroupSelectedUsers((prev) =>
                        prev.filter((u) => u.id !== selectedUser.id)
                      )
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowGroupModal(false)}
                className="rounded-lg bg-white/10 px-4 py-2 text-white hover:bg-white/20"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={createGroupChat}
                disabled={creatingGroup}
                className="rounded-lg bg-blue-500 px-4 py-2 text-white hover:bg-blue-600 disabled:opacity-50"
              >
                {creatingGroup ? "Creating..." : "Create"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showDMModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 text-white backdrop-blur-sm"
          onClick={() => setShowDMModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-white/10 bg-card/90 p-6 text-white shadow-xl backdrop-blur-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="mb-4 text-xl font-semibold text-blue-300">
              New Chat
            </h2>

            <input
              type="text"
              placeholder="Search users..."
              value={dmSearchQuery}
              onChange={(e) => setDmSearchQuery(e.target.value)}
              className="w-full mb-3 p-3 rounded-lg bg-white/10 text-white border border-white/10 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />

            <div className="max-h-64 overflow-y-auto space-y-2 mb-4">
              {(dmSearchQuery.trim() ? dmResults : allUsers).map((u) => {
                const selected = dmSelectedUsers.some((su) => su.id === u.id)
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setDmSelectedUsers(selected ? [] : [u])}
                    className={`flex w-full items-center gap-3 rounded-lg p-3 cursor-pointer transition ${
                      selected
                        ? "bg-blue-500/20 ring-1 ring-blue-400/40"
                        : "hover:bg-white/10"
                    }`}
                  >
                    <ProfileAvatarImg
                      src={u.avatar_url}
                      className="h-8 w-8 shrink-0 transition hover:scale-105"
                    />
                    <div className="flex flex-col text-left">
                      <span
                        className={`text-sm font-medium ${
                          selected ? "text-blue-300" : "text-white"
                        }`}
                      >
                        {u.name || u.username}
                      </span>
                      <span className="text-xs text-gray-400">@{u.username}</span>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="mt-2 flex flex-wrap gap-2">
              {dmSelectedUsers.map((selectedUser) => (
                <div
                  key={selectedUser.id}
                  className="flex items-center gap-1 rounded-lg bg-blue-500 px-2 py-1 text-xs"
                >
                  {selectedUser.username}
                  <button
                    type="button"
                    onClick={() => setDmSelectedUsers([])}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowDMModal(false)}
                className="rounded-lg bg-white/10 px-4 py-2 text-white hover:bg-white/20"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={startDMChat}
                disabled={creatingDM || dmSelectedUsers.length === 0}
                className="rounded-lg bg-blue-500 px-4 py-2 text-white hover:bg-blue-600 disabled:opacity-50"
              >
                {creatingDM ? "Opening..." : "Start chat"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal {...deleteChatConfirmProps} />
      </div>
    </>
  )
}