"use client"

import "../../profileDesktopDensity.css"
import "@/app/components/profile/profileV2Canvas.css"
import "@/app/components/profile/profileV2Galleries.css"
import "@/app/components/profile/profileV2StatsCalendar.css"
import "@/app/components/profile/profileV2Achievements.css"
import "@/app/components/profile/profileV2Interactions.css"
import { sharePublicProfile } from "@/lib/profileShare"
import { SkeletonProfilePage } from "../../components/ui/skeletons"
import FeedProfilePostDetailModal from "../../components/feed/FeedProfilePostDetailModal"
import type { ChangeEvent } from "react"
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import dynamic from "next/dynamic"
import type ProfileAchievementsTabComponent from "../../components/profile/ProfileAchievementsTab"
import type ProfileReelsTabComponent from "../../components/profile/ProfileReelsTab"
import { supabase } from "../../../lib/supabaseClient"
import {
  buildRealtimeInFilterChunks,
  stableIdKey,
} from "@/lib/realtimeFilters"
import { devLog, devWarn } from "@/lib/devLog"
import { invalidateUserStreaksCache } from "@/lib/userStreaksCache"
import { CONTENT_IMAGE_V2_PRESET } from "@/lib/contentImageV2"
import { IMMUTABLE_MEDIA_CACHE_CONTROL } from "@/lib/storageCacheControl"
import { optimizedStorageObjectPath } from "@/lib/storageOptimizedMedia"
import { uploadToSupabaseStorageWithProgress } from "@/lib/supabaseStorageUploadWithProgress"
import {
  createMonotonicReporter,
  mapUploadBytesToPercent,
} from "@/lib/uploadProgress/reportProgress"
import { useUploadProgress } from "@/lib/uploadProgress/UploadProgressProvider"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import ImageLightbox from "../../components/ui/ImageLightbox"
import { EMPTY_LIKE_META } from "../../components/feed/FeedPostCard"
import {
  FEED_COMMENT_INSERT_SELECT,
  FEED_POSTS_SELECT,
  postTradeOwnerUserId,
  queryFeedComments,
  reelDetailFeedItem,
} from "../../components/feed/feedPostHelpers"
import FeedRoomShareCard from "../../components/feed/FeedRoomShareCard"
import {
  buildRoomSharePostInsert,
  pendingRoomShareFromRoom,
  type PendingRoomShareDraft,
} from "@/lib/roomSharePost"
import {
  deleteFeedComment,
  deleteProfilePostComment,
  deleteAchievementPostComment,
  deleteReelComment,
  deleteTradeComment,
  filterCommentsAfterDelete,
} from "@/lib/deleteComment"
import {
  applyPinnedCommentState,
  canPinComment,
  pinCommentByKind,
  resolveCommentPinTarget,
} from "@/lib/pinComment"
import { ensureCommentNotificationsForInsert } from "@/lib/commentNotifications"
import { toggleContentLike } from "@/lib/toggleContentLike"
import {
  ensureLikeNotification,
  refreshLikeNotificationUi,
} from "@/lib/likeNotifications"
import {
  PROFILE_POST_COMMENT_INSERT_SELECT,
  insertProfilePostCommentNotifications,
  profilePostOwnerUserId,
  queryProfilePostComments,
  withInsertedProfilePostParentCommentId,
} from "@/lib/profilePostEngagement"
import {
  ACHIEVEMENT_POST_COMMENT_INSERT_SELECT,
  achievementPostOwnerUserId,
  fetchAchievementPostIdsByAchievementIds,
  fetchAchievementPostById,
  insertAchievementPostCommentNotifications,
  loadAchievementPostEngagementMaps,
  withInsertedAchievementPostParentCommentId,
} from "@/lib/achievementPostEngagement"
import { handleSupabaseError } from "@/lib/handleSupabaseError"
import { supabaseMutationFeedback } from "@/lib/supabaseMutationFeedback"
import {
  feedbackPresets,
  feedbackToast,
  persistentError,
} from "@/lib/feedbackPresets"
import {
  type Achievement,
  fetchVisibleProfileAchievements,
} from "../../../lib/achievements"
import {
  ensureOwnAchievementsLoaded,
  getOwnAchievementsSnapshot,
} from "@/lib/userAchievementsCache"
import { loadFollowUiSnapshot } from "@/lib/followActions"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { isGuestExploreActive } from "@/lib/guestExplore"
import { isShowcaseUserId } from "@/lib/guestShowcaseAccount"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import {
  getDemoProfileMetadata,
  getDemoProfileReels,
  getDemoReelsByTradeIds,
  getDemoProfileTrades,
  getDemoProfileWallPosts,
  isDemoProfileId,
  resolveDemoProfileBySegment,
} from "@/lib/demo/demoProfile"
import FollowListModal from "@/app/components/FollowListModal"
import { invalidateFollowListCache } from "@/lib/followListPage"
import { logSupabaseError } from "@/lib/logSupabaseError"
import { ensureDmConversation } from "@/lib/dmConversation"
import { dmThreadPath } from "@/lib/messageRoutes"
import { productAnalyticsProfileViewed } from "@/lib/productAnalytics/tracker"
import {
  ConfirmModal,
  FeedbackModal,
  useAppFeedback,
  useDeleteReelConfirmation,
  usePromptConfirm,
} from "@/app/components/ui"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import { PlatformProfileHeader } from "../../components/platform"
import {
  DesktopWebViewport,
  MobileWebViewport,
} from "../../components/mobile/MobileWebViewport"
import MobileWebNetworkNotice from "../../components/mobile/MobileWebNetworkNotice"
import MobileWebProfileHeader from "../../components/mobile/profile/MobileWebProfileHeader"
import { MOBILE_WEB_PROFILE_LOAD_FAILED } from "@/lib/mobileWebNetworkRecovery"
import MobileWebProfileSectionPicker from "../../components/mobile/profile/MobileWebProfileSectionPicker"
import ProfileOverviewStats from "../../components/profile/ProfileOverviewStats"
import ProfileTabs, {
  type ProfileTab,
} from "../../components/profile/ProfileTabs"
import {
  ProfileV2Canvas,
  ProfileV2Outer,
  ProfileV2TabPane,
  ProfileV2Workspace,
} from "../../components/profile/ProfileV2Layout"
import ProfileTradesTab from "../../components/profile/ProfileTradesTab"
import { useMobileTradeDetailSwipe } from "../../components/profile/useMobileTradeDetailSwipe"
import { useProfileTabSwipe } from "../../components/profile/useProfileTabSwipe"
import {
  PROFILE_TRADES_PAGE_SIZE_DESKTOP,
  PROFILE_TRADES_PAGE_SIZE_MOBILE,
  resolveProfileTradesPageSize,
} from "../../components/profile/profileTradesPagination"
import {
  canStartProfileWallPostsLoad,
  PROFILE_WALL_POST_SELECT,
  fetchProfileWallPostById,
  fetchProfileWallPostsPage,
  PROFILE_WALL_POSTS_PAGE_SIZE,
  sliceProfileWallPostsPage,
  type ProfileWallPostPageRow,
  isCurrentProfileWallPostsRequest,
  mergeProfileWallPosts,
  patchProfileWallPost,
  removeProfileWallPost,
  sortProfileWallPosts,
  upsertProfileWallPost,
  type ProfileWallPostsCursor,
} from "@/lib/profileWallPosts"
import { PROFILE_TAB_GALLERY_PAGE_SIZE } from "@/lib/profileTabPagination"
import TradeCard from "../../components/profile/ProfileTradeCard"
import ProfileV2TradeGalleryCard from "../../components/profile/ProfileV2TradeGalleryCard"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import PostCard from "../../components/profile/ProfilePostCard"
import ProfileReelCard from "../../components/profile/ProfileReelCard"
import QuickTradeModal from "../../components/QuickTradeModal"
import CreatePostComposer from "../../components/create/CreatePostComposer"
import ReelComposerModal from "../../components/profile/ReelComposerModal"
import { type ReelRow, deleteReel, fetchReelsByTradeIds, fetchUserProfileReels, replaceTradeReelVideo, isTradeAttachedReel } from "@/lib/reels"
import {
  patchFeedReelInSessionsForUser,
  removeFeedReelFromSessionsForUser,
} from "@/lib/feedSessionCache"
import {
  TRADE_DELETED_EVENT,
  TRADE_VISIBILITY_EVENT,
  type TradeDeletedDetail,
  type TradeVisibilityDetail,
  patchFeedItemUnlinkedFromTrade,
  patchReelRowUnlinkedFromTrade,
  patchFeedItemTradeVisibility,
  patchReelRowTradeVisibility,
} from "@/lib/tradeDeleteSync"
import {
  REEL_COMMENT_INSERT_SELECT,
  insertReelCommentNotifications,
  loadReelEngagementMaps,
  reelLikeMetaFromTradeSocialCache,
  fetchReelLikeMetaByIds,
  toggleReelLike,
  withInsertedReelParentCommentId,
} from "@/lib/reelEngagement"
import StoryComposeModal from "../../components/feed/StoryComposeModal"
import { useImageCropUpload } from "@/lib/useImageCropUpload"
import {
  deleteStoryById,
  getActiveStoriesForUser,
  markStoryViewedInStoriesByUser,
  preferredStoryEntryIndex,
  recordStoryView,
  removeStoryFromStoriesByUser,
} from "@/lib/activeStories"
import { STORY_SLIDE_MS } from "@/lib/storyViewerPresentation"
import { useActiveStories } from "@/lib/useActiveStories"
import { readStoriesSession, writeStoriesSession } from "@/lib/storiesSessionCache"
import {
  createStoryPreviewUrl,
  revokeStoryPreviewUrl,
  validateStorySourceFile,
} from "@/lib/storyComposeHelpers"
import { isProfileUuidSegment, profilePath } from "@/lib/profileRoutes"
import {
  aliasProfileSession,
  patchProfileSession,
  readProfileSession,
  writeProfileSession,
} from "@/lib/profileSessionCache"
import { normalizeProfileUsername } from "@/lib/profileUsername"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { useProGate } from "@/lib/useProGate"
import { mutationProGateFeedback } from "@/lib/mutationProGateFeedback"
import { notifyGettingStartedChecklistMaybeCompleted } from "@/lib/gettingStartedProgressSync"
import {
  PUBLIC_TRADE_SELECT,
  sanitizeTradeForViewer,
  sanitizeTradesForViewer,
  tradeListRelationForProfileViewer,
  tradeListSelectForProfileViewer,
} from "@/lib/publicAccountPrivacy"
import {
  asJsonObject,
  mapProjectedRows,
} from "@/lib/supabaseProjectedQuery"
import type { TableInsert } from "@/lib/supabaseTypes"
import {
  mapProfileStatisticsMode,
  overviewStatsFromBootstrapPublicStats,
  profileTradeMatchesStatisticsMode,
  shouldFetchProfileSummaryTrades,
  type ProfileBootstrapPublicStatsV1,
  type ProfileStatisticsModeView,
} from "@/lib/profilePublicStatistics"
import {
  fetchProfilePinnedContentRows,
  isAchievementShowcasePinned,
  isProfilePinLimitError,
  pinProfileContent,
  profilePinnedSetsFromRows,
  sortProfileAchievementsForGallery,
  sortProfileTradesPinnedFirst,
  unpinProfileContent,
} from "@/lib/profilePinnedContent"
import {
  fetchProfilePayoutTotal,
  fetchProfilePostsCount,
  profilePostsCountFromSectionCounts,
} from "@/lib/profileOverviewExtras.ts"
import { canViewPrivateProfileContent } from "@/lib/profileVisibility.ts"
import {
  copyTradeBatchKey,
  indexCopyTradeBatchMembers,
  type CopyTradeWireRow,
} from "@/lib/copyTradePresentation.ts"
import { useProfileStatistics } from "./useProfileStatistics"
import NativeIosPullToRefresh from "@/app/components/NativeIosPullToRefresh"
import { isBackendV2Enabled } from "@/lib/backendV2/flags.ts"
import {
  loadProfileTabPage,
  profileTabRpcEligible,
} from "@/lib/profileBootstrap/profileTabRepository.ts"
import {
  loadProfileBootstrapWithResilience,
  type ProfileBootstrapLoadResult,
} from "@/lib/profileBootstrap/profileBootstrapRepository.ts"
import {
  invalidateProfileBootstrapCache,
  profileBootstrapViewerKey,
  readProfileBootstrapCache,
  shouldRevalidateProfileBootstrapCache,
} from "@/lib/profileBootstrap/profileBootstrapCache.ts"
import {
  previewProfileRowFromHeaderPreview,
  profileSessionPayloadFromBootstrap,
} from "@/lib/profileBootstrap/profileBootstrapPagePatch.ts"
import { readProfileHeaderPreview } from "@/lib/profilePreviewCache.ts"
import { batchLoadProfileTradeEngagement } from "@/lib/profileTradeEngagementBatch.ts"
import {
  PROFILE_ROOM_SELECT,
  profileRoomKeyFromRow,
  resolveProfileHasActiveStory,
  resolveProfileHasRoom,
  type ProfileBootstrapSectionCounts,
  type ProfileRoomRow,
} from "@/lib/profileDeferredLoads"
import {
  readDashboardPublicTradeCompleteness,
  resolveOwnProfileHeaderFromSession,
  resolveOwnPublicTradesFromCache,
  resolveOwnSummaryTradesFromCache,
} from "@/lib/profileOwnPath.ts"
import { publishStory } from "@/lib/publishStory"
import type { ProfileStatisticsMode } from "../../components/profile/ProfileStatisticsTab"

const InputTradeForm = dynamic(() => import("../../components/InputTradeForm"), {
  ssr: false,
})

const ProfileTabFallback = () => (
  <div className="h-40 animate-pulse rounded-xl border border-white/10 bg-white/5" />
)

const ProfileAchievementsTab = dynamic(
  () => import("../../components/profile/ProfileAchievementsTab"),
  { loading: ProfileTabFallback }
) as typeof ProfileAchievementsTabComponent
const ProfileCalendarTab = dynamic(
  () => import("../../components/profile/ProfileCalendarTab"),
  { loading: ProfileTabFallback }
)
const ProfileStatisticsTab = dynamic(
  () => import("../../components/profile/ProfileStatisticsTab"),
  { loading: ProfileTabFallback }
)
const ProfilePostsTab = dynamic(
  () => import("../../components/profile/ProfilePostsTab"),
  { loading: ProfileTabFallback }
)
const ProfileReelsTab = dynamic(
  () => import("../../components/profile/ProfileReelsTab"),
  { loading: ProfileTabFallback }
) as typeof ProfileReelsTabComponent
const LazyFeedStoryViewer = dynamic(
  () => import("../../components/feed/FeedStoryViewer"),
  { ssr: false }
)
const LazyFeedReelDetailModal = dynamic(
  () => import("../../components/feed/FeedReelDetailModal"),
  { ssr: false }
)
const LazyFeedPostDetailModal = dynamic(
  () => import("../../components/feed/FeedPostDetailModal"),
  { ssr: false }
)
const LazyAchievementDetailModal = dynamic(
  () => import("../../components/AchievementDetailModal"),
  { ssr: false }
)
const LazyProfileTradeDetailModal = dynamic(
  () => import("../../components/profile/ProfileTradeDetailModal"),
  { ssr: false }
)
const LazyProfileWallPostDetailModal = dynamic(
  () => import("../../components/profile/ProfileWallPostDetailModal"),
  { ssr: false }
)
const LazyShareToConversationsModal = dynamic(
  () => import("../../components/ShareToConversationsModal"),
  { ssr: false }
)

/** Public profile columns only — never fetch billing, referral, or moderation fields here. */
const PUBLIC_PROFILE_SELECT =
  "id, username, name, bio, avatar_url, trading_style, trader_type, primary_market, started_trading, is_private, created_at" as const

const PROFILE_SUMMARY_TRADE_SELECT =
  "id, created_at, pnl, rr, mode, account_type" as const

function scrollToProfileTarget(elementId: string) {
  requestAnimationFrame(() => {
    document.getElementById(elementId)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    })
  })
}

/** Append rows without duplicate ids (pagination races, deep links). */
/** True when URL deep links / tab param expect the Trades list to load (not Posts/Reels). */
function profileUrlPrefersTradesList(searchParams: URLSearchParams): boolean {
  if (searchParams.get("post")?.trim()) return false
  if (searchParams.get("reel")?.trim()) return false
  if (searchParams.get("achievement")?.trim()) return false
  const tab = searchParams.get("tab")?.trim()
  if (tab === "posts" || tab === "reels" || tab === "achievements") return false
  return true
}

function mergeUniqueById<T extends { id: string | number }>(
  existing: T[],
  incoming: T[]
): T[] {
  if (!incoming.length) return existing
  const seen = new Set(existing.map((row) => String(row.id)))
  const merged = [...existing]
  for (const row of incoming) {
    const id = String(row.id)
    if (seen.has(id)) continue
    seen.add(id)
    merged.push(row)
  }
  return merged
}

