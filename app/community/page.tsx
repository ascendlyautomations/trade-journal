"use client"

import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { TRADE_ROOM_VALIDATION } from "@/lib/tradeRoomConfiguration"
import dynamic from "next/dynamic"
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { followMobileWebBack } from "@/lib/mobileWebInAppHistory"
const TradeRoomsDiscoverView = dynamic(
  () => import("../components/TradeRoomsDiscoverView"),
  { ssr: false, loading: () => null }
)
import EmptyState from "../components/ui/EmptyState"
import NativeIosPullToRefresh from "@/app/components/NativeIosPullToRefresh"
import { discoverableFromBroadcastStatusPayload } from "@/lib/livekit/tradeRoomBroadcastDiscoverable.ts"
import { openTradeRoomBroadcastViewerStudio } from "@/lib/livekit/client/tradeRoomBroadcastStudioNavigation.ts"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import TradeRoomsV2LoadingShell from "@/app/components/tradeRooms/TradeRoomsV2LoadingShell"
import {
  SkeletonLeaderboardRow,
  SkeletonMessage,
} from "../components/ui/skeletons"
import DmStyleComposer, {
  type VoiceSendPayload,
} from "../components/DmStyleComposer"
import { supabase } from "../../lib/supabaseClient"
import { stableIdKey } from "@/lib/realtimeFilters"
import { prepareImageForUpload } from "@/lib/imagePreparation"
import {
  optimizedStorageObjectPath,
  resolveStoredRoomImageUrl,
} from "@/lib/storageOptimizedMedia"
import { validateImageUpload } from "@/lib/uploadValidation"
import { uploadToSupabaseStorageWithProgress } from "@/lib/supabaseStorageUploadWithProgress"
import {
  createMonotonicReporter,
  mapUploadBytesToPercent,
} from "@/lib/uploadProgress/reportProgress"
import { useUploadProgress } from "@/lib/uploadProgress/UploadProgressProvider"
import ImageCropModal from "../components/ImageCropModal"
import { useImageCropUpload } from "@/lib/useImageCropUpload"
import { formatRelativeTime } from "@/lib/formatRelativeTime"
import { feedbackPresets, persistentError } from "@/lib/feedbackPresets"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { isDemoUserId } from "@/lib/demo/constants"
import {
  fetchDemoMemberRooms,
  fetchDemoRoomMessages,
  fetchDemoRoomOwnerUserId,
  fetchDemoRoomSections,
  getDemoChannelNotificationPrefs,
  getDemoRoomUnreadByRoomIds,
  getDemoRoomMemberStats,
  resolveDemoRoomFromParam,
} from "@/lib/demo/demoRooms"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"
import {
  removeMemberRoomFromList,
  upsertMemberRoomInList,
  type MemberRoomsFetchResult,
} from "@/lib/memberRoomsSidebar"
import { fetchMemberRoomsForCommunity } from "@/lib/backendV2/tradeRoomsHomeMemberRooms"
import {
  loadRoomMessagesFirstPage,
  loadOlderRoomMessagesPage,
  RoomMessagesAccessError,
} from "@/lib/backendV2/roomMessagesPageRepository"
import { roomMessageV1ToCommunityMessage } from "@/lib/backendV2/roomMessageCommunityAdapter"
import { buildRoomMessagesCacheKey } from "@/lib/backendV2/roomSectionMessageQuery"
import { invalidateRoomCommunityOnMembershipChange } from "@/lib/backendV2/roomCommunityCacheInvalidation"
import {
  patchRoomMessagesInSession,
  patchRoomSectionsInSession,
  readRoomSession,
  writeRoomSession,
} from "@/lib/roomSessionCache"
import { formatMoneyUnknown, formatRR } from "@/lib/formatDisplay"
import { handleSupabaseError } from "@/lib/handleSupabaseError"
import { FeedbackModal, useFeedbackPopup } from "@/app/components/ui"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import ImageLightbox from "@/app/components/ui/ImageLightbox"
import { createRoomJoinNotification } from "@/lib/createRoomJoinNotification"
import { createRoomMessageNotifications } from "@/lib/createRoomMessageNotifications"
const TradeRoomCreateWizard = dynamic(
  () => import("@/app/components/tradeRooms/TradeRoomCreateWizard"),
  { ssr: false, loading: () => null }
)
const ManageTradeRoomModal = dynamic(
  () => import("@/app/components/tradeRooms/ManageTradeRoomModal"),
  { ssr: false, loading: () => null }
)
import TradeRoomGeneralVoiceSidebarRow from "@/app/components/tradeRooms/live/TradeRoomGeneralVoiceSidebarRow"
const TradeRoomBroadcastPanel = dynamic(
  () => import("@/app/components/tradeRooms/live/TradeRoomBroadcastPanel"),
  { ssr: false, loading: () => null }
)
import {
  handleRoomLiveBroadcastRealtimeChange,
  presentTradeRoomBroadcastStreamEndedNotice,
} from "@/lib/livekit/client/tradeRoomBroadcastStore.ts"
import TradeRoomBroadcastViewerRemovalOverlay from "@/app/components/tradeRooms/live/TradeRoomBroadcastViewerRemovalOverlay.tsx"
import { useTradeRoomLiveVoiceStableConnection } from "@/app/components/tradeRooms/live/useTradeRoomLiveVoice"
import { useTradeRoomBroadcast } from "@/app/components/tradeRooms/live/useTradeRoomBroadcast.ts"
import { isVoiceLiveSection } from "@/lib/livekit/client/liveVoiceSection.ts"
import {
  normalizeTradeRoomLiveVoiceKind,
  tradeRoomSupportsSharedLiveVoice,
} from "@/lib/livekit/tradeRoomSharedLiveVoice.ts"
import {
  fetchMemberTagAssignments,
  fetchRoomMemberTags,
  fetchTradeRoomById,
  fetchViewerTradeRoomJoinRequest,
  assignMemberTag,
  removeMemberTagAssignment,
  type RoomMemberTag,
  type TradeRoomRow,
} from "@/lib/tradeRoomClient"
import {
  canAssignRoomMemberTag,
  canModerateRoomMemberTarget,
  canModerateTradeRoom,
  memberHasModeratorTag,
  TRADE_ROOM_MODERATOR_TAG_NAME,
} from "@/lib/tradeRoomModerationPermission"
import { canManageTradeRoom } from "@/lib/tradeRoomManagementPermission"
import { attemptTradeRoomJoin, roomRequiresJoinApproval } from "@/lib/tradeRoomJoinFlow"
import { fetchTradeRoomInviteLookup } from "@/lib/tradeRoomInviteLookup"
import RoomNotificationSettingsSheet from "@/app/components/RoomNotificationSettingsSheet"
import ReplyComposerStrip from "@/app/components/replies/ReplyComposerStrip"
import {
  buildReplyTargetFromMessage,
  indexCommentsById,
  resolveParentMessage,
  roomMessageElementId,
  scrollToReplyTarget,
  type ReplyTarget,
} from "@/lib/replyReference"
import { scrollContainerToBottom } from "@/lib/conversationScroll"
import {
  isScrollContainerNearBottom,
  scrollRoomMessageInContainer,
  // TODO: Re-enable room scroll persistence after beta
  // canPersistRoomScrollPosition,
  // clampScrollTop,
  // findAnchorMessageId,
  // isNearBottomAfterSavedRestore,
  // loadRoomScrollPosition,
  // saveRoomScrollPosition,
} from "@/lib/roomScrollPersistence"
import {
  anyRoomChannelNotificationsEnabled,
  fetchRoomChannelNotificationPrefs,
  upsertRoomChannelNotificationPref,
} from "@/lib/roomChannelNotificationPreferences"
import { notifyGettingStartedChecklistMaybeCompleted } from "@/lib/gettingStartedProgressSync"
import { isUserAdmin } from "@/lib/adminUsers"
import { isBetaAnnouncementsSection } from "@/lib/betaHub"
import { subscribeCommunityRoomLiveChannel } from "@/lib/communityRoomLiveChannel"
import { subscribeCommunityRoomUnreadRealtime } from "@/lib/communityRoomUnread"
import { toggleMessageReaction } from "@/lib/messageReactionToggle"
import {
  patchRoomMessageReactions,
  type RoomMessageReactionEmoji,
  type RoomMessageReactionRow,
} from "@/lib/roomMessageReactions"
import {
  canDeleteRoomMessage,
  canEditRoomMessage,
} from "@/lib/roomModeration"
import { MobileWebRoomMessageActionSheet } from "@/app/components/mobile/tradeRooms/roomMessageMobileActions"
import { usePhoneWebTouchTarget } from "@/lib/usePhoneWebTouchTarget"
import {
  listRoomMessageMenuActions,
  roomMessageDeleteNeedsConfirm,
} from "@/lib/roomMessageMenuPermissions"
import { MICRO } from "@/lib/microInteractions"
import { getSharedTradeViewHref } from "@/lib/sharedContentNavigation"
import {
  ProfileAvatarLink,
  ProfileUsernameLink,
} from "../components/ProfileLink"
import StorageImage from "@/app/components/ui/StorageImage"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import {
  loadRoomBootstrapForUser,
  ROOM_BOOTSTRAP_MESSAGE_LIMIT,
  RoomBootstrapLoadError,
} from "@/lib/backendV2/roomBootstrapRepository"
import {
  applyRoomBootstrapToCommunityState,
  applyRoomBootstrapSectionSwitch,
  roomBootstrapEffectsKey,
} from "@/lib/backendV2/roomBootstrapApply"
import { shouldSkipLegacyRoomDataEffects } from "@/lib/backendV2/roomBootstrapCommunityLoad"
import {
  ROOM_MESSAGE_SELECT_SHAPE,
} from "@/lib/roomMessageSelect"
import { asJsonObject } from "@/lib/supabaseProjectedQuery"
import { shouldUsePrivateRoomAttachments } from "@/lib/messaging/privateMediaFlags"
import {
  uploadPrivateRoomAudio,
  uploadPrivateRoomImage,
} from "@/lib/messaging/privateMediaUpload"
import { typingRealtimeChannelConfig } from "@/lib/messaging/privateTypingChannelConfig"
import { uploadVoiceMessageBlob } from "@/lib/voiceMessage"
import { stopVoicePlayback } from "@/lib/voiceMessagePlayback"
import { logRoomMessagePostgrestError } from "@/lib/roomMessagePostgrest"
import {
  buildPendingSendContentKey,
  getRoomMessageReconciliation,
  resetRoomMessageReconciliation,
} from "@/lib/roomMessageReconciliation"
import { pickInitialTradeRoomId } from "@/lib/tradeRoomsEntry"
import { trackMobileWebAppStoreClick } from "@/lib/mobileWebAppInstallAnalytics"
import {
  resolveTradeRoomsDiscoverPane,
  shouldShowTradeRoomsDiscoverView,
  tradeRoomsCreateSidebarSelected,
  tradeRoomsExploreSidebarSelected,
} from "@/lib/communityTradeRoomsDiscover"
import { isPhoneWebTouchTarget } from "@/lib/mobileWebTouch"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"
import { useSupabaseApiAccessToken } from "@/lib/useSupabaseApiAccessToken"
import { isAuthenticatedMemberUser } from "@/lib/supabaseBearerFetch"
import { setTradeRoomMobileSessionChromeEmbedded } from "@/lib/tradeRoomMobileSessionChrome"
import MobileWebRoomConversationHeader from "@/app/components/mobile/tradeRooms/MobileWebRoomConversationHeader"
import MobileWebRoomChannelStrip from "@/app/components/mobile/tradeRooms/MobileWebRoomChannelStrip"
import TradeRoomConversationSessionChrome from "@/app/components/mobile/tradeRooms/TradeRoomConversationSessionChrome"
import TradeRoomsV2Workspace from "@/app/components/tradeRooms/TradeRoomsV2Workspace"
import TradeRoomInfoDrawer, {
  type RoomInfoMemberRow,
  type RoomInfoOwnerProfile,
} from "@/app/components/tradeRooms/TradeRoomInfoDrawer"
import TradeRoomV2ModalShell from "@/app/components/tradeRooms/TradeRoomV2ModalShell"
import TradeRoomMemberRowMenu from "@/app/components/tradeRooms/TradeRoomMemberRowMenu"
import { sortMemberRoomsWithFavorites } from "@/lib/tradeRoomFavoriteOrdering"
import { setTradeRoomFavorited } from "@/lib/tradeRoomFavorites"
import TradeRoomsSidebar from "@/app/components/tradeRooms/TradeRoomsSidebar"
import TradeRoomChannelsSidebar from "@/app/components/tradeRooms/TradeRoomChannelsSidebar"
import TradeRoomWorkspaceHeader, {
  resolveTradeRoomHeaderImageSrc,
} from "@/app/components/tradeRooms/TradeRoomWorkspaceHeader"
import TradeRoomV2ConversationMessage from "@/app/components/tradeRooms/TradeRoomV2ConversationMessage"
import {
  TRADE_ROOMS_V2_MOBILE_HEADER_ICON_CLASS,
  TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS,
} from "@/app/components/tradeRooms/tradeRoomsV2Chrome"
import TradeRoomConversationOverflowMenu from "@/app/components/tradeRooms/TradeRoomConversationOverflowMenu"
import DmSendTradePickerModal, {
  type DmSendTradePickerTrade,
} from "@/app/components/messages/DmSendTradePickerModal"
import { loadDmTradePickerRows } from "@/lib/dmTradePicker"
import { getCachedTrades } from "@/lib/appDataCache"
import { isBacktestTradeRow } from "@/lib/tradeMode"
import { logSupabaseError } from "@/lib/logSupabaseError"
import { Bell, BellOff, Info } from "lucide-react"
import { nativeIosAppStoreURL } from "@/lib/nativeIosAppStore"
import { tradeRoomSharePath, tradeRoomShareUrl } from "@/lib/tradeRoomShareUrl"
import { tradeRoomMemberCanShareMedia } from "@/lib/tradeRoomMediaPermissions"
type Room = TradeRoomRow & {
  /** If present from API joins, used as sidebar avatar fallback after image_url */
  avatar_url?: string | null
}

const memberRoomsRequestByUser = new Map<
  string,
  Promise<MemberRoomsFetchResult>
>()

type RoomMessage = {
  id: string
  room_id: string
  user_id: string
  /** JSON array of user ids who have read this message (same pattern as `messages.seen_by`) */
  seen_by?: unknown
  pinned?: boolean | null
  section_id?: string | null
  parent_message_id?: string | null
  type?: string | null
  trade_id?: string | null
  content: string
  image_url?: string | null
  audio_url?: string | null
  audio_duration_ms?: number | null
  private_media_bucket?: string | null
  private_media_path?: string | null
  created_at: string
  /** Client-only optimistic send state */
  send_status?: "sending" | "sent" | "failed" | null
  trades?: {
    id?: string
    ticker?: string | null
    image_url?: string | null
    pnl?: number | string | null
    rr?: number | string | null
  } | null
  profiles?: {
    username?: string | null
    avatar_url?: string | null
  } | null
  room_message_reactions?: RoomMessageReactionRow[] | null
}

const ROOM_MESSAGE_PAGE_SIZE = 25
const ROOM_MESSAGE_REALTIME_SELECT = ROOM_MESSAGE_SELECT_SHAPE

type RoomMemberManage = {
  user_id: string
  profiles?: {
    id?: string
    username?: string | null
    name?: string | null
    avatar_url?: string | null
  } | null
}

type RoomBanManage = {
  id: string
  user_id: string
  profiles?: {
    id?: string
    username?: string | null
    name?: string | null
    avatar_url?: string | null
  } | null
}

type MemberActionConfirm =
  | { kind: "remove"; userId: string }
  | { kind: "ban"; userId: string }
  | { kind: "unban"; banId: string }
  | { kind: "promoteModerator"; userId: string }
  | { kind: "demoteModerator"; userId: string }

type DeleteSectionConfirm = {
  sectionId: string
  sectionName: string
  messageCount: number
}

function ActionSpinner({ className = "border-current" }: { className?: string }) {
  return (
    <span
      className={`inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-t-transparent ${className}`}
      aria-hidden
    />
  )
}

/** Per-room unread via read-cursor RPC only (no unlimited seen_by scans). */
async function fetchUnreadByRoomIds(
  roomIds: string[],
  userId: string
): Promise<Record<string, boolean>> {
  if (isDemoSupabaseBlocked()) {
    return getDemoRoomUnreadByRoomIds(roomIds)
  }

  const unread: Record<string, boolean> = {}
  if (roomIds.length === 0) return unread

  const { data: cursorRows, error: cursorError } = await supabase.rpc(
    "get_room_unread_counts",
    { p_room_ids: roomIds }
  )
  if (!cursorError) {
    for (const row of (cursorRows ?? []) as Array<{
      room_id: string
      unread_count: number | string
    }>) {
      if ((Number(row.unread_count) || 0) > 0) {
        unread[String(row.room_id)] = true
      }
    }
    return unread
  }

  // Missing or failing cursor RPC: fail closed (no room badges). Never fall
  // back to an unbounded room_messages SELECT (Phase 2 Disk IO safety).
  console.error("fetchUnreadByRoomIds cursor:", cursorError)
  return unread
}

async function markAllRoomMessagesSeenForUser(roomId: string, userId: string) {
  if (isDemoSupabaseBlocked()) return

  const { error: cursorError } = await supabase.rpc("mark_room_read", {
    p_room_id: roomId,
  })
  if (!cursorError) return

  // Cursor RPC unavailable or failed: fail closed. Never SELECT/update
  // unbounded room history via seen_by (Phase 2 Disk IO safety).
  console.error("markAllRoomMessagesSeenForUser cursor:", cursorError)
}

function roomMessageMatchesSectionFilter(
  row: RoomMessage,
  sectionsList: { id: string; name?: string | null }[],
  filter: { len: number; id: string | null }
): boolean {
  if (filter.len > 0 && filter.id) {
    const sec = sectionsList.find((s) => s.id === filter.id)
    const nameLower = String(sec?.name ?? "").trim().toLowerCase()
    const generalMerge =
      nameLower === "general" &&
      (row.section_id === filter.id || row.section_id == null)
    const strictMatch = nameLower !== "general" && row.section_id === filter.id
    return generalMerge || strictMatch
  }
  if (filter.len > 0 && !filter.id && row.section_id != null) {
    return false
  }
  return true
}