function ProfilePageContent() {
  const { toast, showBlockingFeedback, feedbackModalProps } = useAppFeedback()
  const { ask: askConfirm, confirmModalProps: deletePostConfirmProps } =
    usePromptConfirm()
  const PAGE_SIZE = PROFILE_TRADES_PAGE_SIZE_DESKTOP

  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const rawId = params.id
  const profileId =
    typeof rawId === "string"
      ? rawId.trim() || undefined
      : Array.isArray(rawId)
        ? rawId[0]?.trim() || undefined
        : undefined

  const [profile, setProfile] = useState<any>(null)
  const [allTrades, setAllTrades] = useState<any[]>([])
  const [, setVisibleTradeCount] = useState(PAGE_SIZE)
  const [tradeHasMore, setTradeHasMore] = useState(false)
  const [tradesReady, setTradesReady] = useState(false)
  const [summaryTrades, setSummaryTrades] = useState<any[]>([])
  const [summaryReady, setSummaryReady] = useState(false)
  const [bootstrapPublicStats, setBootstrapPublicStats] =
    useState<ProfileBootstrapPublicStatsV1 | null>(null)
  const [bootstrapSectionCounts, setBootstrapSectionCounts] =
    useState<ProfileBootstrapSectionCounts | null>(null)
  const [analyticsTradeRows, setAnalyticsTradeRows] = useState<any[]>([])
  const [analyticsTradesReady, setAnalyticsTradesReady] = useState(false)
  const [analyticsTradesLoading, setAnalyticsTradesLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [bootstrapRefreshing, setBootstrapRefreshing] = useState(false)
  const [bootstrapTransientError, setBootstrapTransientError] = useState(false)
  const [headerPreviewOnly, setHeaderPreviewOnly] = useState(false)
  const profileFetchAbortRef = useRef<AbortController | null>(null)
  const [metaLoading, setMetaLoading] = useState(false)
  const [tradesLoading, setTradesLoading] = useState(false)
  /** Set when profile row fails to load (wrong env, RLS, missing row, or network). */
  const [lastProfileFetchError, setLastProfileFetchError] = useState<string | null>(
    null
  )
  const [followersCount, setFollowersCount] = useState(0)
  const [followingCount, setFollowingCount] = useState(0)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const profileViewTrackedRef = useRef<string | null>(null)
  const { profile: viewerContextProfile, user: viewerUser } = useUserProfile()
  const { fromError } = useProGate(viewerContextProfile)
  const viewerShareProfile =
    viewerContextProfile?.referral_code != null
      ? { referral_code: viewerContextProfile.referral_code }
      : null
  const [isFollowing, setIsFollowing] = useState(false)
  const [isRequested, setIsRequested] = useState(false)
  const [followsYou, setFollowsYou] = useState(false)

  const canViewTrades = useMemo(
    () =>
      canViewPrivateProfileContent(profile, currentUserId, isFollowing),
    [profile, currentUserId, isFollowing]
  )

  const canViewProfilePosts = canViewTrades

  const [fetchedOverviewPayoutTotal, setFetchedOverviewPayoutTotal] = useState<
    number | null | undefined
  >(undefined)
  const [profilePostsCount, setProfilePostsCount] = useState<
    number | null | undefined
  >(undefined)

  const applyBootstrapLoadResult = useCallback(
    (boot: ProfileBootstrapLoadResult, segment: string) => {
      if (!boot.profile) return
      setProfile(boot.profile)
      setFollowersCount(boot.followersCount)
      setFollowingCount(boot.followingCount)
      setIsFollowing(boot.isFollowing)
      setIsRequested(boot.isRequested)
      setFollowsYou(boot.followsYou)
      setAllTrades(boot.trades)
      setVisibleTradeCount(boot.trades.length)
      setTradeHasMore(boot.tradeHasMore)
      tradeListCursorRef.current = boot.tradeNextCursor
      setTradesReady(boot.canViewTrades)
      setTradesLoading(false)
      if (boot.publicStats) {
        setBootstrapPublicStats(boot.publicStats)
        setSummaryReady(true)
      }
      if (boot.sectionCounts) {
        setBootstrapSectionCounts(boot.sectionCounts)
      }
      setHeaderPreviewOnly(false)
      setBootstrapTransientError(false)
      writeProfileSession(
        segment,
        profileSessionPayloadFromBootstrap(boot, PAGE_SIZE)
      )
    },
    [PAGE_SIZE]
  )
  const [messageBusy, setMessageBusy] = useState(false)
  const [room, setRoom] = useState<any | null>(null)
  const [roomReady, setRoomReady] = useState(false)
  const [showFollowers, setShowFollowers] = useState(false)
  const [showFollowing, setShowFollowing] = useState(false)
  const [wallPosts, setWallPosts] = useState<any[]>([])
  const [wallPostsReady, setWallPostsReady] = useState(false)
  const [wallPostsHasMore, setWallPostsHasMore] = useState(false)
  const [wallPostsLoadingMore, setWallPostsLoadingMore] = useState(false)
  const wallPostsCursorRef = useRef<ProfileWallPostsCursor | null>(null)
  const wallPostsHasMoreRef = useRef(false)
  const wallPostsLoadingRef = useRef(false)
  const wallPostsGenRef = useRef(0)
  const tradeListCursorRef = useRef<string | null>(null)
  const profilePostsRpcCursorRef = useRef<string | null>(null)
  const [profileReels, setProfileReels] = useState<ReelRow[]>([])
  const [profileReelsReady, setProfileReelsReady] = useState(false)
  const [tradeReelsByTradeId, setTradeReelsByTradeId] = useState<
    Record<string, ReelRow>
  >({})
  const replaceReelInputRef = useRef<HTMLInputElement>(null)
  const [replacingReelPost, setReplacingReelPost] = useState<any | null>(null)
  const [activeTab, setActiveTab] = useState<ProfileTab>("trades")
  const postsRequested = activeTab === "posts"
  const reelsRequested = activeTab === "reels"
  const analyticsRequested = activeTab === "calendar"
  const [statisticsModes, setStatisticsModes] = useState<Record<
    string,
    unknown
  > | null>(null)
  const [statisticsReady, setStatisticsReady] = useState(false)
  const [statisticsLoading, setStatisticsLoading] = useState(false)
  const [statisticsError, setStatisticsError] = useState<string | null>(null)
  const achievementsRequested = activeTab === "achievements"
  const [showCreatePost, setShowCreatePost] = useState(false)
  const [showReelComposer, setShowReelComposer] = useState(false)
  const [showQuickTrade, setShowQuickTrade] = useState(false)
  const [editingReel, setEditingReel] = useState<ReelRow | null>(null)
  const [selectedReelDetail, setSelectedReelDetail] = useState<any | null>(null)
  const [storyComposeOpen, setStoryComposeOpen] = useState(false)
  const [pendingStoryFile, setPendingStoryFile] = useState<File | null>(null)
  const [pendingStoryPreviewUrl, setPendingStoryPreviewUrl] = useState<
    string | null
  >(null)
  const [postingStory, setPostingStory] = useState(false)
  const [pendingRoomShare, setPendingRoomShare] =
    useState<PendingRoomShareDraft | null>(null)
  const [postDetailFocusComments, setPostDetailFocusComments] = useState(false)
  const [tradeDetailFocusComments, setTradeDetailFocusComments] = useState(false)
  const [likesByPost, setLikesByPost] = useState<
    Record<string, { count: number; liked: boolean }>
  >({})
  const [commentsByPost, setCommentsByPost] = useState<Record<string, any[]>>({})
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({})
  const [commentSubmitting, setCommentSubmitting] = useState<
    Record<string, boolean>
  >({})
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [editingPost, setEditingPost] = useState<any | null>(null)
  const [editContent, setEditContent] = useState("")
  const [editingTrade, setEditingTrade] = useState<any | null>(null)
  const [selectedMode, setSelectedMode] =
    useState<ProfileStatisticsMode>("all")
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [achievementsReady, setAchievementsReady] = useState(false)
  const [visibleAchievementCount, setVisibleAchievementCount] = useState(
    PROFILE_TAB_GALLERY_PAGE_SIZE
  )
  const [visibleReelCount, setVisibleReelCount] = useState(
    PROFILE_TAB_GALLERY_PAGE_SIZE
  )
  const [achievementPostIds, setAchievementPostIds] = useState<Record<string, string>>({})
  const [profilePinnedAchievementPositions, setProfilePinnedAchievementPositions] =
    useState<Map<string, number>>(() => new Map())
  const [profilePinnedContentReady, setProfilePinnedContentReady] =
    useState(false)
  const [pinBusyAchievementId, setPinBusyAchievementId] = useState<string | null>(
    null
  )
  const [selectedAchievementPostDetail, setSelectedAchievementPostDetail] =
    useState<any | null>(null)
  const [selectedTradeDetail, setSelectedTradeDetail] = useState<any | null>(null)
  const [selectedPostDetail, setSelectedPostDetail] = useState<any | null>(null)
  const [screenshotLightboxUrl, setScreenshotLightboxUrl] = useState<string | null>(
    null
  )
  const [selectedAchievementDetail, setSelectedAchievementDetail] =
    useState<Achievement | null>(null)
  const [feedPostIdByTradeId, setFeedPostIdByTradeId] = useState<
    Record<string, string>
  >({})
  const [feedDeepLinkPost, setFeedDeepLinkPost] = useState<any | null>(null)
  const [sharePost, setSharePost] = useState<any | null>(null)
  const [feedDeepLinkLikeMeta, setFeedDeepLinkLikeMeta] = useState(EMPTY_LIKE_META)
  const [feedDeepLinkComments, setFeedDeepLinkComments] = useState<any[]>([])
  const [feedDeepLinkCommentSubmitting, setFeedDeepLinkCommentSubmitting] =
    useState(false)
  const feedDraftSyncRef = useRef<Record<string, string>>({})
  const feedOpenCommentsRef = useRef<Record<string, boolean>>({})
  const uploadingStoryRef = useRef(false)
  const { runUpload } = useUploadProgress()
  const postingStoryRef = useRef(false)
  const [profileStoryOpen, setProfileStoryOpen] = useState(false)
  const [profileStoryIndex, setProfileStoryIndex] = useState(0)
  const [profileStoryAdvancePaused, setProfileStoryAdvancePaused] =
    useState(false)
  const [profileStoriesLoadRequested, setProfileStoriesLoadRequested] =
    useState(false)
  const profileStoryTriggerRef = useRef<HTMLDivElement>(null)
  const likeBusyRef = useRef<Set<string>>(new Set())
  const commentSubmittingRef = useRef<Set<string>>(new Set())
  const feedDeepLinkLikeBusyRef = useRef(false)
  const feedDeepLinkCommentSubmittingRef = useRef(false)
  const [likeBusyByPost, setLikeBusyByPost] = useState<Record<string, boolean>>({})
  const deepLinkHandledRef = useRef<string | null>(null)

  const openReelDetail = useCallback(
    (reel: ReelRow, focusComments = false) => {
      const post = reelDetailFeedItem(reel as Record<string, unknown>, profile)
      const key = String(reel.id)
      if (focusComments) {
        feedOpenCommentsRef.current[key] = true
      }
      setSelectedReelDetail(post)
    },
    [profile]
  )

  const openCreatePostModal = useCallback(() => {
    setShowCreatePost(true)
  }, [])

  const openCreateStory = useCallback(() => {
    document.getElementById("storyUploadInput")?.click()
  }, [])

  const openCreateReelModal = useCallback(() => {
    setShowReelComposer(true)
  }, [])

  const openQuickTradeModal = useCallback(() => {
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("trade", currentUserId)
      return
    }
    setShowQuickTrade(true)
  }, [])

  const fetchProfileReels = useCallback(async (userId: string) => {
    if (isDemoModeActive() && isDemoProfileId(userId)) {
      return getDemoProfileReels(userId)
    }

    if (profileTabRpcEligible()) {
      const page = await loadProfileTabPage(supabase, {
        tab: "reels",
        profileId: userId,
        limit: 24,
        isOwner:
          currentUserId != null && String(currentUserId) === String(userId),
      })
      return page.items as ReelRow[]
    }
    return fetchUserProfileReels(supabase, userId)
  }, [currentUserId])

  /** Profile Stats equity chart: Recharts props tuned below ~sm breakpoint. */
  const [equityChartNarrow, setEquityChartNarrow] = useState(false)

  useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia("(max-width: 639px)")
    const sync = () => setEquityChartNarrow(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])

  const profileStoryUserIds = useMemo(
    () => (profile?.id ? [String(profile.id)] : []),
    [profile?.id]
  )

  const { storiesByUser: profileStoriesByUser, loadStories: loadProfileStories, setStoriesByUser: setProfileStoriesByUser } =
    useActiveStories(
      profileStoryUserIds,
      !!profile?.id,
      profileStoriesLoadRequested
    )

  const ensureProfileRoomLoaded = useCallback(async (): Promise<ProfileRoomRow | null> => {
    if (!profile?.id) return null
    if (room && String(room.owner_user_id) === String(profile.id)) {
      return room as ProfileRoomRow
    }
    if (roomReady && !room) return null

    let roomRow: ProfileRoomRow | null = null
    if (isDemoModeActive() && isDemoProfileId(String(profile.id))) {
      roomRow =
        (getDemoProfileMetadata(String(profile.id), currentUserId)
          ?.roomRow as ProfileRoomRow | null) ?? null
    } else {
      const { data, error } = await supabase
        .from("rooms")
        .select(PROFILE_ROOM_SELECT)
        .eq("owner_user_id", profile.id)
        .maybeSingle()
      if (error) console.error(error)
      roomRow = (data as ProfileRoomRow | null) ?? null
    }

    const resolved =
      roomRow && String(roomRow.owner_user_id) === String(profile.id)
        ? roomRow
        : null
    setRoom(resolved)
    setRoomReady(true)
    patchProfileSession(profileId, { room: resolved, roomReady: true })
    return resolved
  }, [currentUserId, profile?.id, profileId, room, roomReady])

  const handleOpenProfileStory = useCallback(async () => {
    if (!profile?.id) return
    setProfileStoriesLoadRequested(true)
    const loaded = await loadProfileStories()
    const list = getActiveStoriesForUser(loaded, profile.id)
    setProfileStoryIndex(preferredStoryEntryIndex(list))
    setProfileStoryOpen(true)
  }, [loadProfileStories, profile?.id])

  const handleDeleteProfileStory = useCallback(
    async (storyId: string) => {
      if (!profile?.id || !currentUserId || currentUserId !== profile.id) {
        return false
      }
      if (isExploreWriteBlocked(currentUserId)) {
        requestDemoSignup("delete", currentUserId)
        return false
      }

      const { error } = await deleteStoryById(supabase, storyId)
      if (error) {
        showBlockingFeedback({
          type: "error",
          message: "Couldn't delete story. Please try again.",
        })
        return false
      }

      const ownerId = String(profile.id)
      setProfileStoriesByUser((current) => {
        const next = removeStoryFromStoriesByUser(current, ownerId, storyId)
        writeStoriesSession(profileStoryUserIds.slice().sort().join(","), next)

        const remaining = next[ownerId]?.length ?? 0
        if (remaining === 0) {
          setBootstrapSectionCounts((prev) =>
            prev
              ? { ...prev, has_active_story: false }
              : { has_active_story: false }
          )
          patchProfileSession(profileId, {
            bootstrapSectionCounts: { has_active_story: false },
          })
        }

        return next
      })

      return true
    },
    [
      currentUserId,
      profile?.id,
      profileId,
      profileStoryUserIds,
      setProfileStoriesByUser,
      toast,
    ]
  )

  const profileHasActiveStory = resolveProfileHasActiveStory({
    bootstrapHasActiveStory: bootstrapSectionCounts?.has_active_story,
    storiesByUser: profileStoriesByUser,
    profileId: profile?.id,
  })

  const profileStorySlides = useMemo(
    () => getActiveStoriesForUser(profileStoriesByUser, profile?.id),
    [profileStoriesByUser, profile?.id]
  )

  const profileCurrentStory = profileStorySlides[profileStoryIndex] ?? null

  const profileStoryBarUsers = useMemo(
    () =>
      profile
        ? [
            {
              id: String(profile.id),
              username: profile.username,
              avatar_url: profile.avatar_url,
            },
          ]
        : [],
    [profile]
  )

  useEffect(() => {
    if (!profileStoryOpen) return
    if (profileStorySlides.length === 0) {
      setProfileStoryOpen(false)
      setProfileStoryIndex(0)
      return
    }
    if (profileStoryIndex >= profileStorySlides.length) {
      setProfileStoryIndex(Math.max(0, profileStorySlides.length - 1))
    }
  }, [profileStoryOpen, profileStoryIndex, profileStorySlides.length])

  useEffect(() => {
    if (!profileStoryOpen || profileStoryAdvancePaused) return
    if (profileStorySlides.length === 0) return
    if (profileStoryIndex >= profileStorySlides.length - 1) return

    const timer = window.setTimeout(() => {
      setProfileStoryIndex((prev) => prev + 1)
    }, STORY_SLIDE_MS)

    return () => window.clearTimeout(timer)
  }, [
    profileStoryAdvancePaused,
    profileStoryOpen,
    profileStoryIndex,
    profileStorySlides.length,
  ])

  useEffect(() => {
    if (!profileStoryOpen || !profileCurrentStory?.id || !profile?.id) return
    if (
      currentUserId &&
      String(currentUserId) !== String(profile.id) &&
      !isExploreWriteBlocked(currentUserId)
    ) {
      void recordStoryView(supabase, profileCurrentStory.id)
    }
    setProfileStoriesByUser((current) =>
      markStoryViewedInStoriesByUser(
        current,
        String(profile.id),
        profileCurrentStory.id
      )
    )
  }, [
    currentUserId,
    profile?.id,
    profileCurrentStory?.id,
    profileStoryOpen,
    setProfileStoriesByUser,
  ])

  const closeStoryCompose = useCallback(() => {
    revokeStoryPreviewUrl(pendingStoryPreviewUrl)
    setPendingStoryPreviewUrl(null)
    setPendingStoryFile(null)
    setStoryComposeOpen(false)
  }, [pendingStoryPreviewUrl])

  useEffect(() => {
    return () => {
      revokeStoryPreviewUrl(pendingStoryPreviewUrl)
    }
  }, [pendingStoryPreviewUrl])

  const openStoryEditor = useCallback(
    (file: File) => {
      void (async () => {
        const validationError = validateStorySourceFile(file)
        if (validationError) {
          toast.error({ message: validationError })
          return
        }
        const preview = createStoryPreviewUrl(file)
        const { validateStoryVideoDurationForPreview } = await import(
          "@/lib/storyComposeEntry"
        )
        const durationError = await validateStoryVideoDurationForPreview(
          file,
          preview
        )
        if (durationError) {
          revokeStoryPreviewUrl(preview)
          toast.error({ message: durationError })
          return
        }
        revokeStoryPreviewUrl(pendingStoryPreviewUrl)
        setPendingStoryFile(file)
        setPendingStoryPreviewUrl(preview)
        setStoryComposeOpen(true)
      })()
    },
    [pendingStoryPreviewUrl, toast]
  )

  const handleStoryFileSelect = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const input = e.target
      const file = input.files?.[0]
      input.value = ""
      if (!file || !currentUserId) return
      openStoryEditor(file)
    },
    [currentUserId, openStoryEditor]
  )

  const handlePostStory = useCallback(
    async (payload: import("@/lib/storyEditor/prepareStoryForPublish").StoryPublishPayload) => {
    if (
      !payload.uploadFile ||
      !currentUserId ||
      postingStoryRef.current ||
      postingStory ||
      uploadingStoryRef.current
    ) {
      return
    }

    uploadingStoryRef.current = true

    try {
      await runUpload({
        title: "Uploading Story",
        onDismissCompose: closeStoryCompose,
        execute: async (report) => {
          postingStoryRef.current = true
          setPostingStory(true)

          const result = await publishStory(supabase, currentUserId, payload.uploadFile, {
            onProgress: report,
            textOverlays: payload.textOverlays,
          })

          if (!result.ok) {
            throw new Error(result.message)
          }

          toast.success(feedbackToast.storyUploaded())
          setProfileStoriesLoadRequested(true)
          await loadProfileStories()
        },
      })
    } catch {
      // Overlay handles retry/cancel.
    } finally {
      postingStoryRef.current = false
      setPostingStory(false)
      uploadingStoryRef.current = false
    }
  }, [
    currentUserId,
    postingStory,
    toast,
    closeStoryCompose,
    loadProfileStories,
    runUpload,
  ]
  )

  const fetchTradesForProfile = useCallback(
    async (
      forProfileId: string,
      offset: number,
      pageSize: number = resolveProfileTradesPageSize()
    ) => {
      const isOwner =
        currentUserId != null && String(currentUserId) === String(forProfileId)

      if (isDemoModeActive() && isDemoProfileId(forProfileId)) {
        const rows = getDemoProfileTrades(forProfileId, currentUserId)
        return {
          rows: rows.slice(offset, offset + pageSize),
          hasMore: rows.length > offset + pageSize,
        }
      }

      if (isOwner && offset === 0) {
        const completeness = readDashboardPublicTradeCompleteness(forProfileId)
        if (completeness?.historyComplete) {
          const cached = resolveOwnPublicTradesFromCache(forProfileId)
          if (cached?.length) {
            return {
              rows: cached.slice(0, pageSize),
              hasMore: cached.length > pageSize,
            }
          }
        }
      }

      const relation = tradeListRelationForProfileViewer(isOwner)
      const select = tradeListSelectForProfileViewer(isOwner)
      const { data, error } = await supabase
        .from(relation)
        .select(select)
        .eq("user_id", forProfileId)
        .eq("is_public", true)
        .order("created_at", { ascending: false })
        .range(offset, offset + pageSize)
        .overrideTypes<Record<string, unknown>[], { merge: false }>()

      if (error) {
        devWarn("profile trades page fetch:", error.code, error.message)
        return { rows: [], hasMore: false }
      }

      const rows = sanitizeTradesForViewer(mapProjectedRows(data, (row) => row), {
        isOwner,
      })
      return {
        rows: rows.slice(0, pageSize),
        hasMore: rows.length > pageSize,
      }
    },
    [currentUserId]
  )

  const fetchAllTradesForAnalytics = useCallback(
    async (forProfileId: string) => {
      const isOwner =
        currentUserId != null && String(currentUserId) === String(forProfileId)
      if (isDemoModeActive() && isDemoProfileId(forProfileId)) {
        return getDemoProfileTrades(forProfileId, currentUserId)
      }
      const pageSize = 1000
      const rows: Record<string, unknown>[] = []
      let from = 0
      for (;;) {
        const end = from + pageSize - 1
        const relation = tradeListRelationForProfileViewer(isOwner)
        const { data, error } = await supabase
          .from(relation)
          .select(PUBLIC_TRADE_SELECT)
          .eq("user_id", forProfileId)
          .eq("is_public", true)
          .order("created_at", { ascending: false })
          .range(from, end)
          .overrideTypes<Record<string, unknown>[], { merge: false }>()
        if (error) {
          devWarn("profile calendar trades fetch:", error.code, error.message)
          break
        }
        const page = mapProjectedRows(data, (row) => row)
        rows.push(...page)
        if (page.length < pageSize) break
        from += pageSize
      }
      return sanitizeTradesForViewer(rows, { isOwner })
    },
    [currentUserId]
  )

  const fetchSummaryTrades = useCallback(async (forProfileId: string) => {
    if (isDemoModeActive() && isDemoProfileId(forProfileId)) {
      return getDemoProfileTrades(forProfileId, currentUserId)
    }
    const isOwner =
      currentUserId != null && String(currentUserId) === String(forProfileId)
    const relation = tradeListRelationForProfileViewer(isOwner)
    const { data, error } = await supabase
      .from(relation)
      .select(PROFILE_SUMMARY_TRADE_SELECT)
      .eq("user_id", forProfileId)
      .eq("is_public", true)
      .order("created_at", { ascending: false })
    if (error) {
      devWarn("profile summary fetch:", error.code, error.message)
      return []
    }
    return data || []
  }, [currentUserId])

  const refreshProfileMedia = useCallback(async () => {
    if (!profile?.id) return

    const userId = String(profile.id)
    const tasks: Promise<void>[] = []

    if (activeTab === "trades") {
      tasks.push(
        fetchTradesForProfile(userId, 0).then((page) => {
          setAllTrades(page.rows)
          setVisibleTradeCount(page.rows.length)
          setTradeHasMore(page.hasMore)
          setTradesReady(true)
          patchProfileSession(profileId, {
            allTrades: page.rows,
            visibleTradeCount: page.rows.length,
            tradeHasMore: page.hasMore,
            tradesReady: true,
          })
        })
      )
    }

    if (!bootstrapPublicStats) {
      tasks.push(
        fetchSummaryTrades(userId).then((summary) => {
          setSummaryTrades(summary)
          setSummaryReady(true)
          patchProfileSession(profileId, {
            summaryTrades: summary,
            summaryReady: true,
          })
        })
      )
    }

    await Promise.all(tasks)
  }, [
    activeTab,
    bootstrapPublicStats,
    canViewTrades,
    fetchSummaryTrades,
    fetchTradesForProfile,
    profile?.id,
    profileId,
  ])

  const loadMoreTrades = useCallback(async () => {
    if (!profile?.id || tradesLoading || !tradeHasMore) return
    setTradesLoading(true)
    try {
      if (profileTabRpcEligible()) {
        const isOwner =
          currentUserId != null &&
          String(currentUserId) === String(profile.id)
        const page = await loadProfileTabPage(supabase, {
          tab: "trades",
          profileId: String(profile.id),
          cursor: tradeListCursorRef.current,
          limit: resolveProfileTradesPageSize(),
          isOwner,
        })
        tradeListCursorRef.current = page.nextCursor
        const merged = mergeUniqueById(allTrades, page.items)
        setAllTrades(merged)
        setVisibleTradeCount(merged.length)
        setTradeHasMore(page.hasMore)
        patchProfileSession(profileId, {
          allTrades: merged,
          visibleTradeCount: merged.length,
          tradeHasMore: page.hasMore,
          tradesReady: true,
        })
        return
      }
      const page = await fetchTradesForProfile(String(profile.id), allTrades.length)
      const merged = mergeUniqueById(allTrades, page.rows)
      setAllTrades(merged)
      setVisibleTradeCount(merged.length)
      setTradeHasMore(page.hasMore)
      patchProfileSession(profileId, {
        allTrades: merged,
        visibleTradeCount: merged.length,
        tradeHasMore: page.hasMore,
        tradesReady: true,
      })
    } finally {
      setTradesLoading(false)
    }
  }, [
    allTrades,
    fetchTradesForProfile,
    profile?.id,
    profileId,
    tradeHasMore,
    tradesLoading,
    currentUserId,
  ])

  const publicTradesByDate = useMemo(
    () =>
      sortProfileTradesPinnedFirst(
        allTrades.filter((trade) => trade.is_public === true)
      ),
    [allTrades]
  )

  const trades = useMemo(
    () => publicTradesByDate,
    [publicTradesByDate]
  )

  const copyTradeBatchIndex = useMemo(
    () => indexCopyTradeBatchMembers(trades as CopyTradeWireRow[]),
    [trades]
  )

  const hasMore = tradeHasMore

  useEffect(() => {
    if (!profileId) {
      setProfile(null)
      setRoom(null)
      setRoomReady(false)
      setAllTrades([])
      setVisibleTradeCount(PAGE_SIZE)
      setTradeHasMore(false)
      setTradesReady(false)
      setWallPosts([])
      setWallPostsReady(false)
      wallPostsCursorRef.current = null
      wallPostsHasMoreRef.current = false
      setWallPostsHasMore(false)
      wallPostsGenRef.current += 1
      setSummaryTrades([])
      setSummaryReady(false)
      setBootstrapPublicStats(null)
      setBootstrapSectionCounts(null)
      setProfileStoriesLoadRequested(false)
      setAnalyticsTradeRows([])
      setAnalyticsTradesReady(false)
      setStatisticsModes(null)
      setStatisticsReady(false)
      setStatisticsLoading(false)
      setStatisticsError(null)
      setProfilePinnedAchievementPositions(new Map())
      setProfilePinnedContentReady(false)
      setPinBusyAchievementId(null)
      setLoading(false)
      return
    }

    // Close follow modals when navigating to another profile.
    setShowFollowers(false)
    setShowFollowing(false)

    const cached = readProfileSession(profileId)
    if (cached) {
      setProfile(cached.profile)
      setRoom(cached.room)
      setRoomReady(cached.roomReady ?? cached.room != null)
      setFollowersCount(cached.followersCount)
      setFollowingCount(cached.followingCount)
      setIsFollowing(cached.isFollowing)
      setIsRequested(cached.isRequested)
      setFollowsYou(cached.followsYou)
      setAllTrades(cached.allTrades)
      setWallPosts(cached.wallPosts)
      wallPostsCursorRef.current = cached.wallPostsCursor ?? null
      wallPostsHasMoreRef.current = cached.wallPostsHasMore ?? false
      setWallPostsHasMore(cached.wallPostsHasMore ?? false)
      setVisibleTradeCount(cached.visibleTradeCount)
      setTradeHasMore(cached.tradeHasMore ?? false)
      setTradesReady(cached.tradesReady ?? cached.allTrades.length > 0)
      setWallPostsReady(cached.wallPostsReady ?? cached.wallPosts.length > 0)
      setProfileReels((cached.profileReels ?? []) as ReelRow[])
      setProfileReelsReady(cached.profileReelsReady ?? false)
      setAchievements((cached.achievements ?? []) as Achievement[])
      setAchievementsReady(cached.achievementsReady ?? false)
      setAnalyticsTradeRows([])
      setAnalyticsTradesReady(false)
      setSummaryTrades((cached.summaryTrades ?? []) as any[])
      setSummaryReady(cached.summaryReady ?? false)
      setBootstrapPublicStats(
        (cached.bootstrapPublicStats as ProfileBootstrapPublicStatsV1 | null) ??
          null
      )
      setBootstrapSectionCounts(
        (cached.bootstrapSectionCounts as ProfileBootstrapSectionCounts | null) ??
          null
      )
      setProfileStoriesLoadRequested(
        Boolean(
          cached.profile?.id &&
            readStoriesSession(String(cached.profile.id))
        )
      )
      if (cached.activeTab) {
        setActiveTab(cached.activeTab as typeof activeTab)
      }
      if (cached.selectedMode) {
        setSelectedMode(cached.selectedMode as ProfileStatisticsMode)
      }
      setLoading(false)
      setMetaLoading(false)
      setTradesLoading(false)
      deepLinkHandledRef.current = null
      if (cached.scrollY > 0) {
        requestAnimationFrame(() => window.scrollTo(0, cached.scrollY))
      }
      void refreshProfileInBackground(profileId)
      return
    }

    devLog("ProfileId from URL:", profileId)

    setProfile(null)
    setAllTrades([])
    setVisibleTradeCount(PAGE_SIZE)
    setTradeHasMore(false)
    setTradesReady(false)
    setWallPosts([])
    setWallPostsReady(false)
    wallPostsCursorRef.current = null
    wallPostsHasMoreRef.current = false
    setWallPostsHasMore(false)
    wallPostsGenRef.current += 1
    setProfileReels([])
    setProfileReelsReady(false)
    setAchievements([])
    setAchievementsReady(false)
    setVisibleAchievementCount(PROFILE_TAB_GALLERY_PAGE_SIZE)
    setVisibleReelCount(PROFILE_TAB_GALLERY_PAGE_SIZE)
    setAnalyticsTradeRows([])
    setAnalyticsTradesReady(false)
    setStatisticsModes(null)
    setStatisticsReady(false)
    setStatisticsLoading(false)
    setStatisticsError(null)
    setSummaryTrades([])
    setSummaryReady(false)
    setBootstrapPublicStats(null)
    setBootstrapSectionCounts(null)
    setProfileStoriesLoadRequested(false)
    setRoom(null)
    setRoomReady(false)
    setBootstrapRefreshing(false)
    setBootstrapTransientError(false)
    setHeaderPreviewOnly(false)

    profileFetchAbortRef.current?.abort()
    const fetchAbort = new AbortController()
    profileFetchAbortRef.current = fetchAbort

    const viewerKey = profileBootstrapViewerKey(viewerUser?.id ?? null)
    const bootstrapCached = readProfileBootstrapCache(viewerKey, profileId)
    if (bootstrapCached.entry) {
      applyBootstrapLoadResult(bootstrapCached.entry.loadResult, profileId)
      setLoading(false)
      setMetaLoading(false)
      setBootstrapRefreshing(
        shouldRevalidateProfileBootstrapCache(bootstrapCached.entry.fetchedAt)
      )
    } else {
      const preview = readProfileHeaderPreview(profileId)
      if (preview) {
        setProfile(previewProfileRowFromHeaderPreview(preview))
        setLoading(false)
        setMetaLoading(true)
        setHeaderPreviewOnly(true)
        setTradesReady(false)
        setTradesLoading(true)
      } else {
        setLoading(true)
      }
    }

    fetchProfile(profileId, fetchAbort.signal)
    deepLinkHandledRef.current = null

    return () => {
      fetchAbort.abort()
    }
  }, [profileId, applyBootstrapLoadResult, viewerUser?.id])

  useEffect(() => {
    const viewedId = profile?.id ? String(profile.id) : null
    if (!viewedId || !currentUserId) return
    if (String(currentUserId) === viewedId) return
    const key = `${viewedId}:${currentUserId}`
    if (profileViewTrackedRef.current === key) return
    profileViewTrackedRef.current = key
    productAnalyticsProfileViewed(viewedId)
  }, [profile?.id, currentUserId])

  useEffect(() => {
    if (
      !profile?.id ||
      !canViewTrades ||
      activeTab !== "trades" ||
      tradesReady ||
      !profileUrlPrefersTradesList(searchParams)
    ) {
      // Only clear when a resolved profile is genuinely not viewable; while the
      // profile is still restoring (null), clearing here would wipe cached trades.
      if (profile?.id && !canViewTrades) {
        setAllTrades([])
        setTradeHasMore(false)
        setTradesReady(false)
        setTradesLoading(false)
      }
      return
    }

    let cancelled = false
    setTradesLoading(true)

    void (async () => {
      const page = await fetchTradesForProfile(profile.id, 0)
      if (cancelled) return
      if (!profileTabRpcEligible()) {
        const tradeIds = page.rows.map((t) => String(t.id)).filter(Boolean)
        if (tradeIds.length > 0) {
          await batchLoadProfileTradeEngagement(supabase, tradeIds, currentUserId, {
            seedCommentPreviews: false,
          })
        }
      }
      setAllTrades(page.rows)
      setVisibleTradeCount(page.rows.length)
      setTradeHasMore(page.hasMore)
      setTradesReady(true)
      setTradesLoading(false)
      patchProfileSession(profileId, {
        allTrades: page.rows,
        visibleTradeCount: page.rows.length,
        tradeHasMore: page.hasMore,
        tradesReady: true,
      })
    })()

    return () => {
      cancelled = true
    }
  }, [
    activeTab,
    canViewTrades,
    fetchTradesForProfile,
    profile?.id,
    profileId,
    tradesReady,
    currentUserId,
    searchParams,
  ])

  useEffect(() => {
    if (
      !shouldFetchProfileSummaryTrades({
        profileId: profile?.id,
        canViewTrades,
        summaryReady,
        bootstrapPublicStats,
      })
    ) {
      return
    }
    let cancelled = false

    const isOwner =
      currentUserId != null && String(currentUserId) === String(profile!.id)
    if (isOwner) {
      const completeness = readDashboardPublicTradeCompleteness(String(profile!.id))
      if (completeness?.historyComplete) {
        const cachedSummary = resolveOwnSummaryTradesFromCache(String(profile!.id))
        if (cachedSummary) {
          setSummaryTrades(cachedSummary)
          setSummaryReady(true)
          patchProfileSession(profileId, {
            summaryTrades: cachedSummary,
            summaryReady: true,
          })
          return () => {
            cancelled = true
          }
        }
      }
    }

    void fetchSummaryTrades(String(profile!.id)).then((rows) => {
      if (cancelled) return
      setSummaryTrades(rows)
      setSummaryReady(true)
      patchProfileSession(profileId, { summaryTrades: rows, summaryReady: true })
    })
    return () => {
      cancelled = true
    }
  }, [
    bootstrapPublicStats,
    canViewTrades,
    currentUserId,
    fetchSummaryTrades,
    profile?.id,
    profileId,
    summaryReady,
  ])

  useEffect(() => {
    if (
      !profile?.id ||
      !canViewTrades ||
      !analyticsRequested ||
      analyticsTradesReady
    ) {
      return
    }
    let cancelled = false
    setAnalyticsTradesLoading(true)
    void fetchAllTradesForAnalytics(String(profile.id)).then((rows) => {
      if (cancelled) return
      setAnalyticsTradeRows(rows)
      setAnalyticsTradesReady(true)
      setAnalyticsTradesLoading(false)
      patchProfileSession(profileId, {
        analyticsTrades: rows,
        analyticsTradesReady: true,
      })
    })
    return () => {
      cancelled = true
    }
  }, [
    analyticsRequested,
    analyticsTradesReady,
    canViewTrades,
    fetchAllTradesForAnalytics,
    profile?.id,
    profileId,
  ])

  useEffect(() => {
    if (!profile?.id || !canViewTrades || statisticsReady) {
      return
    }
    let cancelled = false
    setStatisticsLoading(true)
    setStatisticsError(null)
    void supabase
      .rpc("rpc_v1_profile_statistics_bootstrap", {
        p_profile_id: profile.id,
      })
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          console.error("profile statistics bootstrap:", error)
          setStatisticsModes(null)
          setStatisticsError("Couldn't load stats. Please try again.")
          setStatisticsLoading(false)
          return
        }
        const envelope = data as { data?: { modes?: Record<string, unknown> } } | null
        setStatisticsModes(envelope?.data?.modes ?? {})
        setStatisticsReady(true)
        setStatisticsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [canViewTrades, profile?.id, statisticsReady])

  useEffect(() => {
    // Guard on profile?.id: on remount the profile is briefly null before the
    // session cache restore commits, and clearing then would discard cached
    // trades while tradesReady stays true (blocking any refetch).
    if (profile?.id && !canViewTrades) {
      setAllTrades([])
      setVisibleTradeCount(PAGE_SIZE)
      setTradesLoading(false)
    }
  }, [profile?.id, canViewTrades])

  useEffect(() => {
    if (activeTab !== "trades" || !trades.length) {
      setTradeReelsByTradeId({})
      return
    }

    let cancelled = false
    const reelsAbort = new AbortController()
    const tradeIds = trades
      .map((trade) => String(trade.id))
      .filter((id) => id.trim() !== "")

    if (
      isDemoModeActive() &&
      profile?.id &&
      isDemoProfileId(String(profile.id))
    ) {
      const map = getDemoReelsByTradeIds(String(profile.id), tradeIds)
      const record: Record<string, ReelRow> = {}
      map.forEach((reel, tradeId) => {
        record[tradeId] = reel
      })
      setTradeReelsByTradeId(record)
      return () => {
        cancelled = true
      }
    }

    void fetchReelsByTradeIds(supabase, viewerUser?.id ?? "", tradeIds, {
      signal: reelsAbort.signal,
    }).then((map) => {
      if (cancelled) return
      const record: Record<string, ReelRow> = {}
      map.forEach((reel, tradeId) => {
        record[tradeId] = reel
      })
      setTradeReelsByTradeId(record)
    })

    return () => {
      cancelled = true
      reelsAbort.abort()
    }
  }, [activeTab, trades, profile?.id, viewerUser?.id])

  const rememberWallPostsPage = useCallback(
    (
      rows: any[],
      hasMore: boolean,
      cursor: ProfileWallPostsCursor | null,
      ready: boolean
    ) => {
      wallPostsCursorRef.current = cursor
      wallPostsHasMoreRef.current = hasMore
      setWallPosts(rows)
      setWallPostsHasMore(hasMore)
      setWallPostsReady(ready)
      patchProfileSession(profileId, {
        wallPosts: rows,
        wallPostsReady: ready,
        wallPostsHasMore: hasMore,
        wallPostsCursor: cursor,
      })
    },
    [profileId]
  )

  useEffect(() => {
    // Profile is null during the first commit on remount (before the session
    // cache restore applies); clearing here would wipe cached posts.
    if (!profile?.id) return
    if (!postsRequested || wallPostsReady) return

    const requestProfileId = String(profile.id)
    const generation = wallPostsGenRef.current
    let cancelled = false
    wallPostsLoadingRef.current = true

    async function fetchWallPosts() {
      try {
        const page =
          isDemoModeActive() && isDemoProfileId(requestProfileId)
            ? sliceProfileWallPostsPage(
                getDemoProfileWallPosts(requestProfileId) as Array<{
                  id: string
                  created_at?: string | null
                  is_pinned?: boolean | null
                }>,
                null
              )
            : profileTabRpcEligible()
              ? await (async () => {
                  profilePostsRpcCursorRef.current = null
                  const tab = await loadProfileTabPage(supabase, {
                    tab: "posts",
                    profileId: requestProfileId,
                    limit: PROFILE_WALL_POSTS_PAGE_SIZE,
                  })
                  profilePostsRpcCursorRef.current = tab.nextCursor
                  return {
                    rows: tab.items as ProfileWallPostPageRow[],
                    hasMore: tab.hasMore,
                    cursor: null as ProfileWallPostsCursor | null,
                  }
                })()
              : await fetchProfileWallPostsPage(supabase, requestProfileId, null)

        if (
          cancelled ||
          generation !== wallPostsGenRef.current ||
          !isCurrentProfileWallPostsRequest(requestProfileId, profile?.id)
        ) {
          return
        }
        rememberWallPostsPage(page.rows, page.hasMore, page.cursor, true)
      } catch (error) {
        console.error("profile_posts fetch:", error)
        if (
          cancelled ||
          generation !== wallPostsGenRef.current ||
          !isCurrentProfileWallPostsRequest(requestProfileId, profile?.id)
        ) {
          return
        }
        rememberWallPostsPage([], false, null, true)
      } finally {
        if (generation === wallPostsGenRef.current) {
          wallPostsLoadingRef.current = false
        }
      }
    }

    void fetchWallPosts()

    return () => {
      cancelled = true
    }
  }, [
    postsRequested,
    profile?.id,
    profileId,
    rememberWallPostsPage,
    wallPostsReady,
  ])

  const loadMoreWallPosts = useCallback(async () => {
    const requestProfileId = profile?.id ? String(profile.id) : ""
    if (
      !requestProfileId ||
      !canStartProfileWallPostsLoad({
        inFlight: wallPostsLoadingRef.current,
        hasMore: wallPostsHasMoreRef.current,
        mode: "more",
      })
    ) {
      return
    }

    const generation = wallPostsGenRef.current
    wallPostsLoadingRef.current = true
    setWallPostsLoadingMore(true)
    try {
      const page =
        isDemoModeActive() && isDemoProfileId(requestProfileId)
          ? sliceProfileWallPostsPage(
              getDemoProfileWallPosts(requestProfileId) as Array<{
                id: string
                created_at?: string | null
                is_pinned?: boolean | null
              }>,
              wallPostsCursorRef.current
            )
          : profileTabRpcEligible()
            ? await (async () => {
                const tab = await loadProfileTabPage(supabase, {
                  tab: "posts",
                  profileId: requestProfileId,
                  cursor: profilePostsRpcCursorRef.current,
                  limit: PROFILE_WALL_POSTS_PAGE_SIZE,
                })
                profilePostsRpcCursorRef.current = tab.nextCursor
                return {
                  rows: tab.items as ProfileWallPostPageRow[],
                  hasMore: tab.hasMore,
                  cursor: null as ProfileWallPostsCursor | null,
                }
              })()
            : await fetchProfileWallPostsPage(
                supabase,
                requestProfileId,
                wallPostsCursorRef.current
              )
      if (
        generation !== wallPostsGenRef.current ||
        !isCurrentProfileWallPostsRequest(requestProfileId, profile?.id)
      ) {
        return
      }
      const merged = mergeProfileWallPosts(wallPosts, page.rows)
      rememberWallPostsPage(merged, page.hasMore, page.cursor, true)
    } catch (error) {
      console.error("profile_posts page fetch:", error)
    } finally {
      if (generation === wallPostsGenRef.current) {
        wallPostsLoadingRef.current = false
        setWallPostsLoadingMore(false)
      }
    }
  }, [profile?.id, rememberWallPostsPage, wallPosts])

  useEffect(() => {
    // See posts effect: don't clear cached reels while profile is restoring.
    if (!profile?.id) return
    if (!reelsRequested || profileReelsReady) return

    let cancelled = false
    setProfileReelsReady(false)

    async function loadReels() {
      const data = await fetchProfileReels(String(profile.id))
      if (cancelled) return
      setProfileReels(data)
      if (data.length > 0) {
        const reelIds = data.map((row) => String(row.id))
        if (profileTabRpcEligible()) {
          const likesMap = reelLikeMetaFromTradeSocialCache(reelIds)
          if (!cancelled) {
            setLikesByPost((prev) => ({ ...prev, ...likesMap }))
          }
        } else {
          const { likesMap, commentsMap } = await loadReelEngagementMaps(
            supabase,
            reelIds,
            currentUserId
          )
          if (!cancelled) {
            setLikesByPost((prev) => ({ ...prev, ...likesMap }))
            setCommentsByPost((prev) => ({ ...prev, ...commentsMap }))
          }
        }
      }
      setProfileReelsReady(true)
      patchProfileSession(profileId, {
        profileReels: data,
        profileReelsReady: true,
      })
    }

    void loadReels()

    return () => {
      cancelled = true
    }
  }, [
    currentUserId,
    fetchProfileReels,
    profile?.id,
    profileId,
    profileReelsReady,
    reelsRequested,
  ])

  const profileReelIdsKey = useMemo(
    () => stableIdKey(profileReels.map((row) => String(row.id))),
    [profileReels]
  )

  useEffect(() => {
    if (activeTab !== "reels" || !profile?.id || !profileReelIdsKey) return
    if (isExploreWriteBlocked(currentUserId)) return

    const reelIds = profileReelIdsKey.split(",").filter(Boolean)
    const likeFilters = buildRealtimeInFilterChunks("reel_id", reelIds)
    if (likeFilters.length === 0) return

    const channel = supabase.channel(`profile-reel-likes-${profile.id}`)

    const refreshReelLike = (reelId: string) => {
      void (async () => {
        const metaById = await fetchReelLikeMetaByIds(
          supabase,
          [reelId],
          currentUserId
        )
        const next = metaById[reelId]
        if (!next) return
        setLikesByPost((prev) => ({ ...prev, [reelId]: next }))
      })()
    }

    for (const likeFilter of likeFilters) {
      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "reel_likes",
          filter: likeFilter,
        },
        (payload) => {
          const reelIdFrom = (value: unknown) => {
            if (!value || typeof value !== "object") return ""
            const reelId = (value as { reel_id?: unknown }).reel_id
            return reelId == null ? "" : String(reelId).trim()
          }
          const reelId = reelIdFrom(payload.new) || reelIdFrom(payload.old)
          if (!reelId) return
          refreshReelLike(reelId)
        }
      )
    }

    channel.subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [activeTab, profile?.id, profileReelIdsKey, currentUserId])

  useEffect(() => {
    // See posts effect: don't clear cached achievements while profile is restoring.
    if (!profile?.id) return
    if (!achievementsRequested || achievementsReady) return
    let cancelled = false
    async function fetchProfileAchievements() {
      const isOwner =
        currentUserId != null && String(currentUserId) === String(profile.id)
      if (!isOwner && !canViewTrades) {
        if (!cancelled) {
          setAchievements([])
          setAchievementsReady(true)
        }
        return
      }
      if (isOwner) {
        const cached = getOwnAchievementsSnapshot(profile.id)
        if (cached) {
          if (!cancelled) {
            setAchievements(cached)
            setAchievementsReady(true)
            patchProfileSession(profileId, {
              achievements: cached,
              achievementsReady: true,
            })
          }
          return
        }
        const data = await ensureOwnAchievementsLoaded(supabase, profile.id)
        if (cancelled) return
        setAchievements(data)
        setAchievementsReady(true)
        patchProfileSession(profileId, {
          achievements: data,
          achievementsReady: true,
        })
        return
      }
      const query = await fetchVisibleProfileAchievements(profile.id)
      const { data, error } = query
      if (cancelled) return
      if (error) {
        console.error("profile achievements fetch:", error)
        setAchievements([])
        setAchievementsReady(true)
        return
      }
      const rows = (data || []) as Achievement[]
      setAchievements(rows)
      setAchievementsReady(true)
      patchProfileSession(profileId, {
        achievements: rows,
        achievementsReady: true,
      })
    }
    void fetchProfileAchievements()
    return () => {
      cancelled = true
    }
  }, [
    achievementsReady,
    achievementsRequested,
    canViewTrades,
    currentUserId,
    profile?.id,
    profileId,
  ])

  useEffect(() => {
    if (!profile?.id || !canViewTrades) {
      setProfilePinnedAchievementPositions(new Map())
      setProfilePinnedContentReady(false)
      return
    }
    if (!achievementsRequested) return
    const requestProfileId = String(profile.id)
    let cancelled = false
    void fetchProfilePinnedContentRows(supabase, requestProfileId).then(
      ({ rows, error }) => {
        if (cancelled || String(profile?.id) !== requestProfileId) return
        if (error) {
          console.error("profile pinned content:", error)
          setProfilePinnedAchievementPositions(new Map())
        } else {
          const sets = profilePinnedSetsFromRows(rows)
          setProfilePinnedAchievementPositions(new Map(sets.achievements))
        }
        setProfilePinnedContentReady(true)
      }
    )
    return () => {
      cancelled = true
    }
  }, [achievementsRequested, canViewTrades, profile?.id])

  const galleryAchievements = useMemo(
    () =>
      sortProfileAchievementsForGallery(
        achievements,
        profilePinnedAchievementPositions
      ),
    [achievements, profilePinnedAchievementPositions]
  )

  const displayedGalleryAchievements = useMemo(
    () => galleryAchievements.slice(0, visibleAchievementCount),
    [galleryAchievements, visibleAchievementCount]
  )

  const achievementsHasMore =
    galleryAchievements.length > displayedGalleryAchievements.length

  const displayedProfileReels = useMemo(
    () => profileReels.slice(0, visibleReelCount),
    [profileReels, visibleReelCount]
  )

  const profileReelsHasMore =
    profileReels.length > displayedProfileReels.length

  const loadMoreAchievements = useCallback(() => {
    setVisibleAchievementCount((count) =>
      Math.min(
        count + PROFILE_TAB_GALLERY_PAGE_SIZE,
        galleryAchievements.length
      )
    )
  }, [galleryAchievements.length])

  const loadMoreReels = useCallback(() => {
    setVisibleReelCount((count) =>
      Math.min(count + PROFILE_TAB_GALLERY_PAGE_SIZE, profileReels.length)
    )
  }, [profileReels.length])

  useEffect(() => {
    if (!profile?.id) {
      setFetchedOverviewPayoutTotal(undefined)
      setProfilePostsCount(undefined)
      return
    }

    const profileUserId = String(profile.id)
    let cancelled = false

    if (isDemoModeActive()) {
      setFetchedOverviewPayoutTotal(undefined)
      if (!canViewProfilePosts) {
        setProfilePostsCount(null)
      } else if (isDemoProfileId(profileUserId)) {
        setProfilePostsCount(getDemoProfileWallPosts(profileUserId).length)
      }
      return
    }

    const bootstrapPosts = profilePostsCountFromSectionCounts(
      bootstrapSectionCounts
    )
    const bootstrapHasPayout =
      bootstrapPublicStats != null &&
      bootstrapPublicStats.payout_total !== undefined

    if (bootstrapHasPayout) {
      setFetchedOverviewPayoutTotal(undefined)
    } else {
      void fetchProfilePayoutTotal(supabase, profileUserId).then((total) => {
        if (!cancelled) setFetchedOverviewPayoutTotal(total)
      })
    }

    if (bootstrapPosts != null) {
      setProfilePostsCount(bootstrapPosts)
    } else if (!canViewProfilePosts) {
      setProfilePostsCount(null)
    } else {
      setProfilePostsCount(undefined)
      void fetchProfilePostsCount(supabase, profileUserId).then((count) => {
        if (!cancelled) setProfilePostsCount(count)
      })
    }

    return () => {
      cancelled = true
    }
  }, [
    bootstrapPublicStats,
    bootstrapSectionCounts,
    canViewProfilePosts,
    profile?.id,
  ])

  useEffect(() => {
    if (activeTab !== "achievements" || !achievements.length) {
      setAchievementPostIds({})
      return
    }

    let cancelled = false
    async function loadAchievementEngagement() {
      const map = await fetchAchievementPostIdsByAchievementIds(
        supabase,
        achievements.map((a) => String(a.id))
      )
      if (cancelled) return
      setAchievementPostIds(map)

      const postIds = Object.values(map)
      if (postIds.length === 0) return

      const { likesMap, commentsMap } = await loadAchievementPostEngagementMaps(
        supabase,
        postIds,
        currentUserId
      )
      if (cancelled) return
      setLikesByPost((prev) => ({ ...prev, ...likesMap }))
      setCommentsByPost((prev) => ({ ...prev, ...commentsMap }))
    }

    void loadAchievementEngagement()
    return () => {
      cancelled = true
    }
  }, [achievements, activeTab, currentUserId])

  useEffect(() => {
    if (!profileId || loading) return
    const onScroll = () => {
      const cached = readProfileSession(profileId)
      if (!cached) return
      patchProfileSession(profileId, { scrollY: window.scrollY })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [profileId, loading])

  useEffect(() => {
    if (!profileId || loading) return
    patchProfileSession(profileId, { activeTab, selectedMode })
  }, [activeTab, loading, profileId, selectedMode])

  const profileOverlayOpen =
    showCreatePost ||
    showReelComposer ||
    showQuickTrade ||
    editingReel ||
    selectedReelDetail ||
    editingPost ||
    selectedAchievementDetail ||
    selectedTradeDetail ||
    selectedPostDetail ||
    feedDeepLinkPost ||
    sharePost
  useModalScrollLock(profileOverlayOpen)

  useEffect(() => {
    if (
      !showCreatePost &&
      !showReelComposer &&
      !showQuickTrade &&
      !editingReel &&
      !selectedReelDetail &&
      !editingPost &&
      !selectedAchievementDetail &&
      !selectedTradeDetail &&
      !selectedPostDetail &&
      !feedDeepLinkPost &&
      !sharePost
    )
      return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowCreatePost(false)
        setPendingRoomShare(null)
        setEditingPost(null)
        setShowReelComposer(false)
        setEditingReel(null)
        setSelectedAchievementDetail(null)
        setSelectedTradeDetail(null)
        setSelectedPostDetail(null)
        setSelectedReelDetail(null)
        setFeedDeepLinkPost(null)
        setSharePost(null)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [
    showCreatePost,
    editingPost,
    selectedAchievementDetail,
    selectedTradeDetail,
    selectedPostDetail,
    feedDeepLinkPost,
    sharePost,
  ])

  useEffect(() => {
    if (viewerUser?.id) {
      setCurrentUserId(viewerUser.id)
    }
  }, [viewerUser?.id])

  const applyProfileMetadata = useCallback(
    async (
      segment: string,
      prof: { id: string },
      uid: string | null
    ) => {
      const followPromise =
        uid && uid !== prof.id
          ? loadFollowUiSnapshot(supabase, uid, prof.id)
          : Promise.resolve(null)

      const [snapshot, followersRes, followingRes] = await Promise.all([
        followPromise,
        supabase
          .from("followers")
          .select("*", { count: "exact", head: true })
          .eq("following_id", prof.id),
        supabase
          .from("followers")
          .select("*", { count: "exact", head: true })
          .eq("follower_id", prof.id),
      ])

      let following = false
      let requested = false
      let profileFollowsYou = false
      if (snapshot) {
        following = snapshot.state === "following"
        requested = snapshot.state === "requested"
        profileFollowsYou = snapshot.followsYou
      }

      setIsFollowing(following)
      setIsRequested(requested)
      setFollowsYou(profileFollowsYou)

      const followersN = followersRes.count ?? 0
      const followingN = followingRes.count ?? 0
      setFollowersCount(followersN)
      setFollowingCount(followingN)

      patchProfileSession(segment, {
        followersCount: followersN,
        followingCount: followingN,
        isFollowing: following,
        isRequested: requested,
        followsYou: profileFollowsYou,
      })

      return { following, requested, profileFollowsYou, followersN, followingN }
    },
    []
  )

  async function refreshProfileInBackground(urlSegment: string) {
    const segment = urlSegment.trim()
    const lookupByUuid = isProfileUuidSegment(segment)
    const uid = viewerUser?.id ?? null

    if (isBackendV2Enabled("profile")) {
      setMetaLoading(true)
      setBootstrapRefreshing(true)
      try {
        const loaded = await loadProfileBootstrapWithResilience(supabase, {
          identifier: segment,
          viewerId: uid,
          forceNetwork: true,
        })
        if (loaded.result?.profile) {
          applyBootstrapLoadResult(loaded.result, segment)
          if (lookupByUuid && loaded.result.profile.username) {
            const target = profilePath(loaded.result.profile)
            aliasProfileSession(segment, String(loaded.result.profile.username).trim())
            const qs = searchParams.toString()
            router.replace(qs ? `${target}?${qs}` : target, { scroll: false })
          }
        }
      } finally {
        setMetaLoading(false)
        setBootstrapRefreshing(false)
      }
      return
    }

    let profileQuery = supabase.from("profiles").select(PUBLIC_PROFILE_SELECT)
    if (lookupByUuid) {
      profileQuery = profileQuery.eq("id", segment)
    } else {
      profileQuery = profileQuery.eq(
        "username",
        normalizeProfileUsername(segment)
      )
    }

    setMetaLoading(true)
    try {
      const { data: prof, error } = await profileQuery.maybeSingle()
      if (error || !prof) return

      setProfile(prof)
      patchProfileSession(segment, { profile: prof })

      await applyProfileMetadata(segment, prof, uid)

      if (lookupByUuid && prof.username) {
        const target = profilePath(prof)
        aliasProfileSession(segment, String(prof.username).trim())
        const qs = searchParams.toString()
        router.replace(qs ? `${target}?${qs}` : target, { scroll: false })
      }
    } finally {
      setMetaLoading(false)
    }
  }

  async function fetchProfile(urlSegment: string, signal?: AbortSignal) {
    const segment = urlSegment.trim()
    const lookupByUuid = isProfileUuidSegment(segment)
    const devProfileDebug =
      process.env.NODE_ENV === "development" ||
      process.env.NEXT_PUBLIC_PROFILE_FETCH_DEBUG === "1"

    if (devProfileDebug) {
      devLog("SUPABASE URL:", process.env.NEXT_PUBLIC_SUPABASE_URL)
      devLog("FETCHING PROFILE SEGMENT:", segment, { lookupByUuid })
    }

    setLastProfileFetchError(null)

    const uid = viewerUser?.id ?? null
    setCurrentUserId(uid)

    if (
      isDemoModeActive() &&
      !isGuestExploreActive() &&
      !isShowcaseUserId(uid)
    ) {
      const demoProf = resolveDemoProfileBySegment(segment)
      if (!demoProf) {
        setProfile(null)
        setRoom(null)
        setAllTrades([])
        setVisibleTradeCount(PAGE_SIZE)
        setFollowersCount(0)
        setFollowingCount(0)
        setIsFollowing(false)
        setIsRequested(false)
        setFollowsYou(false)
        setLoading(false)
        setMetaLoading(false)
        setTradesLoading(false)
        return
      }

      setProfile(demoProf)
      setLoading(false)

      const meta = getDemoProfileMetadata(demoProf.id, uid)
      if (meta) {
        setIsFollowing(meta.following)
        setIsRequested(meta.requested)
        setFollowsYou(meta.profileFollowsYou)
        setFollowersCount(meta.followersN)
        setFollowingCount(meta.followingN)
      }

      writeProfileSession(segment, {
        profile: demoProf,
        room: null,
        roomReady: false,
        followersCount: meta?.followersN ?? 0,
        followingCount: meta?.followingN ?? 0,
        isFollowing: meta?.following ?? false,
        isRequested: meta?.requested ?? false,
        followsYou: meta?.profileFollowsYou ?? false,
        allTrades: [],
        wallPosts: [],
        visibleTradeCount: PAGE_SIZE,
        scrollY: 0,
      })
      setMetaLoading(false)
      return
    }

    if (devProfileDebug) {
      void supabase
        .from("profiles")
        .select(PUBLIC_PROFILE_SELECT)
        .limit(50)
        .then((listProbe) => {
          devLog("PROFILE DEBUG (list up to 50 rows):", {
            rowCount: listProbe.data?.length ?? 0,
            error: listProbe.error,
            sampleIds: listProbe.data?.slice(0, 5).map((r: { id: string }) => r.id),
          })
        })
    }

    const ownHeader = resolveOwnProfileHeaderFromSession(uid, segment)
    if (ownHeader) {
      setProfile(ownHeader)
      setLoading(false)
      writeProfileSession(segment, {
        profile: ownHeader,
        room: null,
        followersCount: 0,
        followingCount: 0,
        isFollowing: false,
        isRequested: false,
        followsYou: false,
        allTrades: [],
        wallPosts: [],
        visibleTradeCount: PAGE_SIZE,
        scrollY: 0,
      })
      setMetaLoading(true)
      try {
        const viewerKey = profileBootstrapViewerKey(uid)
        const bootstrapCached = readProfileBootstrapCache(viewerKey, segment)
        if (bootstrapCached.entry?.loadResult?.profile) {
          applyBootstrapLoadResult(bootstrapCached.entry.loadResult, segment)
        } else if (isBackendV2Enabled("profile")) {
          const loaded = await loadProfileBootstrapWithResilience(supabase, {
            identifier: segment,
            viewerId: uid,
            signal,
          })
          if (loaded.result?.profile) {
            applyBootstrapLoadResult(loaded.result, segment)
          } else {
            const meta = await applyProfileMetadata(segment, ownHeader, uid)
            writeProfileSession(segment, {
              profile: ownHeader,
              room: null,
              roomReady: false,
              followersCount: meta.followersN,
              followingCount: meta.followingN,
              isFollowing: meta.following,
              isRequested: meta.requested,
              followsYou: meta.profileFollowsYou,
              allTrades: [],
              wallPosts: [],
              visibleTradeCount: PAGE_SIZE,
              scrollY: 0,
            })
          }
        } else {
          const meta = await applyProfileMetadata(segment, ownHeader, uid)
          writeProfileSession(segment, {
            profile: ownHeader,
            room: null,
            roomReady: false,
            followersCount: meta.followersN,
            followingCount: meta.followingN,
            isFollowing: meta.following,
            isRequested: meta.requested,
            followsYou: meta.profileFollowsYou,
            allTrades: [],
            wallPosts: [],
            visibleTradeCount: PAGE_SIZE,
            scrollY: 0,
          })
        }
      } finally {
        setMetaLoading(false)
      }
      return
    }

    if (isBackendV2Enabled("profile")) {
      const loaded = await loadProfileBootstrapWithResilience(supabase, {
        identifier: segment,
        viewerId: uid,
        signal,
      })
      if (signal?.aborted) return
      if (loaded.result?.profile) {
        applyBootstrapLoadResult(loaded.result, segment)
        setLoading(false)
        setMetaLoading(false)
        setBootstrapRefreshing(loaded.revalidating)
        return
      }
      if (loaded.transientError) {
        setBootstrapTransientError(true)
        setLoading(false)
        setMetaLoading(false)
        setBootstrapRefreshing(false)
        if (!readProfileHeaderPreview(segment)) {
          setTradesLoading(false)
        }
        return
      }
    }

    let profileQuery = supabase.from("profiles").select(PUBLIC_PROFILE_SELECT)
    if (lookupByUuid) {
      profileQuery = profileQuery.eq("id", segment)
    } else {
      profileQuery = profileQuery.eq(
        "username",
        normalizeProfileUsername(segment)
      )
    }

    const { data: prof, error } = await profileQuery.maybeSingle()

    if (devProfileDebug) {
      devLog("PROFILE DATA:", prof)
      devLog("ERROR:", error)
    }

    if (error) {
      setLastProfileFetchError(
        [error.message, (error as { code?: string }).code]
          .filter(Boolean)
          .join(" ")
      )
    } else if (!prof) {
      setLastProfileFetchError(
        "No row returned (missing id in this DB, or RLS hid the row)."
      )
    }

    if (!prof || error) {
      setProfile(null)
      setRoom(null)
      setAllTrades([])
      setVisibleTradeCount(PAGE_SIZE)
      setFollowersCount(0)
      setFollowingCount(0)
      setIsFollowing(false)
      setIsRequested(false)
      setFollowsYou(false)
      setLoading(false)
      setMetaLoading(false)
      setTradesLoading(false)
      return
    }

    setProfile(prof)
    setLoading(false)

    writeProfileSession(segment, {
      profile: prof,
      room: null,
      followersCount: 0,
      followingCount: 0,
      isFollowing: false,
      isRequested: false,
      followsYou: false,
      allTrades: [],
      wallPosts: [],
      visibleTradeCount: PAGE_SIZE,
      scrollY: 0,
    })

    setMetaLoading(true)
    try {
      const meta = await applyProfileMetadata(segment, prof, uid)
      writeProfileSession(segment, {
        profile: prof,
        room: null,
        roomReady: false,
        followersCount: meta.followersN,
        followingCount: meta.followingN,
        isFollowing: meta.following,
        isRequested: meta.requested,
        followsYou: meta.profileFollowsYou,
        allTrades: [],
        wallPosts: [],
        visibleTradeCount: PAGE_SIZE,
        scrollY: 0,
      })

      if (lookupByUuid && prof.username) {
        const target = profilePath(prof)
        aliasProfileSession(segment, String(prof.username).trim())
        const qs = searchParams.toString()
        router.replace(qs ? `${target}?${qs}` : target, { scroll: false })
      }
    } finally {
      setMetaLoading(false)
    }
  }

  async function handleMessage() {
    if (!currentUserId || !profile || currentUserId === profile.id) return

    if (isDemoModeActive()) {
      router.push(dmThreadPath(profile))
      return
    }

    setMessageBusy(true)
    try {
      const result = await ensureDmConversation(
        supabase,
        currentUserId,
        profile.id,
        { skipGroupFilter: true }
      )

      if (!result.ok) {
        if (result.phase === "conversation") {
          logSupabaseError("handleMessage conversations insert", result.error, {
            table: "conversations",
            query: "insert",
            payload: { id: result.conversationId, is_group: false },
            userId: currentUserId,
            otherUserId: profile.id,
          })
        } else {
          logSupabaseError(
            "handleMessage conversation_participants insert",
            result.error,
            {
              table: "conversation_participants",
              query: "insert",
              payload: [
                { conversation_id: result.conversationId, user_id: currentUserId },
                { conversation_id: result.conversationId, user_id: profile.id },
              ],
              userId: currentUserId,
              conversationId: result.conversationId,
              otherUserId: profile.id,
            }
          )
        }
        return
      }

      router.push(dmThreadPath(profile))
    } finally {
      setMessageBusy(false)
    }
  }

  const handleShareProfile = useCallback(async () => {
    if (!profile) return
    const result = await sharePublicProfile(profile, {
      onCopied: () =>
        toast.success(feedbackToast.copied()),
      onShared: () =>
        toast.success({
          title: "Profile shared",
          message: "Share sheet opened.",
        }),
    })
    if (result === "failed") {
      showBlockingFeedback({
        type: "error",
        message: "Could not share profile. Copy the URL from the address bar.",
      })
    }
  }, [profile, toast])

  function closeFollowModals() {
    setShowFollowers(false)
    setShowFollowing(false)
  }

  function openFollowersModal() {
    if (!profile) return
    setShowFollowing(false)
    setShowFollowers(true)
  }

  function openFollowingModal() {
    if (!profile) return
    setShowFollowers(false)
    setShowFollowing(true)
  }

  const handlePostPublished = useCallback(
    (createdPost: Record<string, unknown>) => {
      if (!currentUserId) return
      void import("@/lib/nativeHaptics").then(({ hapticMedium }) => {
        hapticMedium("submit-post")
      })
      setWallPosts((prev) => {
        const next = upsertProfileWallPost(prev, createdPost)
        patchProfileSession(profileId, {
          wallPosts: next,
          wallPostsReady: true,
          wallPostsHasMore: wallPostsHasMoreRef.current,
          wallPostsCursor: wallPostsCursorRef.current,
        })
        return next
      })
      setLikesByPost((prev) => ({
        ...prev,
        [String(createdPost.id)]: { count: 0, liked: false },
      }))
      setCommentsByPost((prev) => ({
        ...prev,
        [String(createdPost.id)]: [],
      }))
      setPendingRoomShare(null)
      notifyGettingStartedChecklistMaybeCompleted()
    },
    [currentUserId, profileId]
  )

  const handleReelPublished = useCallback(
    async (reelId: string) => {
      if (!profile?.id) return
      const data = await fetchProfileReels(String(profile.id))
      setProfileReels(data)
      setActiveTab("reels")
      const published = data.find((row) => String(row.id) === String(reelId)) ?? null
      if (published) openReelDetail(published)
      toast.success(feedbackToast.reelPublished())
    },
    [fetchProfileReels, openReelDetail, profile?.id, toast]
  )

  const applyReelPatch = useCallback(
    (reelId: string, patch: Partial<ReelRow>) => {
      setProfileReels((prev) =>
        prev.map((row) =>
          String(row.id) === reelId ? { ...row, ...patch } : row
        )
      )
      setSelectedReelDetail((prev: any | null) => {
        if (!prev || String(prev.id) !== reelId) return prev
        return reelDetailFeedItem({ ...prev, ...patch }, profile)
      })
      if (currentUserId) {
        patchFeedReelInSessionsForUser(currentUserId, reelId, patch)
      }
    },
    [currentUserId, profile]
  )

  useEffect(() => {
    function onTradeDeleted(event: Event) {
      const detail = (event as CustomEvent<TradeDeletedDetail>).detail
      const tradeId = String(detail?.tradeId ?? "").trim()
      if (!tradeId) return
      if (
        detail.userId &&
        currentUserId &&
        detail.userId !== currentUserId
      ) {
        return
      }

      setProfileReels((prev) =>
        prev.map((row) => patchReelRowUnlinkedFromTrade(row, tradeId))
      )
      setSelectedReelDetail((prev: any | null) => {
        if (!prev) return prev
        const patched = patchFeedItemUnlinkedFromTrade(prev, tradeId)
        if (patched === prev) return prev
        return reelDetailFeedItem(patched, profile)
      })
      setTradeReelsByTradeId((prev) => {
        if (!(tradeId in prev)) return prev
        const next = { ...prev }
        delete next[tradeId]
        return next
      })
    }

    function onTradeVisibility(event: Event) {
      const detail = (event as CustomEvent<TradeVisibilityDetail>).detail
      const tradeId = String(detail?.tradeId ?? "").trim()
      if (!tradeId) return
      if (
        detail.userId &&
        currentUserId &&
        detail.userId !== currentUserId
      ) {
        return
      }
      const isPublic = detail.isPublic === true

      setProfileReels((prev) =>
        prev.map((row) => patchReelRowTradeVisibility(row, tradeId, isPublic))
      )
      setSelectedReelDetail((prev: any | null) => {
        if (!prev) return prev
        const patched = patchFeedItemTradeVisibility(prev, tradeId, isPublic)
        if (patched === prev) return prev
        return reelDetailFeedItem(patched, profile)
      })
    }

    window.addEventListener(TRADE_DELETED_EVENT, onTradeDeleted)
    window.addEventListener(TRADE_VISIBILITY_EVENT, onTradeVisibility)
    return () => {
      window.removeEventListener(TRADE_DELETED_EVENT, onTradeDeleted)
      window.removeEventListener(TRADE_VISIBILITY_EVENT, onTradeVisibility)
    }
  }, [currentUserId, profile])

  const handleReelSaved = useCallback(
    (reel: ReelRow) => {
      applyReelPatch(String(reel.id), {
        caption: reel.caption,
        updated_at: reel.updated_at,
      })
      setEditingReel(null)
      setOpenMenuId(null)
    },
    [applyReelPatch]
  )

  const handleStartEditReel = useCallback(
    (post: any) => {
      if (!currentUserId || !profile || currentUserId !== profile.id) return
      if (isTradeAttachedReel(post)) return
      setEditingReel({
        id: String(post.id),
        user_id: String(post.user_id),
        caption: post.caption != null ? String(post.caption) : null,
        video_url: String(post.video_url),
        thumbnail_url: String(post.thumbnail_url),
        duration_seconds:
          post.duration_seconds != null ? Number(post.duration_seconds) : null,
        visibility: post.visibility === "private" ? "private" : "public",
        trade_id: null,
        kind: null,
        created_at: String(post.created_at),
        updated_at: String(post.updated_at ?? post.created_at),
      })
      setOpenMenuId(null)
    },
    [currentUserId, profile]
  )

  const handleReplaceReelVideo = useCallback((post: any) => {
    if (!currentUserId || !profile || currentUserId !== profile.id) return
    if (!isTradeAttachedReel(post)) return
    setReplacingReelPost(post)
    setOpenMenuId(null)
    replaceReelInputRef.current?.click()
  }, [currentUserId, profile])

  const handleReplaceReelFileSelected = useCallback(
    async (file: File | null) => {
      if (!file || !replacingReelPost || !currentUserId) return

      const reelId = String(replacingReelPost.id)
      const snapshotPost = replacingReelPost
      setReplacingReelPost(null)

      try {
        await runUpload({
          title: "Uploading Clip",
          execute: async (report) => {
            const result = await replaceTradeReelVideo(supabase, {
              reelId,
              userId: currentUserId,
              file,
              onProgress: report,
            })

            if ("error" in result) {
              throw new Error(result.error)
            }

            const updated = result.reel
            setProfileReels((prev) =>
              prev.map((row) => (String(row.id) === reelId ? updated : row))
            )
            if (updated.trade_id) {
              setTradeReelsByTradeId((prev) => ({
                ...prev,
                [String(updated.trade_id)]: updated,
              }))
            }
            if (selectedReelDetail && String(selectedReelDetail.id) === reelId) {
              setSelectedReelDetail(
                reelDetailFeedItem(updated as Record<string, unknown>, profile)
              )
            }
            applyReelPatch(reelId, updated)
          },
        })
      } catch {
        setReplacingReelPost(snapshotPost)
      }
    },
    [
      applyReelPatch,
      currentUserId,
      profile,
      replacingReelPost,
      runUpload,
      selectedReelDetail,
    ]
  )

  const performDeleteReel = useCallback(
    async (post: any) => {
      if (!currentUserId || !profile || currentUserId !== profile.id) return
      if (String(post.user_id) !== profile.id) return
      if (isExploreWriteBlocked(currentUserId)) {
        requestDemoSignup("delete", currentUserId)
        return
      }

      const reelId = String(post.id)
      const result = await deleteReel(supabase, {
        reelId,
        userId: currentUserId,
      })

      if ("error" in result) {
        toast.error({ message: handleSupabaseError(result.error) })
        return
      }

      setProfileReels((prev) =>
        prev.filter((row) => String(row.id) !== reelId)
      )
      if (post.trade_id) {
        const tradeId = String(post.trade_id)
        setTradeReelsByTradeId((prev) => {
          const next = { ...prev }
          delete next[tradeId]
          return next
        })
      }
      if (selectedReelDetail && String(selectedReelDetail.id) === reelId) {
        setSelectedReelDetail(null)
      }
      removeFeedReelFromSessionsForUser(currentUserId, reelId)
      setOpenMenuId(null)
    },
    [currentUserId, profile, selectedReelDetail, toast]
  )

  const {
    requestDelete: requestDeleteReel,
    confirmModalProps: deleteReelConfirmProps,
  } = useDeleteReelConfirmation(performDeleteReel)

  const posts = wallPosts
  const sortedPosts = useMemo(
    () => sortProfileWallPosts(posts),
    [posts]
  )

  async function loadPostEngagement(postList: any[]) {
    if (!postList.length) {
      return
    }
    const ids = postList.map((p) => p.id)
    const [{ data: likesRows }, { data: commentsRows }] = await Promise.all([
      supabase
        .from("profile_post_likes")
        .select("profile_post_id, user_id")
        .in("profile_post_id", ids),
      queryProfilePostComments((select) =>
        supabase
          .from("profile_post_comments")
          .select(select)
          .in("profile_post_id", ids)
          .order("created_at", { ascending: true })
          .overrideTypes<Record<string, unknown>[], { merge: false }>()
      ),
    ])

    const likesMap: Record<string, { count: number; liked: boolean }> = {}
    for (const id of ids) {
      likesMap[String(id)] = { count: 0, liked: false }
    }
    for (const row of likesRows || []) {
      const key = String(row.profile_post_id)
      if (!likesMap[key]) likesMap[key] = { count: 0, liked: false }
      likesMap[key].count += 1
      if (currentUserId && row.user_id === currentUserId) likesMap[key].liked = true
    }

    const commentsMap: Record<string, any[]> = {}
    for (const id of ids) commentsMap[String(id)] = []
    for (const row of mapProjectedRows(commentsRows, (item) => item)) {
      const key = String(row.profile_post_id)
      if (!commentsMap[key]) commentsMap[key] = []
      commentsMap[key].push(row)
    }

    setLikesByPost((prev) => ({ ...prev, ...likesMap }))
    setCommentsByPost((prev) => ({ ...prev, ...commentsMap }))
  }

  const wallPostIdsKey = useMemo(
    () => posts.map((post) => String(post.id)).join(","),
    [posts]
  )

  const wallEngagementViewerRef = useRef(currentUserId)
  useEffect(() => {
    if (!wallPostIdsKey) return
    const viewerChanged = wallEngagementViewerRef.current !== currentUserId
    wallEngagementViewerRef.current = currentUserId
    const target = viewerChanged
      ? posts
      : posts.filter((post) => likesByPost[String(post.id)] == null)
    if (target.length === 0) return
    void loadPostEngagement(target)
  }, [currentUserId, posts, wallPostIdsKey])

  useEffect(() => {
    const handleClick = () => {
      setOpenMenuId(null)
    }
    window.addEventListener("click", handleClick)
    return () => window.removeEventListener("click", handleClick)
  }, [])

  async function handleLike(id: string, type: "post" | "trade") {
    if (!currentUserId || type !== "post") return
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("like", currentUserId)
      return
    }
    const key = String(id)
    if (likeBusyRef.current.has(key) || likeBusyByPost[key]) return

    likeBusyRef.current.add(key)
    setLikeBusyByPost((prev) => ({ ...prev, [key]: true }))

    try {
      const meta = likesByPost[key] || { count: 0, liked: false }
      const postRow = posts.find((p) => String(p.id) === key)
      const ownerId = profilePostOwnerUserId(postRow ?? { user_id: profile?.id })
      await toggleContentLike(supabase, {
        kind: "profile_post",
        contentId: key,
        userId: currentUserId,
        ownerUserId: ownerId,
        meta,
        onMetaChange: (next) => {
          setLikesByPost((prev) => ({ ...prev, [key]: next }))
        },
      })
    } finally {
      likeBusyRef.current.delete(key)
      setLikeBusyByPost((prev) => ({ ...prev, [key]: false }))
    }
  }

  async function submitComment(
    id: string,
    type: "post" | "trade",
    parentCommentId?: string | null
  ) {
    if (!currentUserId || type !== "post") return
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("comment", currentUserId)
      return
    }
    const key = String(id)
    const text = (commentDraft[key] || "").trim()
    if (!text) return
    if (commentSubmittingRef.current.has(key) || commentSubmitting[key]) return

    commentSubmittingRef.current.add(key)
    setCommentSubmitting((s) => ({ ...s, [key]: true }))

    void import("@/lib/nativeHaptics").then(({ hapticMedium }) => {
      hapticMedium("submit-comment")
    })

    try {
    const postRow = posts.find((p) => String(p.id) === key)
    const existingComments = commentsByPost[key] || []
    const insertPayload = {
      profile_post_id: key,
      user_id: currentUserId,
      content: text,
      ...(parentCommentId ? { parent_comment_id: parentCommentId } : {}),
    } satisfies TableInsert<"profile_post_comments">

    const { data, error } = await supabase
      .from("profile_post_comments")
      .insert(insertPayload)
      .select(PROFILE_POST_COMMENT_INSERT_SELECT)
      .single()
      .overrideTypes<Record<string, unknown> | null, { merge: false }>()
    if (error) return console.error(error)
    const insertedRow = withInsertedProfilePostParentCommentId(
      asJsonObject(data) ?? {},
      parentCommentId
    )
    setCommentsByPost((prev) => ({ ...prev, [key]: [...(prev[key] || []), insertedRow] }))
    setCommentDraft((prev) => ({ ...prev, [key]: "" }))

    const ownerId = profilePostOwnerUserId(postRow ?? { user_id: profile?.id })
    if (ownerId) {
      await insertProfilePostCommentNotifications(supabase, {
        profilePostId: key,
        commentId: String(insertedRow.id),
        ownerUserId: ownerId,
        senderUserId: currentUserId,
        content: text,
        parentCommentId,
        existingComments,
      })
    }
    } finally {
      commentSubmittingRef.current.delete(key)
      setCommentSubmitting((s) => ({ ...s, [key]: false }))
    }
  }

  async function submitProfileWallPostComment(
    post: any,
    text: string,
    parentCommentId?: string | null
  ): Promise<boolean> {
    if (!currentUserId) return false
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("comment", currentUserId)
      return false
    }
    const key = String(post.id)
    const trimmed = (text || "").trim()
    if (!trimmed) return false
    if (commentSubmittingRef.current.has(key) || commentSubmitting[key]) return false

    commentSubmittingRef.current.add(key)
    setCommentSubmitting((s) => ({ ...s, [key]: true }))

    try {
      const existingComments = commentsByPost[key] || []
      const insertPayload = {
        profile_post_id: key,
        user_id: currentUserId,
        content: trimmed,
        ...(parentCommentId ? { parent_comment_id: parentCommentId } : {}),
      } satisfies TableInsert<"profile_post_comments">

      const { data, error } = await supabase
        .from("profile_post_comments")
        .insert(insertPayload)
        .select(PROFILE_POST_COMMENT_INSERT_SELECT)
        .single()
        .overrideTypes<Record<string, unknown> | null, { merge: false }>()
      if (error) {
        console.error(error)
        return false
      }
      const insertedRow = withInsertedProfilePostParentCommentId(
        asJsonObject(data) ?? {},
        parentCommentId
      )
      setCommentsByPost((prev) => ({
        ...prev,
        [key]: [...(prev[key] || []), insertedRow],
      }))

      const ownerId = profilePostOwnerUserId(post)
      if (ownerId) {
        await insertProfilePostCommentNotifications(supabase, {
          profilePostId: key,
          commentId: String(insertedRow.id),
          ownerUserId: ownerId,
          senderUserId: currentUserId,
          content: trimmed,
          parentCommentId,
          existingComments,
        })
      }
      return true
    } finally {
      commentSubmittingRef.current.delete(key)
      setCommentSubmitting((s) => ({ ...s, [key]: false }))
    }
  }

  const buildAchievementPostStub = useCallback(
    (achievement: Achievement, postId: string, createdAt?: string | null) => ({
      id: postId,
      feedKind: "achievement" as const,
      user_id: profile?.id,
      achievement_id: achievement.id,
      created_at: createdAt ?? achievement.created_at ?? achievement.achieved_at,
      achievements: achievement,
      profiles: {
        username: profile?.username ?? null,
        avatar_url: profile?.avatar_url ?? null,
      },
    }),
    [profile?.avatar_url, profile?.id, profile?.username]
  )

  const openAchievementPostModal = useCallback(
    (post: any, focusComments = false) => {
      const postId = String(post.id)
      if (focusComments) {
        feedOpenCommentsRef.current[postId] = true
      }
      setSelectedAchievementPostDetail(post)
    },
    []
  )

  async function handleAchievementLike(postId: string) {
    if (!currentUserId) return
    const key = String(postId)
    if (likeBusyRef.current.has(key) || likeBusyByPost[key]) return

    likeBusyRef.current.add(key)
    setLikeBusyByPost((prev) => ({ ...prev, [key]: true }))

    try {
      const meta = likesByPost[key] || { count: 0, liked: false }
      const ownerId = profile?.id ? String(profile.id) : null
      await toggleContentLike(supabase, {
        kind: "achievement_post",
        contentId: key,
        userId: currentUserId,
        ownerUserId: ownerId,
        meta,
        onMetaChange: (next) => {
          setLikesByPost((prev) => ({ ...prev, [key]: next }))
        },
      })
    } finally {
      likeBusyRef.current.delete(key)
      setLikeBusyByPost((prev) => ({ ...prev, [key]: false }))
    }
  }

  async function submitAchievementPostComment(
    post: any,
    text: string,
    parentCommentId?: string | null
  ) {
    if (!currentUserId) return false
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("comment", currentUserId)
      return false
    }
    const key = String(post.id)
    const trimmed = (text || "").trim()
    if (!trimmed) return false
    if (commentSubmittingRef.current.has(key) || commentSubmitting[key]) return false

    commentSubmittingRef.current.add(key)
    setCommentSubmitting((s) => ({ ...s, [key]: true }))

    try {
      const existingComments = commentsByPost[key] || []
      const insertPayload = {
        achievement_post_id: key,
        user_id: currentUserId,
        content: trimmed,
        ...(parentCommentId ? { parent_comment_id: parentCommentId } : {}),
      } satisfies TableInsert<"achievement_post_comments">

      const { data, error } = await supabase
        .from("achievement_post_comments")
        .insert(insertPayload)
        .select(ACHIEVEMENT_POST_COMMENT_INSERT_SELECT)
        .single()
        .overrideTypes<Record<string, unknown> | null, { merge: false }>()

      if (error) {
        console.error(error)
        return false
      }

      const insertedRow = withInsertedAchievementPostParentCommentId(
        asJsonObject(data) ?? {},
        parentCommentId
      )
      setCommentsByPost((prev) => ({
        ...prev,
        [key]: [...(prev[key] || []), insertedRow],
      }))

      const ownerId = achievementPostOwnerUserId(post)
      if (ownerId) {
        await insertAchievementPostCommentNotifications(supabase, {
          achievementPostId: key,
          commentId: String(insertedRow.id),
          ownerUserId: ownerId,
          senderUserId: currentUserId,
          content: trimmed,
          parentCommentId,
          existingComments,
        })
      }

      return true
    } finally {
      commentSubmittingRef.current.delete(key)
      setCommentSubmitting((s) => ({ ...s, [key]: false }))
    }
  }

  async function handleReelLike(postId: string) {
    if (!currentUserId) return
    const key = String(postId)
    if (likeBusyRef.current.has(key) || likeBusyByPost[key]) return

    likeBusyRef.current.add(key)
    setLikeBusyByPost((prev) => ({ ...prev, [key]: true }))

    try {
      const meta = likesByPost[key] || { count: 0, liked: false }
      const ownerId = profile?.id ? String(profile.id) : null

      await toggleReelLike(supabase, {
        reelId: key,
        userId: currentUserId,
        ownerUserId: ownerId,
        meta,
        onMetaChange: (next) => {
          setLikesByPost((prev) => ({ ...prev, [key]: next }))
        },
      })
    } finally {
      likeBusyRef.current.delete(key)
      setLikeBusyByPost((prev) => ({ ...prev, [key]: false }))
    }
  }

  async function submitReelComment(
    post: any,
    text: string,
    parentCommentId?: string | null
  ) {
    if (!currentUserId) return false
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("comment", currentUserId)
      return false
    }
    const key = String(post.id)
    const trimmed = (text || "").trim()
    if (!trimmed) return false
    if (commentSubmittingRef.current.has(key) || commentSubmitting[key]) return false

    commentSubmittingRef.current.add(key)
    setCommentSubmitting((s) => ({ ...s, [key]: true }))

    try {
      const existingComments = commentsByPost[key] || []
      const insertPayload = {
        reel_id: key,
        user_id: currentUserId,
        content: trimmed,
        ...(parentCommentId ? { parent_comment_id: parentCommentId } : {}),
      } satisfies TableInsert<"reel_comments">

      const { data, error } = await supabase
        .from("reel_comments")
        .insert(insertPayload)
        .select(REEL_COMMENT_INSERT_SELECT)
        .single()
        .overrideTypes<Record<string, unknown> | null, { merge: false }>()

      if (error) {
        console.error(error)
        return false
      }

      const insertedRow = withInsertedReelParentCommentId(
        asJsonObject(data) ?? {},
        parentCommentId
      )
      setCommentsByPost((prev) => ({
        ...prev,
        [key]: [...(prev[key] || []), insertedRow],
      }))

      const ownerId = profile?.id ? String(profile.id) : null
      if (ownerId) {
        await insertReelCommentNotifications(supabase, {
          reelId: key,
          commentId: String(insertedRow.id),
          ownerUserId: ownerId,
          senderUserId: currentUserId,
          content: trimmed,
          parentCommentId,
          existingComments,
        })
      }

      return true
    } finally {
      commentSubmittingRef.current.delete(key)
      setCommentSubmitting((s) => ({ ...s, [key]: false }))
    }
  }

  function handleShareAchievement(achievement: Achievement, postId: string) {
    setSharePost(buildAchievementPostStub(achievement, postId))
  }

  async function deleteComment(comment: any) {
    if (!currentUserId) {
      devWarn("[comment-delete] aborted: no user")
      return false
    }
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("delete", currentUserId)
      return false
    }
    if (String(comment.user_id) !== String(currentUserId)) {
      devWarn("[comment-delete] aborted: not author", {
        commentUserId: comment.user_id,
        currentUserId,
      })
      return false
    }

    const commentId = String(comment.id)
    const profilePostId = comment.profile_post_id
      ? String(comment.profile_post_id)
      : null
    const achievementPostId = comment.achievement_post_id
      ? String(comment.achievement_post_id)
      : null
    const reelId = comment.reel_id ? String(comment.reel_id) : null
    const postId = comment.post_id ? String(comment.post_id) : null
    const tradeId = comment.trade_id ? String(comment.trade_id) : null

    let result:
      | Awaited<ReturnType<typeof deleteProfilePostComment>>
      | Awaited<ReturnType<typeof deleteAchievementPostComment>>
      | Awaited<ReturnType<typeof deleteReelComment>>
      | Awaited<ReturnType<typeof deleteFeedComment>>
      | Awaited<ReturnType<typeof deleteTradeComment>>
    let stateKey: string

    if (profilePostId) {
      result = await deleteProfilePostComment(supabase, {
        id: commentId,
        user_id: currentUserId,
        content: comment.content,
        profile_post_id: profilePostId,
      })
      stateKey = profilePostId
    } else if (achievementPostId) {
      result = await deleteAchievementPostComment(supabase, {
        id: commentId,
        user_id: currentUserId,
        content: comment.content,
        achievement_post_id: achievementPostId,
      })
      stateKey = achievementPostId
    } else if (reelId) {
      result = await deleteReelComment(supabase, {
        id: commentId,
        user_id: currentUserId,
        content: comment.content,
        reel_id: reelId,
      })
      stateKey = reelId
    } else if (postId) {
      result = await deleteFeedComment(supabase, {
        id: commentId,
        user_id: currentUserId,
        content: comment.content,
        post_id: postId,
      })
      stateKey = postId
    } else if (tradeId) {
      result = await deleteTradeComment(supabase, {
        id: commentId,
        user_id: currentUserId,
        content: comment.content,
        trade_id: tradeId,
      })
      stateKey = tradeId
    } else {
      console.error("[comment-delete] aborted: missing comment target", comment)
      return false
    }

    const { error, deleted } = result

    if (error || !deleted) {
      console.error("[comment-delete] failed", {
        commentId,
        userId: currentUserId,
        profilePostId,
        achievementPostId,
        postId,
        tradeId,
        error,
      })
      toast.error({ message: handleSupabaseError(error) })
      return false
    }

    setCommentsByPost((prev) => ({
      ...prev,
      [stateKey]: filterCommentsAfterDelete(prev[stateKey] ?? [], commentId),
    }))

    if (feedDeepLinkPost && String(feedDeepLinkPost.id) === stateKey) {
      setFeedDeepLinkComments((prev) =>
        filterCommentsAfterDelete(prev, commentId)
      )
    }

    devLog("[comment-delete] local state updated", {
      commentId,
      stateKey,
    })

    return true
  }

  async function togglePinComment(comment: any, pinned: boolean) {
    if (!currentUserId) return false
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("edit", currentUserId)
      return false
    }
    if (comment.parent_comment_id) return false

    const target = resolveCommentPinTarget(comment)
    if (!target) {
      console.error("[comment-pin] aborted: missing comment target", comment)
      return false
    }

    const ownerId = profile?.id ?? null
    if (
      !canPinComment({
        viewerUserId: currentUserId,
        contentOwnerUserId: ownerId,
      })
    ) {
      return false
    }

    const commentId = String(comment.id)
    let previous: any[] = []
    setCommentsByPost((prev) => {
      previous = prev[target.stateKey] ?? []
      return {
        ...prev,
        [target.stateKey]: applyPinnedCommentState(previous, commentId, pinned),
      }
    })

    if (feedDeepLinkPost && String(feedDeepLinkPost.id) === target.stateKey) {
      setFeedDeepLinkComments((prev) =>
        applyPinnedCommentState(prev, commentId, pinned)
      )
    }

    const { error } = await pinCommentByKind(supabase, target.kind, {
      commentId,
      pinned,
      parentCommentId: comment.parent_comment_id ?? null,
    })

    if (error) {
      setCommentsByPost((prev) => ({
        ...prev,
        [target.stateKey]: previous,
      }))
      if (feedDeepLinkPost && String(feedDeepLinkPost.id) === target.stateKey) {
        setFeedDeepLinkComments(previous)
      }
      toast.error({ message: handleSupabaseError(error) })
      return false
    }

    return true
  }

  function handleDeletePost(postId: string) {
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("delete", currentUserId)
      return
    }
    askConfirm({
      title: "Delete this post?",
      description: "This cannot be undone.",
      confirmLabel: "Delete post",
      destructive: true,
      onConfirm: async () => {
        const { error } = await supabase
          .from("profile_posts")
          .delete()
          .eq("id", postId)

        if (error) {
          console.error(error)
          throw error
        }

        setWallPosts((prev) => {
          const next = removeProfileWallPost(prev, postId)
          patchProfileSession(profileId, {
            wallPosts: next,
            wallPostsHasMore: wallPostsHasMoreRef.current,
            wallPostsCursor: wallPostsCursorRef.current,
          })
          return next
        })
        setOpenMenuId(null)
      },
    })
  }

  async function handleUpdatePost() {
    if (!editingPost) return
    const { error } = await supabase
      .from("profile_posts")
      .update({ content: editContent })
      .eq("id", editingPost.id)

    if (error) {
      console.error(error)
      return
    }

    setWallPosts((prev) => {
      const next = patchProfileWallPost(prev, String(editingPost.id), {
        content: editContent,
      })
      patchProfileSession(profileId, {
        wallPosts: next,
        wallPostsHasMore: wallPostsHasMoreRef.current,
        wallPostsCursor: wallPostsCursorRef.current,
      })
      return next
    })
    setEditingPost(null)
  }

  async function handlePinPost(post: any) {
    const { error } = await supabase
      .from("profile_posts")
      .update({ is_pinned: !post.is_pinned })
      .eq("id", post.id)

    if (error) {
      console.error(error)
      return
    }

    setWallPosts((prev) => {
      const next = patchProfileWallPost(prev, String(post.id), {
        is_pinned: !post.is_pinned,
      })
      patchProfileSession(profileId, {
        wallPosts: next,
        wallPostsHasMore: wallPostsHasMoreRef.current,
        wallPostsCursor: wallPostsCursorRef.current,
      })
      return next
    })
    setOpenMenuId(null)
  }

  function handleSharePost(post: any) {
    setSharePost(post)
  }

  async function handleSavePost(postId: string) {
    if (!currentUserId) return
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("save", currentUserId)
      return
    }
    setOpenMenuId(null)
    const { error } = await supabase.from("saved_posts").insert({
      user_id: currentUserId,
      post_id: postId,
    })
    if (error && error.code !== "23505") {
      console.error(error)
      toast.error({ message: "Could not save post." })
    }
  }

  function openEditTradeModal(trade: any) {
    setEditingTrade({ ...trade })
  }

  async function handlePinTrade(trade: any) {
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("edit", currentUserId)
      return
    }
    const nextPinned = !trade.is_pinned
    const prevPinned = trade.is_pinned
    setAllTrades((prev) =>
      prev.map((t) =>
        String(t.id) === String(trade.id) ? { ...t, is_pinned: nextPinned } : t
      )
    )
    setAnalyticsTradeRows((prev) =>
      prev.map((t) =>
        String(t.id) === String(trade.id) ? { ...t, is_pinned: nextPinned } : t
      )
    )

    const { error } = await supabase
      .from("trades")
      .update({ is_pinned: nextPinned })
      .eq("id", trade.id)

    if (error) {
      console.error(error)
      setAllTrades((prev) =>
        prev.map((t) =>
          String(t.id) === String(trade.id) ? { ...t, is_pinned: prevPinned } : t
        )
      )
      setAnalyticsTradeRows((prev) =>
        prev.map((t) =>
          String(t.id) === String(trade.id) ? { ...t, is_pinned: prevPinned } : t
        )
      )
    }
  }

  async function handleToggleShowcasePinAchievement(achievement: Achievement) {
    if (!profile?.id || !currentUserId || currentUserId !== profile.id) return
    if (isExploreWriteBlocked(currentUserId)) {
      requestDemoSignup("edit", currentUserId)
      return
    }
    const achievementId = String(achievement.id)
    const wasPinned = isAchievementShowcasePinned(
      achievementId,
      profilePinnedAchievementPositions
    )
    setPinBusyAchievementId(achievementId)
    try {
      const { error } = wasPinned
        ? await unpinProfileContent(supabase, "achievement", achievementId)
        : await pinProfileContent(supabase, "achievement", achievementId)
      if (error) {
        console.error(error)
        if (isProfilePinLimitError(error.message, error.code)) {
          showBlockingFeedback({
            type: "info",
            message:
              "You can pin up to 3 items on your profile (trades, posts, or achievements).",
          })
        } else {
          showBlockingFeedback({
            type: "error",
            message: wasPinned
              ? "Could not unpin this achievement."
              : "Could not pin this achievement.",
          })
        }
        return
      }
      const profileUserId = String(profile.id)
      const { rows, error: reloadError } = await fetchProfilePinnedContentRows(
        supabase,
        profileUserId
      )
      if (reloadError) {
        console.error(reloadError)
        return
      }
      if (String(profile.id) !== profileUserId) return
      const sets = profilePinnedSetsFromRows(rows)
      setProfilePinnedAchievementPositions(new Map(sets.achievements))
    } finally {
      setPinBusyAchievementId(null)
    }
  }

  const emptyFollowSet = useMemo(() => new Set<string>(), [])

  const profileFollowingIds = useMemo(() => {
    if (!profile?.id || !isFollowing) return emptyFollowSet
    return new Set([profile.id])
  }, [profile?.id, isFollowing, emptyFollowSet])

  const profileRequestedIds = useMemo(() => {
    if (!profile?.id || !isRequested) return emptyFollowSet
    return new Set([profile.id])
  }, [profile?.id, isRequested, emptyFollowSet])

  const profileFollowsYouIds = useMemo(() => {
    if (!profile?.id || !followsYou) return emptyFollowSet
    return new Set([profile.id])
  }, [profile?.id, followsYou, emptyFollowSet])

  const retryProfileBootstrap = useCallback(async () => {
    if (!profileId) return
    setBootstrapTransientError(false)
    setBootstrapRefreshing(true)
    try {
      const loaded = await loadProfileBootstrapWithResilience(supabase, {
        identifier: profileId,
        viewerId: currentUserId,
        forceNetwork: true,
      })
      if (loaded.result?.profile) {
        applyBootstrapLoadResult(loaded.result, profileId)
      } else if (loaded.transientError) {
        setBootstrapTransientError(true)
      }
    } finally {
      setBootstrapRefreshing(false)
    }
  }, [applyBootstrapLoadResult, currentUserId, profileId])

  const handleProfileFollowingChange = useCallback(
    async (_targetId: string, following: boolean) => {
      setIsFollowing(following)
      if (!profile) return

      // Follow graph changed — drop session caches so modals stay accurate.
      invalidateFollowListCache(profile.id)
      if (currentUserId) invalidateFollowListCache(currentUserId)
      invalidateProfileBootstrapCache({
        viewerKey: profileBootstrapViewerKey(currentUserId),
        profileId: String(profile.id),
        identifier: String(profile.username ?? profile.id),
      })

      if (!following && profile.is_private === true) {
        setAllTrades([])
        setVisibleTradeCount(PAGE_SIZE)
      } else if (following && profile.is_private === true) {
        setVisibleTradeCount(PAGE_SIZE)
      }

      const { count: followersN } = await supabase
        .from("followers")
        .select("*", { count: "exact", head: true })
        .eq("following_id", profile.id)

      setFollowersCount(followersN ?? 0)
    },
    [profile, currentUserId]
  )

  const handleProfileRequestedChange = useCallback(
    (_targetId: string, requested: boolean) => {
      setIsRequested(requested)
    },
    []
  )

  const refreshProfileFollowCounts = useCallback(async () => {
    if (!profile?.id) return
    invalidateFollowListCache(profile.id)
    if (currentUserId) invalidateFollowListCache(currentUserId)

    const [{ count: followersN }, { count: followingN }] = await Promise.all([
      supabase
        .from("followers")
        .select("*", { count: "exact", head: true })
        .eq("following_id", profile.id),
      supabase
        .from("followers")
        .select("*", { count: "exact", head: true })
        .eq("follower_id", profile.id),
    ])

    setFollowersCount(followersN ?? 0)
    setFollowingCount(followingN ?? 0)
  }, [profile?.id, currentUserId])

  const clearProfileQueryParams = useCallback(() => {
    if (!profile) return
    router.replace(profilePath(profile), { scroll: false })
  }, [profile, router])

  const loadFeedPostEngagement = useCallback(
    async (postId: string, openComments = false) => {
      const [{ data: likesRows }, { data: commentsRows }] = await Promise.all([
        supabase.from("likes").select("post_id, user_id").eq("post_id", postId),
        queryFeedComments((select) =>
          supabase
            .from("comments")
            .select(select)
            .eq("post_id", postId)
            .order("created_at", { ascending: true })
            .overrideTypes<Record<string, unknown>[], { merge: false }>()
        ),
      ])

      let count = 0
      let liked = false
      for (const row of likesRows || []) {
        count += 1
        if (currentUserId && row.user_id === currentUserId) liked = true
      }

      setFeedDeepLinkLikeMeta({ count, liked })
      setFeedDeepLinkComments(mapProjectedRows(commentsRows, (row) => row))
      if (openComments) {
        feedOpenCommentsRef.current[postId] = true
      }
    },
    [currentUserId]
  )

  const openFeedPostDeepLink = useCallback(
    async (postId: string, openComments = false) => {
      if (!profile?.id || !canViewTrades) {
        clearProfileQueryParams()
        return
      }

      const { data: feedPost, error } = await supabase
        .from("posts")
        .select(FEED_POSTS_SELECT)
        .eq("id", postId)
        .maybeSingle()
        .overrideTypes<Record<string, unknown> | null, { merge: false }>()

      const feedPostRow = asJsonObject(feedPost)
      if (error || !feedPostRow) {
        clearProfileQueryParams()
        return
      }

      const tradeJoin = feedPostRow.trades
      const tradeRow = tradeJoin
        ? Array.isArray(tradeJoin)
          ? (tradeJoin[0] as Record<string, unknown> | undefined)
          : (tradeJoin as Record<string, unknown>)
        : null
      const ownerId = tradeRow?.user_id ?? feedPostRow.user_id
      if (ownerId && profile?.id && String(ownerId) !== String(profile.id)) {
        clearProfileQueryParams()
        return
      }

      await loadFeedPostEngagement(postId, openComments)
      setFeedDeepLinkPost(feedPostRow)
      clearProfileQueryParams()
    },
    [canViewTrades, clearProfileQueryParams, loadFeedPostEngagement, profile?.id]
  )

  const openTradeDeepLink = useCallback(
    async (tradeId: string) => {
      if (!profile?.id || !canViewTrades) {
        clearProfileQueryParams()
        return
      }

      setActiveTab("trades")

      let trade =
        trades.find((row) => String(row.id) === tradeId) ??
        allTrades.find((row) => String(row.id) === tradeId)

      if (!trade) {
        const isOwner =
          currentUserId != null && String(currentUserId) === String(profile.id)
        const { data, error } = await supabase
          .from(tradeListRelationForProfileViewer(isOwner))
          .select(tradeListSelectForProfileViewer(isOwner))
          .eq("id", tradeId)
          .eq("user_id", profile.id)
          .eq("is_public", true)
          .maybeSingle()
          .overrideTypes<Record<string, unknown> | null, { merge: false }>()

        const tradeRow = asJsonObject(data)
        if (error || !tradeRow) {
          clearProfileQueryParams()
          return
        }
        trade = sanitizeTradeForViewer(tradeRow, { isOwner })
        setAllTrades((prev) => mergeUniqueById(prev, [trade]))
      }

      setSelectedTradeDetail({ ...trade, currentUserId })
      scrollToProfileTarget(`trade-${tradeId}`)
      clearProfileQueryParams()
    },
    [
      allTrades,
      canViewTrades,
      clearProfileQueryParams,
      currentUserId,
      profile?.id,
      trades,
    ]
  )

  const openProfilePostDeepLink = useCallback(
    (postId: string, focusComments = false) => {
      const wallPost = wallPosts.find((row) => String(row.id) === postId)
      if (!wallPost) return false

      setActiveTab("posts")
      setPostDetailFocusComments(focusComments)
      setSelectedPostDetail(wallPost)
      clearProfileQueryParams()
      return true
    },
    [clearProfileQueryParams, wallPosts]
  )

  const openAchievementPostDeepLink = useCallback(
    async (postId: string, focusComments = false) => {
      const achievement = achievements.find(
        (row) => achievementPostIds[String(row.id)] === postId
      )

      if (achievement) {
        setActiveTab("achievements")
        openAchievementPostModal(
          buildAchievementPostStub(achievement, postId),
          focusComments
        )
        clearProfileQueryParams()
        return true
      }

      const fetched = await fetchAchievementPostById(supabase, postId)
      if (!fetched || String(fetched.user_id) !== String(profile?.id ?? "")) {
        return false
      }

      const { likesMap, commentsMap } = await loadAchievementPostEngagementMaps(
        supabase,
        [postId],
        currentUserId
      )
      setLikesByPost((prev) => ({ ...prev, ...likesMap }))
      setCommentsByPost((prev) => ({ ...prev, ...commentsMap }))

      setActiveTab("achievements")
      openAchievementPostModal(fetched, focusComments)
      clearProfileQueryParams()
      return true
    },
    [
      achievementPostIds,
      achievements,
      buildAchievementPostStub,
      clearProfileQueryParams,
      currentUserId,
      openAchievementPostModal,
      profile?.id,
    ]
  )

  useEffect(() => {
    if (!profile?.id || loading) return

    const postParam = searchParams.get("post")?.trim()
    const achievementParam = searchParams.get("achievement")?.trim()
    const reelParam = searchParams.get("reel")?.trim()
    const tradeParam = searchParams.get("trade")?.trim()
    const openComments = searchParams.get("comments") === "1"
    const tabParam = searchParams.get("tab")?.trim()
    const requestedTab =
      reelParam
        ? "reels"
        : postParam
          ? "posts"
          : achievementParam
            ? "achievements"
            : tradeParam
              ? "trades"
              : tabParam
    if (
      requestedTab === "trades" ||
      requestedTab === "reels" ||
      requestedTab === "posts" ||
      requestedTab === "calendar" ||
      requestedTab === "stats" ||
      requestedTab === "achievements"
    ) {
      setActiveTab(requestedTab)
    }
    if (postParam && !wallPostsReady) return
    if (reelParam && !profileReelsReady) return
    const key = reelParam
      ? `reel:${reelParam}:${openComments ? "1" : "0"}`
      : achievementParam
      ? `achievement:${achievementParam}:${openComments ? "1" : "0"}`
      : postParam
      ? `post:${postParam}:${openComments ? "1" : "0"}`
      : tradeParam
        ? `trade:${tradeParam}`
        : null

    if (!key || deepLinkHandledRef.current === key) return
    deepLinkHandledRef.current = key

    void (async () => {
      if (reelParam) {
        setActiveTab("reels")
        const reel =
          profileReels.find((row) => String(row.id) === reelParam) ?? null
        if (reel) {
          openReelDetail(reel, openComments)
        }
        return
      }

      if (achievementParam) {
        await openAchievementPostDeepLink(achievementParam, openComments)
        return
      }

      if (postParam) {
        if (openProfilePostDeepLink(postParam, openComments)) return
        if (profile?.id && canViewTrades) {
          try {
            const fetched = await fetchProfileWallPostById(
              supabase,
              String(profile.id),
              postParam
            )
            if (
              fetched &&
              isCurrentProfileWallPostsRequest(String(fetched.user_id), profile.id)
            ) {
              setWallPosts((prev) => upsertProfileWallPost(prev, fetched))
              setActiveTab("posts")
              setPostDetailFocusComments(openComments)
              setSelectedPostDetail(fetched)
              clearProfileQueryParams()
              return
            }
          } catch (error) {
            console.error("profile_posts deep link:", error)
          }
        }
        await openFeedPostDeepLink(postParam, openComments)
        return
      }

      if (tradeParam) {
        await openTradeDeepLink(tradeParam)
      }
    })()
  }, [
    canViewTrades,
    loading,
    openFeedPostDeepLink,
    openProfilePostDeepLink,
    openAchievementPostDeepLink,
    openReelDetail,
    openTradeDeepLink,
    profile?.id,
    profileReels,
    profileReelsReady,
    searchParams,
    wallPostsReady,
  ])

  useEffect(() => {
    if (!profile?.id || !currentUserId || loading) return
    if (searchParams.get("followers") !== "1") return
    if (String(profile.id) !== String(currentUserId)) return

    void openFollowersModal()
    clearProfileQueryParams()
  }, [
    clearProfileQueryParams,
    currentUserId,
    loading,
    profile?.id,
    searchParams,
  ])

  useEffect(() => {
    if (!profile?.id || !currentUserId || loading) return
    if (searchParams.get("createPost") !== "1") return
    if (String(profile.id) !== String(currentUserId)) return

    const roomId = searchParams.get("shareRoom")?.trim() ?? ""

    async function openComposer() {
      setActiveTab("posts")

      if (roomId) {
        let draft: PendingRoomShareDraft | null = null

        try {
          const cached = sessionStorage.getItem("pendingRoomShareDraft")
          if (cached) {
            const parsed = JSON.parse(cached) as PendingRoomShareDraft
            if (parsed?.roomId === roomId) {
              draft = parsed
              sessionStorage.removeItem("pendingRoomShareDraft")
            }
          }
        } catch {
          // ignore invalid session draft
        }

        if (!draft) {
          const { data, error } = await supabase
            .from("rooms")
            .select("id, name, description, image_url")
            .eq("id", roomId)
            .maybeSingle()

          if (error || !data) {
            showBlockingFeedback(
              persistentError(
                "Room Unavailable",
                "Could not load this room for sharing."
              )
            )
            clearProfileQueryParams()
            return
          }

          draft = pendingRoomShareFromRoom(data)
        }

        setPendingRoomShare(draft)
      }

      openCreatePostModal()
      clearProfileQueryParams()
    }

    void openComposer()
  }, [
    clearProfileQueryParams,
    currentUserId,
    loading,
    openCreatePostModal,
    profile?.id,
    searchParams,
    toast,
  ])

  const toggleFeedDeepLinkLike = useCallback(
    async (post: any) => {
      if (!currentUserId || feedDeepLinkLikeBusyRef.current) return
      const pid = String(post.id)
      const meta = feedDeepLinkLikeMeta
      const ownerId = postTradeOwnerUserId(post)

      feedDeepLinkLikeBusyRef.current = true

      try {
      if (meta.liked) {
        const { error } = await supabase
          .from("likes")
          .delete()
          .eq("post_id", pid)
          .eq("user_id", currentUserId)
        if (error) return
        if (ownerId) {
          refreshLikeNotificationUi()
        }
        setFeedDeepLinkLikeMeta({
          count: Math.max(0, meta.count - 1),
          liked: false,
        })
        return
      }

      const { error } = await supabase
        .from("likes")
        .insert({ post_id: pid, user_id: currentUserId })
      if (error) return
      setFeedDeepLinkLikeMeta({ count: meta.count + 1, liked: true })

      if (ownerId && String(ownerId) !== currentUserId) {
        await ensureLikeNotification(supabase, {
          recipientUserId: String(ownerId),
          senderUserId: currentUserId,
          target: { kind: "post", postId: pid, tradeId: post.trade_id ?? null },
        })
      }
      } finally {
        feedDeepLinkLikeBusyRef.current = false
      }
    },
    [currentUserId, feedDeepLinkLikeMeta]
  )

  const submitFeedDeepLinkComment = useCallback(
    async (post: any, text: string) => {
      if (!currentUserId || feedDeepLinkCommentSubmittingRef.current) return false
      const pid = String(post.id)
      const trimmed = (text || "").trim()
      if (!trimmed) return false

      feedDeepLinkCommentSubmittingRef.current = true
      setFeedDeepLinkCommentSubmitting(true)

      try {
      const { data, error } = await supabase
        .from("comments")
        .insert({
          post_id: pid,
          user_id: currentUserId,
          content: trimmed,
        })
        .select(FEED_COMMENT_INSERT_SELECT)
        .single()

      if (error) {
        console.error(error)
        return false
      }

      setFeedDeepLinkComments((prev) => [...prev, data])

      const ownerId = postTradeOwnerUserId(post)
      await ensureCommentNotificationsForInsert(supabase, {
        commentId: String(data.id),
        senderUserId: currentUserId,
        content: trimmed,
        target: { kind: "post", postId: pid, tradeId: post.trade_id ?? null },
        ownerUserId: ownerId,
        existingComments: feedDeepLinkComments,
      })

      return true
      } finally {
        feedDeepLinkCommentSubmittingRef.current = false
        setFeedDeepLinkCommentSubmitting(false)
      }
    },
    [currentUserId, feedDeepLinkComments]
  )

  const streakEquity = useMemo(
    () =>
      statisticsModes
        ? mapProfileStatisticsMode(statisticsModes.all).equityData
        : null,
    [statisticsModes]
  )

  const bootstrapOverviewStats = useMemo(
    () =>
      bootstrapPublicStats
        ? overviewStatsFromBootstrapPublicStats(bootstrapPublicStats)
        : null,
    [bootstrapPublicStats]
  )

  const {
    sortedTrades,
    overviewStatsVisible,
    publicHeaderStatsOnly,
    overviewTotalTrades,
    overviewWinRate,
    overviewTotalPnL,
    overviewAvgRR,
    overviewPayoutTotal,
    overviewProfitFactor,
    currentStreakLabel,
  } = useProfileStatistics({
    visibleTrades: trades,
    analyticsTradeRows,
    summaryTrades,
    bootstrapOverviewStats,
    selectedMode,
    canViewTrades,
    analyticsTradesReady,
    analyticsTradesLoading,
    summaryReady,
    achievements,
    achievementsReady,
    fetchedOverviewPayoutTotal,
    streakEquity,
  })

  useEffect(() => {
    if (!canViewTrades || sortedTrades.length === 0) {
      setFeedPostIdByTradeId({})
      return
    }
    const tradeIds = [
      ...new Set(
        sortedTrades
          .map((row) => (row.id != null ? String(row.id) : ""))
          .filter((id) => id !== "")
      ),
    ].slice(0, 120)
    let cancelled = false
    void supabase
      .from("posts")
      .select("id, trade_id")
      .in("trade_id", tradeIds)
      .then(({ data, error }) => {
        if (cancelled || error) return
        const map: Record<string, string> = {}
        for (const row of data ?? []) {
          const tradeId =
            row.trade_id != null ? String(row.trade_id) : ""
          const postId = row.id != null ? String(row.id) : ""
          if (tradeId && postId) map[tradeId] = postId
        }
        setFeedPostIdByTradeId(map)
      })
    return () => {
      cancelled = true
    }
  }, [canViewTrades, sortedTrades])

  const overviewPostsCount = useMemo(() => {
    if (!canViewProfilePosts) return null
    const fromBootstrap = profilePostsCountFromSectionCounts(
      bootstrapSectionCounts
    )
    if (fromBootstrap != null) return fromBootstrap
    if (profilePostsCount !== undefined) return profilePostsCount
    if (wallPostsReady) return wallPosts.length
    return null
  }, [
    bootstrapSectionCounts,
    canViewProfilePosts,
    profilePostsCount,
    wallPosts.length,
    wallPostsReady,
  ])

  const calendarTrades = useMemo(
    () =>
      analyticsTradeRows.filter(
        (trade) =>
          trade.is_public !== false &&
          profileTradeMatchesStatisticsMode(trade, selectedMode)
      ),
    [analyticsTradeRows, selectedMode]
  )

  const statisticsMode: ProfileStatisticsModeView = useMemo(
    () => mapProfileStatisticsMode(statisticsModes?.[selectedMode]),
    [selectedMode, statisticsModes]
  )

  const isMobileViewport = useMobileWebShellViewport()
  const isNativeIos = useIsNativeIos()
  const profileTabSwipe = useProfileTabSwipe({
    enabled: isMobileViewport,
    activeTab,
    onTabChange: setActiveTab,
  })

  // Mobile grid expects ~12 tiles initially; top up when cache/desktop fetch left fewer.
  useEffect(() => {
    if (!isMobileViewport) return
    if (!profile?.id || !canViewTrades || !tradesReady) return
    if (!tradeHasMore || tradesLoading) return
    if (allTrades.length >= PROFILE_TRADES_PAGE_SIZE_MOBILE) return
    void loadMoreTrades()
  }, [
    allTrades.length,
    canViewTrades,
    isMobileViewport,
    loadMoreTrades,
    profile?.id,
    tradeHasMore,
    tradesLoading,
    tradesReady,
  ])

  const openTradeDetail = useCallback(
    (trade: (typeof sortedTrades)[number], focusComments = false) => {
      setTradeDetailFocusComments(focusComments)
      setSelectedTradeDetail({ ...trade, currentUserId })
    },
    [currentUserId]
  )

  const openTradeDetailFromGrid = useCallback(
    (trade: (typeof sortedTrades)[number]) => {
      openTradeDetail(trade, false)
    },
    [openTradeDetail]
  )

  const selectedTradeIndex = useMemo(() => {
    if (!selectedTradeDetail?.id) return -1
    return sortedTrades.findIndex(
      (row) => String(row.id) === String(selectedTradeDetail.id)
    )
  }, [selectedTradeDetail?.id, sortedTrades])

  const goToAdjacentTrade = useCallback(
    (direction: -1 | 1) => {
      if (selectedTradeIndex < 0) return
      const next = sortedTrades[selectedTradeIndex + direction]
      if (!next) return
      setTradeDetailFocusComments(false)
      setScreenshotLightboxUrl(null)
      setSelectedTradeDetail({ ...next, currentUserId })
    },
    [currentUserId, selectedTradeIndex, sortedTrades]
  )

  const tradeDetailSwipe = useMobileTradeDetailSwipe({
    enabled: isMobileViewport && selectedTradeDetail != null,
    onPrev: () => goToAdjacentTrade(-1),
    onNext: () => goToAdjacentTrade(1),
  })

  if (!profileId) {
    return (
      <>
        <ProfileV2Workspace className="flex items-center justify-center">
          <p className="tt-profile-v2-error-text">Invalid profile</p>
        </ProfileV2Workspace>
      </>
    )
  }

  if (loading && !profile) {
    return (
      <ProfileV2Workspace>
        <SkeletonProfilePage />
      </ProfileV2Workspace>
    )
  }

  if (!profile) {
    if (bootstrapTransientError) {
      return (
        <>
          <MobileWebViewport>
            <ProfileV2Workspace className="px-3 py-10">
              <MobileWebNetworkNotice
                variant="panel"
                title="Couldn't load profile"
                message={MOBILE_WEB_PROFILE_LOAD_FAILED}
                onRetry={() => void retryProfileBootstrap()}
                retrying={bootstrapRefreshing}
              />
            </ProfileV2Workspace>
          </MobileWebViewport>
          <DesktopWebViewport>
            <ProfileV2Workspace className="mx-auto max-w-lg px-4 py-12 text-center">
              <p className="text-sm text-[color:var(--tt-text-secondary)]">
                Profile is temporarily unavailable. The database may be reloading.
              </p>
              <button
                type="button"
                onClick={() => void retryProfileBootstrap()}
                disabled={bootstrapRefreshing}
                className="tt-profile-v2-btn-secondary mt-4 disabled:opacity-50"
              >
                {bootstrapRefreshing ? "Retrying…" : "Retry"}
              </button>
            </ProfileV2Workspace>
          </DesktopWebViewport>
        </>
      )
    }

    const showFetchDebug =
      process.env.NODE_ENV === "development" ||
      process.env.NEXT_PUBLIC_PROFILE_FETCH_DEBUG === "1"

    if (showFetchDebug) {
      return (
        <>
          <ProfileV2Workspace className="mx-auto max-w-lg px-4 py-8 text-center">
            <div>Profile not found (debug)</div>
            {lastProfileFetchError ? (
              <p className="mt-3 text-left text-xs font-mono text-red-300/90 whitespace-pre-wrap break-all">
                {lastProfileFetchError}
              </p>
            ) : null}
            <p className="mt-3 text-xs text-gray-400">
              Compare NEXT_PUBLIC_SUPABASE_URL with production. If the list probe
              in the console shows rows but this id returns nothing, suspect RLS
              or a UUID that exists only in the other project.
            </p>
          </ProfileV2Workspace>
        </>
      )
    }

    return (
      <ProfileV2Workspace className="flex items-center justify-center">
        <p className="tt-profile-v2-error-text">User not found</p>
      </ProfileV2Workspace>
    )
  }

  const isOwnProfile = currentUserId === profile.id
  const ownedRoom =
    room && String(room.owner_user_id) === String(profile.id)
      ? (room as ProfileRoomRow)
      : null
  const hasRoom = resolveProfileHasRoom({
    bootstrapHasRoom: bootstrapSectionCounts?.has_room,
    roomRow: ownedRoom,
  })
  const profileRoomKey = profileRoomKeyFromRow(ownedRoom)
  const canShowVisitorRoomCta =
    canViewTrades &&
    !isOwnProfile &&
    (ownedRoom
      ? ownedRoom.show_on_profile !== false && profileRoomKey != null
      : bootstrapSectionCounts?.has_room === true)

  return (
    <>
      <FeedbackModal {...feedbackModalProps} />
      <ConfirmModal {...deleteReelConfirmProps} />
      <ConfirmModal {...deletePostConfirmProps} />
      {currentUserId === profile?.id ? (
        <StoryComposeModal
          open={storyComposeOpen}
          posting={postingStory}
          profile={
            profile && currentUserId
              ? {
                  id: currentUserId,
                  username: profile.username,
                  avatar_url: profile.avatar_url,
                }
              : null
          }
          storyFile={pendingStoryFile}
          previewUrl={pendingStoryPreviewUrl}
          onClose={closeStoryCompose}
          onPost={(payload) => void handlePostStory(payload)}
          onReplaceImage={openStoryEditor}
        />
      ) : null}
      {currentUserId === profile?.id ? (
        <ReelComposerModal
          open={showReelComposer || editingReel != null}
          userId={currentUserId}
          editReel={editingReel}
          onClose={() => {
            setShowReelComposer(false)
            setEditingReel(null)
          }}
          onPublished={(reelId) => void handleReelPublished(reelId)}
          onSaved={handleReelSaved}
        />
      ) : null}
      {currentUserId === profile?.id ? (
        <QuickTradeModal
          open={showQuickTrade}
          userId={currentUserId}
          onClose={() => setShowQuickTrade(false)}
          onSaved={() => {
            setVisibleTradeCount(PAGE_SIZE)
            void refreshProfileMedia()
          }}
        />
      ) : null}

      <input
        ref={replaceReelInputRef}
        type="file"
        accept="video/mp4,video/quicktime,.mp4,.mov"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0] ?? null
          e.target.value = ""
          void handleReplaceReelFileSelected(file)
        }}
      />

      {profileStoryOpen && profile?.id && profileCurrentStory ? (
        <LazyFeedStoryViewer
          entryKind="profile"
          activeStoryUser={String(profile.id)}
          users={profileStoryBarUsers}
          storiesByUser={profileStoriesByUser}
          currentStories={profileStorySlides}
          currentStoryIndex={profileStoryIndex}
          currentStory={profileCurrentStory}
          currentUserId={currentUserId}
          canGoPrevSlide={profileStoryIndex > 0}
          canGoNextSlide={profileStoryIndex < profileStorySlides.length - 1}
          canGoPrevUser={false}
          canGoNextUser={false}
          onClose={() => {
            setProfileStoryOpen(false)
            setProfileStoryIndex(0)
          }}
          onPrevSlide={() =>
            setProfileStoryIndex((prev) => Math.max(0, prev - 1))
          }
          onNextSlide={() =>
            setProfileStoryIndex((prev) =>
              Math.min(profileStorySlides.length - 1, prev + 1)
            )
          }
          onPrevUser={() => {}}
          onNextUser={() => {}}
          onStoryReplyError={(message) =>
            showBlockingFeedback({ type: "error", message })
          }
          onDeleteStory={
            currentUserId === profile.id ? handleDeleteProfileStory : undefined
          }
          onAutoAdvancePausedChange={setProfileStoryAdvancePaused}
        />
      ) : null}

      <ProfileV2Workspace>
        <NativeIosPullToRefresh
          onRefresh={async () => {
            if (!profileId) return
            await Promise.all([
              refreshProfileInBackground(profileId),
              refreshProfileMedia(),
            ])
          }}
        >
          <ProfileV2Outer>
            <ProfileV2Canvas>
              {bootstrapTransientError || (bootstrapRefreshing && headerPreviewOnly) ? (
                <>
                  <MobileWebViewport>
                    {bootstrapTransientError ? (
                      <MobileWebNetworkNotice
                        variant="inline"
                        message="Profile data may be outdated."
                        onRetry={() => void retryProfileBootstrap()}
                        retrying={bootstrapRefreshing}
                      />
                    ) : (
                      <p role="status" className="tt-profile-v2-status-banner">
                        Refreshing profile…
                      </p>
                    )}
                  </MobileWebViewport>
                  <DesktopWebViewport>
                    <p role="status" className="tt-profile-v2-status-banner">
                      {bootstrapTransientError ? (
                        <>
                          Profile data may be outdated.{" "}
                          <button
                            type="button"
                            onClick={() => void retryProfileBootstrap()}
                          >
                            Retry
                          </button>
                        </>
                      ) : (
                        "Refreshing profile…"
                      )}
                    </p>
                  </DesktopWebViewport>
                </>
              ) : null}
              <DesktopWebViewport>
                <PlatformProfileHeader
            profile={profile}
            currentUserId={currentUserId}
            storyTriggerRef={profileStoryTriggerRef}
            hasActiveStory={profileHasActiveStory}
            followersCount={followersCount}
            followingCount={followingCount}
            metaLoading={metaLoading}
            followingIds={profileFollowingIds}
            requestedIds={profileRequestedIds}
            followsYouIds={profileFollowsYouIds}
            messageBusy={messageBusy}
            hasRoom={hasRoom}
            canShowVisitorRoomCta={canShowVisitorRoomCta}
            onStoryFileSelect={(event) => void handleStoryFileSelect(event)}
            onOpenStory={() => void handleOpenProfileStory()}
            onFollowingChange={handleProfileFollowingChange}
            onRequestedChange={handleProfileRequestedChange}
            onMessage={handleMessage}
            onOpenFollowers={() => void openFollowersModal()}
            onOpenFollowing={() => void openFollowingModal()}
            onEditProfile={() => router.push("/settings#profile")}
            onShareProfile={() => void handleShareProfile()}
            onCreateStory={openCreateStory}
            onCreatePost={openCreatePostModal}
            onCreateReel={openCreateReelModal}
            onCreateQuickTrade={openQuickTradeModal}
            onCreateRoom={() => router.push("/community?create=true")}
            onViewRoom={() => {
              void (async () => {
                const row = ownedRoom ?? (await ensureProfileRoomLoaded())
                if (
                  !isOwnProfile &&
                  row?.show_on_profile === false
                ) {
                  return
                }
                const key = profileRoomKeyFromRow(row)
                if (!key) return
                router.push(`/community?room=${encodeURIComponent(key)}`)
              })()
            }}
                />
              </DesktopWebViewport>
              <MobileWebViewport>
                <MobileWebProfileHeader
            profile={profile}
            currentUserId={currentUserId}
            storyTriggerRef={profileStoryTriggerRef}
            hasActiveStory={profileHasActiveStory}
            followersCount={followersCount}
            followingCount={followingCount}
            metaLoading={metaLoading}
            followingIds={profileFollowingIds}
            requestedIds={profileRequestedIds}
            followsYouIds={profileFollowsYouIds}
            messageBusy={messageBusy}
            hasRoom={hasRoom}
            canShowVisitorRoomCta={canShowVisitorRoomCta}
            onStoryFileSelect={(event) => void handleStoryFileSelect(event)}
            onOpenStory={() => void handleOpenProfileStory()}
            onFollowingChange={handleProfileFollowingChange}
            onRequestedChange={handleProfileRequestedChange}
            onMessage={handleMessage}
            onOpenFollowers={() => void openFollowersModal()}
            onOpenFollowing={() => void openFollowingModal()}
            onEditProfile={() => router.push("/settings#profile")}
            onShareProfile={() => void handleShareProfile()}
            onCreateStory={openCreateStory}
            onCreatePost={openCreatePostModal}
            onCreateReel={openCreateReelModal}
            onCreateQuickTrade={openQuickTradeModal}
            onCreateRoom={() => router.push("/community?create=true")}
            onViewRoom={() => {
              void (async () => {
                const row = ownedRoom ?? (await ensureProfileRoomLoaded())
                if (
                  !isOwnProfile &&
                  row?.show_on_profile === false
                ) {
                  return
                }
                const key = profileRoomKeyFromRow(row)
                if (!key) return
                router.push(`/community?room=${encodeURIComponent(key)}`)
              })()
            }}
            overviewVisible={overviewStatsVisible}
            overviewPublicHeaderOnly={publicHeaderStatsOnly}
            overviewIsPrivate={profile.is_private === true}
            overviewTotalTrades={overviewTotalTrades}
            overviewWinRate={overviewWinRate}
            overviewTotalPnl={overviewTotalPnL}
            overviewPayoutTotal={overviewPayoutTotal}
            overviewAverageRr={overviewAvgRR}
            overviewStreakLabel={currentStreakLabel}
                />
              </MobileWebViewport>

              <DesktopWebViewport>
                <ProfileOverviewStats
            visible={overviewStatsVisible}
            publicHeaderOnly={publicHeaderStatsOnly}
            isPrivate={profile.is_private === true}
            totalTrades={overviewTotalTrades}
            winRate={overviewWinRate}
            totalPnl={overviewTotalPnL}
            payoutTotal={overviewPayoutTotal}
            averageRr={overviewAvgRR}
            profitFactor={overviewProfitFactor}
                  streakLabel={currentStreakLabel}
                />
              </DesktopWebViewport>

              <div
                onTouchStart={profileTabSwipe.onTouchStart}
                onTouchEnd={profileTabSwipe.onTouchEnd}
              >
                <DesktopWebViewport>
                  <ProfileTabs activeTab={activeTab} onTabChange={setActiveTab} />
                </DesktopWebViewport>
                <MobileWebViewport>
                  <MobileWebProfileSectionPicker
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                  />
                </MobileWebViewport>
              </div>
            </ProfileV2Canvas>

            <ProfileV2TabPane>
              <div
                role="tabpanel"
                id={`profile-tabpanel-${activeTab}`}
                aria-labelledby={`profile-tab-${activeTab}`}
              >
            {activeTab === "trades" && (
              <ProfileTradesTab
                trades={sortedTrades}
                loading={tradesLoading}
                isOwnProfile={isOwnProfile}
                canView={canViewTrades}
                hasMore={hasMore}
                onLoadMore={loadMoreTrades}
                onOpenTrade={openTradeDetailFromGrid}
                renderTrade={(trade, index) => {
                  const copyKey = copyTradeBatchKey(trade as CopyTradeWireRow)
                  const copyMembers = copyKey
                    ? copyTradeBatchIndex.get(copyKey)
                    : undefined
                  return (
                  <ProfileV2TradeGalleryCard
                    trade={trade}
                    profile={profile}
                    copyGroupMembers={copyMembers}
                    currentUserId={currentUserId}
                    shareProfile={viewerShareProfile}
                    canManageTrade={currentUserId === profile.id}
                    screenshotPriority={index === 0}
                    attachedReel={
                      tradeReelsByTradeId[String(trade.id)] ?? null
                    }
                    onOpenReplay={() => {
                      const reel = tradeReelsByTradeId[String(trade.id)]
                      if (reel) openReelDetail(reel)
                    }}
                    onStartEditTrade={() => openEditTradeModal(trade)}
                    onTogglePinTrade={() => void handlePinTrade(trade)}
                    showInteractions
                    feedPostId={feedPostIdByTradeId[String(trade.id)] ?? null}
                    onShareFeedPost={(post) => {
                      if (currentUserId) setSharePost(post)
                    }}
                    onOpenDetail={() => openTradeDetail(trade, false)}
                    onOpenComments={() => openTradeDetail(trade, true)}
                  />
                )}}
              />
            )}

            {activeTab === "reels" && (
              <ProfileReelsTab
                ready={profileReelsReady}
                reels={displayedProfileReels}
                hasMore={profileReelsHasMore}
                onLoadMore={loadMoreReels}
                isOwnProfile={isOwnProfile}
                canView={canViewTrades}
                onCreateReel={openCreateReelModal}
                onOpenReel={openReelDetail}
                renderReel={(reel) => {
                  const key = String(reel.id)
                  const post = reelDetailFeedItem(
                    reel as Record<string, unknown>,
                    profile
                  )
                  return (
                    <ProfileReelCard
                      reel={reel}
                      post={post}
                      galleryV2
                      user={currentUserId ? { id: currentUserId } : null}
                      likeMeta={
                        likesByPost[key] || EMPTY_LIKE_META
                      }
                      likeBusy={!!likeBusyByPost[key]}
                      comments={commentsByPost[key] || []}
                      onOpen={() => openReelDetail(reel)}
                      onOpenComments={() => openReelDetail(reel, true)}
                      onToggleLike={() => void handleReelLike(key)}
                      onSharePost={() => setSharePost(post)}
                    />
                  )
                }}
              />
            )}

            {activeTab === "posts" && (
              <ProfilePostsTab
                posts={sortedPosts}
                ready={wallPostsReady}
                isOwnProfile={isOwnProfile}
                canView={canViewProfilePosts}
                hasMore={wallPostsHasMore}
                loadingMore={wallPostsLoadingMore}
                onLoadMore={() => {
                  void loadMoreWallPosts()
                }}
                onCreateStory={openCreateStory}
                onCreatePost={openCreatePostModal}
                onCreateReel={openCreateReelModal}
                onCreateQuickTrade={openQuickTradeModal}
                renderPost={(post) => {
                  const key = String(post.id)
                  return (
                    <PostCard
                      post={post}
                      profile={profile}
                      galleryV2
                      canManagePost={currentUserId === profile.id}
                      menuOpen={openMenuId === key}
                      onMenuToggle={() =>
                        setOpenMenuId((prev) => (prev === key ? null : key))
                      }
                      onStartEditPost={() => {
                        setEditingPost(post)
                        setEditContent(post.content || "")
                        setOpenMenuId(null)
                      }}
                      onTogglePinPost={() => void handlePinPost(post)}
                      onSavePost={() => void handleSavePost(key)}
                      onDeletePost={() => void handleDeletePost(key)}
                      showInteractions
                      onLike={() => void handleLike(key, "post")}
                      likeBusy={!!likeBusyByPost[key]}
                      onOpenComments={() => {
                        setPostDetailFocusComments(true)
                        setSelectedPostDetail(post)
                      }}
                      onOpenDetail={() => {
                        setPostDetailFocusComments(false)
                        setSelectedPostDetail(post)
                      }}
                      likeMeta={
                        likesByPost[key] || { count: 0, liked: false }
                      }
                      comments={commentsByPost[key] || []}
                      commentText={commentDraft[key] || ""}
                      onCommentChange={(value) =>
                        setCommentDraft((prev) => ({
                          ...prev,
                          [key]: value,
                        }))
                      }
                      onCommentSubmit={(parentCommentId) =>
                        void submitComment(key, "post", parentCommentId)
                      }
                      commentSubmitting={!!commentSubmitting[key]}
                      currentUserId={currentUserId}
                      onDeleteComment={deleteComment}
                      onTogglePinComment={togglePinComment}
                      onSharePost={
                        currentUserId ? handleSharePost : undefined
                      }
                    />
                  )
                }}
              />
            )}

            {activeTab === "calendar" && (
              <DesktopWebViewport>
              <ProfileCalendarTab
                canView={canViewTrades}
                loading={
                  analyticsTradesLoading || !analyticsTradesReady
                }
                trades={calendarTrades}
                isOwnProfile={isOwnProfile}
              />
              </DesktopWebViewport>
            )}

            {activeTab === "stats" && (
              <ProfileStatisticsTab
                canView={canViewTrades}
                loading={!statisticsError && (statisticsLoading || !statisticsReady)}
                error={statisticsError}
                selectedMode={selectedMode}
                onModeChange={setSelectedMode}
                filteredTradesCount={statisticsMode.filteredTradeCount}
                statsVisible={statisticsReady && !statisticsError}
                profitFactor={statisticsMode.profitFactor}
                averageWinner={statisticsMode.averageWinner}
                averageLoser={statisticsMode.averageLoser}
                profitPerTrade={statisticsMode.profitPerTrade}
                biggestWin={statisticsMode.biggestWin}
                biggestLoss={statisticsMode.biggestLoss}
                longTrades={statisticsMode.longTrades}
                maxWinStreak={statisticsMode.maxWinStreak}
                maxLossStreak={statisticsMode.maxLossStreak}
                sessionTotal={statisticsMode.sessionTotal}
                sessionBreakdown={statisticsMode.sessionBreakdown}
                currentEquity={statisticsMode.currentEquity}
                equityData={statisticsMode.equityData}
                equityChartNarrow={equityChartNarrow}
              />
            )}

            {activeTab === "achievements" && (
              <ProfileAchievementsTab
                canView={canViewTrades}
                ready={achievementsReady && profilePinnedContentReady}
                achievements={displayedGalleryAchievements}
                hasMore={achievementsHasMore}
                onLoadMore={loadMoreAchievements}
                profileUserId={String(profile.id)}
                currentUserId={currentUserId}
                achievementPostIds={achievementPostIds}
                likesByPost={likesByPost}
                likeBusyByPost={likeBusyByPost}
                commentsByPost={commentsByPost}
                pinnedPositions={profilePinnedAchievementPositions}
                isOwnProfile={isOwnProfile}
                pinBusyAchievementId={pinBusyAchievementId}
                onOpenDetail={setSelectedAchievementDetail}
                onLike={(postId) => void handleAchievementLike(postId)}
                onOpenPost={(achievement, postId, focusComments) =>
                  openAchievementPostModal(
                    buildAchievementPostStub(achievement, postId),
                    focusComments
                  )
                }
                onShare={(achievement, postId) =>
                  handleShareAchievement(achievement, postId)
                }
                onToggleShowcasePin={
                  isOwnProfile
                    ? handleToggleShowcasePinAchievement
                    : undefined
                }
              />
            )}
              </div>
            </ProfileV2TabPane>
          </ProfileV2Outer>
        </NativeIosPullToRefresh>
      </ProfileV2Workspace>

      {showCreatePost && profile && currentUserId === profile.id ? (
        <CreatePostComposer
          layout="modal"
          open={showCreatePost}
          initialRoomShare={pendingRoomShare}
          onClose={() => {
            setShowCreatePost(false)
            setPendingRoomShare(null)
          }}
          onPublished={handlePostPublished}
        />
      ) : null}

      {selectedAchievementDetail ? (
        <LazyAchievementDetailModal
          achievement={selectedAchievementDetail}
          onClose={() => setSelectedAchievementDetail(null)}
        />
      ) : null}

      {selectedTradeDetail && profile ? (
        <div
          onTouchStart={tradeDetailSwipe.onTouchStart}
          onTouchEnd={tradeDetailSwipe.onTouchEnd}
        >
          <LazyProfileTradeDetailModal
            trade={selectedTradeDetail}
            profile={profile}
            currentUserId={currentUserId}
            shareProfile={viewerShareProfile}
            attachedReel={
              tradeReelsByTradeId[String(selectedTradeDetail.id)] ?? null
            }
            onOpenReplay={() => {
              const reel = tradeReelsByTradeId[String(selectedTradeDetail.id)]
              if (reel) openReelDetail(reel)
            }}
            scrollToCommentsOnMount={tradeDetailFocusComments}
            onSharePost={(post) => {
              if (currentUserId) setSharePost(post)
            }}
            onClose={() => {
              setSelectedTradeDetail(null)
              setTradeDetailFocusComments(false)
            }}
          />
        </div>
      ) : null}

      {selectedReelDetail ? (
        <LazyFeedReelDetailModal
          post={selectedReelDetail}
          user={currentUserId ? { id: currentUserId } : null}
          comments={commentsByPost[String(selectedReelDetail.id)] || []}
          commentCount={
            (commentsByPost[String(selectedReelDetail.id)] || []).length
          }
          likeMeta={
            likesByPost[String(selectedReelDetail.id)] || EMPTY_LIKE_META
          }
          likeBusy={!!likeBusyByPost[String(selectedReelDetail.id)]}
          commentSubmitting={
            !!commentSubmitting[String(selectedReelDetail.id)]
          }
          draftSyncRef={feedDraftSyncRef}
          openCommentsRef={feedOpenCommentsRef}
          onClose={() => setSelectedReelDetail(null)}
          onToggleLike={(post) => void handleReelLike(String(post.id))}
          onSubmitComment={submitReelComment}
          onDeleteComment={deleteComment}
          onTogglePinComment={togglePinComment}
          onSharePost={(post) => setSharePost(post)}
          canManageReel={currentUserId === profile?.id}
          menuOpen={openMenuId === String(selectedReelDetail.id)}
          onMenuToggle={() =>
            setOpenMenuId((prev) =>
              prev === String(selectedReelDetail.id)
                ? null
                : String(selectedReelDetail.id)
            )
          }
          onEditReel={() => handleStartEditReel(selectedReelDetail)}
          onDeleteReel={() => requestDeleteReel(selectedReelDetail)}
          onReplaceReelVideo={() => handleReplaceReelVideo(selectedReelDetail)}
          isTradeAttachedReel={isTradeAttachedReel(selectedReelDetail)}
          stacked={selectedTradeDetail != null}
        />
      ) : null}

      {selectedPostDetail && profile ? (
        <LazyProfileWallPostDetailModal
          post={selectedPostDetail}
          profile={profile}
          user={currentUserId ? { id: currentUserId } : null}
          comments={commentsByPost[String(selectedPostDetail.id)] || []}
          likeMeta={
            likesByPost[String(selectedPostDetail.id)] || EMPTY_LIKE_META
          }
          likeBusy={!!likeBusyByPost[String(selectedPostDetail.id)]}
          commentSubmitting={
            !!commentSubmitting[String(selectedPostDetail.id)]
          }
          openCommentsOnMount={postDetailFocusComments}
          onClose={() => {
            setSelectedPostDetail(null)
            setPostDetailFocusComments(false)
          }}
          onToggleLike={() => void handleLike(String(selectedPostDetail.id), "post")}
          onSubmitComment={(text, parentCommentId) =>
            submitProfileWallPostComment(
              selectedPostDetail,
              text,
              parentCommentId
            )
          }
          onDeleteComment={deleteComment}
          onTogglePinComment={togglePinComment}
          onSharePost={(post) => {
            if (currentUserId) handleSharePost(post)
          }}
        />
      ) : null}

      {feedDeepLinkPost ? (
        <LazyFeedPostDetailModal
          post={feedDeepLinkPost}
          user={currentUserId ? { id: currentUserId } : null}
          comments={feedDeepLinkComments}
          commentCount={feedDeepLinkComments.length}
          likeMeta={feedDeepLinkLikeMeta}
          commentSubmitting={feedDeepLinkCommentSubmitting}
          draftSyncRef={feedDraftSyncRef}
          openCommentsRef={feedOpenCommentsRef}
          onClose={() => setFeedDeepLinkPost(null)}
          onToggleLike={toggleFeedDeepLinkLike}
          onSubmitComment={submitFeedDeepLinkComment}
          onDeleteComment={deleteComment}
          onTogglePinComment={togglePinComment}
          onSharePost={(post) => {
            if (currentUserId) handleSharePost(post)
          }}
        />
      ) : null}

      <ImageLightbox
        imageUrl={screenshotLightboxUrl}
        onClose={() => setScreenshotLightboxUrl(null)}
      />

      {selectedAchievementPostDetail ? (
        <FeedProfilePostDetailModal
          post={selectedAchievementPostDetail}
          user={currentUserId ? { id: currentUserId } : null}
          comments={
            commentsByPost[String(selectedAchievementPostDetail.id)] || []
          }
          commentCount={
            (commentsByPost[String(selectedAchievementPostDetail.id)] || [])
              .length
          }
          likeMeta={
            likesByPost[String(selectedAchievementPostDetail.id)] ||
            EMPTY_LIKE_META
          }
          likeBusy={
            !!likeBusyByPost[String(selectedAchievementPostDetail.id)]
          }
          commentSubmitting={
            !!commentSubmitting[String(selectedAchievementPostDetail.id)]
          }
          draftSyncRef={feedDraftSyncRef}
          openCommentsRef={feedOpenCommentsRef}
          onClose={() => {
            setSelectedAchievementPostDetail(null)
          }}
          onToggleLike={(post) => void handleAchievementLike(String(post.id))}
          onSubmitComment={submitAchievementPostComment}
          onDeleteComment={deleteComment}
          onTogglePinComment={togglePinComment}
          onSharePost={(post) => {
            const achievement = post.achievements as Achievement | undefined
            if (achievement) {
              handleShareAchievement(achievement, String(post.id))
            }
          }}
        />
      ) : null}

      {sharePost ? (
        <LazyShareToConversationsModal
          open
          onClose={() => setSharePost(null)}
          title="Send Post"
          postId={String(sharePost.id)}
          feedKind={
            sharePost.feedKind === "achievement"
              ? "achievement"
              : sharePost.feedKind === "profile"
                ? "profile"
                : sharePost.feedKind === "reel"
                  ? "reel"
                  : "trade"
          }
          post={sharePost}
          captionPlaceholder="Add a message..."
          showCancel={false}
        />
      ) : null}

      {editingPost ? (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          role="presentation"
          onClick={() => setEditingPost(null)}
        >
          <div
            className="w-full max-w-[400px] rounded-xl border border-white/10 bg-[#0f172a] p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-post-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 id="edit-post-title" className="text-lg font-semibold text-white">
                Edit Post
              </h2>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="rounded p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="mb-3 w-full rounded border border-white/10 bg-[#020617] p-2 text-sm text-white"
              rows={4}
            />
            <button
              type="button"
              onClick={() => void handleUpdatePost()}
              className="w-full rounded bg-blue-500 px-4 py-2 text-sm font-medium text-white hover:bg-blue-600"
            >
              Save Changes
            </button>
          </div>
        </div>
      ) : null}

      {editingTrade ? (
        <InputTradeForm
          key={String(editingTrade.id)}
          existingTrade={editingTrade}
          onClose={() => setEditingTrade(null)}
          onSave={() => {
            if (profile?.id) {
              setVisibleTradeCount(PAGE_SIZE)
              void fetchTradesForProfile(profile.id, 0).then((page) => {
                setAllTrades(page.rows)
                setTradeHasMore(page.hasMore)
                setTradesReady(true)
              })
            }
            setEditingTrade(null)
          }}
        />
      ) : null}

      <FollowListModal
        open={showFollowers}
        onClose={closeFollowModals}
        profileId={profile?.id ?? ""}
        kind="followers"
        isOwnProfile={isOwnProfile}
        currentUserId={currentUserId}
        presentation="profileV2"
        onFollowGraphChange={() => void refreshProfileFollowCounts()}
      />
      <FollowListModal
        open={showFollowing}
        onClose={closeFollowModals}
        profileId={profile?.id ?? ""}
        kind="following"
        isOwnProfile={isOwnProfile}
        currentUserId={currentUserId}
        presentation="profileV2"
        onFollowGraphChange={() => void refreshProfileFollowCounts()}
      />

    </>
  )
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <ProfileV2Workspace>
          <SkeletonProfilePage />
        </ProfileV2Workspace>
      }
    >
      <ProfilePageContent />
    </Suspense>
  )
}