function CommunityContent() {
  const { showPopup, feedbackModalProps } = useFeedbackPopup()
  const router = useRouter()
  const nativeIos = useIsNativeIos()
  const mobileWebShell = useMobileWebShellViewport()
  const mobileWebTradeRooms = mobileWebShell && !nativeIos
  const phoneWeb = usePhoneWebTouchTarget()
  const viewSharedTrade = useCallback(
    (trade: { id?: string | null }) => {
      router.push(getSharedTradeViewHref(String(trade?.id ?? "")))
    },
    [router]
  )
  const viewSharedStory = useCallback(
    (storyId: string) => {
      const trimmed = storyId.trim()
      if (!trimmed) return
      router.push(`/story/${encodeURIComponent(trimmed)}`)
    },
    [router]
  )
  const searchParams = useSearchParams()
  const { user, profile, loading: profileLoading } = useUserProfile()
  const liveVoice = useTradeRoomLiveVoiceStableConnection()
  const tradeRoomBroadcast = useTradeRoomBroadcast()
  const handledStreamRemovalKeyRef = useRef<string | null>(null)
  const { runUpload } = useUploadProgress()
  const username = profile?.username?.trim() || "User"
  const roomParam = searchParams.get("room")
  const liveParam = searchParams.get("live")
  const sectionParam = searchParams.get("section")
  const messageParam = searchParams.get("message")
  const setupMode = searchParams.get("setup") === "true"
  const manageMode = searchParams.get("manage") === "true"
  const createMode =
    searchParams.get("create") === "true" ||
    searchParams.get("create") === "wizard"
  const exploreMode = searchParams.get("explore") === "true"
  const [rooms, setRooms] = useState<Room[]>([])
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [messages, setMessages] = useState<RoomMessage[]>([])
  const [pinnedMessages, setPinnedMessages] = useState<RoomMessage[]>([])
  const [messagesByRoom, setMessagesByRoom] = useState<
    Record<
      string,
      { pinned: RoomMessage[]; main: RoomMessage[]; hasOlder?: boolean }
    >
  >({})
  const [loadingRooms, setLoadingRooms] = useState(true)
  const [memberRoomsLoadError, setMemberRoomsLoadError] = useState<
    string | null
  >(null)
  const [creatingRoom, setCreatingRoom] = useState(false)
  const creatingRoomRef = useRef(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [roomMessagesLoadError, setRoomMessagesLoadError] = useState<
    string | null
  >(null)
  const [roomBootstrapRetryNonce, setRoomBootstrapRetryNonce] = useState(0)
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false)
  const [hasOlderMessages, setHasOlderMessages] = useState(false)
  const [draft, setDraft] = useState("")
  const [typingUsers, setTypingUsers] = useState<string[]>([])
  const [selectTrade, setSelectTrade] = useState(false)
  const [tradesPickerLoading, setTradesPickerLoading] = useState(false)
  const [tradesPickerError, setTradesPickerError] = useState<string | null>(
    null
  )
  const [tradesPickerRows, setTradesPickerRows] = useState<DmSendTradePickerTrade[]>(
    []
  )
  const [mobileRoomsOpen, setMobileRoomsOpen] = useState(false)
  const [mobileRoomQuery, setMobileRoomQuery] = useState("")
  const [mobileSectionsOpen, setMobileSectionsOpen] = useState(false)
  const consumedLiveDeepLinkRef = useRef<string | null>(null)

  useEffect(() => {
    const notice = tradeRoomBroadcast.viewerStreamRemovalNotice
    if (!notice) return
    const key = `${notice.sessionId}:${notice.kind}`
    if (handledStreamRemovalKeyRef.current === key) return
    handledStreamRemovalKeyRef.current = key
    setSelectedRoomId(null)
    router.replace("/community")
  }, [tradeRoomBroadcast.viewerStreamRemovalNotice, router])
  const liveKitAccessToken = useSupabaseApiAccessToken()
  const [sections, setSections] = useState<any[]>([])
  const [roomLiveVoiceKind, setRoomLiveVoiceKind] = useState<string>("voice_open")
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null)
  const [isOwner, setIsOwner] = useState(false)
  const [isRoomModerator, setIsRoomModerator] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [roomMemberTags, setRoomMemberTags] = useState<RoomMemberTag[]>([])
  const [memberTagAssignments, setMemberTagAssignments] = useState<
    { user_id: string; tag_id: string }[]
  >([])
  const [activeMembers, setActiveMembers] = useState<number>(0)
  const [leftMembers, setLeftMembers] = useState<number>(0)
  const [showOnProfile, setShowOnProfile] = useState(true)
  const [roomName, setRoomName] = useState("")
  const [inviteOrigin, setInviteOrigin] = useState("")
  const [roomImage, setRoomImage] = useState<string | null>(null)
  const [inviteTargetRoom, setInviteTargetRoom] = useState<Room | null>(null)
  const [showRoomSettings, setShowRoomSettings] = useState(false)
  const [showCreateWizard, setShowCreateWizard] = useState(false)
  const [showManageRoom, setShowManageRoom] = useState(false)
  const [manageRoomDetail, setManageRoomDetail] = useState<TradeRoomRow | null>(
    null
  )
  const [viewerJoinStatus, setViewerJoinStatus] = useState<string | null>(null)
  const [showManageMembers, setShowManageMembers] = useState(false)
  const [showRoomInfoDrawer, setShowRoomInfoDrawer] = useState(false)
  const [favoriteRoomIds, setFavoriteRoomIds] = useState<Set<string>>(
    () => new Set()
  )
  const [favoriteToggleBusy, setFavoriteToggleBusy] = useState(false)
  const [roomInfoOwner, setRoomInfoOwner] = useState<RoomInfoOwnerProfile | null>(
    null
  )
  const [loadingRoomInfoOwner, setLoadingRoomInfoOwner] = useState(false)
  const [roomInfoMembers, setRoomInfoMembers] = useState<RoomInfoMemberRow[]>([])
  const [loadingRoomInfoMembers, setLoadingRoomInfoMembers] = useState(false)
  const [memberSearchQuery, setMemberSearchQuery] = useState("")
  const [manageMembers, setManageMembers] = useState<RoomMemberManage[]>([])
  const [bannedUsers, setBannedUsers] = useState<RoomBanManage[]>([])
  const [loadingManageMembers, setLoadingManageMembers] = useState(false)
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null)
  const [banningMemberId, setBanningMemberId] = useState<string | null>(null)
  const [unbanningBanId, setUnbanningBanId] = useState<string | null>(null)
  const [settingModeratorUserId, setSettingModeratorUserId] = useState<
    string | null
  >(null)
  const [memberActionConfirm, setMemberActionConfirm] =
    useState<MemberActionConfirm | null>(null)
  const [deleteSectionConfirm, setDeleteSectionConfirm] =
    useState<DeleteSectionConfirm | null>(null)
  const [deletingSectionId, setDeletingSectionId] = useState<string | null>(null)
  const [activeMessageMenuId, setActiveMessageMenuId] = useState<string | null>(
    null
  )
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [editingMessageContent, setEditingMessageContent] = useState("")
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(
    null
  )
  const [joiningRoomId, setJoiningRoomId] = useState<string | null>(null)
  const [roomNotificationsEnabled, setRoomNotificationsEnabled] = useState(true)
  const [channelNotificationPrefs, setChannelNotificationPrefs] = useState<
    Record<string, boolean>
  >({})
  const [showRoomNotificationSettings, setShowRoomNotificationSettings] =
    useState(false)
  const [savingRoomNotificationLevel, setSavingRoomNotificationLevel] =
    useState(false)
  const [savingChannelNotificationId, setSavingChannelNotificationId] = useState<
    string | null
  >(null)
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null)
  const replyTargetRef = useRef<ReplyTarget | null>(null)
  const [sendingMessage, setSendingMessage] = useState(false)
  const sendingMessageRef = useRef(false)
  const [showInviteModal, setShowInviteModal] = useState(false)
  /** room id → has at least one unread message (others’ messages not in seen_by) */
  const [unreadByRoomId, setUnreadByRoomId] = useState<Record<string, boolean>>(
    {}
  )
  const [showCreateSectionModal, setShowCreateSectionModal] = useState(false)
  const [newSectionName, setNewSectionName] = useState("")
  const [newSectionAllowChat, setNewSectionAllowChat] = useState(true)
  const [editingSection, setEditingSection] = useState<any>(null)
  const [editSectionName, setEditSectionName] = useState("")
  const [editAllowChat, setEditAllowChat] = useState(true)
  const typingChannelRef = useRef<any>(null)
  const messagesScrollRef = useRef<HTMLDivElement | null>(null)
  const [selectedComposerImage, setSelectedComposerImage] = useState<File | null>(
    null
  )
  const [composerPreviewUrl, setComposerPreviewUrl] = useState<string | null>(
    null
  )
  const composerImageInputRef = useRef<HTMLInputElement | null>(null)
  const roomImageUploadRef = useRef<(file: File) => Promise<void>>(
    async () => {}
  )
  const roomImageCrop = useImageCropUpload({
    preset: "room",
    onCropped: (file) => {
      void roomImageUploadRef.current(file)
    },
    onValidationError: (message) => showPopup({ type: "error", message }),
  })
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null)
  const sectionFilterRef = useRef<{ len: number; id: string | null }>({
    len: 0,
    id: null,
  })
  const sectionsRef = useRef(sections)
  const roomIdsForUnreadRef = useRef<string[]>([])
  const markedReadRoomKeyRef = useRef<string | null>(null)
  const messagesByRoomRef = useRef<
    Record<
      string,
      { pinned: RoomMessage[]; main: RoomMessage[]; hasOlder?: boolean }
    >
  >({})
  const roomMessagesFetchGenRef = useRef(0)
  const roomLoadGenRef = useRef(0)
  const roomSectionLoadGenRef = useRef(0)
  const roomBootstrapEffectsSkipRef = useRef<string | null>(null)
  const selectedRoomIdRef = useRef<string | null>(null)
  const roomAppNotificationMarkedRef = useRef<string | null>(null)
  const pendingScrollMessageIdRef = useRef<string | null>(null)
  const scrollContextRef = useRef<string | null>(null)
  const didInitialScrollRef = useRef(false)
  const userNearBottomRef = useRef(true)
  const messagesPrevCountRef = useRef(0)
  const prevLastMainMessageIdRef = useRef<string>("")
  const prevLastPinnedMessageIdRef = useRef<string>("")
  const loadingOlderMessagesRef = useRef(false)
  const loadOlderRoomMessagesRef = useRef<() => void>(() => {})

  messagesByRoomRef.current = messagesByRoom

  useEffect(() => {
    selectedRoomIdRef.current = selectedRoomId
    stopVoicePlayback()
  }, [selectedRoomId])

  useEffect(() => {
    roomMessageIdsRef.current = new Set([
      ...messages.map((m) => m.id),
      ...pinnedMessages.map((m) => m.id),
    ])
  }, [messages, pinnedMessages])

  // TODO: Re-enable room scroll persistence after beta
  // const scrollPersistRoomRef = useRef<string | null>(null)
  // const scrollPersistSectionRef = useRef<string | null>(null)
  // const scrollPersistTimerRef = useRef<number | null>(null)
  // const loadingMessagesRef = useRef(false)
  // const savedPositionRestoredRef = useRef(false)
  //
  // loadingMessagesRef.current = loadingMessages
  //
  // useEffect(() => {
  //   scrollPersistRoomRef.current = selectedRoomId
  //   scrollPersistSectionRef.current = selectedSectionId
  // }, [selectedRoomId, selectedSectionId])
  //
  // const persistRoomScrollPosition = useCallback(() => {
  //   const el = messagesScrollRef.current
  //   const roomId = scrollPersistRoomRef.current
  //   if (!el || !roomId) return
  //   if (
  //     !canPersistRoomScrollPosition(el, loadingMessagesRef.current)
  //   ) {
  //     return
  //   }
  //   saveRoomScrollPosition({
  //     roomId,
  //     sectionId: scrollPersistSectionRef.current,
  //     lastMessageId: findAnchorMessageId(el),
  //     scrollTop: el.scrollTop,
  //   })
  // }, [])
  //
  // useEffect(() => {
  //   return () => {
  //     persistRoomScrollPosition()
  //   }
  // }, [selectedRoomId, selectedSectionId, persistRoomScrollPosition])
  //
  // useEffect(() => {
  //   const el = messagesScrollRef.current
  //   if (!el || loadingMessages) return
  //
  //   const onScroll = () => {
  //     userNearBottomRef.current = isScrollContainerNearBottom(el)
  //     if (userNearBottomRef.current) {
  //       savedPositionRestoredRef.current = false
  //     }
  //     if (scrollPersistTimerRef.current != null) {
  //       window.clearTimeout(scrollPersistTimerRef.current)
  //     }
  //     scrollPersistTimerRef.current = window.setTimeout(() => {
  //       persistRoomScrollPosition()
  //       scrollPersistTimerRef.current = null
  //     }, 150)
  //   }
  //
  //   el.addEventListener("scroll", onScroll, { passive: true })
  //   return () => {
  //     el.removeEventListener("scroll", onScroll)
  //     if (scrollPersistTimerRef.current != null) {
  //       window.clearTimeout(scrollPersistTimerRef.current)
  //       scrollPersistTimerRef.current = null
  //       persistRoomScrollPosition()
  //     }
  //   }
  // }, [
  //   selectedRoomId,
  //   selectedSectionId,
  //   loadingMessages,
  //   persistRoomScrollPosition,
  // ])
  //
  // useEffect(() => {
  //   const onPageHide = () => persistRoomScrollPosition()
  //   window.addEventListener("pagehide", onPageHide)
  //   return () => window.removeEventListener("pagehide", onPageHide)
  // }, [persistRoomScrollPosition])

  useEffect(() => {
    const el = messagesScrollRef.current
    if (!el || loadingMessages) return

    const onScroll = () => {
      userNearBottomRef.current = isScrollContainerNearBottom(el)
      if (el.scrollTop < 80) {
        loadOlderRoomMessagesRef.current()
      }
    }

    el.addEventListener("scroll", onScroll, { passive: true })
    return () => el.removeEventListener("scroll", onScroll)
  }, [selectedRoomId, selectedSectionId, loadingMessages])

  useEffect(() => {
    replyTargetRef.current = replyTarget
  }, [replyTarget])

  const urlRoomId = useMemo(() => {
    if (!roomParam?.trim()) return null
    const decoded = decodeURIComponent(roomParam.trim())
    const match =
      rooms.find((r) => r.slug === decoded || r.slug === roomParam) ||
      rooms.find((r) => r.id === decoded || r.id === roomParam)
    if (match) return match.id
    if (
      inviteTargetRoom &&
      (inviteTargetRoom.slug === decoded ||
        inviteTargetRoom.slug === roomParam ||
        inviteTargetRoom.id === decoded ||
        inviteTargetRoom.id === roomParam)
    ) {
      return inviteTargetRoom.id
    }
    return null
  }, [roomParam, rooms, inviteTargetRoom])

  const selectedRoomMatchesUrl = useMemo(() => {
    if (!selectedRoomId || !roomParam?.trim()) return false
    if (urlRoomId === selectedRoomId) return true
    const decoded = decodeURIComponent(roomParam.trim())
    const room =
      rooms.find((r) => r.id === selectedRoomId) ?? inviteTargetRoom
    if (!room || room.id !== selectedRoomId) return false
    return (
      room.slug === decoded ||
      room.slug === roomParam ||
      room.id === decoded ||
      room.id === roomParam
    )
  }, [selectedRoomId, roomParam, urlRoomId, rooms, inviteTargetRoom])

  const deepLinkSectionId = useMemo(() => {
    if (!sectionParam?.trim() || !selectedRoomMatchesUrl) {
      return null
    }
    return sectionParam.trim()
  }, [sectionParam, selectedRoomMatchesUrl])

  const selectedRoom = useMemo(() => {
    if (!selectedRoomId) return null
    const inList = rooms.find((r) => r.id === selectedRoomId)
    if (inList) return inList
    if (inviteTargetRoom?.id === selectedRoomId) return inviteTargetRoom
    return null
  }, [rooms, selectedRoomId, inviteTargetRoom])

  const canManageRoom = useMemo(
    () =>
      canManageTradeRoom({
        viewerId: user?.id,
        ownerUserId: selectedRoom?.owner_user_id,
        roomKind: selectedRoom?.room_kind,
        isPlatformAdmin: isAdmin,
      }),
    [user?.id, selectedRoom?.owner_user_id, selectedRoom?.room_kind, isAdmin]
  )

  const canModerateRoom = useMemo(
    () =>
      canModerateTradeRoom({
        viewerId: user?.id,
        ownerUserId: selectedRoom?.owner_user_id,
        hasModeratorTag: isRoomModerator,
        roomKind: selectedRoom?.room_kind,
        isPlatformAdmin: isAdmin,
      }),
    [
      user?.id,
      selectedRoom?.owner_user_id,
      selectedRoom?.room_kind,
      isRoomModerator,
      isAdmin,
    ]
  )

  const tagIdsForMember = useCallback(
    (memberUserId: string) =>
      memberTagAssignments
        .filter((row) => row.user_id === memberUserId)
        .map((row) => row.tag_id),
    [memberTagAssignments]
  )

  const canActOnMember = useCallback(
    (targetUserId: string) =>
      canModerateRoomMemberTarget({
        viewerId: user?.id,
        ownerUserId: selectedRoom?.owner_user_id,
        targetUserId,
        targetTagIds: tagIdsForMember(targetUserId),
        tags: roomMemberTags,
        canManageRoom,
        canModerateRoom,
      }),
    [
      user?.id,
      selectedRoom?.owner_user_id,
      tagIdsForMember,
      roomMemberTags,
      canManageRoom,
      canModerateRoom,
    ]
  )

  useEffect(() => {
    void import("@/lib/messagingActiveContext").then(({ setActiveRoomContext }) => {
      if (!selectedRoomId) {
        setActiveRoomContext(null)
        return
      }
      setActiveRoomContext({
        roomId: selectedRoomId,
        roomSlug: selectedRoom?.slug ?? null,
      })
    })
    return () => {
      void import("@/lib/messagingActiveContext").then(({ setActiveRoomContext }) => {
        setActiveRoomContext(null)
      })
    }
  }, [selectedRoomId, selectedRoom?.slug])

  useEffect(() => {
    void import("@/lib/livekit/client/tradeRoomLiveModerationUiContext.ts").then(
      ({ setTradeRoomLiveModerationUiContext }) => {
        if (!selectedRoomId) {
          setTradeRoomLiveModerationUiContext(null)
          return
        }
        setTradeRoomLiveModerationUiContext({
          roomId: selectedRoomId,
          accessToken: liveKitAccessToken,
          viewerUserId: user?.id ?? null,
          ownerUserId: selectedRoom?.owner_user_id ?? null,
          canModerateRoom,
          canManageRoom,
          liveVoiceKind:
            (selectedRoom as { live_voice_kind?: string | null } | null)
              ?.live_voice_kind ?? null,
          tags: roomMemberTags.map((t) => ({ id: t.id, name: t.name })),
          memberTagAssignments: memberTagAssignments.map((row) => ({
            user_id: row.user_id,
            tag_id: row.tag_id,
          })),
        })
      }
    )
    return () => {
      void import("@/lib/livekit/client/tradeRoomLiveModerationUiContext.ts").then(
        ({ setTradeRoomLiveModerationUiContext }) => {
          setTradeRoomLiveModerationUiContext(null)
        }
      )
    }
  }, [
    selectedRoomId,
    liveKitAccessToken,
    user?.id,
    selectedRoom?.owner_user_id,
    canModerateRoom,
    canManageRoom,
    roomMemberTags,
    memberTagAssignments,
    selectedRoom,
  ])

  /** Owner’s room(s) first; does not change fetch order in state, only sidebar display. */
  const sortedSidebarRooms = useMemo(() => {
    const uid = user?.id
    if (!uid || rooms.length === 0) return rooms
    const ownedRooms = rooms.filter((r) => r.owner_user_id === uid)
    const otherRooms = rooms.filter((r) => r.owner_user_id !== uid)
    if (ownedRooms.length === 0) return rooms
    return [...ownedRooms, ...otherRooms]
  }, [rooms, user?.id])

  const phoneWebRoomList = useMemo(() => {
    const query = mobileRoomQuery.trim().toLowerCase()
    const base = sortedSidebarRooms
    if (!query) return base
    return base.filter((room) =>
      String(room.name ?? "").toLowerCase().includes(query)
    )
  }, [mobileRoomQuery, sortedSidebarRooms])

  const needsJoin = useMemo(() => {
    if (!inviteTargetRoom || !selectedRoomId) return false
    return (
      inviteTargetRoom.id === selectedRoomId &&
      !rooms.some((r) => r.id === selectedRoomId)
    )
  }, [inviteTargetRoom, selectedRoomId, rooms])

  useEffect(() => {
    if (shouldSkipLegacyRoomDataEffects()) return
    if (!user?.id || !selectedRoomId || needsJoin) return
    if (!isAuthenticatedMemberUser(user)) return
    void import("@/lib/notificationReadSync").then(
      ({ markNotificationsReadForTarget }) => {
        void markNotificationsReadForTarget(user.id, {
          kind: "room",
          roomId: selectedRoomId,
          roomSlug: selectedRoom?.slug ?? null,
        })
      }
    )
  }, [user?.id, selectedRoomId, selectedRoom?.slug, needsJoin])

  const showCreateDiscoverView = useMemo(
    () =>
      shouldShowTradeRoomsDiscoverView({
        loadingRooms,
        needsJoin,
        roomParam,
        createMode,
        exploreMode,
        mobileWebTradeRooms,
        memberRoomCount: rooms.length,
      }),
    [
      loadingRooms,
      needsJoin,
      roomParam,
      createMode,
      exploreMode,
      mobileWebTradeRooms,
      rooms.length,
    ]
  )

  const discoverPane = useMemo(
    () =>
      resolveTradeRoomsDiscoverPane({
        createMode,
        exploreMode,
        memberRoomCount: rooms.length,
      }),
    [createMode, exploreMode, rooms.length]
  )

  const memberRoomIds = useMemo(
    () => new Set(rooms.map((room) => room.id)),
    [rooms]
  )

  const navigateToCreateView = useCallback(() => {
    setMobileRoomsOpen(false)
    setSelectedRoomId(null)
    router.push("/community?create=true")
  }, [router])

  const navigateToExploreView = useCallback(() => {
    setMobileRoomsOpen(false)
    setSelectedRoomId(null)
    router.push("/community?explore=true")
  }, [router])

  const openRecommendedTradeRoomPreview = useCallback(
    (room: { id: string; slug?: string | null }) => {
      setMobileRoomsOpen(false)
      const target = String(room.slug ?? room.id)
      router.push(`/community?room=${encodeURIComponent(target)}`)
    },
    [router]
  )

  const userOwnsRoom = useMemo(() => {
    if (!user?.id) return false
    return rooms.some((room) => room.owner_user_id === user.id)
  }, [rooms, user?.id])

  const showCreateFirstRoomCard = useMemo(() => {
    if (loadingRooms || !user?.id) return false
    return !userOwnsRoom
  }, [loadingRooms, user?.id, userOwnsRoom])

  const mobileWebRoomsHome =
    mobileWebTradeRooms && !roomParam?.trim() && !showCreateDiscoverView
  const mobileWebInRoomConversation =
    mobileWebTradeRooms &&
    (Boolean(roomParam?.trim()) || showCreateDiscoverView)

  useEffect(() => {
    if (!mobileWebTradeRooms) {
      setTradeRoomMobileSessionChromeEmbedded(null)
      return
    }
    const embedRoomId =
      mobileWebInRoomConversation &&
      selectedRoomId &&
      !needsJoin &&
      !showCreateDiscoverView
        ? selectedRoomId
        : null
    setTradeRoomMobileSessionChromeEmbedded(embedRoomId)
    return () => setTradeRoomMobileSessionChromeEmbedded(null)
  }, [
    mobileWebTradeRooms,
    mobileWebInRoomConversation,
    selectedRoomId,
    needsJoin,
    showCreateDiscoverView,
  ])

  const openMobileWebTradeRoom = useCallback(
    (room: Room) => {
      void import("@/lib/nativeHaptics").then(({ hapticLight }) => {
        hapticLight("open-trade-room")
      })
      setSelectedRoomId(room.id)
      setMobileRoomsOpen(false)
      const target = String(room.slug ?? room.id)
      router.push(`/community?room=${encodeURIComponent(target)}`)
    },
    [router]
  )

  /** Desktop sidebar: update selection + URL without stacking history on every click. */
  const selectTradeRoom = useCallback(
    (room: Room) => {
      setSelectedRoomId(room.id)
      setMobileRoomsOpen(false)
      const target = String(room.slug ?? room.id)
      if (typeof window !== "undefined") {
        const current = new URL(window.location.href).searchParams.get("room")
        const decoded = current ? decodeURIComponent(current) : null
        if (
          decoded === target ||
          decoded === room.id ||
          current === target ||
          current === room.id
        ) {
          return
        }
      }
      const href = `/community?room=${encodeURIComponent(target)}`
      if (mobileWebTradeRooms) {
        void import("@/lib/nativeHaptics").then(({ hapticLight }) => {
          hapticLight("open-trade-room")
        })
        router.push(href)
      } else {
        router.replace(href, { scroll: false })
      }
    },
    [router, mobileWebTradeRooms]
  )

  const backToMobileWebTradeRoomsHome = useCallback(() => {
    setMobileRoomsOpen(false)
    setMobileSectionsOpen(false)
    setSelectedRoomId(null)
    followMobileWebBack("/community", router)
  }, [router])

  useEffect(() => {
    if (!mobileWebRoomsHome) return
    setSelectedRoomId(null)
  }, [mobileWebRoomsHome])

  const tradeRoomConversationActive =
    Boolean(selectedRoomId && !needsJoin) && !mobileWebRoomsHome

  const mobileRoomActionMessage = useMemo(() => {
    if (!phoneWeb || !activeMessageMenuId) return null
    return (
      pinnedMessages.find((m) => m.id === activeMessageMenuId) ??
      messages.find((m) => m.id === activeMessageMenuId) ??
      null
    )
  }, [phoneWeb, activeMessageMenuId, pinnedMessages, messages])

  const filteredManageMembers = useMemo(() => {
    const q = memberSearchQuery.trim().toLowerCase()
    if (!q) return manageMembers
    return manageMembers.filter((m) => {
      const username = String(m.profiles?.username ?? "").toLowerCase()
      const name = String(m.profiles?.name ?? "").toLowerCase()
      return username.includes(q) || name.includes(q)
    })
  }, [manageMembers, memberSearchQuery])

  const filteredBannedUsers = useMemo(() => {
    const q = memberSearchQuery.trim().toLowerCase()
    if (!q) return bannedUsers
    return bannedUsers.filter((b) => {
      const username = String(b.profiles?.username ?? "").toLowerCase()
      const name = String(b.profiles?.name ?? "").toLowerCase()
      return username.includes(q) || name.includes(q)
    })
  }, [bannedUsers, memberSearchQuery])

  const memberActionBusy =
    removingMemberId !== null ||
    banningMemberId !== null ||
    unbanningBanId !== null ||
    settingModeratorUserId !== null

  const roomModeratorPresetTag = useMemo(
    () =>
      roomMemberTags.find(
        (tag) =>
          tag.name.trim().toLowerCase() ===
          TRADE_ROOM_MODERATOR_TAG_NAME.toLowerCase()
      ) ?? null,
    [roomMemberTags]
  )

  const userIdRef = useRef<string | null>(null)
  const roomsRef = useRef<Room[]>([])
  const needsJoinRef = useRef(false)
  const usernameRef = useRef("")
  const reactionBusyRef = useRef(new Set<string>())
  const roomMessageIdsRef = useRef(new Set<string>())
  userIdRef.current = user?.id ?? null
  roomsRef.current = rooms
  needsJoinRef.current = needsJoin
  usernameRef.current = username

  const applyMemberRoomsFetch = useCallback(
    (fetch: MemberRoomsFetchResult, previous: Room[]) => {
      const keepPrevious =
        previous.length > 0 &&
        (fetch.failed ||
          fetch.incomplete ||
          (fetch.rooms.length === 0 && fetch.membershipRowCount > 0))
      const next = keepPrevious ? previous : fetch.rooms
      setRooms(next)
      if (!keepPrevious) {
        setFavoriteRoomIds(new Set(fetch.favoritedRoomIds ?? []))
      }
      setMemberRoomsLoadError(
        fetch.failed || fetch.incomplete
          ? fetch.errorMessage ?? "Could not load your Trade Rooms."
          : null
      )
      const uid = userIdRef.current
      if (uid && !fetch.failed && !fetch.incomplete && fetch.rooms.length > 0) {
        writeRoomSession(uid, { rooms: next })
      }
      return next
    },
    []
  )

  const refreshSidebarMemberRooms = useCallback(
    async (userId: string, options?: { force?: boolean }): Promise<Room[]> => {
      if (isDemoUserId(userId)) {
        const demo = fetchDemoMemberRooms(userId)
        setRooms(demo)
        setMemberRoomsLoadError(null)
        writeRoomSession(userId, { rooms: demo })
        return demo
      }

      if (options?.force) {
        memberRoomsRequestByUser.delete(userId)
      }

      let pending = memberRoomsRequestByUser.get(userId)
      if (!pending) {
        pending = fetchMemberRoomsForCommunity(supabase, userId, {
          force: options?.force,
        }).finally(() => {
          memberRoomsRequestByUser.delete(userId)
        })
        memberRoomsRequestByUser.set(userId, pending)
      }

      const fetch = await pending
      return applyMemberRoomsFetch(fetch, roomsRef.current)
    },
    [applyMemberRoomsFetch]
  )

  useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia("(min-width: 768px)")
    const onChange = () => {
      if (mq.matches) setMobileRoomQuery("")
    }
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])

  useEffect(() => {
    roomIdsForUnreadRef.current = rooms.map((r) => r.id)
  }, [rooms])

  useEffect(() => {
    if (!user?.id || rooms.length === 0) {
      setUnreadByRoomId({})
      return
    }
    const roomIds = rooms.map((r) => r.id)
    let cancelled = false
    void (async () => {
      const next = await fetchUnreadByRoomIds(roomIds, user.id)
      if (!cancelled) setUnreadByRoomId(next)
    })()
    return () => {
      cancelled = true
    }
  }, [rooms, user?.id])

  useEffect(() => {
    setRoomMessagesLoadError(null)
  }, [selectedRoomId])

  useEffect(() => {
    if (isBackendV2Enabled("rooms")) return
    if (!selectedRoomId || !user?.id || needsJoin || loadingMessages) return
    const markKey = `${selectedRoomId}:${user.id}`
    if (markedReadRoomKeyRef.current === markKey) return

    let cancelled = false
    void (async () => {
      await markAllRoomMessagesSeenForUser(selectedRoomId, user.id)
      if (cancelled) return
      markedReadRoomKeyRef.current = markKey
      setUnreadByRoomId((prev) => ({
        ...prev,
        [selectedRoomId]: false,
      }))
    })()
    return () => {
      cancelled = true
    }
  }, [selectedRoomId, user?.id, loadingMessages, needsJoin])

  useEffect(() => {
    if (user?.id) return
    resetRoomMessageReconciliation()
  }, [user?.id])

  useEffect(() => {
    const roomId = selectedRoomId
    return () => {
      const uid = userIdRef.current
      if (uid && roomId) {
        getRoomMessageReconciliation(uid).clearRoom(roomId)
      }
    }
  }, [selectedRoomId])

  const joinedRoomIdsKey = useMemo(
    () => stableIdKey(rooms.map((room) => room.id)),
    [rooms]
  )

  useEffect(() => {
    if (!user?.id || isDemoSupabaseBlocked() || joinedRoomIdsKey === "") return

    const roomIds = joinedRoomIdsKey.split(",").filter(Boolean)

    return subscribeCommunityRoomUnreadRealtime(
      supabase,
      {
        userId: user.id,
        getSelectedRoomId: () => selectedRoomIdRef.current,
        isRoomMarkedRead: (roomId) => {
          const uid = userIdRef.current
          if (!uid) return false
          return markedReadRoomKeyRef.current === `${roomId}:${uid}`
        },
        patchUnread: (patch) => {
          setUnreadByRoomId((prev) => ({ ...prev, ...patch }))
        },
        reconcile: async (ids) => {
          const uid = userIdRef.current
          if (!uid) return
          const next = await fetchUnreadByRoomIds(ids, uid)
          setUnreadByRoomId(next)
        },
      },
      roomIds
    )
  }, [user?.id, joinedRoomIdsKey])

  const inviteRoomKey = useMemo(() => {
    if (!selectedRoom) return ""
    const rawSlug = selectedRoom.slug
    if (rawSlug != null && String(rawSlug).trim() !== "")
      return String(rawSlug)
    return selectedRoom.id ? String(selectedRoom.id) : ""
  }, [selectedRoom])

  const inviteLink = useMemo(() => {
    if (!inviteRoomKey) return ""
    const origin =
      inviteOrigin ||
      (typeof window !== "undefined" ? window.location.origin : "")
    return origin
      ? tradeRoomShareUrl(origin, inviteRoomKey)
      : tradeRoomSharePath(inviteRoomKey)
  }, [inviteOrigin, inviteRoomKey])

  const currentSection = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) ?? null,
    [sections, selectedSectionId]
  )

  const showsGeneralVoice = useMemo(
    () =>
      Boolean(selectedRoomId) &&
      !needsJoin &&
      tradeRoomSupportsSharedLiveVoice(
        normalizeTradeRoomLiveVoiceKind(roomLiveVoiceKind)
      ),
    [selectedRoomId, needsJoin, roomLiveVoiceKind]
  )

  const canGoLiveInRoom = useMemo(
    () => Boolean(selectedRoomId) && !needsJoin && (isOwner || canModerateRoom),
    [selectedRoomId, needsJoin, isOwner, canModerateRoom]
  )

  const fetchLiveKitVoiceToken = useCallback(async () => {
    if (!selectedRoomId) {
      throw new Error("Select a Trade Room first.")
    }
    const { getSupabaseApiAccessToken } = await import(
      "@/lib/supabaseBearerFetch"
    )
    const accessToken = await getSupabaseApiAccessToken()
    if (!accessToken) {
      throw new Error("Sign in required for live voice.")
    }
    const res = await fetch("/api/livekit/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        roomId: selectedRoomId,
      }),
    })
    const payload = (await res.json().catch(() => ({}))) as {
      error?: string
      token?: string
      livekitUrl?: string
      canPublish?: boolean
    }
    if (!res.ok) {
      throw new Error(payload.error || "Could not join live voice.")
    }
    if (!payload.token || !payload.livekitUrl) {
      throw new Error("Invalid live voice token response.")
    }
    return {
      token: payload.token,
      livekitUrl: payload.livekitUrl,
      canPublish: Boolean(payload.canPublish),
    }
  }, [selectedRoomId])

  const isBetaAnnouncementsLocked = useMemo(
    () => isBetaAnnouncementsSection(selectedRoom?.slug, currentSection),
    [selectedRoom?.slug, currentSection]
  )

  const canPostInRoom = useMemo(() => {
    if (!selectedRoomId || needsJoin) return false
    if (sections.length > 0 && !selectedSectionId) return false
    if (isOwner) return true
    if (isBetaAnnouncementsLocked) return isAdmin
    if (sections.length === 0) return true
    if (currentSection?.allow_members_chat === false) {
      return isRoomModerator
    }
    return true
  }, [
    selectedRoomId,
    selectedSectionId,
    needsJoin,
    isOwner,
    isAdmin,
    isBetaAnnouncementsLocked,
    isRoomModerator,
    sections.length,
    currentSection?.allow_members_chat,
  ])

  const canShareMediaInRoom = useMemo(
    () => tradeRoomMemberCanShareMedia(selectedRoom, isOwner),
    [selectedRoom, isOwner]
  )

  useEffect(() => {
    setInviteOrigin(typeof window !== "undefined" ? window.location.origin : "")
  }, [])

  useEffect(() => {
    setRoomName(selectedRoom?.name ?? "")
  }, [selectedRoom?.name, selectedRoom?.id])

  useEffect(() => {
    setShowOnProfile(selectedRoom?.show_on_profile ?? true)
  }, [selectedRoom?.show_on_profile, selectedRoom?.id])

  useEffect(() => {
    const url = selectedRoom?.image_url
    setRoomImage(
      url != null && String(url).trim() !== ""
        ? resolveStoredRoomImageUrl(String(url))
        : null
    )
  }, [selectedRoom?.image_url, selectedRoom?.id])

  useEffect(() => {
    setMobileRoomsOpen(false)
    setMobileSectionsOpen(false)
    setReplyTarget(null)
  }, [selectedRoomId])

  useEffect(() => {
    sectionsRef.current = sections
  }, [sections])

  useEffect(() => {
    sectionFilterRef.current = {
      len: sections.length,
      id: selectedSectionId,
    }
  }, [sections.length, selectedSectionId])

  useEffect(() => {
    if (shouldSkipLegacyRoomDataEffects()) return
    if (!selectedRoomId || needsJoin || !user?.id) {
      setRoomNotificationsEnabled(true)
      return
    }

    if (isDemoSupabaseBlocked()) {
      setRoomNotificationsEnabled(true)
      return
    }

    let cancelled = false
    void (async () => {
      const { data, error } = await supabase
        .from("room_members")
        .select("notification_enabled")
        .eq("room_id", selectedRoomId)
        .eq("user_id", user.id)
        .is("left_at", null)
        .maybeSingle()

      if (cancelled) return
      if (!error && data) {
        setRoomNotificationsEnabled(data.notification_enabled !== false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [selectedRoomId, needsJoin, user?.id])

  useEffect(() => {
    if (shouldSkipLegacyRoomDataEffects()) return
    if (!selectedRoomId || needsJoin || !user?.id) {
      setChannelNotificationPrefs({})
      return
    }

    if (isDemoSupabaseBlocked()) {
      setChannelNotificationPrefs(
        getDemoChannelNotificationPrefs(sectionsRef.current)
      )
      return
    }

    let cancelled = false
    void fetchRoomChannelNotificationPrefs(
      supabase,
      selectedRoomId,
      user.id,
      sectionsRef.current
    ).then((channelPrefs) => {
      if (!cancelled) setChannelNotificationPrefs(channelPrefs)
    })

    return () => {
      cancelled = true
    }
  }, [selectedRoomId, needsJoin, user?.id, sections.length])

  const roomBellEnabled = useMemo(
    () =>
      anyRoomChannelNotificationsEnabled(
        roomNotificationsEnabled,
        sections,
        channelNotificationPrefs
      ),
    [roomNotificationsEnabled, sections, channelNotificationPrefs]
  )

  const messagesById = useMemo(
    () => indexCommentsById([...messages, ...pinnedMessages]),
    [messages, pinnedMessages]
  )

  async function openRoomNotificationSettings() {
    if (!selectedRoomId || !user?.id || needsJoin) return
    setShowRoomNotificationSettings(true)
    if (isDemoSupabaseBlocked()) {
      setChannelNotificationPrefs(getDemoChannelNotificationPrefs(sections))
      return
    }
    const prefs = await fetchRoomChannelNotificationPrefs(
      supabase,
      selectedRoomId,
      user.id,
      sections
    )
    setChannelNotificationPrefs(prefs)
  }

  async function handleToggleRoomNotificationLevel(enabled: boolean) {
    if (!selectedRoomId || !user?.id || needsJoin || savingRoomNotificationLevel) {
      return
    }

    if (isExploreWriteBlocked()) {
      requestDemoSignup("room")
      return
    }

    const prev = roomNotificationsEnabled
    setRoomNotificationsEnabled(enabled)
    setSavingRoomNotificationLevel(true)
    const { error } = await supabase
      .from("room_members")
      .update({ notification_enabled: enabled })
      .eq("room_id", selectedRoomId)
      .eq("user_id", user.id)
      .is("left_at", null)
    setSavingRoomNotificationLevel(false)

    if (error) {
      console.error("handleToggleRoomNotificationLevel:", error)
      setRoomNotificationsEnabled(prev)
      showPopup({ type: "error", message: "Failed to update notification setting" })
    }
  }

  async function handleToggleChannelNotification(
    sectionId: string,
    enabled: boolean
  ) {
    if (!selectedRoomId || !user?.id || needsJoin || savingChannelNotificationId) {
      return
    }

    if (isExploreWriteBlocked()) {
      requestDemoSignup("room")
      return
    }

    setSavingChannelNotificationId(sectionId)
    const result = await upsertRoomChannelNotificationPref(
      supabase,
      selectedRoomId,
      user.id,
      sectionId,
      enabled
    )
    setSavingChannelNotificationId(null)

    if (!result.ok) {
      showPopup({ type: "error", message: "Failed to update channel notifications" })
      return
    }

    setChannelNotificationPrefs((prev) => ({ ...prev, [sectionId]: enabled }))
  }

  useEffect(() => {
    if (!user?.id) {
      setIsAdmin(false)
      return
    }
    if (isDemoUserId(user.id)) {
      setIsAdmin(false)
      return
    }
    void isUserAdmin(user.id).then(setIsAdmin)
  }, [user?.id])

  useEffect(() => {
    if (!selectedRoomId || !user?.id) {
      setIsOwner(false)
      setIsRoomModerator(false)
      return
    }
    if (isDemoUserId(user.id)) {
      setIsOwner(fetchDemoRoomOwnerUserId(selectedRoomId) === user.id)
      setIsRoomModerator(false)
      return
    }
    const room =
      rooms.find((entry) => entry.id === selectedRoomId) ??
      (inviteTargetRoom?.id === selectedRoomId ? inviteTargetRoom : null)
    setIsOwner(room?.owner_user_id === user.id)
  }, [selectedRoomId, user?.id, rooms, inviteTargetRoom])

  useEffect(() => {
    if (!selectedRoomId || !user?.id || isDemoUserId(user.id)) {
      setIsRoomModerator(false)
      return
    }
    let cancelled = false
    void (async () => {
      const [tags, assignments] = await Promise.all([
        fetchRoomMemberTags(supabase, selectedRoomId),
        fetchMemberTagAssignments(supabase, selectedRoomId),
      ])
      if (cancelled) return
      const mine = assignments
        .filter((row) => row.user_id === user.id)
        .map((row) => row.tag_id)
      setIsRoomModerator(memberHasModeratorTag({ tagIds: mine, tags }))
    })()
    return () => {
      cancelled = true
    }
  }, [selectedRoomId, user?.id])

  useEffect(() => {
    setActiveMessageMenuId(null)
    setEditingMessageId(null)
    setEditingMessageContent("")
  }, [selectedRoomId, selectedSectionId])

  useEffect(() => {
    if (shouldSkipLegacyRoomDataEffects()) return
    if (!selectedRoomId || needsJoin) {
      setActiveMembers(0)
      setLeftMembers(0)
      return
    }

    void loadMemberStats(selectedRoomId)
  }, [selectedRoomId, needsJoin])

  useEffect(() => {
    if (!showManageMembers || !selectedRoomId || !canModerateRoom) return
    void loadManageMembers(selectedRoomId)
  }, [showManageMembers, selectedRoomId, canModerateRoom])

  useEffect(() => {
    if (!showRoomInfoDrawer || !selectedRoomId || needsJoin) {
      if (!showRoomInfoDrawer) {
        setRoomInfoMembers([])
        setRoomInfoOwner(null)
      }
      return
    }
    void loadRoomInfoOwner(selectedRoom?.owner_user_id)
    void loadRoomInfoMembersDisplay(selectedRoomId)
  }, [showRoomInfoDrawer, selectedRoomId, needsJoin, selectedRoom?.owner_user_id])

  function applySectionFiltersToQuery(
    q: any,
    roomId: string,
    sectionsList: { id: string; name?: string | null }[],
    activeSectionId: string | null
  ) {
    let next = q.eq("room_id", roomId)

    if (sectionsList.length > 0) {
      if (activeSectionId) {
        const sec = sectionsList.find((s) => s.id === activeSectionId)
        const nameLower = String(sec?.name ?? "")
          .trim()
          .toLowerCase()
        if (nameLower === "general") {
          next = next.or(
            `section_id.eq.${activeSectionId},section_id.is.null`
          )
        } else {
          next = next.eq("section_id", activeSectionId)
        }
      } else {
        next = next.is("section_id", null)
      }
    }

    return next
  }

  /** Align insert section_id with the active channel filter (refs avoid stale send closures). */
  function resolveInsertSectionId(): {
    sectionId: string | null
    source: "no-sections" | "sectionFilterRef" | "selectedSectionId" | "first-section-fallback"
  } {
    const list = sectionsRef.current
    if (list.length === 0) {
      return { sectionId: null, source: "no-sections" }
    }
    const fromFilter = sectionFilterRef.current.id
    if (fromFilter) {
      return { sectionId: fromFilter, source: "sectionFilterRef" }
    }
    if (selectedSectionId) {
      return { sectionId: selectedSectionId, source: "selectedSectionId" }
    }
    const first = list[0]?.id ?? null
    return {
      sectionId: first,
      source: first ? "first-section-fallback" : "no-sections",
    }
  }

  function activeFetchSectionId(): string | null {
    const list = sectionsRef.current
    if (list.length === 0) return null
    return (
      sectionFilterRef.current.id ??
      selectedSectionId ??
      list[0]?.id ??
      null
    )
  }

  function sectionMessageFilter(
    q: any,
    roomId: string,
    sectionId: string,
    sectionName?: string | null
  ) {
    let next = q.eq("room_id", roomId)
    const nameLower = String(sectionName ?? "")
      .trim()
      .toLowerCase()
    if (nameLower === "general") {
      next = next.or(`section_id.eq.${sectionId},section_id.is.null`)
    } else {
      next = next.eq("section_id", sectionId)
    }
    return next
  }

  async function countSectionMessages(
    roomId: string,
    sectionId: string,
    sectionName?: string | null
  ) {
    let q = supabase
      .from("room_messages")
      .select("*", { count: "exact", head: true })
    q = sectionMessageFilter(q, roomId, sectionId, sectionName)
    const { count, error } = await q
    if (error) {
      console.error("countSectionMessages:", error)
      return { count: 0, error }
    }
    return { count: count ?? 0, error: null }
  }

  async function deleteSectionMessages(
    roomId: string,
    sectionId: string,
    sectionName?: string | null
  ) {
    let q = supabase.from("room_messages").delete()
    q = sectionMessageFilter(q, roomId, sectionId, sectionName)
    return q
  }

  async function fetchRoomMessages(
    roomId: string,
    sectionsList: { id: string; name?: string | null }[],
    activeSectionId: string | null,
    options?: { bypassCache?: boolean }
  ) {
    const cacheKey = buildRoomMessagesCacheKey(
      roomId,
      sectionsList,
      activeSectionId
    )

    if (process.env.NODE_ENV !== "production") {
      console.log("[room_messages fetch]", {
        selectedRoomId: roomId,
        activeSectionId,
        selectedSectionId: sectionFilterRef.current.id,
        sectionsCount: sectionsList.length,
        sectionIds: sectionsList.map((s) => s.id),
        bypassCache: options?.bypassCache ?? false,
        cacheKey,
        userId: userIdRef.current,
      })
    }

    const loadGen = ++roomMessagesFetchGenRef.current

    if (!options?.bypassCache) {
      const cached = messagesByRoomRef.current[cacheKey]
      if (cached) {
        if (loadGen !== roomMessagesFetchGenRef.current) return
        setPinnedMessages(cached.pinned)
        setMessages(cached.main)
        setHasOlderMessages(cached.hasOlder ?? false)
        setLoadingMessages(false)
        return
      }
    }

    if (loadGen !== roomMessagesFetchGenRef.current) return

    setLoadingMessages(true)

    if (isDemoUserId(userIdRef.current ?? "")) {
      const demo = fetchDemoRoomMessages(roomId, activeSectionId)
      if (loadGen !== roomMessagesFetchGenRef.current) return
      setPinnedMessages(demo.pinned as RoomMessage[])
      setMessages(demo.main as RoomMessage[])
      setHasOlderMessages(false)
      setLoadingMessages(false)
      messagesByRoomRef.current[cacheKey] = {
        pinned: demo.pinned as RoomMessage[],
        main: demo.main as RoomMessage[],
      }
      return
    }

    const uid = userIdRef.current
    if (!uid) {
      setLoadingMessages(false)
      return
    }

    try {
      const page = await loadRoomMessagesFirstPage(supabase, uid, {
        roomId,
        sections: sectionsList,
        activeSectionId,
        pageSize: ROOM_MESSAGE_PAGE_SIZE,
      })

      if (loadGen !== roomMessagesFetchGenRef.current) return

      const pinnedData = page.pinned.map(
        roomMessageV1ToCommunityMessage
      ) as RoomMessage[]
      const mainData = page.main.map(
        roomMessageV1ToCommunityMessage
      ) as RoomMessage[]
      const pageHasOlder = page.hasOlder

      setPinnedMessages(pinnedData)
      setMessages(mainData)
      setHasOlderMessages(pageHasOlder)

      if (process.env.NODE_ENV !== "production") {
        console.log("[room_messages fetch] result", {
          selectedRoomId: roomId,
          activeSectionId,
          pinnedCount: pinnedData.length,
          mainCount: mainData.length,
          userId: userIdRef.current,
        })
      }

      setMessagesByRoom((prev) => ({
        ...prev,
        [cacheKey]: {
          pinned: pinnedData,
          main: mainData,
          hasOlder: pageHasOlder,
        },
      }))

      patchRoomMessagesInSession(uid, cacheKey, {
        pinned: pinnedData,
        main: mainData,
        hasOlder: pageHasOlder,
      })
    } catch (err) {
      if (loadGen !== roomMessagesFetchGenRef.current) return
      if (err instanceof RoomMessagesAccessError) {
        setRoomMessagesLoadError("You no longer have access to this room.")
      } else {
        console.error("room_messages fetch:", err)
        setRoomMessagesLoadError("Could not load messages. Please try again.")
      }
      setMessages([])
      setPinnedMessages([])
      setHasOlderMessages(false)
    } finally {
      if (loadGen === roomMessagesFetchGenRef.current) {
        setLoadingMessages(false)
      }
    }
  }

  function buildBootstrapApplyTarget() {
    return {
      setSections,
      setSelectedSectionId,
      setPinnedMessages,
      setMessages,
      setHasOlderMessages,
      setLoadingMessages,
      setRoomNotificationsEnabled,
      setChannelNotificationPrefs,
      setActiveMembers,
      setLeftMembers,
      setUnreadByRoomId,
      patchRoomSectionsInSession,
      patchRoomMessagesInSession,
      buildRoomMessagesCacheKey,
      messagesByRoomRef,
      setMessagesByRoom,
      markedReadRoomKeyRef,
      setRoomLiveVoiceKind,
    }
  }

  function markRoomAppNotificationsReadOnce(
    roomId: string,
    userId: string,
    roomSlug: string | null | undefined
  ) {
    if (!isAuthenticatedMemberUser({ id: userId })) return
    const key = `${roomId}:${userId}`
    if (roomAppNotificationMarkedRef.current === key) return
    roomAppNotificationMarkedRef.current = key
    void import("@/lib/notificationReadSync").then(
      ({ markNotificationsReadForTarget }) => {
        void markNotificationsReadForTarget(userId, {
          kind: "room",
          roomId,
          roomSlug: roomSlug ?? null,
        })
      }
    )
  }

  async function loadRoomSectionViaBootstrap(
    roomId: string,
    sectionId: string,
    options?: { force?: boolean }
  ) {
    const uid = userIdRef.current
    if (!uid || isDemoSupabaseBlocked()) return

    if (!shouldSkipLegacyRoomDataEffects()) {
      await fetchRoomMessages(roomId, sectionsRef.current, sectionId, {
        bypassCache: options?.force,
      })
      return
    }

    const loadGen = ++roomSectionLoadGenRef.current
    const sectionsList = sectionsRef.current
    const cacheKey = buildRoomMessagesCacheKey(roomId, sectionsList, sectionId)
    const cached =
      !options?.force && messagesByRoomRef.current[cacheKey]
        ? messagesByRoomRef.current[cacheKey]
        : null

    if (cached && loadGen === roomSectionLoadGenRef.current) {
      setSelectedSectionId(sectionId)
      setPinnedMessages(cached.pinned)
      setMessages(cached.main)
      setHasOlderMessages(cached.hasOlder ?? false)
      setLoadingMessages(false)
    } else {
      setSelectedSectionId(sectionId)
      setLoadingMessages(true)
    }

    try {
      const { bootstrap } = await loadRoomBootstrapForUser(
        supabase,
        uid,
        {
          roomId,
          sectionId,
          messageLimit: ROOM_BOOTSTRAP_MESSAGE_LIMIT,
          markRead: false,
          force: options?.force,
          caller: "community-section-switch",
        },
        { loadGeneration: loadGen, expectedGeneration: loadGen }
      )

      if (loadGen !== roomSectionLoadGenRef.current) return

      applyRoomBootstrapSectionSwitch(
        bootstrap,
        roomId,
        uid,
        buildBootstrapApplyTarget()
      )
      setRoomMessagesLoadError(null)
    } catch (err) {
      if (loadGen !== roomSectionLoadGenRef.current) return
      setLoadingMessages(false)
      if (cached) return
      const message =
        err instanceof RoomBootstrapLoadError
          ? err.message
          : "Could not load messages for this channel."
      console.error("room section bootstrap:", err)
      setRoomMessagesLoadError(message)
    }
  }

  async function loadOlderRoomMessages() {
    if (
      loadingOlderMessagesRef.current ||
      !hasOlderMessages ||
      !selectedRoomId
    ) {
      return
    }

    const cacheKey = buildRoomMessagesCacheKey(
      selectedRoomId,
      sections,
      selectedSectionId
    )
    const cached = messagesByRoomRef.current[cacheKey]
    const currentMessages = cached?.main ?? messages
    const oldest = currentMessages[0]
    if (!oldest?.created_at || !oldest?.id) return

    const el = messagesScrollRef.current
    const previousScrollHeight = el?.scrollHeight ?? 0
    loadingOlderMessagesRef.current = true
    setLoadingOlderMessages(true)
    const uid = userIdRef.current
    if (!uid) return

    try {
      const { merged, hasOlder: nextHasOlder } = await loadOlderRoomMessagesPage(
        supabase,
        uid,
        {
          roomId: selectedRoomId,
          sections,
          activeSectionId: selectedSectionId,
          oldest: { created_at: oldest.created_at, id: String(oldest.id) },
          currentMessages: currentMessages as unknown as import("@/lib/backendV2/roomContracts").RoomMessageV1[],
          pageSize: ROOM_MESSAGE_PAGE_SIZE,
        }
      )

      const mergedCommunity = merged.map(
        roomMessageV1ToCommunityMessage
      ) as RoomMessage[]

      setMessages(mergedCommunity)
      setHasOlderMessages(nextHasOlder)
      const entry = {
        pinned: cached?.pinned ?? pinnedMessages,
        main: mergedCommunity,
        hasOlder: nextHasOlder,
      }
      setMessagesByRoom((prev) => ({ ...prev, [cacheKey]: entry }))
      if (userIdRef.current) {
        patchRoomMessagesInSession(userIdRef.current, cacheKey, entry)
      }

      requestAnimationFrame(() => {
        if (el) el.scrollTop += el.scrollHeight - previousScrollHeight
      })
    } catch (err) {
      if (err instanceof RoomMessagesAccessError) {
        setRoomMessagesLoadError("You no longer have access to this room.")
      } else {
        console.error("room_messages older fetch:", err)
      }
    } finally {
      loadingOlderMessagesRef.current = false
      setLoadingOlderMessages(false)
    }
  }

  loadOlderRoomMessagesRef.current = () => {
    void loadOlderRoomMessages()
  }

  async function handleTogglePin(
    messageId: string,
    isPinned: boolean | null | undefined
  ) {
    const nextPinned = !isPinned
    const prevMessages = messages
    const prevPinned = pinnedMessages

    const moveOptimistic = (fromPinned: boolean) => {
      if (fromPinned) {
        const row = pinnedMessages.find((m) => m.id === messageId)
        if (!row) return
        setPinnedMessages((prev) => prev.filter((m) => m.id !== messageId))
        setMessages((prev) => [...prev, { ...row, pinned: false }])
      } else {
        const row = messages.find((m) => m.id === messageId)
        if (!row) return
        setMessages((prev) => prev.filter((m) => m.id !== messageId))
        setPinnedMessages((prev) => [...prev, { ...row, pinned: true }])
      }
    }
    moveOptimistic(Boolean(isPinned))

    const { error } = await supabase
      .from("room_messages")
      .update({ pinned: nextPinned })
      .eq("id", messageId)

    if (error) {
      console.error("handleTogglePin:", error)
      setMessages(prevMessages)
      setPinnedMessages(prevPinned)
    }
  }

  function invalidateRoomMessagesCache() {
    if (!selectedRoomId) return
    const cacheKey = buildRoomMessagesCacheKey(
      selectedRoomId,
      sections,
      selectedSectionId
    )
    setMessagesByRoom((prev) => {
      if (!(cacheKey in prev)) return prev
      const next = { ...prev }
      delete next[cacheKey]
      return next
    })
  }

  function appendRoomMessageToState(row: RoomMessage) {
    if (!selectedRoomId) return

    const f = sectionFilterRef.current
    if (
      !roomMessageMatchesSectionFilter(row, sectionsRef.current, f)
    ) {
      return
    }

    const replaceTemp = (prev: RoomMessage[]) => {
      if (prev.some((m) => m.id === row.id)) return prev
      const tempIdx = prev.findIndex(
        (m) =>
          typeof m.id === "string" &&
          String(m.id).startsWith("temp-") &&
          m.user_id === row.user_id &&
          String(m.content ?? "") === String(row.content ?? "")
      )
      if (tempIdx >= 0) {
        const next = [...prev]
        next[tempIdx] = row
        return next
      }
      return [...prev, row]
    }

    if (row.pinned === true) {
      setPinnedMessages((prev) => replaceTemp(prev))
    } else {
      setMessages((prev) => replaceTemp(prev))
    }

    const cacheKey = buildRoomMessagesCacheKey(
      selectedRoomId,
      sectionsRef.current,
      sectionFilterRef.current.id
    )
    setMessagesByRoom((prev) => {
      const entry = prev[cacheKey]
      if (!entry) return prev
      if (row.pinned === true) {
        if (entry.pinned.some((m) => m.id === row.id)) return prev
        return {
          ...prev,
          [cacheKey]: {
            ...entry,
            pinned: [...entry.pinned, row],
            main: entry.main,
          },
        }
      }
      if (entry.main.some((m) => m.id === row.id)) return prev
      return {
        ...prev,
        [cacheKey]: {
          ...entry,
          pinned: entry.pinned,
          main: [...entry.main, row],
        },
      }
    })
  }

  async function reconcileAndApplyRealtimeMessage(
    roomId: string,
    messageId: string,
    partial: Record<string, unknown>
  ) {
    if (selectedRoomIdRef.current !== roomId) return

    const viewerId = userIdRef.current
    if (!viewerId) return

    const reconciliation = getRoomMessageReconciliation(viewerId)
    const { result, row } = await reconciliation.reconcileRealtimeInsert({
      messageId,
      partial,
      roomId,
      viewerId,
      hydrate: async () => {
        const { data, error } = await supabase
          .from("room_messages")
          .select(ROOM_MESSAGE_REALTIME_SELECT)
          .eq("id", messageId)
          .maybeSingle()

        if (error) {
          console.error("room_messages realtime hydrate:", error)
          return null
        }
        return (data ?? null) as Record<string, unknown> | null
      },
    })

    if (result === "skipped_confirmed" || !row) return

    const hydrated = row as unknown as RoomMessage
    if (
      !roomMessageMatchesSectionFilter(
        hydrated,
        sectionsRef.current,
        sectionFilterRef.current
      )
    ) {
      return
    }

    if (hydrated.pinned === true) {
      const sectionId =
        sectionFilterRef.current.id ?? selectedSectionId ?? null
      if (sectionId) {
        void loadRoomSectionViaBootstrap(roomId, sectionId, { force: true })
      }
      return
    }

    appendRoomMessageToState(hydrated)

    if (hydrated.user_id !== viewerId) {
      await markAllRoomMessagesSeenForUser(roomId, viewerId)
      setUnreadByRoomId((prev) => ({ ...prev, [roomId]: false }))
    }
  }

  function startEditMessage(msg: RoomMessage) {
    setActiveMessageMenuId(null)
    setEditingMessageId(msg.id)
    setEditingMessageContent(msg.content ?? "")
  }

  function cancelEditMessage() {
    setEditingMessageId(null)
    setEditingMessageContent("")
  }

  async function handleSaveEditMessage(messageId: string) {
    const trimmed = editingMessageContent.trim()
    if (!trimmed) return

    const { error } = await supabase
      .from("room_messages")
      .update({ content: trimmed })
      .eq("id", messageId)

    if (error) {
      console.error("handleSaveEditMessage:", error)
      return
    }

    const updater = (m: RoomMessage) =>
      m.id === messageId ? { ...m, content: trimmed } : m

    setMessages((prev) => prev.map(updater))
    setPinnedMessages((prev) => prev.map(updater))
    cancelEditMessage()
    invalidateRoomMessagesCache()
  }

  async function handleDeleteMessage(messageId: string) {
    setActiveMessageMenuId(null)
    setDeletingMessageId(messageId)

    const { error } = await supabase
      .from("room_messages")
      .delete()
      .eq("id", messageId)

    setDeletingMessageId(null)

    if (error) {
      console.error("handleDeleteMessage:", error)
      return
    }

    if (editingMessageId === messageId) {
      cancelEditMessage()
    }

    setMessages((prev) => prev.filter((m) => m.id !== messageId))
    setPinnedMessages((prev) => prev.filter((m) => m.id !== messageId))
    invalidateRoomMessagesCache()
  }

  const patchMessageReaction = useCallback(
    (
      messageId: string,
      row: RoomMessageReactionRow,
      mode: "insert" | "delete"
    ) => {
      const apply = (prev: RoomMessage[]) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                room_message_reactions: patchRoomMessageReactions(
                  m.room_message_reactions,
                  row,
                  mode
                ),
              }
            : m
        )
      setMessages(apply)
      setPinnedMessages(apply)
    },
    []
  )

  const toggleRoomMessageReaction = useCallback(
    async (messageId: string, reaction: RoomMessageReactionEmoji) => {
      const uid = userIdRef.current
      if (!uid || needsJoinRef.current) return

      const roomId = selectedRoomIdRef.current
      if (!roomId) return

      const findViewerReactions = () => {
        const msg =
          messages.find((m) => m.id === messageId) ??
          pinnedMessages.find((m) => m.id === messageId)
        return (msg?.room_message_reactions ?? []).filter((row) => row.user_id === uid)
      }

      await toggleMessageReaction({
        surface: "room",
        supabase,
        messageId,
        reaction,
        viewerUserId: uid,
        roomId,
        findViewerReactions,
        patch: patchMessageReaction,
        busyKeys: reactionBusyRef.current,
        onError: (message) => showPopup({ type: "error", message }),
      })
    },
    [messages, pinnedMessages, patchMessageReaction, showPopup]
  )

  async function loadSections(
    roomId: string,
    preferredSectionId?: string | null
  ) {
    if (isDemoUserId(userIdRef.current ?? "")) {
      const list = fetchDemoRoomSections(roomId).map((section, index) => ({
        ...section,
        position: index,
        room_id: roomId,
      }))
      if (selectedRoomIdRef.current !== roomId) {
        return { list: [], activeSectionId: null as string | null }
      }
      setSections(list)
      if (list.length > 0) {
        const resolved =
          preferredSectionId &&
          list.some((section) => section.id === preferredSectionId)
            ? preferredSectionId
            : list[0].id
        setSelectedSectionId(resolved)
        if (userIdRef.current) {
          patchRoomSectionsInSession(userIdRef.current, roomId, {
            list,
            activeSectionId: resolved as string,
          })
        }
        return { list, activeSectionId: resolved as string }
      }
      setSelectedSectionId(null)
      return { list, activeSectionId: null as string | null }
    }

    const { data, error } = await supabase
      .from("room_sections")
      .select("id, room_id, name, position, allow_members_chat, live_kind")
      .eq("room_id", roomId)
      .order("position", { ascending: true })

    if (error) {
      console.error(error)
    }

    const list = (data || []).filter(
      (section) => !isVoiceLiveSection(section.live_kind)
    )
    if (selectedRoomIdRef.current !== roomId) {
      return { list: [], activeSectionId: null as string | null }
    }
    setSections(list)

    if (list.length > 0) {
      const resolved =
        preferredSectionId &&
        list.some((section) => section.id === preferredSectionId)
          ? preferredSectionId
          : list[0].id
      setSelectedSectionId(resolved)
      if (userIdRef.current) {
        patchRoomSectionsInSession(userIdRef.current, roomId, {
          list,
          activeSectionId: resolved as string,
        })
      }
      return { list, activeSectionId: resolved as string }
    }

    setSelectedSectionId(null)
    if (userIdRef.current) {
      patchRoomSectionsInSession(userIdRef.current, roomId, {
        list,
        activeSectionId: null,
      })
    }
    return { list, activeSectionId: null as string | null }
  }

  async function refetchSections() {
    if (!selectedRoomId) return
    const preserveSectionId =
      sectionFilterRef.current.id ?? selectedSectionId ?? null
    if (shouldSkipLegacyRoomDataEffects()) {
      const uid = userIdRef.current
      if (!uid) return
      try {
        const { bootstrap } = await loadRoomBootstrapForUser(supabase, uid, {
          roomId: selectedRoomId,
          sectionId: preserveSectionId,
          messageLimit: ROOM_BOOTSTRAP_MESSAGE_LIMIT,
          markRead: false,
          force: true,
          caller: "community-refetch-sections",
        })
        applyRoomBootstrapToCommunityState(
          bootstrap,
          selectedRoomId,
          uid,
          buildBootstrapApplyTarget()
        )
      } catch (err) {
        console.error("refetchSections bootstrap:", err)
      }
      return
    }
    const { list, activeSectionId } = await loadSections(
      selectedRoomId,
      preserveSectionId
    )
    await fetchRoomMessages(selectedRoomId, list, activeSectionId, {
      bypassCache: true,
    })
  }

  async function handleAddSection() {
    if (sections.length >= TRADE_ROOM_VALIDATION.maxChannels) {
      showPopup({
        type: "warning",
        message: `Max ${TRADE_ROOM_VALIDATION.maxChannels} pages allowed`,
      })
      return
    }
    if (!selectedRoomId) return

    const nextPosition =
      sections.length > 0
        ? Math.max(...sections.map((s) => Number(s.position) || 0), 0) + 1
        : 1

    const { error } = await supabase.from("room_sections").insert({
      room_id: selectedRoomId,
      name: `Page ${sections.length + 1}`,
      position: nextPosition,
      allow_members_chat: true,
    })

    if (error) {
      console.error(error)
      return
    }

    await refetchSections()
  }

  async function executeDeleteSection(sectionId: string) {
    if (!selectedRoomId || sections.length <= 1) {
      showPopup({ type: "warning", message: "You must have at least 1 page" })
      return
    }

    const section = sections.find((s) => s.id === sectionId)
    if (!section) return

    setDeletingSectionId(sectionId)

    const { error: messagesError } = await deleteSectionMessages(
      selectedRoomId,
      sectionId,
      section.name
    )

    if (messagesError) {
      setDeletingSectionId(null)
      console.error("executeDeleteSection messages:", messagesError)
      showPopup(persistentError("Delete Failed", "Failed to delete channel messages"))
      return
    }

    const { error: sectionError } = await supabase
      .from("room_sections")
      .delete()
      .eq("id", sectionId)

    setDeletingSectionId(null)

    if (sectionError) {
      console.error("executeDeleteSection section:", sectionError)
      showPopup(persistentError("Delete Failed", "Failed to delete channel"))
      return
    }

    showPopup({ type: "success", message: "Channel deleted" })
    if (editingSection?.id === sectionId) {
      setEditingSection(null)
    }
    await refetchSections()
  }

  function openChannelSettings(section: {
    id: string
    name?: string | null
    allow_members_chat?: boolean
  }) {
    setEditingSection(section)
    setEditSectionName(section.name ?? "")
    setEditAllowChat(section.allow_members_chat !== false)
  }

  function requestDeleteFromChannelSettings() {
    if (!editingSection || deletingSectionId) return
    const sectionId = editingSection.id
    setEditingSection(null)
    void promptDeleteSection(sectionId)
  }

  async function promptDeleteSection(sectionId: string) {
    if (sections.length <= 1) {
      showPopup({ type: "warning", message: "You must have at least 1 page" })
      return
    }
    if (!selectedRoomId) return

    const section = sections.find((s) => s.id === sectionId)
    if (!section) return

    const { count, error } = await countSectionMessages(
      selectedRoomId,
      sectionId,
      section.name
    )

    if (error) {
      showPopup({ type: "error", message: "Failed to check channel messages" })
      return
    }

    if (count > 0) {
      setDeleteSectionConfirm({
        sectionId,
        sectionName: String(section.name ?? "Channel"),
        messageCount: count,
      })
      return
    }

    await executeDeleteSection(sectionId)
  }

  async function handleDeleteSectionConfirm() {
    if (!deleteSectionConfirm || deletingSectionId) return
    const { sectionId } = deleteSectionConfirm
    setDeleteSectionConfirm(null)
    await executeDeleteSection(sectionId)
  }

  async function handleCreateSection() {
    const trimmed = newSectionName.trim()
    if (!trimmed || !selectedRoomId) return

    if (sections.length >= TRADE_ROOM_VALIDATION.maxChannels) {
      showPopup({
        type: "warning",
        message: `Max ${TRADE_ROOM_VALIDATION.maxChannels} pages allowed`,
      })
      return
    }

    try {
      const { data: newSection, error } = await supabase
        .from("room_sections")
        .insert({
          room_id: selectedRoomId,
          name: trimmed,
          position: sections.length + 1,
          allow_members_chat: newSectionAllowChat,
        })
        .select()
        .single()

      if (error) throw error
      if (newSection) {
        setSections((prev) => [...prev, newSection])
      }

      setNewSectionName("")
      setNewSectionAllowChat(true)
      setShowCreateSectionModal(false)
    } catch (err) {
      console.error(err)
      showPopup({ type: "error", message: "Failed to create channel" })
    }
  }

  async function handleSaveSectionEdit() {
    if (!editingSection) return

    const trimmed = editSectionName.trim()
    if (!trimmed) {
      showPopup({ type: "error", message: "Channel name cannot be empty" })
      return
    }

    try {
      const { error } = await supabase
        .from("room_sections")
        .update({
          name: trimmed,
          allow_members_chat: editAllowChat,
        })
        .eq("id", editingSection.id)

      if (error) throw error

      setSections((prev) =>
        prev.map((s) =>
          s.id === editingSection.id
            ? {
                ...s,
                name: trimmed,
                allow_members_chat: editAllowChat,
              }
            : s
        )
      )

      setEditingSection(null)
      showPopup({ type: "success", message: "Channel saved" })
    } catch (err) {
      console.error(err)
      showPopup({ type: "error", message: "Failed to update channel" })
    }
  }

  async function handleRenameRoom(opts?: { closeSettings?: boolean }) {
    if (!selectedRoomId) return
    const trimmed = roomName.trim()

    try {
      const { error } = await supabase
        .from("rooms")
        .update({
          name: trimmed,
          show_on_profile: showOnProfile,
        })
        .eq("id", selectedRoomId)

      if (error) throw error

      setRooms((prev) => {
        const next = prev.map((r) =>
          r.id === selectedRoomId
            ? { ...r, name: trimmed, show_on_profile: showOnProfile }
            : r
        )
        const uid = userIdRef.current
        if (uid) writeRoomSession(uid, { rooms: next })
        return next
      })
      if (opts?.closeSettings) setShowRoomSettings(false)
    } catch (err) {
      console.error(err)
    }
  }

  async function loadMemberStats(roomId: string) {
    if (isDemoUserId(userIdRef.current ?? "")) {
      const stats = getDemoRoomMemberStats(roomId)
      setActiveMembers(stats.active)
      setLeftMembers(stats.left)
      return
    }

    const [{ count: active }, { count: total }] = await Promise.all([
      supabase
        .from("room_members")
        .select("*", { count: "exact", head: true })
        .eq("room_id", roomId)
        .is("left_at", null),
      supabase
        .from("room_members")
        .select("*", { count: "exact", head: true })
        .eq("room_id", roomId),
    ])

    setActiveMembers(active || 0)
    setLeftMembers((total || 0) - (active || 0))
  }

  async function loadRoomInfoOwner(ownerUserId: string | null | undefined) {
    if (!ownerUserId) {
      setRoomInfoOwner(null)
      return
    }
    if (isDemoUserId(userIdRef.current ?? "")) {
      setRoomInfoOwner({ id: ownerUserId, username: "owner", name: "Owner" })
      return
    }
    setLoadingRoomInfoOwner(true)
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, name, avatar_url")
      .eq("id", ownerUserId)
      .maybeSingle()
    if (error) {
      console.error("loadRoomInfoOwner:", error)
      setRoomInfoOwner(null)
    } else {
      setRoomInfoOwner((data as RoomInfoOwnerProfile | null) ?? null)
    }
    setLoadingRoomInfoOwner(false)
  }

  async function loadRoomInfoMembersDisplay(roomId: string) {
    if (isDemoUserId(userIdRef.current ?? "")) {
      setRoomInfoMembers([])
      return
    }
    setLoadingRoomInfoMembers(true)
    const { data, error } = await supabase
      .from("room_members")
      .select(
        `
        user_id,
        profiles (
          id,
          username,
          name,
          avatar_url
        )
      `
      )
      .eq("room_id", roomId)
      .is("left_at", null)
    if (error) {
      console.error("loadRoomInfoMembersDisplay:", error)
      setRoomInfoMembers([])
    } else {
      setRoomInfoMembers((data ?? []) as RoomInfoMemberRow[])
    }
    setLoadingRoomInfoMembers(false)
  }

  async function loadManageMembers(roomId: string) {
    if (isDemoUserId(userIdRef.current ?? "")) {
      setManageMembers([])
      setBannedUsers([])
      setLoadingManageMembers(false)
      return
    }

    setLoadingManageMembers(true)

    const [membersResult, bansResult] = await Promise.all([
      supabase
        .from("room_members")
        .select(
          `
          user_id,
          profiles (
            id,
            username,
            name,
            avatar_url
          )
        `
        )
        .eq("room_id", roomId)
        .is("left_at", null),
      supabase
        .from("room_bans")
        .select(
          `
          id,
          user_id,
          profiles!room_bans_user_id_fkey (
            id,
            username,
            name,
            avatar_url
          )
        `
        )
        .eq("room_id", roomId)
        .order("created_at", { ascending: false }),
    ])

    if (membersResult.error) {
      console.error("loadManageMembers:", membersResult.error)
      showPopup({ type: "error", message: "Failed to load members" })
      setManageMembers([])
    } else {
      const sorted = [...(membersResult.data ?? [])].sort((a, b) => {
        const aName = String(
          (a as RoomMemberManage).profiles?.username ?? ""
        ).toLowerCase()
        const bName = String(
          (b as RoomMemberManage).profiles?.username ?? ""
        ).toLowerCase()
        return aName.localeCompare(bName)
      })
      setManageMembers(sorted as RoomMemberManage[])
    }

    if (bansResult.error) {
      console.error("loadBannedUsers:", bansResult.error)
      setBannedUsers([])
    } else {
      setBannedUsers((bansResult.data ?? []) as RoomBanManage[])
    }

    const [tags, assignments] = await Promise.all([
      fetchRoomMemberTags(supabase, roomId),
      fetchMemberTagAssignments(supabase, roomId),
    ])
    setRoomMemberTags(tags)
    setMemberTagAssignments(assignments)
    const viewerId = userIdRef.current
    if (viewerId) {
      const mine = assignments
        .filter((row) => row.user_id === viewerId)
        .map((row) => row.tag_id)
      setIsRoomModerator(memberHasModeratorTag({ tagIds: mine, tags }))
    }

    setLoadingManageMembers(false)
  }

  async function softRemoveMember(roomId: string, targetUserId: string) {
    return supabase
      .from("room_members")
      .update({ left_at: new Date().toISOString() })
      .eq("room_id", roomId)
      .eq("user_id", targetUserId)
      .is("left_at", null)
  }

  async function toggleMemberTagAssignment(
    memberUserId: string,
    tag: RoomMemberTag
  ) {
    if (!selectedRoomId) return
    if (
      !canAssignRoomMemberTag({
        tagName: tag.name,
        canManageRoom,
        canModerateRoom,
      })
    ) {
      return
    }
    const assigned = tagIdsForMember(memberUserId).includes(tag.id)
    const result = assigned
      ? await removeMemberTagAssignment(
          supabase,
          selectedRoomId,
          memberUserId,
          tag.id
        )
      : await assignMemberTag(
          supabase,
          selectedRoomId,
          memberUserId,
          tag.id
        )
    if (result.error) {
      showPopup({ type: "error", message: result.error })
      return
    }
    await loadManageMembers(selectedRoomId)
  }

  async function handleRemoveMember(targetUserId: string) {
    if (!selectedRoomId || !user?.id) return
    if (targetUserId === user.id) return
    if (!canActOnMember(targetUserId)) return

    setRemovingMemberId(targetUserId)

    const { error } = await softRemoveMember(selectedRoomId, targetUserId)

    setRemovingMemberId(null)

    if (error) {
      console.error("handleRemoveMember:", error)
      showPopup(persistentError("Remove Failed", "Failed to remove member"))
      return
    }

    const { data: kickSession } = await supabase.auth.getSession()
    const kickAccessToken = kickSession.session?.access_token
    if (kickAccessToken) {
      const { requestLiveKitMemberDisconnect } = await import(
        "@/lib/livekit/requestLiveKitMemberDisconnect"
      )
      void requestLiveKitMemberDisconnect({
        roomId: selectedRoomId,
        userId: targetUserId,
        accessToken: kickAccessToken,
      })
    }

    showPopup({ type: "success", message: "Member removed" })
    await loadManageMembers(selectedRoomId)
    await loadMemberStats(selectedRoomId)
  }

  async function handleBanMember(targetUserId: string) {
    if (!selectedRoomId || !user?.id) return
    if (targetUserId === user.id) return
    if (!canActOnMember(targetUserId)) return

    setBanningMemberId(targetUserId)

    const { banTradeRoomMember } = await import("@/lib/banTradeRoomMember")
    const banned = await banTradeRoomMember(
      supabase,
      selectedRoomId,
      targetUserId
    )

    setBanningMemberId(null)

    if (!banned.ok) {
      console.error("handleBanMember:", banned.error)
      showPopup(persistentError("Ban Failed", banned.error))
      return
    }

    const { data: banSession } = await supabase.auth.getSession()
    const banAccessToken = banSession.session?.access_token
    if (banAccessToken) {
      const { requestLiveKitMemberDisconnect } = await import(
        "@/lib/livekit/requestLiveKitMemberDisconnect"
      )
      void requestLiveKitMemberDisconnect({
        roomId: selectedRoomId,
        userId: targetUserId,
        accessToken: banAccessToken,
      })
    }

    showPopup({ type: "success", message: "Member banned" })

    await loadManageMembers(selectedRoomId)
    await loadMemberStats(selectedRoomId)
  }

  async function handleUnbanMember(banId: string) {
    if (!selectedRoomId) return
    const ban = bannedUsers.find((row) => row.id === banId)
    if (!ban || !canActOnMember(ban.user_id)) return

    setUnbanningBanId(banId)

    const { error } = await supabase
      .from("room_bans")
      .delete()
      .eq("id", banId)
      .eq("room_id", selectedRoomId)

    setUnbanningBanId(null)

    if (error) {
      console.error("handleUnbanMember:", error)
      showPopup({ type: "error", message: "Failed to unban user" })
      return
    }

    showPopup({ type: "success", message: "User unbanned" })
    await loadManageMembers(selectedRoomId)
  }

  async function handleSetMemberModerator(userId: string, promoted: boolean) {
    if (!selectedRoomId || !roomModeratorPresetTag) return
    if (userId === user?.id) return
    if (userId === selectedRoom?.owner_user_id) return

    setSettingModeratorUserId(userId)
    const assigned = tagIdsForMember(userId).includes(roomModeratorPresetTag.id)
    const result =
      promoted && !assigned
        ? await assignMemberTag(
            supabase,
            selectedRoomId,
            userId,
            roomModeratorPresetTag.id
          )
        : !promoted && assigned
          ? await removeMemberTagAssignment(
              supabase,
              selectedRoomId,
              userId,
              roomModeratorPresetTag.id
            )
          : { error: null as string | null }
    setSettingModeratorUserId(null)

    if (result.error) {
      showPopup({ type: "error", message: result.error })
      return
    }

    showPopup({
      type: "success",
      message: promoted ? "Moderator added" : "Moderator removed",
    })
    await loadManageMembers(selectedRoomId)
  }

  async function handleMemberActionConfirm() {
    if (!memberActionConfirm || memberActionBusy) return

    const action = memberActionConfirm

    if (action.kind === "remove") {
      await handleRemoveMember(action.userId)
    } else if (action.kind === "ban") {
      await handleBanMember(action.userId)
    } else if (action.kind === "unban") {
      await handleUnbanMember(action.banId)
    } else if (action.kind === "promoteModerator") {
      await handleSetMemberModerator(action.userId, true)
    } else if (action.kind === "demoteModerator") {
      await handleSetMemberModerator(action.userId, false)
    }

    setMemberActionConfirm(null)
  }

  function memberDisplayLabel(userId: string): string {
    const member = manageMembers.find((m) => m.user_id === userId)
    const username = member?.profiles?.username?.trim()
    const name = member?.profiles?.name?.trim()
    if (username) return `@${username}`
    if (name) return name
    return "this member"
  }

  function memberActionConfirmCopy(confirm: MemberActionConfirm): string {
    if (confirm.kind === "remove") {
      return `Remove ${memberDisplayLabel(confirm.userId)} from the room?`
    }
    if (confirm.kind === "ban") {
      return `Ban ${memberDisplayLabel(confirm.userId)} from the room? They will not be able to rejoin until unbanned.`
    }
    if (confirm.kind === "promoteModerator") {
      return `Make ${memberDisplayLabel(confirm.userId)} a moderator? They can ban, remove, and delete messages from regular members.`
    }
    if (confirm.kind === "demoteModerator") {
      return `Remove moderator status from ${memberDisplayLabel(confirm.userId)}?`
    }
    const ban = bannedUsers.find((row) => row.id === confirm.banId)
    const bannedLabel = ban?.profiles?.username?.trim()
      ? `@${ban.profiles.username.trim()}`
      : ban?.profiles?.name?.trim() ?? "this user"
    return `Allow ${bannedLabel} to join the room again?`
  }

  async function joinRoom(roomId: string) {
    if (joiningRoomId) return
    if (isExploreWriteBlocked()) {
      requestDemoSignup("room")
      return
    }
    const authUser = user
    if (!authUser?.id) {
      const key =
        (inviteTargetRoom?.id === roomId
          ? inviteTargetRoom.slug?.trim() || inviteTargetRoom.id
          : "") ||
        roomParam?.trim() ||
        roomId
      router.push(`/login?next=${encodeURIComponent(tradeRoomSharePath(key))}`)
      return
    }

    setJoiningRoomId(roomId)

    try {

      const target =
        inviteTargetRoom?.id === roomId
          ? inviteTargetRoom
          : rooms.find((r) => r.id === roomId)

      if (!target) {
        showPopup({ type: "error", message: "Failed to join room" })
        return
      }

      const result = await attemptTradeRoomJoin(
        supabase,
        authUser.id,
        target as TradeRoomRow
      )

      if (result.kind === "banned") {
        showPopup({
          type: "error",
          message: "You cannot join this room.",
        })
        return
      }

      if (result.kind === "error") {
        showPopup({ type: "error", message: result.message })
        return
      }

      if (result.kind === "requested" || result.kind === "pending") {
        setViewerJoinStatus("pending")
        showPopup({
          type: "success",
          message: "Join request sent. The owner will review it.",
        })
        return
      }

      const alreadyActive = result.alreadyMember
      invalidateRoomCommunityOnMembershipChange({
        userId: authUser.id,
        roomId,
      })
      await refreshSidebarMemberRooms(authUser.id, { force: true })
      setInviteTargetRoom(null)
      setSelectedRoomId(roomId)
      setViewerJoinStatus(null)

      if (alreadyActive) {
        showPopup({
          type: "warning",
          message: "You're already in this room",
        })
      } else {
        void import("@/lib/nativeHaptics").then(({ hapticMedium }) => {
          hapticMedium("join-room")
        })
        await createRoomJoinNotification(supabase, roomId)
        notifyGettingStartedChecklistMaybeCompleted()
        setRoomNotificationsEnabled(true)
      }
    } finally {
      setJoiningRoomId(null)
    }
  }

  async function handleRecommendedRoomJoined(room: {
    id: string
    slug?: string | null
  }) {
    if (!user?.id) return
    invalidateRoomCommunityOnMembershipChange({ userId: user.id, roomId: room.id })
    await refreshSidebarMemberRooms(user.id, { force: true })
    setInviteTargetRoom(null)
    setSelectedRoomId(room.id)
    setRoomNotificationsEnabled(true)
    const target = room.slug ?? room.id
    router.replace(`/community?room=${encodeURIComponent(String(target))}`)
  }

  async function handleLeaveRoom() {
    const authUser = user

    if (!authUser?.id || !selectedRoomId) return

    const leftRoomId = selectedRoomId
    invalidateRoomCommunityOnMembershipChange({
      userId: authUser.id,
      roomId: leftRoomId,
    })
    const prevRooms = rooms
    const prevSelected = selectedRoomId
    const prevActiveMembers = activeMembers
    const prevLeftMembers = leftMembers

    setFavoriteRoomIds((prev) => {
      const next = new Set(prev)
      next.delete(leftRoomId)
      return next
    })
    setRooms((prev) => {
      const next = removeMemberRoomFromList(prev, leftRoomId)
      writeRoomSession(authUser.id, { rooms: next })
      return next
    })
    setSelectedRoomId(null)
    setActiveMembers((prev) => Math.max(0, prev - 1))
    setLeftMembers((prev) => prev + 1)
    router.push("/community")

    const { error } = await supabase
      .from("room_members")
      .update({ left_at: new Date().toISOString() })
      .eq("room_id", leftRoomId)
      .eq("user_id", authUser.id)
      .is("left_at", null)

    if (error) {
      console.error("handleLeaveRoom:", error)
      setRooms(prevRooms)
      writeRoomSession(authUser.id, { rooms: prevRooms })
      setSelectedRoomId(prevSelected)
      setActiveMembers(prevActiveMembers)
      setLeftMembers(prevLeftMembers)
      return
    }

    void import("@/lib/nativeHaptics").then(({ hapticMedium }) => {
      hapticMedium("leave-room")
    })
  }

  async function handleCreateRoom() {
    if (isDemoModeActive()) {
      requestDemoSignup("room")
      return
    }
    if (!user?.id) return

    const owned = rooms.find((r) => r.owner_user_id === user.id)
    if (owned) {
      router.push(
        `/community?room=${encodeURIComponent(String(owned.slug ?? owned.id))}`
      )
      return
    }

    const { data: existing } = await supabase
      .from("rooms")
      .select("id, slug")
      .eq("owner_user_id", user.id)
      .maybeSingle()

    if (existing) {
      router.push(
        `/community?room=${encodeURIComponent(String(existing.slug ?? existing.id))}`
      )
      return
    }

    setShowCreateWizard(true)
  }

  function handleTradeRoomCreated(room: TradeRoomRow) {
    setShowCreateWizard(false)
    const next = room as Room
    setRooms((prev) => {
      const merged = upsertMemberRoomInList(
        prev,
        next,
        user?.id ?? "",
        favoriteRoomIds
      )
      if (user?.id) {
        writeRoomSession(user.id, { rooms: merged })
      }
      return merged
    })
    setSelectedRoomId(room.id)
    setMobileRoomsOpen(false)
    const slug = String(room.slug ?? room.id)
    router.push(`/community?room=${encodeURIComponent(slug)}&manage=true`)
  }

  async function openManageRoomPanel() {
    if (!selectedRoomId) return
    const detail =
      (await fetchTradeRoomById(supabase, selectedRoomId)) ??
      (rooms.find((r) => r.id === selectedRoomId) as TradeRoomRow | undefined)
    if (detail) setManageRoomDetail(detail)
    setShowManageRoom(true)
  }

  function openTradeRoomInfo() {
    if (!selectedRoom || needsJoin) return
    setShowRoomInfoDrawer(true)
  }

  async function handleToggleRoomFavorite() {
    const authUser = user
    if (!authUser?.id || !selectedRoomId || favoriteToggleBusy || needsJoin) {
      return
    }

    const roomId = selectedRoomId
    const nextFavorited = !favoriteRoomIds.has(roomId)
    const prevFavorites = favoriteRoomIds
    const prevRooms = rooms

    const optimisticFavorites = new Set(prevFavorites)
    if (nextFavorited) optimisticFavorites.add(roomId)
    else optimisticFavorites.delete(roomId)

    setFavoriteToggleBusy(true)
    setFavoriteRoomIds(optimisticFavorites)
    const reordered = sortMemberRoomsWithFavorites(
      prevRooms,
      authUser.id,
      optimisticFavorites
    )
    setRooms(reordered)
    writeRoomSession(authUser.id, { rooms: reordered })

    const result = await setTradeRoomFavorited(
      supabase,
      roomId,
      authUser.id,
      nextFavorited
    )
    setFavoriteToggleBusy(false)

    if (!result.ok) {
      setFavoriteRoomIds(prevFavorites)
      const restored = sortMemberRoomsWithFavorites(
        prevRooms,
        authUser.id,
        prevFavorites
      )
      setRooms(restored)
      writeRoomSession(authUser.id, { rooms: restored })
      showPopup({
        type: "error",
        message: result.error ?? "Could not update favorite.",
      })
    }
  }

  async function handleRoomImageUpload(file: File) {
    if (!selectedRoomId) return

    try {
      await runUpload({
        title: "Uploading Room Avatar",
        execute: async (report) => {
          report({ percent: 10, stage: "Processing…" })
          let uploadFile: File
          try {
            uploadFile = await prepareImageForUpload("room", file)
          } catch (error) {
            throw new Error(
              error instanceof Error ? error.message : "Couldn't prepare that image."
            )
          }

          const filePath = optimizedStorageObjectPath("room-images", "jpg")
          report({ percent: 18, stage: "Uploading…" })
          const mediaReport = createMonotonicReporter(report, { min: 18, max: 72 })
          const { error: upErr } = await uploadToSupabaseStorageWithProgress(
            supabase,
            {
              bucket: "avatars",
              path: filePath,
              file: uploadFile,
              upsert: true,
              onProgress: (loaded, total) => {
                mediaReport({
                  percent: mapUploadBytesToPercent(loaded, total, {
                    start: 20,
                    end: 72,
                  }),
                  stage: "Uploading…",
                })
              },
            }
          )

          if (upErr) {
            throw new Error(upErr)
          }

          const { data: urlData } = supabase.storage
            .from("avatars")
            .getPublicUrl(filePath)

          const publicUrl = urlData.publicUrl

          report({ percent: 82, stage: "Saving…" })
          const { error: updErr } = await supabase
            .from("rooms")
            .update({ image_url: publicUrl })
            .eq("id", selectedRoomId)

          if (updErr) {
            throw new Error(handleSupabaseError(updErr))
          }

          setRoomImage(publicUrl)
          setRooms((prev) =>
            prev.map((r) =>
              r.id === selectedRoomId ? { ...r, image_url: publicUrl } : r
            )
          )
        },
      })
    } catch {
      // Upload manager handles retry/cancel.
    }
  }
  roomImageUploadRef.current = handleRoomImageUpload

  useEffect(() => {
    if (user?.id || profileLoading || isDemoModeActive()) return
    if (roomParam?.trim()) {
      setLoadingRooms(false)
      return
    }
    const returnPath = `/community${window.location.search}`
    router.push(`/login?next=${encodeURIComponent(returnPath)}`)
  }, [user?.id, profileLoading, router, roomParam])

  useEffect(() => {
    if (!user?.id) return

    let cancelled = false
    const uid = user.id
    const rp = roomParam?.trim()

    void (async () => {
      try {
        const cached = readRoomSession(uid)
        const cachedRooms = (cached?.rooms ?? []) as Room[]

        if (cached) {
          setRooms(cachedRooms)
          if (Object.keys(cached.messagesByKey).length > 0) {
            setMessagesByRoom(cached.messagesByKey)
          }
          if (cachedRooms.length > 0) {
            setLoadingRooms(false)
            if (!rp && !createMode && !exploreMode && !mobileWebTradeRooms) {
              const defaultRoomId = pickInitialTradeRoomId(cachedRooms, uid)
              if (defaultRoomId) setSelectedRoomId(defaultRoomId)
            }
          }
        }

        let pending = memberRoomsRequestByUser.get(uid)
        if (!pending) {
          pending = fetchMemberRoomsForCommunity(supabase, uid).finally(() => {
            memberRoomsRequestByUser.delete(uid)
          })
          memberRoomsRequestByUser.set(uid, pending)
        }
        const fetch = await pending
        if (cancelled) return

        const previous =
          cachedRooms.length > 0 ? cachedRooms : roomsRef.current
        const nextRooms = applyMemberRoomsFetch(fetch, previous)

        if (!fetch.failed && !fetch.incomplete && cached) {
          writeRoomSession(uid, {
            messagesByKey: messagesByRoomRef.current,
            sectionsByRoom: cached.sectionsByRoom ?? {},
          })
        }

        if (
          nextRooms.length > 0 &&
          !rp &&
          !createMode &&
          !exploreMode &&
          !mobileWebTradeRooms &&
          !selectedRoomIdRef.current
        ) {
          const defaultRoomId = pickInitialTradeRoomId(nextRooms, uid)
          if (defaultRoomId) setSelectedRoomId(defaultRoomId)
        }
      } finally {
        if (!cancelled) setLoadingRooms(false)
      }
    })()

    return () => {
      cancelled = true
    }
    // Member list loads once per signed-in user — not on ?room= / ?create= changes (avoids cancelled fetches).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- roomParam/createMode/mobileWebTradeRooms read at completion only
  }, [user?.id, applyMemberRoomsFetch, mobileWebTradeRooms])

  useEffect(() => {
    if (!roomParam || loadingRooms) return

    const decoded = decodeURIComponent(roomParam.trim())
    const match =
      rooms.find((r) => r.slug === decoded || r.slug === roomParam) ||
      rooms.find((r) => r.id === decoded || r.id === roomParam)

    if (match) {
      setSelectedRoomId(match.id)
      setInviteTargetRoom(null)
      return
    }

    let cancelled = false

    ;(async () => {
      if (isDemoSupabaseBlocked()) {
        const demoRoom = resolveDemoRoomFromParam(decoded)
        if (cancelled) return
        if (!demoRoom) {
          setInviteTargetRoom(null)
          return
        }
        setInviteTargetRoom(demoRoom as Room)
        setSelectedRoomId(demoRoom.id)
        return
      }

      const row: TradeRoomRow | null = await fetchTradeRoomInviteLookup(
        supabase,
        decoded
      )

      if (cancelled) return
      if (!row) {
        if (!user?.id) {
          router.push(
            `/login?next=${encodeURIComponent(tradeRoomSharePath(decoded))}`
          )
          return
        }
        setInviteTargetRoom(null)
        return
      }

      setInviteTargetRoom(row as Room)
      setSelectedRoomId(row.id)
    })()

    return () => {
      cancelled = true
    }
  }, [roomParam, rooms, loadingRooms, user?.id, router])

  useEffect(() => {
    if (liveParam !== "1" || !selectedRoomId || needsJoin || !liveKitAccessToken) {
      return
    }
    const key = `${selectedRoomId}:live`
    if (consumedLiveDeepLinkRef.current === key) return
    consumedLiveDeepLinkRef.current = key

    let cancelled = false
    void (async () => {
      const res = await fetch(
        `/api/livekit/broadcast/status?roomId=${encodeURIComponent(selectedRoomId)}`,
        {
          headers: { Authorization: `Bearer ${liveKitAccessToken}` },
        }
      )
      const payload = (await res.json().catch(() => ({}))) as {
        live?: boolean
        publicLive?: boolean
        visibility?: string
      }
      if (cancelled) return
      const discoverable = discoverableFromBroadcastStatusPayload(payload)
      if (discoverable) {
        void openTradeRoomBroadcastViewerStudio({
          roomId: selectedRoomId,
          accessToken: liveKitAccessToken,
          viewerUserId: user?.id ?? null,
        })
      } else {
        const roomName =
          rooms.find((r) => r.id === selectedRoomId)?.name?.trim() ?? "Trade Room"
        presentTradeRoomBroadcastStreamEndedNotice("deep-link", roomName)
      }
      const params = new URLSearchParams(window.location.search)
      params.delete("live")
      const qs = params.toString()
      router.replace(qs ? `/community?${qs}` : "/community", { scroll: false })
    })()

    return () => {
      cancelled = true
    }
  }, [
    liveParam,
    selectedRoomId,
    needsJoin,
    liveKitAccessToken,
    user?.id,
    router,
    rooms,
  ])

  useEffect(() => {
    if (!needsJoin || !inviteTargetRoom?.id || !user?.id) {
      setViewerJoinStatus(null)
      return
    }
    void fetchViewerTradeRoomJoinRequest(supabase, inviteTargetRoom.id).then(
      (status) => setViewerJoinStatus(status)
    )
  }, [needsJoin, inviteTargetRoom?.id, user?.id])

  useEffect(() => {
    if (!selectedRoomId || !isOwner) return
    if (manageMode || setupMode) {
      void openManageRoomPanel()
    }
  }, [manageMode, setupMode, selectedRoomId, isOwner])

  useEffect(() => {
    if (!selectedRoomId || needsJoin) {
      roomBootstrapEffectsSkipRef.current = null
      setMessages([])
      setPinnedMessages([])
      setSections([])
      setSelectedSectionId(null)
      return
    }

    if (roomParam?.trim() && selectedRoomId && !selectedRoomMatchesUrl && loadingRooms) {
      return
    }

    let cancelled = false
    const loadGen = ++roomLoadGenRef.current
    roomBootstrapEffectsSkipRef.current = null
    setSections([])
    setSelectedSectionId(null)
    setMessages([])
    setPinnedMessages([])
    setHasOlderMessages(false)
    setLoadingMessages(true)
    setRoomMessagesLoadError(null)

    ;(async () => {
      const uid = userIdRef.current
      const preferredSectionId = deepLinkSectionId
      if (messageParam?.trim() && selectedRoomMatchesUrl) {
        pendingScrollMessageIdRef.current = messageParam.trim()
      } else {
        pendingScrollMessageIdRef.current = null
      }

      if (isBackendV2Enabled("rooms") && uid && !isDemoSupabaseBlocked()) {
        let appliedCache = false
        try {
          const cachedSession = readRoomSession(uid)
          const cachedSections = cachedSession?.sectionsByRoom[selectedRoomId]
          if (cachedSections) {
            const cachedActiveSectionId =
              preferredSectionId &&
              cachedSections.list.some(
                (section) => section.id === preferredSectionId
              )
                ? preferredSectionId
                : cachedSections.activeSectionId
            const cacheKey = buildRoomMessagesCacheKey(
              selectedRoomId,
              cachedSections.list,
              cachedActiveSectionId
            )
            const cachedMsgs =
              cachedSession?.messagesByKey[cacheKey] ??
              messagesByRoomRef.current[cacheKey]
            if (cachedMsgs && loadGen === roomLoadGenRef.current) {
              setSections(cachedSections.list)
              setSelectedSectionId(cachedActiveSectionId)
              setPinnedMessages(cachedMsgs.pinned)
              setMessages(cachedMsgs.main)
              setHasOlderMessages(cachedMsgs.hasOlder ?? false)
              setLoadingMessages(false)
              appliedCache = true
            }
          }

          const markKey = `${selectedRoomId}:${uid}`
          const shouldMarkRead = markedReadRoomKeyRef.current !== markKey

          const { bootstrap } = await loadRoomBootstrapForUser(
            supabase,
            uid,
            {
              roomId: selectedRoomId,
              sectionId: preferredSectionId,
              messageLimit: ROOM_BOOTSTRAP_MESSAGE_LIMIT,
              markRead: shouldMarkRead,
              caller: "community-room-open",
            },
            { loadGeneration: loadGen, expectedGeneration: loadGen }
          )

          if (cancelled || loadGen !== roomLoadGenRef.current) return

          applyRoomBootstrapToCommunityState(bootstrap, selectedRoomId, uid, {
            ...buildBootstrapApplyTarget(),
          })
          roomBootstrapEffectsSkipRef.current =
            roomBootstrapEffectsKey(selectedRoomId)
          setRoomMessagesLoadError(null)
          if (shouldMarkRead) {
            markRoomAppNotificationsReadOnce(
              selectedRoomId,
              uid,
              selectedRoom?.slug ?? null
            )
          }
        } catch (err) {
          if (cancelled || loadGen !== roomLoadGenRef.current) return
          setLoadingMessages(false)
          if (appliedCache) return
          const message =
            err instanceof RoomBootstrapLoadError
              ? err.message
              : "Could not load messages for this room."
          console.error("room bootstrap:", err)
          setRoomMessagesLoadError(message)
        }
        return
      }

      const cachedSession = uid ? readRoomSession(uid) : null
      const cachedSections = cachedSession?.sectionsByRoom[selectedRoomId]
      if (cachedSections) {
        if (cancelled || loadGen !== roomLoadGenRef.current) return
        const cachedActiveSectionId =
          preferredSectionId &&
          cachedSections.list.some((section) => section.id === preferredSectionId)
            ? preferredSectionId
            : cachedSections.activeSectionId
        setSections(cachedSections.list)
        setSelectedSectionId(cachedActiveSectionId)
        const cacheKey = buildRoomMessagesCacheKey(
          selectedRoomId,
          cachedSections.list,
          cachedActiveSectionId
        )
        const cachedMsgs =
          cachedSession?.messagesByKey[cacheKey] ??
          messagesByRoomRef.current[cacheKey]
        if (cachedMsgs) {
          if (cancelled || loadGen !== roomLoadGenRef.current) return
          setPinnedMessages(cachedMsgs.pinned)
          setMessages(cachedMsgs.main)
          setHasOlderMessages(cachedMsgs.hasOlder ?? false)
          setLoadingMessages(false)
          return
        }
        if (cancelled || loadGen !== roomLoadGenRef.current) return
        await fetchRoomMessages(
          selectedRoomId,
          cachedSections.list,
          cachedActiveSectionId
        )
        return
      }

      const { list, activeSectionId } = await loadSections(
        selectedRoomId,
        preferredSectionId
      )
      if (cancelled || loadGen !== roomLoadGenRef.current) return
      await fetchRoomMessages(selectedRoomId, list, activeSectionId)
    })()

    return () => {
      cancelled = true
    }
  }, [
    selectedRoomId,
    needsJoin,
    deepLinkSectionId,
    messageParam,
    selectedRoomMatchesUrl,
    roomParam,
    loadingRooms,
    roomBootstrapRetryNonce,
  ])

  useEffect(() => {
    if (!selectedRoomId || needsJoin) return
    if (isDemoSupabaseBlocked()) return

    const roomId = selectedRoomId

    const detach = subscribeCommunityRoomLiveChannel({
      supabase,
      roomId,
      viewerId: user?.id ?? null,
      onRoomLiveBroadcastChange: () => handleRoomLiveBroadcastRealtimeChange(roomId),
      isMessageVisible: (messageId) =>
        roomMessageIdsRef.current.has(messageId),
      onReactionChange: ({ eventType, row }) => {
        if (eventType === "INSERT") {
          patchMessageReaction(row.message_id, row, "insert")
          return
        }
        if (eventType === "DELETE") {
          patchMessageReaction(row.message_id, row, "delete")
        }
      },
      onMessageInsert: ({ id, new: partial }) => {
        void reconcileAndApplyRealtimeMessage(roomId, id, partial)
      },
    })

    return () => {
      detach()
    }
  }, [selectedRoomId, needsJoin, patchMessageReaction, user?.id])

  useEffect(() => {
    if (!selectedRoomId || needsJoin || !user?.id) {
      setTypingUsers([])
      return
    }

    if (isDemoSupabaseBlocked()) {
      setTypingUsers([])
      return
    }

    const topic = `typing-room-${selectedRoomId}`
    supabase.getChannels().forEach((c) => {
      if (c.topic === topic) {
        supabase.removeChannel(c)
      }
    })

    let cancelled = false

    void (async () => {
      const { data: sessionData } = await supabase.auth.getSession()
      const accessToken = sessionData.session?.access_token
      if (accessToken) {
        await supabase.realtime.setAuth(accessToken)
      }
      if (cancelled) return

      const channel = supabase.channel(topic, typingRealtimeChannelConfig())
      typingChannelRef.current = channel

      channel.on("broadcast", { event: "typing" }, (payload: any) => {
        const typingUser = payload?.payload?.user
        if (!typingUser || typingUser === usernameRef.current) return

        setTypingUsers((prev) => {
          if (prev.includes(typingUser)) return prev
          return [...prev, typingUser]
        })

        window.setTimeout(() => {
          setTypingUsers((prev) => prev.filter((u) => u !== typingUser))
        }, 2000)
      })

      channel.subscribe()
    })()

    return () => {
      cancelled = true
      if (typingChannelRef.current) {
        supabase.removeChannel(typingChannelRef.current)
        typingChannelRef.current = null
      }
      setTypingUsers([])
    }
  }, [selectedRoomId, needsJoin, user?.id])

  // Match Messages (`app/messages/[id]/page.tsx`): scroll only the messages
  // overflow container — never scrollIntoView on inner content, or mobile Safari
  // will scroll the document and hide the Navbar.
  //
  // Only auto-scroll when the *tail* of the list changes (new message / order) or
  // on first paint after open — not on every metadata patch (reactions, etc.), which
  // used to fire `setTimeout(..., 50)` and made the pane jump. ResizeObserver keeps the
  // bottom pinned when the composer or panels change height (DMs use the same pattern).
  useLayoutEffect(() => {
    const el = messagesScrollRef.current
    if (!el || loadingMessages || !selectedRoomId) return

    const contextKey = `${selectedRoomId}::${selectedSectionId ?? "null"}`
    if (scrollContextRef.current !== contextKey) {
      scrollContextRef.current = contextKey
      didInitialScrollRef.current = false
      userNearBottomRef.current = true
      messagesPrevCountRef.current = 0
      prevLastMainMessageIdRef.current = ""
      prevLastPinnedMessageIdRef.current = ""
    }

    const mainCount = messages.length
    const pinnedCount = pinnedMessages.length
    const totalCount = mainCount + pinnedCount
    const lastMainId =
      mainCount > 0 ? String(messages[mainCount - 1]!.id) : ""
    const lastPinnedId =
      pinnedCount > 0 ? String(pinnedMessages[pinnedCount - 1]!.id) : ""

    const tailChanged =
      totalCount !== messagesPrevCountRef.current ||
      lastMainId !== prevLastMainMessageIdRef.current ||
      lastPinnedId !== prevLastPinnedMessageIdRef.current

    messagesPrevCountRef.current = totalCount
    prevLastMainMessageIdRef.current = lastMainId
    prevLastPinnedMessageIdRef.current = lastPinnedId

    const scrollToBottomIfPinned = () => {
      if (loadingOlderMessagesRef.current) return
      if (!isScrollContainerNearBottom(el)) return
      scrollContainerToBottom(el, {})
      userNearBottomRef.current = true
    }

    if (!didInitialScrollRef.current) {
      didInitialScrollRef.current = true
      pendingScrollMessageIdRef.current = null
      scrollContainerToBottom(el, {})
      userNearBottomRef.current = true
      return
    }

    if (tailChanged) {
      scrollToBottomIfPinned()
    }
  }, [
    messages,
    pinnedMessages,
    loadingMessages,
    selectedRoomId,
    selectedSectionId,
  ])

  useEffect(() => {
    const el = messagesScrollRef.current
    if (!el || loadingMessages || !selectedRoomId) return

    const observer = new ResizeObserver(() => {
      if (loadingOlderMessagesRef.current) return
      if (!isScrollContainerNearBottom(el)) return
      scrollContainerToBottom(el, {})
      userNearBottomRef.current = true
    })

    observer.observe(el)
    return () => observer.disconnect()
  }, [loadingMessages, selectedRoomId, selectedSectionId])

  const sendTyping = useCallback(() => {
    if (!typingChannelRef.current || !selectedRoomId) return
    void typingChannelRef.current.send({
      type: "broadcast",
      event: "typing",
      payload: { user: username || "User" },
    })
  }, [selectedRoomId, username])

  function clearComposerImage() {
    setSelectedComposerImage(null)
    if (composerPreviewUrl) URL.revokeObjectURL(composerPreviewUrl)
    setComposerPreviewUrl(null)
    if (composerImageInputRef.current) {
      composerImageInputRef.current.value = ""
    }
  }

  useEffect(() => {
    return () => {
      if (composerPreviewUrl) URL.revokeObjectURL(composerPreviewUrl)
    }
  }, [composerPreviewUrl])

  useEffect(() => {
    setSelectedComposerImage(null)
    setComposerPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    if (composerImageInputRef.current) {
      composerImageInputRef.current.value = ""
    }
  }, [selectedRoomId, selectedSectionId])

  function handleComposerImageChange(e: ChangeEvent<HTMLInputElement>) {
    if (!user?.id || !selectedRoomId || !canPostInRoom) return

    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    const validationError = validateImageUpload(file)
    if (validationError) {
      showPopup({ type: "error", message: validationError })
      return
    }
    setComposerPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return URL.createObjectURL(file)
    })
    setSelectedComposerImage(file)
  }

  function scrollToRoomMessage(messageId: string): boolean {
    return scrollToReplyTarget(
      roomMessageElementId(messageId),
      messagesScrollRef.current
    )
  }

  function startReplyToMessage(msg: RoomMessage) {
    setReplyTarget(buildReplyTargetFromMessage(msg))
    setActiveMessageMenuId(null)
  }

  function roomMessageParentId(): string | undefined {
    return replyTargetRef.current?.id
  }

  async function sendMessage() {
    if (isDemoModeActive()) {
      requestDemoSignup("room")
      return
    }
    if (sendingMessageRef.current || sendingMessage) return
    if (!user?.id || !selectedRoomId || !canPostInRoom) return
    const content = draft.trim()
    if (!content && !selectedComposerImage) return

    if (selectedComposerImage) {
      const imageFile = selectedComposerImage
      const messageContent = content

      try {
        await runUpload({
          title: "Uploading Room Image",
          execute: async (report) => {
            sendingMessageRef.current = true
            setSendingMessage(true)

            report({ percent: 10, stage: "Processing…" })
            let uploadFile: File
            try {
              uploadFile = await prepareImageForUpload("chat", imageFile)
            } catch (error) {
              throw new Error(
                error instanceof Error ? error.message : "Couldn't prepare that image."
              )
            }
            const usePrivateRoomMedia =
              shouldUsePrivateRoomAttachments(selectedRoom) && Boolean(selectedRoom)

            let privateMediaBucket: string | null = null
            let privateMediaPath: string | null = null
            let publicImageUrl: string | null = null

            report({ percent: 18, stage: "Uploading…" })
            const mediaReport = createMonotonicReporter(report, {
              min: 18,
              max: 72,
            })

            if (usePrivateRoomMedia && selectedRoom) {
              const priv = await uploadPrivateRoomImage(supabase, {
                room: selectedRoom,
                roomId: selectedRoomId,
                userId: user.id,
                file: uploadFile,
              })
              if (!priv.ok) {
                throw new Error(priv.message)
              }
              privateMediaBucket = priv.bucket
              privateMediaPath = priv.path
              mediaReport({ percent: 72, stage: "Uploading…" })
            } else {
              const filePath = optimizedStorageObjectPath("room-images", "jpg")
              const { error: uploadError } = await uploadToSupabaseStorageWithProgress(
                supabase,
                {
                  bucket: "screenshots",
                  path: filePath,
                  file: uploadFile,
                  onProgress: (loaded, total) => {
                    mediaReport({
                      percent: mapUploadBytesToPercent(loaded, total, {
                        start: 20,
                        end: 72,
                      }),
                      stage: "Uploading…",
                    })
                  },
                }
              )

              if (uploadError) {
                throw new Error(handleSupabaseError(uploadError))
              }

              const { data } = supabase.storage
                .from("screenshots")
                .getPublicUrl(filePath)
              publicImageUrl = data.publicUrl
            }

            report({ percent: 82, stage: "Publishing…" })

            const { sectionId: insertSectionId } = resolveInsertSectionId()
            const imageTempId = `temp-img-${Date.now()}`
            const imagePending = getRoomMessageReconciliation(user.id).beginPendingSend(
              {
                tempId: imageTempId,
                roomId: selectedRoomId,
                userId: user.id,
                sectionId: insertSectionId,
                type: "image",
                contentKey: buildPendingSendContentKey({
                  type: "image",
                  content: messageContent || "",
                }),
              }
            )

            const { data: insertedRow, error } = await supabase
              .from("room_messages")
              .insert({
                room_id: selectedRoomId,
                user_id: user.id,
                type: "image" as const,
                image_url: publicImageUrl,
                private_media_bucket: privateMediaBucket,
                private_media_path: privateMediaPath,
                content: messageContent || "",
                section_id: insertSectionId,
                ...(roomMessageParentId()
                  ? { parent_message_id: roomMessageParentId() }
                  : {}),
              })
              .select(ROOM_MESSAGE_REALTIME_SELECT)
              .single()
              .overrideTypes<Record<string, unknown> | null, { merge: false }>()

            if (error) {
              imagePending.fail()
              throw new Error(handleSupabaseError(error))
            }

            const insertedMessage = asJsonObject(insertedRow)
            if (insertedMessage) {
              imagePending.complete(insertedMessage)
              appendRoomMessageToState(insertedMessage as unknown as RoomMessage)
              void createRoomMessageNotifications(
                supabase,
                String(insertedMessage.id)
              )
            } else {
              imagePending.fail()
            }

            setDraft("")
            setReplyTarget(null)
            clearComposerImage()
          },
        })
      } catch {
        // Upload manager handles retry/cancel.
      } finally {
        sendingMessageRef.current = false
        setSendingMessage(false)
      }
      return
    }

    sendingMessageRef.current = true
    setSendingMessage(true)

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const { sectionId: insertSectionId, source: sectionIdSource } =
      resolveInsertSectionId()

    const optimisticRow = {
      id: tempId,
      room_id: selectedRoomId,
      user_id: user.id,
      content,
      section_id: insertSectionId,
      created_at: new Date().toISOString(),
      pinned: false,
      type: "text",
      send_status: "sending",
      parent_message_id: roomMessageParentId() || null,
      profiles: {
        id: user.id,
        username: profile?.username ?? null,
        name: profile?.name ?? null,
        avatar_url: profile?.avatar_url ?? null,
      },
    } as unknown as RoomMessage

    setDraft("")
    setReplyTarget(null)
    clearComposerImage()
    appendRoomMessageToState(optimisticRow)

    const pendingSend = getRoomMessageReconciliation(user.id).beginPendingSend({
      tempId,
      roomId: selectedRoomId,
      userId: user.id,
      sectionId: insertSectionId,
      type: "text",
      contentKey: buildPendingSendContentKey({ type: "text", content }),
    })

    try {
      if (process.env.NODE_ENV !== "production") {
        console.log("[room_messages insert]", {
          selectedRoomId,
          selectedSectionId,
          insertSectionId,
          sectionIdSource,
          activeFetchSectionId: activeFetchSectionId(),
          messageType: "text",
        })
      }

      const { data: insertedRow, error } = await supabase
        .from("room_messages")
        .insert({
          room_id: selectedRoomId,
          user_id: user.id,
          content,
          section_id: insertSectionId,
          ...(roomMessageParentId()
            ? { parent_message_id: roomMessageParentId() }
            : {}),
        })
        .select(ROOM_MESSAGE_REALTIME_SELECT)
        .single()
        .overrideTypes<Record<string, unknown> | null, { merge: false }>()
      if (error) {
        pendingSend.fail()
        logRoomMessagePostgrestError("insert", error)
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId ? { ...m, send_status: "failed" as const } : m
          )
        )
        return
      }

      const insertedMessage = asJsonObject(insertedRow)
      if (insertedMessage) {
        pendingSend.complete(insertedMessage)
        appendRoomMessageToState(insertedMessage as unknown as RoomMessage)
        void createRoomMessageNotifications(
          supabase,
          String(insertedMessage.id)
        )
      } else {
        pendingSend.fail()
      }
    } finally {
      sendingMessageRef.current = false
      setSendingMessage(false)
    }
  }

  async function sendVoiceMessage(payload: VoiceSendPayload) {
    if (isDemoModeActive()) {
      requestDemoSignup("room")
      return
    }
    if (sendingMessageRef.current || sendingMessage) return
    if (!user?.id || !selectedRoomId || !canPostInRoom) return
    if (!canShareMediaInRoom) {
      showPopup({
        type: "error",
        message: "This room does not allow members to share voice messages.",
      })
      return
    }
    if (!payload.blob?.size) {
      showPopup({
        type: "error",
        message: "Recording was empty. Please try again.",
      })
      return
    }

    const tempId = `temp-voice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const { sectionId: insertSectionId, source: sectionIdSource } =
      resolveInsertSectionId()
    const durationMs = Math.round(payload.durationMs)
    const prevReply = replyTarget
    const parentId = roomMessageParentId() || null

    setReplyTarget(null)

    const optimisticRow = {
      id: tempId,
      room_id: selectedRoomId,
      user_id: user.id,
      content: "",
      section_id: insertSectionId,
      created_at: new Date().toISOString(),
      pinned: false,
      type: "voice",
      audio_url: null,
      audio_duration_ms: durationMs,
      send_status: "sending",
      parent_message_id: parentId,
      profiles: {
        id: user.id,
        username: profile?.username ?? null,
        name: profile?.name ?? null,
        avatar_url: profile?.avatar_url ?? null,
      },
    } as unknown as RoomMessage

    appendRoomMessageToState(optimisticRow)

    const pendingSend = getRoomMessageReconciliation(user.id).beginPendingSend({
      tempId,
      roomId: selectedRoomId,
      userId: user.id,
      sectionId: insertSectionId,
      type: "voice",
      contentKey: buildPendingSendContentKey({ type: "voice", content: tempId }),
    })

    sendingMessageRef.current = true
    setSendingMessage(true)

    try {
      if (process.env.NODE_ENV !== "production") {
        console.log("[room_messages voice insert]", {
          selectedRoomId,
          insertSectionId,
          sectionIdSource,
          durationMs,
        })
      }

      const usePrivateRoomMedia =
        shouldUsePrivateRoomAttachments(selectedRoom) && Boolean(selectedRoom)

      let privateMediaBucket: string | null = null
      let privateMediaPath: string | null = null
      let audioUrl: string | null = null

      if (usePrivateRoomMedia && selectedRoom) {
        const ext = payload.format.extension === "webm" ? "webm" : "m4a"
        const contentType =
          payload.format.extension === "webm" ? "audio/webm" : "audio/mp4"
        const priv = await uploadPrivateRoomAudio(supabase, {
          room: selectedRoom,
          roomId: selectedRoomId,
          userId: user.id,
          blob: payload.blob,
          extension: ext,
          contentType,
        })
        if (!priv.ok) {
          throw new Error(priv.message)
        }
        privateMediaBucket = priv.bucket
        privateMediaPath = priv.path
      } else {
        audioUrl = await uploadVoiceMessageBlob(
          supabase,
          user.id,
          payload.blob,
          payload.format
        )
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId
            ? {
                ...m,
                audio_url: audioUrl,
                private_media_bucket: privateMediaBucket,
                private_media_path: privateMediaPath,
              }
            : m
        )
      )

      const { data: insertedRow, error } = await supabase
        .from("room_messages")
        .insert({
          room_id: selectedRoomId,
          user_id: user.id,
          type: "voice" as const,
          content: "",
          audio_url: audioUrl,
          private_media_bucket: privateMediaBucket,
          private_media_path: privateMediaPath,
          audio_duration_ms: durationMs,
          section_id: insertSectionId,
          ...(parentId ? { parent_message_id: parentId } : {}),
        })
        .select(ROOM_MESSAGE_REALTIME_SELECT)
        .single()
        .overrideTypes<Record<string, unknown> | null, { merge: false }>()

      if (error) {
        pendingSend.fail()
        logRoomMessagePostgrestError("insert", error)
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId ? { ...m, send_status: "failed" as const } : m
          )
        )
        setReplyTarget(prevReply)
        showPopup({
          type: "error",
          message: "Could not send this voice message. Please try again.",
        })
        return
      }

      const insertedMessage = asJsonObject(insertedRow)
      if (insertedMessage) {
        pendingSend.complete(insertedMessage)
        appendRoomMessageToState(insertedMessage as unknown as RoomMessage)
        void createRoomMessageNotifications(
          supabase,
          String(insertedMessage.id)
        )
      } else {
        pendingSend.fail()
      }
    } catch {
      pendingSend.fail()
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId ? { ...m, send_status: "failed" as const } : m
        )
      )
      setReplyTarget(prevReply)
      showPopup({
        type: "error",
        message: "Could not send this voice message. Please try again.",
      })
    } finally {
      sendingMessageRef.current = false
      setSendingMessage(false)
    }
  }

  async function retryFailedRoomMessage(msg: RoomMessage) {
    if (!user?.id || !selectedRoomId || !canPostInRoom) return
    if (sendingMessageRef.current || sendingMessage) return
    if (!String(msg.id).startsWith("temp-") || msg.send_status !== "failed") {
      return
    }

    const tempId = msg.id
    const content = String(msg.content ?? "").trim()
    const isVoiceRetry =
      msg.type?.toLowerCase() === "voice" ||
      String(tempId).startsWith("temp-voice-")
    const audioUrl = msg.audio_url?.trim() || null
    const durationMs =
      msg.audio_duration_ms != null && Number.isFinite(msg.audio_duration_ms)
        ? Math.round(msg.audio_duration_ms)
        : null

    if (isVoiceRetry) {
      if (!audioUrl || durationMs == null) return
    } else if (!content) {
      return
    }

    sendingMessageRef.current = true
    setSendingMessage(true)
    setMessages((prev) =>
      prev.map((m) =>
        m.id === tempId ? { ...m, send_status: "sending" as const } : m
      )
    )

    try {
      const { sectionId: insertSectionId } = resolveInsertSectionId()
      const pendingSend = getRoomMessageReconciliation(user.id).beginPendingSend({
        tempId,
        roomId: selectedRoomId,
        userId: user.id,
        sectionId: insertSectionId,
        type: isVoiceRetry ? "voice" : "text",
        contentKey: buildPendingSendContentKey(
          isVoiceRetry
            ? { type: "voice", content: tempId }
            : { type: "text", content }
        ),
      })
      const { data: insertedRow, error } = await supabase
        .from("room_messages")
        .insert(
          isVoiceRetry
            ? {
                room_id: selectedRoomId,
                user_id: user.id,
                type: "voice" as const,
                content: "",
                audio_url: audioUrl,
                audio_duration_ms: durationMs,
                section_id: insertSectionId,
                ...(msg.parent_message_id
                  ? { parent_message_id: msg.parent_message_id }
                  : {}),
              }
            : {
                room_id: selectedRoomId,
                user_id: user.id,
                content,
                section_id: insertSectionId,
                ...(msg.parent_message_id
                  ? { parent_message_id: msg.parent_message_id }
                  : {}),
              }
        )
        .select(ROOM_MESSAGE_REALTIME_SELECT)
        .single()
        .overrideTypes<Record<string, unknown> | null, { merge: false }>()

      if (error) {
        pendingSend.fail()
        logRoomMessagePostgrestError("retry", error)
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId ? { ...m, send_status: "failed" as const } : m
          )
        )
        return
      }

      const insertedMessage = asJsonObject(insertedRow)
      if (insertedMessage) {
        pendingSend.complete(insertedMessage)
        appendRoomMessageToState(insertedMessage as unknown as RoomMessage)
        void createRoomMessageNotifications(
          supabase,
          String(insertedMessage.id)
        )
      } else {
        pendingSend.fail()
      }
    } finally {
      sendingMessageRef.current = false
      setSendingMessage(false)
    }
  }

  useEffect(() => {
    if (!selectTrade || !user?.id) return

    let cancelled = false
    setTradesPickerError(null)

    const cached = (getCachedTrades(user.id) ?? []).filter(
      (t) => !isBacktestTradeRow(t)
    )
    if (cached.length > 0) {
      setTradesPickerRows(
        cached.map((t) => ({
          id: String(t.id),
          ticker: t.ticker ?? null,
          direction: t.direction ?? null,
          pnl: t.pnl,
          rr: t.rr,
        }))
      )
    }

    if (isDemoUserId(user.id)) {
      setTradesPickerLoading(false)
      setTradesPickerRows(
        cached.map((t) => ({
          id: String(t.id),
          ticker: t.ticker ?? null,
          direction: t.direction ?? null,
          pnl: t.pnl,
          rr: t.rr,
        }))
      )
      return
    }

    setTradesPickerLoading(true)
    void (async () => {
      const { rows, error, usedCacheFallback } = await loadDmTradePickerRows(
        supabase,
        user.id
      )

      if (cancelled) return
      setTradesPickerLoading(false)
      if (error) {
        logSupabaseError("room trade picker", error, {
          path: "rpc_v1_trades_owner_rows",
          userId: user.id,
          usedCacheFallback,
        })
        if (rows.length > 0) {
          setTradesPickerRows(rows as DmSendTradePickerTrade[])
          setTradesPickerError(
            "Couldn't refresh trades. Showing your cached list — try again later."
          )
          return
        }
        setTradesPickerError("Couldn't load trades. Try again.")
        setTradesPickerRows([])
        return
      }
      setTradesPickerRows(rows as DmSendTradePickerTrade[])
    })()

    return () => {
      cancelled = true
    }
  }, [selectTrade, user?.id])

  async function sendTradeMessage(trade: any) {
    if (!user?.id || !selectedRoomId || !canPostInRoom) return

    const tradeTempId = `temp-trade-${Date.now()}`
    const { sectionId: insertSectionId, source: sectionIdSource } =
      resolveInsertSectionId()
    const pendingSend = getRoomMessageReconciliation(user.id).beginPendingSend({
      tempId: tradeTempId,
      roomId: selectedRoomId,
      userId: user.id,
      sectionId: insertSectionId,
      type: "trade",
      contentKey: buildPendingSendContentKey({
        type: "trade",
        trade_id: trade.id,
      }),
    })
    if (process.env.NODE_ENV !== "production") {
      console.log("[room_messages insert]", {
        selectedRoomId,
        selectedSectionId,
        insertSectionId,
        sectionIdSource,
        activeFetchSectionId: activeFetchSectionId(),
        messageType: "trade",
      })
    }

    const { data: insertedRow, error } = await supabase
      .from("room_messages")
      .insert({
        room_id: selectedRoomId,
        user_id: user.id,
        type: "trade",
        trade_id: trade.id,
        content: "Shared a trade",
        section_id: insertSectionId,
        ...(roomMessageParentId()
          ? { parent_message_id: roomMessageParentId() }
          : {}),
      })
      .select(ROOM_MESSAGE_REALTIME_SELECT)
      .single()
      .overrideTypes<Record<string, unknown> | null, { merge: false }>()

    if (error) {
      pendingSend.fail()
      console.error("room trade message insert:", error)
      showPopup({ type: "error", message: handleSupabaseError(error) })
      return
    }

    const insertedMessage = asJsonObject(insertedRow)
    if (insertedMessage) {
      pendingSend.complete(insertedMessage)
      appendRoomMessageToState(insertedMessage as unknown as RoomMessage)
      void createRoomMessageNotifications(
        supabase,
        String(insertedMessage.id)
      )
    } else {
      pendingSend.fail()
    }

    setSelectTrade(false)
    setReplyTarget(null)
  }

  return (
    <>
      <FeedbackModal {...feedbackModalProps} />
      <RoomNotificationSettingsSheet
        open={showRoomNotificationSettings}
        onClose={() => setShowRoomNotificationSettings(false)}
        roomName={selectedRoom?.name ?? inviteTargetRoom?.name}
        sections={sections}
        roomNotificationsEnabled={roomNotificationsEnabled}
        channelPrefs={channelNotificationPrefs}
        savingSectionId={savingChannelNotificationId}
        savingRoomLevel={savingRoomNotificationLevel}
        onToggleRoomLevel={(enabled) =>
          void handleToggleRoomNotificationLevel(enabled)
        }
        onToggleChannel={(sectionId, enabled) =>
          void handleToggleChannelNotification(sectionId, enabled)
        }
      />
      <TradeRoomsV2Workspace className="tt-community py-2 max-lg:py-0">
          {mobileWebTradeRooms && mobileWebInRoomConversation ? null : (
          <TradeRoomsSidebar
            mobileWebRoomsHome={mobileWebRoomsHome}
            nativeIos={nativeIos}
            roomParam={roomParam}
            showCreateDiscoverView={showCreateDiscoverView}
            mobileWebInRoomConversation={mobileWebInRoomConversation}
            phoneWebRoomList={phoneWebRoomList}
            loadingRooms={loadingRooms}
            memberRoomsLoadError={memberRoomsLoadError}
            mobileRoomQuery={mobileRoomQuery}
            onMobileRoomQueryChange={setMobileRoomQuery}
            userId={user?.id ?? null}
            showCreateFirstRoomCard={showCreateFirstRoomCard}
            needsJoin={needsJoin}
            onSelectRoomMobile={openMobileWebTradeRoom}
            onRetryLoadRooms={() => {
              if (!user?.id) return
              void refreshSidebarMemberRooms(user.id)
            }}
            onNavigateCreate={navigateToCreateView}
            onNavigateExplore={navigateToExploreView}
            createSidebarSelected={tradeRoomsCreateSidebarSelected({
              showCreateDiscoverView,
              createMode,
            })}
            exploreSidebarSelected={tradeRoomsExploreSidebarSelected({
              showCreateDiscoverView,
              createMode,
            })}
            onRefreshRooms={async () => {
              if (!user?.id) return
              await refreshSidebarMemberRooms(user.id)
            }}
            rooms={rooms}
            selectedRoomId={selectedRoomId}
            unreadByRoomId={unreadByRoomId}
            showCreateFirstRoomCardInList={showCreateFirstRoomCard}
            creatingRoom={creatingRoom}
            onSelectRoom={selectTradeRoom}
            mobileRoomsOpen={mobileRoomsOpen}
            onToggleMobileRoomsOpen={() => setMobileRoomsOpen((o) => !o)}
            selectedRoom={selectedRoom}
            inviteTargetRoom={inviteTargetRoom}
            roomBellEnabled={roomBellEnabled}
            onOpenNotifications={() => void openRoomNotificationSettings()}
            isOwner={isOwner}
            onOpenManageRoom={() => void openManageRoomPanel()}
            inviteLink={inviteLink}
            user={
              user?.id ? { id: user.id, username: profile?.username } : null
            }
            onCopyLink={() => showPopup(feedbackPresets.roomLinkCopied())}
            onLeaveRoom={() => void handleLeaveRoom()}
            favoriteRoomIds={favoriteRoomIds}
          />
          )}

          <section
            className={`tt-trade-rooms-v2-primary-pane flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden${
              mobileWebRoomsHome
                ? " max-lg:hidden"
                : !nativeIos && !roomParam?.trim() && !showCreateDiscoverView
                  ? " max-lg:hidden"
                  : ""
            }`}
          >
            {showCreateDiscoverView && discoverPane ? (
              <TradeRoomsDiscoverView
                discoverPane={discoverPane}
                creatingRoom={creatingRoom}
                onCreateRoom={() => void handleCreateRoom()}
                memberRoomIds={memberRoomIds}
                onJoined={(room) => void handleRecommendedRoomJoined(room)}
                onOpenRoom={openRecommendedTradeRoomPreview}
                exploreHeading={
                  rooms.length === 0
                    ? "Recommended Trade Rooms"
                    : "Explore Trade Rooms"
                }
                exploreSubheading={
                  rooms.length === 0
                    ? "Join a Trade Room to start chatting, sharing trades, and connecting with other traders."
                    : "Discover public Trade Rooms and join other trading communities."
                }
              />
            ) : (
            <>
            <div className="tt-trade-rooms-v2-main-section">
            {!needsJoin && !mobileWebInRoomConversation ? (
              <TradeRoomChannelsSidebar
                showsGeneralVoice={showsGeneralVoice}
                selectedRoomId={selectedRoomId}
                roomName={selectedRoom?.name ?? null}
                liveKitAccessToken={liveKitAccessToken}
                needsJoin={needsJoin}
                fetchLiveKitVoiceToken={fetchLiveKitVoiceToken}
                sections={sections}
                selectedSectionId={selectedSectionId}
                onSelectSection={(sectionId) => {
                  if (selectedRoomId) {
                    void loadRoomSectionViaBootstrap(selectedRoomId, sectionId)
                  }
                }}
                isOwner={isOwner}
                onOpenChannelSettings={openChannelSettings}
                onAddChannel={() => setShowCreateSectionModal(true)}
              />
            ) : null}
            <div className="tt-trade-rooms-v2-conversation-column flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {mobileWebInRoomConversation ? (
              <div className="lg:hidden">
                <MobileWebRoomConversationHeader
                  roomName={
                    selectedRoom?.name ??
                    inviteTargetRoom?.name ??
                    "Trade Room"
                  }
                  roomImageSrc={
                    resolveStoredRoomImageUrl(
                      roomImage ??
                        selectedRoom?.image_url ??
                        inviteTargetRoom?.image_url
                    ) || "/default-avatar.png"
                  }
                  memberSummary={
                    selectedRoomId && !needsJoin
                      ? `${activeMembers} members${
                          leftMembers ? ` · ${leftMembers} left` : ""
                        }`
                      : null
                  }
                  onBack={backToMobileWebTradeRoomsHome}
                  roomBellEnabled={roomBellEnabled}
                  onOpenNotifications={() => void openRoomNotificationSettings()}
                  isOwner={isOwner}
                  canShowActions={Boolean(selectedRoomId && !needsJoin)}
                  onOpenSettings={() => void openManageRoomPanel()}
                  onLeave={
                    !isOwner && selectedRoomId && !needsJoin
                      ? () => void handleLeaveRoom()
                      : undefined
                  }
                  selectedRoom={selectedRoom}
                  inviteLink={inviteLink}
                  user={
                    user?.id
                      ? { id: user.id, username: profile?.username }
                      : null
                  }
                  onCopyLink={() => showPopup(feedbackPresets.roomLinkCopied())}
                />
              </div>
            ) : (
            <div className={`flex items-center gap-2 border-b border-white/10 px-3 py-2 lg:hidden${
              nativeIos || !roomParam?.trim() ? " hidden" : ""
            }`}>
              <StorageImage
                src={
                  resolveStoredRoomImageUrl(
                    roomImage ??
                      selectedRoom?.image_url ??
                      inviteTargetRoom?.image_url
                  ) || "/default-avatar.png"
                }
                preset="room-thumb"
                localTransformWidth={80}
                fallbackToOriginal={false}
                intrinsicWidth={40}
                intrinsicHeight={40}
                alt=""
                className="h-10 w-10 shrink-0 rounded-full object-cover"
              />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[16px] font-semibold text-white">
                  {selectedRoom?.name ??
                    inviteTargetRoom?.name ??
                    "Trade Room"}
                </h2>
                {selectedRoomId && !needsJoin ? (
                  <p className="truncate text-[12px] text-white/55">
                    {activeMembers} members
                    {leftMembers ? ` · ${leftMembers} left` : ""}
                  </p>
                ) : null}
              </div>
              {selectedRoomId && !needsJoin ? (
                <>
                  <button
                    type="button"
                    onClick={() => void openRoomNotificationSettings()}
                    aria-label={
                      roomBellEnabled
                        ? "Notifications enabled"
                        : "Notifications muted"
                    }
                    className={`${TRADE_ROOMS_V2_MOBILE_HEADER_ICON_CLASS} shrink-0 ${
                      roomBellEnabled
                        ? "text-[color:var(--tt-accent)]"
                        : "text-[color:var(--tt-text-muted)]"
                    }`}
                  >
                    {roomBellEnabled ? (
                      <Bell
                        className={TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS}
                        aria-hidden
                      />
                    ) : (
                      <BellOff
                        className={TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS}
                        aria-hidden
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={openTradeRoomInfo}
                    aria-label="Room information"
                    className={`${TRADE_ROOMS_V2_MOBILE_HEADER_ICON_CLASS} shrink-0`}
                  >
                    <Info
                      className={TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS}
                      aria-hidden
                    />
                  </button>
                  <TradeRoomConversationOverflowMenu
                    room={selectedRoom}
                    inviteLink={inviteLink}
                    user={
                      user?.id
                        ? { id: user.id, username: profile?.username }
                        : null
                    }
                    isOwner={isOwner}
                    canModerateRoom={canModerateRoom}
                    onCopyLink={() =>
                      showPopup(feedbackPresets.roomLinkCopied())
                    }
                    onOpenNotifications={() => void openRoomNotificationSettings()}
                    onOpenManageRoom={() => void openManageRoomPanel()}
                    onOpenModeration={() => {
                      setMemberSearchQuery("")
                      setShowManageMembers(true)
                    }}
                    needsJoin={needsJoin}
                    isRoomFavorited={
                      selectedRoomId
                        ? favoriteRoomIds.has(selectedRoomId)
                        : false
                    }
                    onToggleFavorite={() => void handleToggleRoomFavorite()}
                    onLeaveRoom={() => void handleLeaveRoom()}
                  />
                </>
              ) : null}
            </div>
            )}
            {!mobileWebInRoomConversation ? (
            <TradeRoomWorkspaceHeader
              roomImageSrc={resolveTradeRoomHeaderImageSrc({
                roomImage,
                selectedRoomImage: selectedRoom?.image_url,
                inviteTargetImage: inviteTargetRoom?.image_url,
              })}
              roomName={
                selectedRoom?.name ??
                inviteTargetRoom?.name ??
                "Select a room"
              }
              selectedRoomId={selectedRoomId}
              needsJoin={needsJoin}
              roomBellEnabled={roomBellEnabled}
              onOpenNotifications={() => void openRoomNotificationSettings()}
              onOpenRoomInfo={openTradeRoomInfo}
              isOwner={isOwner}
              canModerateRoom={canModerateRoom}
              onOpenModeration={() => {
                setMemberSearchQuery("")
                setShowManageMembers(true)
              }}
              onLeaveRoom={() => void handleLeaveRoom()}
              onOpenManageRoom={() => void openManageRoomPanel()}
              selectedRoom={selectedRoom}
              inviteLink={inviteLink}
              user={
                user?.id ? { id: user.id, username: profile?.username } : null
              }
              onCopyLink={() => showPopup(feedbackPresets.roomLinkCopied())}
              activeMembers={activeMembers}
              leftMembers={leftMembers}
              isRoomFavorited={
                selectedRoomId ? favoriteRoomIds.has(selectedRoomId) : false
              }
              onToggleFavorite={() => void handleToggleRoomFavorite()}
            />
            ) : null}

            <TradeRoomInfoDrawer
              open={showRoomInfoDrawer}
              onClose={() => setShowRoomInfoDrawer(false)}
              room={selectedRoom}
              roomImageSrc={resolveTradeRoomHeaderImageSrc({
                roomImage,
                selectedRoomImage: selectedRoom?.image_url,
                inviteTargetImage: inviteTargetRoom?.image_url,
              })}
              needsJoin={needsJoin}
              activeMembers={activeMembers}
              isOwner={isOwner}
              isFavorited={
                selectedRoomId ? favoriteRoomIds.has(selectedRoomId) : false
              }
              favoriteBusy={favoriteToggleBusy}
              onToggleFavorite={() => void handleToggleRoomFavorite()}
              roomBellEnabled={roomBellEnabled}
              onOpenNotifications={() => {
                void openRoomNotificationSettings()
              }}
              onOpenManageRoom={() => {
                setShowRoomInfoDrawer(false)
                void openManageRoomPanel()
              }}
              onOpenManageMembers={() => {
                setMemberSearchQuery("")
                setShowManageMembers(true)
                setShowRoomInfoDrawer(false)
              }}
              onLeaveRoom={() => {
                setShowRoomInfoDrawer(false)
                void handleLeaveRoom()
              }}
              inviteLink={inviteLink}
              onCopyLink={() => showPopup(feedbackPresets.roomLinkCopied())}
              user={
                user?.id ? { id: user.id, username: profile?.username } : null
              }
              ownerProfile={roomInfoOwner}
              loadingOwner={loadingRoomInfoOwner}
              members={roomInfoMembers}
              loadingMembers={loadingRoomInfoMembers}
              ownerUserId={selectedRoom?.owner_user_id ?? null}
              memberTagIdsByUser={tagIdsForMember}
              roomMemberTags={roomMemberTags}
              canModerateRoom={canModerateRoom}
            />

            {needsJoin && inviteTargetRoom ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
                <p className="mb-6 max-w-md text-gray-300">
                  Join{" "}
                  <span className="font-semibold text-white">
                    {inviteTargetRoom.name || "this room"}
                  </span>{" "}
                  to view channels and messages.
                </p>
                {!nativeIos && roomParam && inviteLink ? (
                  <p className="mb-6 max-w-md text-sm text-gray-400">
                    Have the TradeTraxs app?{" "}
                    <a
                      href={inviteLink}
                      className="text-blue-300 underline-offset-2 hover:underline"
                    >
                      Open this invite
                    </a>
                    . New here?{" "}
                    <a
                      href={nativeIosAppStoreURL()}
                      className="text-blue-300 underline-offset-2 hover:underline"
                      rel="noopener noreferrer"
                      target="_blank"
                      onClick={() => {
                        if (isPhoneWebTouchTarget()) {
                          trackMobileWebAppStoreClick({
                            surface: "community_room_invite",
                          })
                        }
                      }}
                    >
                      Get the iOS app
                    </a>
                    .
                  </p>
                ) : null}
                <button
                  type="button"
                  onClick={() => void joinRoom(inviteTargetRoom.id)}
                  disabled={
                    joiningRoomId === inviteTargetRoom.id ||
                    viewerJoinStatus === "pending"
                  }
                  className="rounded-lg bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-500"
                >
                  {joiningRoomId === inviteTargetRoom.id
                    ? "Joining…"
                    : viewerJoinStatus === "pending"
                      ? "Request pending"
                      : roomRequiresJoinApproval(inviteTargetRoom)
                        ? "Request to join"
                        : "Join This Trade Room"}
                </button>
              </div>
            ) : (
              <>
              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                {tradeRoomConversationActive && selectedRoomId ? (
                  <div className="tt-trade-rooms-v2-broadcast-slot">
                  <TradeRoomBroadcastPanel
                    roomId={selectedRoomId}
                    canGoLive={canGoLiveInRoom}
                    accessToken={liveKitAccessToken}
                    viewerUserId={user?.id ?? null}
                    viewerDisplayName={username}
                    viewerAvatarUrl={profile?.avatar_url ?? null}
                    canModerateStream={canModerateRoom}
                    canActOnTarget={canActOnMember}
                  />
                  </div>
                ) : null}
                {mobileWebInRoomConversation && selectedRoomId && !needsJoin ? (
                  <div className="lg:hidden">
                    <MobileWebRoomChannelStrip
                      sections={sections}
                      selectedSectionId={selectedSectionId}
                      onSelect={(sectionId) => {
                        if (selectedRoomId) {
                          void loadRoomSectionViaBootstrap(
                            selectedRoomId,
                            sectionId
                          )
                        }
                      }}
                      isOwner={isOwner}
                      canAddChannel={
                        sections.length < TRADE_ROOM_VALIDATION.maxChannels
                      }
                      onAddChannel={() => setShowCreateSectionModal(true)}
                      generalVoiceSlot={
                        showsGeneralVoice ? (
                          <TradeRoomGeneralVoiceSidebarRow
                            roomId={selectedRoomId}
                            roomName={selectedRoom?.name ?? null}
                            accessToken={liveKitAccessToken}
                            disabled={needsJoin}
                            fetchToken={fetchLiveKitVoiceToken}
                            compactMobileWeb
                          />
                        ) : undefined
                      }
                    />
                  </div>
                ) : null}
                {!mobileWebInRoomConversation && sections.length > 1 ? (
                  <div className="shrink-0 border-b border-white/10 lg:hidden">
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-3 py-2 text-left transition hover:bg-white/5"
                      onClick={() => setMobileSectionsOpen((o) => !o)}
                      aria-expanded={mobileSectionsOpen}
                      aria-controls="trade-room-sections-list"
                    >
                      <svg
                        className={`h-4 w-4 shrink-0 text-gray-300 transition-transform duration-200 ${
                          mobileSectionsOpen ? "rotate-180" : ""
                        }`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden
                      >
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                      <span className="truncate text-sm font-medium text-gray-200">
                        {currentSection?.name || "Channel"}
                      </span>
                    </button>
                    <div
                      id="trade-room-sections-list"
                      className={`grid overflow-hidden transition-[grid-template-rows] duration-200 ease-out ${
                        mobileSectionsOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                      }`}
                    >
                      <div className="min-h-0 overflow-hidden">
                        <div className="max-h-[min(40svh,220px)] overflow-y-auto p-2">
                          {showsGeneralVoice && selectedRoomId ? (
                            <div className="mb-2 px-1">
                              <TradeRoomGeneralVoiceSidebarRow
                                roomId={selectedRoomId}
                                roomName={selectedRoom?.name ?? null}
                                accessToken={liveKitAccessToken}
                                disabled={needsJoin}
                                fetchToken={fetchLiveKitVoiceToken}
                              />
                            </div>
                          ) : null}
                          {sections.map((section) => (
                            <button
                              key={`mobile-section-${section.id}`}
                              type="button"
                              onClick={() => {
                                setMobileSectionsOpen(false)
                                if (selectedRoomId) {
                                  void loadRoomSectionViaBootstrap(
                                    selectedRoomId,
                                    section.id
                                  )
                                }
                              }}
                              className={`mb-1 flex min-h-[40px] w-full items-center rounded-lg border px-3 py-2 text-left text-sm transition ${
                                selectedSectionId === section.id
                                  ? "border-blue-400/30 bg-blue-500/20 font-medium text-blue-300"
                                  : "border-transparent text-gray-300 hover:bg-white/10"
                              }`}
                            >
                              <span className="truncate">{section.name}</span>
                            </button>
                          ))}
                          {isOwner && sections.length < TRADE_ROOM_VALIDATION.maxChannels ? (
                            <button
                              type="button"
                              onClick={() => {
                                setMobileSectionsOpen(false)
                                setShowCreateSectionModal(true)
                              }}
                              className="mt-1 w-full rounded-md px-3 py-2 text-left text-sm text-green-400 hover:bg-white/5"
                            >
                              + Add Channel
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

              <div className="tt-trade-rooms-v2-message-stack min-h-0 min-w-0 flex-1 overflow-hidden">
              <NativeIosPullToRefresh
                scrollRef={messagesScrollRef}
                className="tt-trade-rooms-chat min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-3 max-lg:px-3"
                onRefresh={async () => {
                  if (!user?.id) return
                  await refreshSidebarMemberRooms(user.id)
                  if (selectedRoomId) {
                    await refetchSections()
                  }
                }}
              >
              {loadingOlderMessages ? (
                <p className="pb-2 text-center text-xs text-gray-500">
                  Loading older messages…
                </p>
              ) : null}
              {!selectedRoomId ? (
                <p className="hidden text-sm text-gray-400 lg:block">
                  Pick a room to start chatting.
                </p>
              ) : roomMessagesLoadError ? (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-8 text-center">
                  <p className="text-sm font-medium text-red-200">
                    {roomMessagesLoadError}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setRoomBootstrapRetryNonce((nonce) => nonce + 1)
                    }
                    className="mt-3 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/15"
                  >
                    Try again
                  </button>
                </div>
              ) : loadingMessages ? (
                <div className="tt-trade-rooms-message-list space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <SkeletonMessage key={i} />
                  ))}
                </div>
              ) : (
                <>
                  {messages.length === 0 && pinnedMessages.length === 0 ? (
                    <div className="px-4 py-8 text-center md:rounded-xl md:border md:border-dashed md:border-white/10 md:bg-white/[0.03]">
                      <p className="text-sm font-medium text-gray-300">
                        No messages yet
                      </p>
                      <p className="mt-1 text-sm text-gray-400">
                        Say hello or share a setup to start the conversation.
                      </p>
                    </div>
                  ) : null}
                  {pinnedMessages.length > 0 ? (
                    <div
                      className={`tt-trade-rooms-message-list space-y-3 ${
                        messages.length > 0 ? "mb-3" : ""
                      }`}
                    >
                      {pinnedMessages.map((msg) => {
                        const parentMessage = resolveParentMessage(
                          msg,
                          messagesById
                        )
                        const parentTargetId = String(
                          parentMessage?.id ?? msg.parent_message_id
                        )
                        return (
                          <TradeRoomV2ConversationMessage
                            key={msg.id}
                            roomId={selectedRoomId}
                            msg={msg}
                            viewerUserId={user?.id}
                            needsJoin={needsJoin}
                            isOwner={isOwner}
                            isRoomModerator={isRoomModerator}
                            roomOwnerUserId={selectedRoom?.owner_user_id}
                            showPinnedBadge
                            parentMessage={parentMessage}
                            parentTargetId={parentTargetId}
                            tagIdsForMember={tagIdsForMember}
                            roomMemberTags={roomMemberTags}
                            activeMessageMenuId={activeMessageMenuId}
                            setActiveMessageMenuId={setActiveMessageMenuId}
                            editingMessageId={editingMessageId}
                            editingMessageContent={editingMessageContent}
                            setEditingMessageContent={setEditingMessageContent}
                            onSaveEdit={(id) => void handleSaveEditMessage(id)}
                            onCancelEdit={cancelEditMessage}
                            onViewTrade={viewSharedTrade}
                            onViewStory={viewSharedStory}
                            onNavigate={(href) => router.push(href)}
                            setLightboxImageUrl={setLightboxImageUrl}
                            onRetryFailed={() => void retryFailedRoomMessage(msg)}
                            onTogglePin={(id, pinned) =>
                              void handleTogglePin(id, pinned)
                            }
                            onStartEdit={() => startEditMessage(msg)}
                            onDelete={() => void handleDeleteMessage(msg.id)}
                            deletingMessageId={deletingMessageId}
                            onReply={() => startReplyToMessage(msg)}
                            onToggleReaction={(id, reaction) =>
                              void toggleRoomMessageReaction(id, reaction)
                            }
                            scrollToRoomMessage={scrollToRoomMessage}
                            onReplyUnavailable={() =>
                              showPopup({
                                type: "info",
                                message: "Original message unavailable",
                              })
                            }
                            nativeIos={nativeIos}
                          />
                        )
                      })}
                    </div>
                  ) : null}
                  {messages.length > 0 ? (
                <div className="tt-trade-rooms-message-list space-y-3">
                  {messages.map((msg) => {
                    const parentMessage = resolveParentMessage(msg, messagesById)
                    const parentTargetId = String(
                      parentMessage?.id ?? msg.parent_message_id
                    )
                    return (
                      <TradeRoomV2ConversationMessage
                        key={msg.id}
                        roomId={selectedRoomId}
                        msg={msg}
                        viewerUserId={user?.id}
                        needsJoin={needsJoin}
                        isOwner={isOwner}
                        isRoomModerator={isRoomModerator}
                        roomOwnerUserId={selectedRoom?.owner_user_id}
                        parentMessage={parentMessage}
                        parentTargetId={parentTargetId}
                        tagIdsForMember={tagIdsForMember}
                        roomMemberTags={roomMemberTags}
                        activeMessageMenuId={activeMessageMenuId}
                        setActiveMessageMenuId={setActiveMessageMenuId}
                        editingMessageId={editingMessageId}
                        editingMessageContent={editingMessageContent}
                        setEditingMessageContent={setEditingMessageContent}
                        onSaveEdit={(id) => void handleSaveEditMessage(id)}
                        onCancelEdit={cancelEditMessage}
                        onViewTrade={viewSharedTrade}
                        onViewStory={viewSharedStory}
                        onNavigate={(href) => router.push(href)}
                        setLightboxImageUrl={setLightboxImageUrl}
                        onRetryFailed={() => void retryFailedRoomMessage(msg)}
                        onTogglePin={(id, pinned) =>
                          void handleTogglePin(id, pinned)
                        }
                        onStartEdit={() => startEditMessage(msg)}
                        onDelete={() => void handleDeleteMessage(msg.id)}
                        deletingMessageId={deletingMessageId}
                        onReply={() => startReplyToMessage(msg)}
                        onToggleReaction={(id, reaction) =>
                          void toggleRoomMessageReaction(id, reaction)
                        }
                        scrollToRoomMessage={scrollToRoomMessage}
                        onReplyUnavailable={() =>
                          showPopup({
                            type: "info",
                            message: "Original message unavailable",
                          })
                        }
                        nativeIos={nativeIos}
                      />
                    )
                  })}
                </div>
                  ) : null}
                </>
              )}
              </NativeIosPullToRefresh>

                {selectedRoomId &&
                !needsJoin &&
                !canPostInRoom &&
                !isOwner ? (
                  <div className="p-3 text-sm text-gray-400">
                    {isBetaAnnouncementsLocked
                      ? "Only admins can post in this section."
                      : "Only the room owner can post in this section."}
                  </div>
                ) : (
                  <>
                  {mobileWebInRoomConversation && selectedRoomId && !needsJoin ? (
                    <TradeRoomConversationSessionChrome
                      activeRoomId={selectedRoomId}
                      accessToken={liveKitAccessToken}
                    />
                  ) : null}
                  {composerPreviewUrl ? (
                    <div
                      data-tt-trade-rooms-composer-preview
                      className="shrink-0 border-t border-white/10 px-2 pb-2 pt-2"
                    >
                      <div className="relative w-fit">
                        <img
                          src={composerPreviewUrl}
                          className="h-24 w-24 rounded-lg border border-white/10 object-cover"
                          alt="Selected preview"
                          loading="lazy"
                          decoding="async"
                        />
                        <button
                          type="button"
                          onClick={clearComposerImage}
                          className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white"
                          aria-label="Delete image"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ) : null}
                  <div
                    data-tt-dm-composer
                    className="tt-trade-rooms-v2-composer-anchor max-lg:pb-[max(0.25rem,env(safe-area-inset-bottom))]"
                  >
                  <DmStyleComposer
                    messagesV2Chrome={!nativeIos}
                    keyboardSendStyle="shift-newline"
                    textFieldClassName="tt-messages-v2-composer-field min-h-9 min-w-0 flex-1 resize-none rounded px-3 py-2 text-sm leading-normal disabled:opacity-60 md:rounded-[var(--tt-radius-md)] md:border md:border-[color:var(--tt-border)] md:bg-[color:var(--tt-surface-nested)] md:text-[color:var(--tt-text)] md:placeholder:text-[color:var(--tt-text-muted)]"
                    value={draft}
                    onChange={(v) => {
                      setDraft(v)
                      sendTyping()
                    }}
                    onSend={() => void sendMessage()}
                    onSendVoice={(payload) => void sendVoiceMessage(payload)}
                    voiceDisabled={
                      !canPostInRoom ||
                      !canShareMediaInRoom ||
                      sendingMessage ||
                      liveVoice.isConnected
                    }
                    placeholder={
                      !selectedRoomId
                        ? "Select a room first"
                        : needsJoin
                          ? "Join this room to chat"
                          : "Message room..."
                    }
                    textDisabled={!canPostInRoom}
                    sendDisabled={
                      !canPostInRoom ||
                      sendingMessage ||
                      (!draft.trim() && !selectedComposerImage)
                    }
                    onImageChange={handleComposerImageChange}
                    imageDisabled={!canPostInRoom}
                    fileInputRef={composerImageInputRef}
                    onTradeClick={() => setSelectTrade(true)}
                    tradeDisabled={!canPostInRoom}
                    beforeRow={
                      <>
                        {replyTarget ? (
                          <ReplyComposerStrip
                            authorName={replyTarget.authorName}
                            preview={replyTarget.preview}
                            onCancel={() => setReplyTarget(null)}
                          />
                        ) : null}
                        {typingUsers.length > 0 ? (
                          <p className="text-xs text-gray-400">
                            {typingUsers.join(", ")} typing...
                          </p>
                        ) : null}
                      </>
                    }
                    afterRow={
                      selectedComposerImage ? (
                        <p className="text-xs text-gray-400">
                          {selectedComposerImage.name}
                        </p>
                      ) : null
                    }
                  />
                  </div>
                  </>
                )}
              </div>
              </div>
        </>
      )}
            </div>
            </div>
            </>
            )}
          </section>
      </TradeRoomsV2Workspace>

      <TradeRoomV2ModalShell
        open={showCreateSectionModal}
        onClose={() => setShowCreateSectionModal(false)}
        ariaLabel="Create channel"
        panelClassName="w-[350px]"
      >
        <h2 className="tt-trade-rooms-v2-modal-title mb-3">Create Channel</h2>

        <input
          type="text"
          value={newSectionName}
          onChange={(e) => setNewSectionName(e.target.value)}
          className="tt-trade-rooms-v2-modal-field mb-3"
          placeholder="Channel name"
        />

        <label className="mb-4 flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={newSectionAllowChat}
            onChange={(e) => setNewSectionAllowChat(e.target.checked)}
          />
          Open discussion
        </label>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setShowCreateSectionModal(false)}
            className="text-sm text-[color:var(--tt-text-secondary)]"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => void handleCreateSection()}
            className="tt-v2-btn-primary px-4 py-2 text-sm"
          >
            Create
          </button>
        </div>
      </TradeRoomV2ModalShell>

      <TradeRoomV2ModalShell
        open={editingSection != null}
        closeDisabled={deletingSectionId != null}
        onClose={() => setEditingSection(null)}
        ariaLabel="Channel settings"
      >
        <h2 className="tt-trade-rooms-v2-modal-title mb-3">Channel Settings</h2>

        <div className="border-t border-[color:var(--tt-border)] pt-4">
        <p className="mb-1 text-sm font-medium">Channel Name</p>
        <input
          type="text"
          value={editSectionName}
          onChange={(e) => setEditSectionName(e.target.value)}
          className="tt-trade-rooms-v2-modal-field mb-3"
          placeholder="Channel name"
        />

        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={editAllowChat}
            onChange={(e) => setEditAllowChat(e.target.checked)}
          />
          Members can chat
        </label>
        </div>

        <div className="mt-4 space-y-2 border-t border-[color:var(--tt-border)] pt-4">
          <button
            type="button"
            onClick={() => void handleSaveSectionEdit()}
            className="tt-v2-btn-primary w-full px-4 py-2 text-sm"
          >
            Save Changes
          </button>

          {sections.length > 1 ? (
            <button
              type="button"
              disabled={deletingSectionId != null}
              onClick={() => requestDeleteFromChannelSettings()}
              className="tt-v2-btn-destructive w-full px-4 py-2 text-sm disabled:opacity-50"
            >
              Delete Channel
            </button>
          ) : null}
        </div>
      </TradeRoomV2ModalShell>

      {showInviteModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowInviteModal(false)}
          role="presentation"
        >
          <div
            className="w-[320px] rounded-xl border border-white/10 bg-card/90 backdrop-blur-md p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="mb-3 text-lg font-semibold text-blue-300">Invite Link</h2>

            <input
              readOnly
              value={inviteLink}
              className="mb-3 w-full rounded-lg border border-white/10 bg-white/5 focus:outline-none focus:ring-2 focus:ring-blue-400/40 px-2 py-1 text-xs text-gray-200"
            />

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (!inviteLink) return
                  void navigator.clipboard.writeText(inviteLink)
                }}
                className="rounded-lg bg-blue-500 px-3 py-1 text-xs text-blue-100 hover:bg-blue-600 disabled:hover:bg-blue-500"
              >
                Copy
              </button>

              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="text-xs text-gray-400"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showManageMembers && canModerateRoom && selectedRoomId ? (
        <TradeRoomV2ModalShell
          open
          closeDisabled={memberActionBusy || memberActionConfirm != null}
          onClose={() => {
            setMemberActionConfirm(null)
            setShowManageMembers(false)
          }}
          ariaLabel="Manage members"
          panelClassName="relative"
        >
            <h2 className="tt-trade-rooms-v2-modal-title mb-3 shrink-0">Manage Members</h2>

            <input
              type="text"
              value={memberSearchQuery}
              onChange={(e) => setMemberSearchQuery(e.target.value)}
              className="tt-trade-rooms-v2-modal-field mb-3 shrink-0"
              placeholder="Search members"
            />

            <div className="min-h-0 flex-1 overflow-y-auto">
              {loadingManageMembers ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <SkeletonLeaderboardRow
                      key={i}
                      className="rounded-lg bg-[color:var(--tt-surface-nested)] px-2"
                    />
                  ))}
                </div>
              ) : (
                <>
                  {filteredManageMembers.length === 0 ? (
                    manageMembers.length === 0 ? (
                      <EmptyState
                        title="No Members Yet"
                        className="py-6"
                      />
                    ) : (
                      <EmptyState
                        title="No Members Found"
                        description="Try adjusting your search."
                        className="py-6"
                      />
                    )
                  ) : (
                    <div className="space-y-2">
                      {filteredManageMembers.map((member) => {
                        const isSelf = member.user_id === user?.id
                        const displayName = member.profiles?.name?.trim()
                        const username = member.profiles?.username?.trim()
                        const avatarSrc = member.profiles?.avatar_url
                        const isRemoving = removingMemberId === member.user_id
                        const isBanning = banningMemberId === member.user_id
                        const memberTagIds = tagIdsForMember(member.user_id)
                        const targetIsModerator = memberHasModeratorTag({
                          tagIds: memberTagIds,
                          tags: roomMemberTags,
                        })
                        const showsModerationActions =
                          !isSelf && canActOnMember(member.user_id)
                        const canManageModeratorStatus =
                          canManageRoom &&
                          !isSelf &&
                          member.user_id !== selectedRoom?.owner_user_id
                        const isSettingModerator =
                          settingModeratorUserId === member.user_id
                        const assignableTags = roomMemberTags.filter((tag) =>
                          canAssignRoomMemberTag({
                            tagName: tag.name,
                            canManageRoom,
                            canModerateRoom,
                          })
                        )

                        return (
                          <div
                            key={member.user_id}
                            className="tt-trade-rooms-v2-room-info-member-row rounded-xl border border-[color:var(--tt-border)] p-2"
                          >
                            <div className="flex items-center gap-3">
                              <ProfileAvatarLink
                                userId={member.user_id}
                                username={username}
                                src={avatarSrc}
                                imgClassName="h-9 w-9 shrink-0 rounded-full object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <ProfileUsernameLink
                                  userId={member.user_id}
                                  username={username}
                                  className="block truncate text-sm font-medium"
                                />
                                {displayName ? (
                                  <p className="truncate text-xs text-[color:var(--tt-text-secondary)]">
                                    {displayName}
                                  </p>
                                ) : null}
                                {targetIsModerator ? (
                                  <span className="mt-0.5 inline-flex rounded-full border border-blue-400/40 bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-200">
                                    Moderator
                                  </span>
                                ) : null}
                              </div>
                              {isSelf ? (
                                <span className="shrink-0 text-xs text-gray-400">
                                  You
                                </span>
                              ) : showsModerationActions || canManageModeratorStatus ? (
                                <TradeRoomMemberRowMenu
                                  disabled={memberActionBusy}
                                  ariaLabel={`Member actions for ${username ?? "member"}`}
                                  items={[
                                    ...(canManageModeratorStatus &&
                                    roomModeratorPresetTag
                                      ? [
                                          {
                                            id: "moderator",
                                            label: targetIsModerator
                                              ? "Remove Moderator"
                                              : "Make Moderator",
                                            disabled: isSettingModerator,
                                            onSelect: () =>
                                              setMemberActionConfirm({
                                                kind: targetIsModerator
                                                  ? "demoteModerator"
                                                  : "promoteModerator",
                                                userId: member.user_id,
                                              }),
                                          },
                                        ]
                                      : []),
                                    ...(showsModerationActions
                                      ? [
                                          {
                                            id: "ban",
                                            label: "Ban Member",
                                            variant: "danger" as const,
                                            disabled: isBanning,
                                            onSelect: () =>
                                              setMemberActionConfirm({
                                                kind: "ban",
                                                userId: member.user_id,
                                              }),
                                          },
                                          {
                                            id: "remove",
                                            label: "Remove Member",
                                            variant: "danger" as const,
                                            disabled: isRemoving,
                                            onSelect: () =>
                                              setMemberActionConfirm({
                                                kind: "remove",
                                                userId: member.user_id,
                                              }),
                                          },
                                        ]
                                      : []),
                                  ]}
                                />
                              ) : null}
                            </div>
                            {canModerateRoom && assignableTags.length > 0 ? (
                              <div className="mt-2 flex flex-wrap gap-1.5 pl-12">
                                {assignableTags.map((tag) => {
                                  const active = memberTagIds.includes(tag.id)
                                  return (
                                    <button
                                      key={tag.id}
                                      type="button"
                                      disabled={memberActionBusy || isSelf}
                                      onClick={() =>
                                        void toggleMemberTagAssignment(
                                          member.user_id,
                                          tag
                                        )
                                      }
                                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition ${
                                        active
                                          ? "border-blue-400/50 bg-blue-500/20 text-blue-200"
                                          : "border-white/10 bg-white/5 text-gray-400 hover:bg-white/10"
                                      } disabled:opacity-50`}
                                    >
                                      {tag.name}
                                    </button>
                                  )
                                })}
                              </div>
                            ) : null}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  <div className="mt-4 border-t border-white/10 pt-4">
                    <p className="mb-2 text-sm font-medium text-gray-300">
                      Banned Users
                    </p>
                    {filteredBannedUsers.length === 0 ? (
                      <p className="py-2 text-sm text-gray-400">
                        {bannedUsers.length === 0
                          ? "No banned users."
                          : "No banned users match your search."}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {filteredBannedUsers.map((ban) => {
                          const displayName = ban.profiles?.name?.trim()
                          const username = ban.profiles?.username?.trim()
                          const avatarSrc = ban.profiles?.avatar_url
                          const isUnbanning = unbanningBanId === ban.id
                          const canUnban = canActOnMember(ban.user_id)

                          return (
                            <div
                              key={ban.id}
                              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2"
                            >
                              <ProfileAvatarLink
                                userId={ban.user_id}
                                username={username}
                                src={avatarSrc}
                                imgClassName="h-9 w-9 shrink-0 rounded-full object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <ProfileUsernameLink
                                  userId={ban.user_id}
                                  username={username}
                                  className="block truncate text-sm font-medium text-white"
                                />
                                {displayName ? (
                                  <p className="truncate text-xs text-gray-400">
                                    {displayName}
                                  </p>
                                ) : null}
                              </div>
                              {canUnban ? (
                                <button
                                  type="button"
                                  disabled={memberActionBusy}
                                  onClick={() =>
                                    setMemberActionConfirm({
                                      kind: "unban",
                                      banId: ban.id,
                                    })
                                  }
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-500/10 px-2 py-1 text-xs text-blue-400 hover:bg-blue-500/20 disabled:opacity-50"
                                >
                                  {isUnbanning ? (
                                    <>
                                      <ActionSpinner className="border-green-400" />
                                      Unbanning...
                                    </>
                                  ) : (
                                    "Unban"
                                  )}
                                </button>
                              ) : null}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="mt-4 flex shrink-0 justify-end">
              <button
                type="button"
                disabled={memberActionBusy || memberActionConfirm != null}
                onClick={() => {
                  setMemberActionConfirm(null)
                  setShowManageMembers(false)
                }}
                className="text-sm text-[color:var(--tt-text-secondary)] disabled:opacity-50"
              >
                Close
              </button>
            </div>

            {memberActionConfirm ? (
              <div
                className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-black/60 p-4 backdrop-blur-sm"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-full max-w-[320px] rounded-xl border border-white/10 bg-card/90 backdrop-blur-md p-5 shadow-xl">
                  <p className="mb-4 text-sm text-gray-200">
                    {memberActionConfirmCopy(memberActionConfirm)}
                  </p>
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      disabled={memberActionBusy}
                      onClick={() => setMemberActionConfirm(null)}
                      className="text-sm text-gray-400 hover:text-white disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={memberActionBusy}
                      onClick={() => void handleMemberActionConfirm()}
                      className={
                        memberActionConfirm.kind === "unban" ||
                        memberActionConfirm.kind === "promoteModerator"
                          ? "inline-flex items-center gap-1.5 rounded-lg border border-blue-400/30 bg-blue-500/20 px-3 py-1.5 text-sm text-blue-100 hover:bg-blue-500/30 disabled:opacity-50"
                          : memberActionConfirm.kind === "demoteModerator"
                            ? "inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-sm text-gray-100 hover:bg-white/15 disabled:opacity-50"
                          : memberActionConfirm.kind === "ban"
                            ? "inline-flex items-center gap-1.5 rounded bg-orange-500/20 px-3 py-1.5 text-sm text-orange-100 hover:bg-orange-500/30 disabled:opacity-50"
                            : "inline-flex items-center gap-1.5 rounded bg-red-500/20 px-3 py-1.5 text-sm text-red-100 hover:bg-red-500/30 disabled:opacity-50"
                      }
                    >
                      {memberActionBusy ? (
                        <>
                          <ActionSpinner />
                          Confirming...
                        </>
                      ) : memberActionConfirm.kind === "unban" ? (
                        "Unban"
                      ) : memberActionConfirm.kind === "ban" ? (
                        "Ban"
                      ) : memberActionConfirm.kind === "promoteModerator" ? (
                        "Make Moderator"
                      ) : memberActionConfirm.kind === "demoteModerator" ? (
                        "Remove Moderator"
                      ) : (
                        "Remove"
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
        </TradeRoomV2ModalShell>
      ) : null}

      {showRoomSettings && isOwner && selectedRoomId ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => {
            if (deletingSectionId || deleteSectionConfirm) return
            setShowRoomSettings(false)
          }}
          role="presentation"
        >
          <div
            className="relative w-full max-w-[400px] rounded-xl border border-white/10 bg-card/90 backdrop-blur-md p-6 text-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <ModalCloseButton
              onClick={() => {
                if (deletingSectionId || deleteSectionConfirm) return
                setShowRoomSettings(false)
              }}
              disabled={deletingSectionId != null || deleteSectionConfirm != null}
              className="absolute right-4 top-4 z-10"
            />
            <h2 className="mb-3 pr-12 text-lg font-semibold text-blue-300">Room Settings</h2>

            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="mb-3 w-full rounded-lg border border-white/10 bg-white/5 focus:outline-none focus:ring-2 focus:ring-blue-400/40 px-3 py-2 text-sm text-white placeholder:text-gray-400"
              placeholder="Room name"
            />

            <div className="mb-3">
              <p className="mb-1 text-sm font-medium text-gray-300">
                Trade Room Picture
              </p>
              <label className="inline-flex cursor-pointer items-center rounded-md border border-white/10 bg-white/10 px-3 py-2 text-sm font-medium text-gray-200 transition hover:bg-white/15">
                Choose New Picture
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ""
                    roomImageCrop.handleFileSelected(file)
                  }}
                />
              </label>
            </div>

            <label className="mt-3 flex items-center gap-2 text-sm text-gray-300">
              <input
                type="checkbox"
                checked={showOnProfile}
                onChange={(e) => setShowOnProfile(e.target.checked)}
              />
              Show on my profile
            </label>

            <button
              type="button"
              onClick={() => {
                setMemberSearchQuery("")
                setShowManageMembers(true)
              }}
              className="mt-3 w-full rounded-lg border border-white/10 bg-white/5 py-2 text-sm text-gray-200 hover:bg-white/10"
            >
              Manage Members
            </button>

            <div className="mt-4 border-t border-white/10 pt-4">
              <p className="mb-2 text-sm font-medium text-gray-300">Pages</p>
              <div className="mt-4 space-y-2">
                {sections.map((section) => (
                  <div
                    key={section.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-2"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm text-white">
                      {section.name}
                    </span>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={deletingSectionId != null}
                        onClick={() => openChannelSettings(section)}
                        className="rounded px-2 py-1 text-xs text-gray-300 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={deletingSectionId != null}
                        onClick={() => void promptDeleteSection(section.id)}
                        className="rounded px-2 py-1 text-red-400 transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
                        aria-label={`Delete ${section.name}`}
                      >
                        {deletingSectionId === section.id ? "…" : "🗑"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleAddSection()}
                className="mt-3 w-full rounded-lg bg-blue-500 py-2 text-sm text-white hover:bg-blue-600"
              >
                + Add Channel
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRenameRoom({ closeSettings: true })}
                className="rounded-lg bg-blue-500 px-4 py-2 text-sm text-white hover:bg-blue-600 disabled:hover:bg-blue-500"
              >
                Save Changes
              </button>

              <button
                type="button"
                disabled={deletingSectionId != null || deleteSectionConfirm != null}
                onClick={() => setShowRoomSettings(false)}
                className="text-sm text-gray-400 hover:text-white disabled:opacity-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {deleteSectionConfirm ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => {
            if (deletingSectionId) return
            setDeleteSectionConfirm(null)
          }}
          role="presentation"
        >
          <div
            className="w-full max-w-[320px] rounded-xl border border-white/10 bg-card/90 backdrop-blur-md p-5 text-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-4 text-sm text-gray-200">
              This channel contains {deleteSectionConfirm.messageCount} message
              {deleteSectionConfirm.messageCount === 1 ? "" : "s"}.
              <br />
              <br />
              Deleting this channel will permanently remove all messages inside
              it.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={deletingSectionId != null}
                onClick={() => setDeleteSectionConfirm(null)}
                className="text-sm text-gray-400 hover:text-white disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingSectionId != null}
                onClick={() => void handleDeleteSectionConfirm()}
                className="inline-flex items-center gap-1.5 rounded bg-red-500/20 px-3 py-1.5 text-sm text-red-100 hover:bg-red-500/30 disabled:opacity-50"
              >
                {deletingSectionId ? (
                  <>
                    <ActionSpinner />
                    Deleting...
                  </>
                ) : (
                  "Delete Channel"
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <DmSendTradePickerModal
        open={selectTrade}
        onClose={() => setSelectTrade(false)}
        trades={tradesPickerRows}
        loading={tradesPickerLoading}
        error={tradesPickerError}
        onSelectTrade={(trade) => {
          setSelectTrade(false)
          void sendTradeMessage(trade)
        }}
      />
      {user?.id ? (
        <TradeRoomCreateWizard
          open={showCreateWizard}
          userId={user.id}
          username={profile?.username}
          ownedRoomSlug={
            rooms.find((r) => r.owner_user_id === user.id)?.slug ?? null
          }
          onClose={() => setShowCreateWizard(false)}
          onCreated={handleTradeRoomCreated}
        />
      ) : null}

      {showManageRoom && manageRoomDetail && user?.id ? (
        <ManageTradeRoomModal
          open={showManageRoom}
          room={manageRoomDetail}
          viewerId={user.id}
          isPlatformAdmin={isAdmin}
          isMember={rooms.some((r) => r.id === manageRoomDetail.id)}
          sections={sections.map((s) => ({ id: s.id, name: s.name }))}
          onClose={() => setShowManageRoom(false)}
          onRoomUpdated={(updated) => {
            setManageRoomDetail(updated)
            setRooms((prev) => {
              const next = prev.map((r) =>
                r.id === updated.id ? { ...r, ...updated } : r
              )
              if (user?.id) {
                writeRoomSession(user.id, { rooms: next })
              }
              return next
            })
            setRoomName(updated.name ?? "")
            setShowOnProfile(updated.show_on_profile !== false)
          }}
          onOpenManageMembers={() => {
            setMemberSearchQuery("")
            setShowManageMembers(true)
          }}
          onOpenChannelSettings={(section) => {
            const full = sections.find((s) => s.id === section.id)
            if (full) openChannelSettings(full)
            setShowManageRoom(false)
          }}
          onAddChannel={() => {
            void handleAddSection()
          }}
          onDeleted={() => {
            setShowManageRoom(false)
            setManageRoomDetail(null)
            setSelectedRoomId(null)
            router.push("/community")
          }}
          onLeaveRoom={() => void handleLeaveRoom()}
        />
      ) : null}

      <ImageCropModal
        open={roomImageCrop.cropSourceFile != null}
        file={roomImageCrop.cropSourceFile}
        preset="room"
        onCancel={roomImageCrop.handleCropCancel}
        onSave={roomImageCrop.handleCropSave}
      />
      <ImageLightbox
        open={lightboxImageUrl != null}
        imageUrl={lightboxImageUrl}
        onClose={() => setLightboxImageUrl(null)}
      />
      {phoneWeb && mobileRoomActionMessage ? (
        (() => {
          const mobileSheetActions = listRoomMessageMenuActions(
            mobileRoomActionMessage,
            {
              viewerUserId: user?.id,
              isRoomOwner: isOwner,
              isRoomModerator,
              roomOwnerUserId: selectedRoom?.owner_user_id,
              senderTagIds: tagIdsForMember(mobileRoomActionMessage.user_id),
              roomMemberTags,
            }
          )
          const ownMobile =
            Boolean(user?.id) &&
            mobileRoomActionMessage.user_id === user.id
          return (
        <MobileWebRoomMessageActionSheet
          open={activeMessageMenuId === mobileRoomActionMessage.id}
          onClose={() => setActiveMessageMenuId(null)}
          canReact={
            Boolean(user?.id) &&
            !needsJoin &&
            mobileRoomActionMessage.send_status !== "sending" &&
            mobileRoomActionMessage.send_status !== "failed"
          }
          canReply={!needsJoin && Boolean(user?.id)}
          showEdit={mobileSheetActions.includes("edit")}
          showPin={mobileSheetActions.includes("pin")}
          showUnpin={mobileSheetActions.includes("unpin")}
          showDelete={mobileSheetActions.includes("delete-everyone")}
          deleteLabel={ownMobile ? "Delete Message" : "Delete for Everyone"}
          deleteNeedsConfirm={roomMessageDeleteNeedsConfirm(
            user?.id,
            mobileRoomActionMessage
          )}
          onReply={() => startReplyToMessage(mobileRoomActionMessage)}
          onEdit={() => startEditMessage(mobileRoomActionMessage)}
          onPin={() =>
            void handleTogglePin(
              mobileRoomActionMessage.id,
              mobileRoomActionMessage.pinned
            )
          }
          onUnpin={() =>
            void handleTogglePin(
              mobileRoomActionMessage.id,
              mobileRoomActionMessage.pinned
            )
          }
          onDelete={() => void handleDeleteMessage(mobileRoomActionMessage.id)}
          deleting={deletingMessageId === mobileRoomActionMessage.id}
          onSelectReaction={(emoji) =>
            void toggleRoomMessageReaction(mobileRoomActionMessage.id, emoji)
          }
        />
          )
        })()
      ) : null}
      <TradeRoomBroadcastViewerRemovalOverlay />
    </>
  )
}

export default function CommunityPage() {
  useEffect(() => {
    const prevRestoration =
      typeof history !== "undefined" ? history.scrollRestoration : undefined
    if (typeof history !== "undefined") {
      history.scrollRestoration = "manual"
    }

    const scrollPageTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" })
      document.documentElement.scrollTop = 0
      document.documentElement.scrollLeft = 0
      document.body.scrollTop = 0
      document.body.scrollLeft = 0
    }

    scrollPageTop()
    const raf = requestAnimationFrame(() => {
      scrollPageTop()
    })
    const t = window.setTimeout(scrollPageTop, 100)

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(t)
      if (typeof history !== "undefined" && prevRestoration != null) {
        history.scrollRestoration = prevRestoration
      }
    }
  }, [])

  return (
    <Suspense
      fallback={
        <TradeRoomsV2LoadingShell className="tt-community py-2 max-lg:py-0" />
      }
    >
      <CommunityContent />
    </Suspense>
  )
}
