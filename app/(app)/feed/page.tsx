"use client"

import "./../../socialDesktopTheme.css"
import "@/app/components/feed/feedV2Canvas.css"
import "@/app/components/feed/feedV2AppearanceLegacy.css"
import type { ChangeEvent } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { supabase } from "../../../lib/supabaseClient"
import { fetchFeedEngagementMaps } from "@/lib/feedEngagementCounts"
import {
  buildRealtimeInFilterChunks,
  stableIdKey,
} from "@/lib/realtimeFilters"
import { handleSupabaseError } from "@/lib/handleSupabaseError"
import {
  deleteFeedComment,
  deleteProfilePostComment,
  deleteAchievementPostComment,
  deleteReelComment,
  filterCommentsAfterDelete,
} from "@/lib/deleteComment"
import {
  applyPinnedCommentState,
  canPinComment,
  pinCommentByKind,
  resolveCommentPinTarget,
} from "@/lib/pinComment"
import { ensureCommentNotificationsForInsert } from "@/lib/commentNotifications"
import {
  ACHIEVEMENT_POST_COMMENT_INSERT_SELECT,
  FEED_ACHIEVEMENT_POSTS_SELECT,
  achievementPostOwnerUserId,
  insertAchievementPostCommentNotifications,
  isAchievementFeedPost,
  queryAchievementPostComments,
  withInsertedAchievementPostParentCommentId,
} from "@/lib/achievementPostEngagement"
import {
  PROFILE_POST_COMMENT_INSERT_SELECT,
  insertProfilePostCommentNotifications,
  isProfileFeedPost,
  profilePostOwnerUserId,
  queryProfilePostComments,
  withInsertedProfilePostParentCommentId,
} from "@/lib/profilePostEngagement"
import FeedLoadMoreFooter from "../../components/feed/FeedLoadMoreFooter"
import FeedV2Workspace from "@/app/components/feed/FeedV2Workspace"
import FeedV2LoadingShell from "@/app/components/feed/FeedV2LoadingShell"
import { useFeedDiscoveryRailEligible } from "@/lib/useFeedDiscoveryRailEligible"
import NativeIosPullToRefresh from "@/app/components/NativeIosPullToRefresh"
import FeedContentFilterSwipeSurface from "@/app/components/feed/FeedContentFilterSwipeSurface"
import FeedContentToggle from "../../components/feed/FeedContentToggle"
import PlatformFeedHeader, {
  PlatformFeedModeToggle,
} from "@/app/components/platform/PlatformFeedHeader"
import FeedPostList from "../../components/feed/FeedPostList"
import FeedStoriesBar from "../../components/feed/FeedStoriesBar"
import MobileWebClipsPager from "../../components/mobile/feed/MobileWebClipsPager"
import { MOBILE_WEB_SOCIAL_PAGE_SHELL } from "@/lib/mobileWebPageSurface"
import {
  EMPTY_COMMENTS,
  EMPTY_LIKE_META,
} from "../../components/feed/FeedPostCard"
import {
  FEED_COMMENT_INSERT_SELECT,
  FEED_POSTS_SELECT,
  buildFeedPostsIndex,
  normalizeAchievementFeedItem,
  normalizeProfileFeedItem,
  normalizeReelFeedItem,
  normalizeTradeFeedItem,
  postAttachedReel,
  postTradeOwnerUserId,
  feedContentOwnerUserId,
  queryFeedComments,
  reelDetailFeedItem,
  withInsertedParentCommentId,
  dedupeFeedItems,
  type FeedContentFilter,
  type FeedItem,
} from "../../components/feed/feedPostHelpers"
import {
  isAuthorBlocked,
  loadBlockedPeerIdsForViewer,
  replaceBlockedPeerIds,
  subscribeBlockedPeerList,
} from "@/lib/blockedPeersClient"
import {
  type ActiveStoryRow,
  type StoryBarProfile,
  deleteStoryById,
  feedStoryPreviewsToActiveRows,
  groupActiveStoriesByUser,
  markStoryViewedInStoriesByUser,
  preferredStoryEntryIndex,
  recordStoryView,
  removeStoryFromStoriesByUser,
  STORY_BOUNDED_AUTHOR_FETCH_MAX,
  userHasActiveStory,
} from "@/lib/activeStories"
import { STORY_SLIDE_MS } from "@/lib/storyViewerPresentation"
import {
  applySocialRelationshipCacheInvalidation,
  invalidateBackendV2SocialCaches,
} from "@/lib/backendV2/socialCacheInvalidation.ts"
import { useActiveStories } from "@/lib/useActiveStories"
import {
  FEED_PAGE_SIZE,
  FEED_PROFILE_POSTS_SELECT,
  fetchFollowingIds,
  fetchProfileFeedBatch,
  fetchTradeFeedBatch,
  fetchAchievementFeedBatch,
  fetchReelFeedBatch,
  topUpMergedFeedBuffer,
} from "@/lib/feedContent"
import {
  readFeedSession,
  writeFeedSession,
  patchFeedReelInSessionsForUser,
  removeFeedReelFromSessionsForUser,
  type FeedSessionSnapshot,
} from "@/lib/feedSessionCache"
import {
  TRADE_DELETED_EVENT,
  TRADE_VISIBILITY_EVENT,
  type TradeDeletedDetail,
  type TradeVisibilityDetail,
  patchFeedItemUnlinkedFromTrade,
  patchFeedItemTradeVisibility,
} from "@/lib/tradeDeleteSync"
import { readExploreSession } from "@/lib/exploreSessionCache"
import { useDeleteReelConfirmation, useFeedbackPopup } from "@/app/components/ui"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import EmptyState from "@/app/components/ui/EmptyState"
import MobileWebNetworkNotice from "@/app/components/mobile/MobileWebNetworkNotice"
import {
  DesktopWebViewport,
  MobileWebViewport,
} from "@/app/components/mobile/MobileWebViewport"
import {
  MOBILE_WEB_FEED_LOAD_FAILED,
  mobileWebNetworkErrorMessage,
} from "@/lib/mobileWebNetworkRecovery"
import { SkeletonFeedPage } from "@/app/components/ui/skeletons"
import { publishStory } from "@/lib/publishStory"
import { useUploadProgress } from "@/lib/uploadProgress/UploadProgressProvider"
import {
  createStoryPreviewUrl,
  revokeStoryPreviewUrl,
  validateStorySourceFile,
} from "@/lib/storyComposeHelpers"
import {
  REEL_COMMENT_INSERT_SELECT,
  FEED_REELS_SELECT,
  fetchReelLikeMetaByIds,
  insertReelCommentNotifications,
  isReelFeedPost,
  queryReelComments,
  reelOwnerUserId,
  toggleReelLike,
  withInsertedReelParentCommentId,
} from "@/lib/reelEngagement"
import { toggleContentLike } from "@/lib/toggleContentLike"
import { followOrRequest } from "@/lib/followActions"
import { setMobileWebClipsImmersive } from "@/lib/mobileWebClips"
import { setMobileWebSocialDetail } from "@/lib/mobileWebTabBar"
import { asJsonObject } from "@/lib/supabaseProjectedQuery"
import type { TableInsert } from "@/lib/supabaseTypes"
import { createOptimisticTempId } from "@/lib/optimisticMutation"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { deleteReel, isTradeAttachedReel, replaceTradeReelVideo, type ReelRow } from "@/lib/reels"
import {
  buildFeedDeepLinkHref,
  feedDeepLinkSessionKey,
  fetchFeedDeepLinkContent,
  parseFeedDeepLinkTarget,
} from "@/lib/feedDeepLink"
import {
  findStoryOwnerInCatalog,
  indexOfStoryInUserCatalog,
  parseStoryFeedDeepLink,
} from "@/lib/storyFeedDeepLink"
import { loginPathWithNext } from "@/lib/universalLinks"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { isDemoUserId } from "@/lib/demo/constants"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import {
  getDemoStoryBarProfiles,
  loadDemoFeedEngagement,
} from "@/lib/demo/demoFeed"
import type { DemoSignupReason } from "@/lib/demo/DemoModeContext"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import {
  feedBootstrapEngagementMaps,
  feedBootstrapToFeedItems,
  loadFeedBootstrapForUser,
  webContentToFilter,
} from "@/lib/backendV2/feedBootstrapRepository"
import {
  getSessionFollowingIds,
  patchSessionFollowingIds,
  subscribeSessionBootstrapCache,
} from "@/lib/backendV2/sessionBootstrapCache"
import { patchExploreSession } from "@/lib/exploreSessionCache"
import { usePlatformPresentation } from "@/app/components/platform/usePlatformPresentation"
import FeedRightRail from "@/app/components/feed/FeedRightRail"
import { writeStoriesSession } from "@/lib/storiesSessionCache"
import { excludeViewerOwnFeedItems } from "@/lib/feedViewerOwnership"
import {
  beginFeedRotatingSession,
  feedContentKey,
  getFeedRotatingSession,
  markFeedRotatingV1Fallback,
  isFeedRankCursor,
  setFeedScanCursor,
  resetFeedRotatingSessionForUser,
} from "@/lib/feedRotatingSession"
import { useFeedImpressionTracker } from "@/lib/feedImpressionTracker"
import { flushFeedImpressionQueue } from "@/lib/feedImpressionRecorder"

const FeedPostOverlays = dynamic(
  () => import("../../components/feed/FeedPostOverlays")
)
const FeedStoryViewer = dynamic(
  () => import("../../components/feed/FeedStoryViewer")
)
const StoryComposeModal = dynamic(
  () => import("../../components/feed/StoryComposeModal")
)
const ReelComposerModal = dynamic(
  () => import("@/app/components/profile/ReelComposerModal")
)
const FeedbackModal = dynamic(
  () => import("@/app/components/ui/FeedbackModal")
)
const ConfirmModal = dynamic(
  () => import("@/app/components/ui/ConfirmModal")
)

const EMPTY_STORY_LIST: ActiveStoryRow[] = []

type LikeMeta = { count: number; liked: boolean }

type FeedEmptyState = "following_nobody" | "no_posts"

function guardDemoFeedWrite(reason: DemoSignupReason): boolean {
  if (!isExploreWriteBlocked()) return false
  requestDemoSignup(reason)
  return true
}

export default function FeedPage() {
  return (
    <Suspense fallback={<FeedV2LoadingShell />}>
      <FeedPageContent />
    </Suspense>
  )
}

function FeedPageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const { showPopup, feedbackModalProps } = useFeedbackPopup()
  const { user, profile, loading: profileLoading } = useUserProfile()
  const { isNativeIos } = usePlatformPresentation()
  const authResolved = !profileLoading
  const feedDeepLinkTarget = useMemo(
    () => parseFeedDeepLinkTarget(searchParams),
    [searchParams]
  )
  const storyFeedDeepLink = useMemo(
    () => parseStoryFeedDeepLink(searchParams),
    [searchParams]
  )
  const guestLoginHref = useMemo(() => {
    if (feedDeepLinkTarget) {
      return loginPathWithNext(buildFeedDeepLinkHref(feedDeepLinkTarget))
    }
    return loginPathWithNext("/feed")
  }, [feedDeepLinkTarget])
  const [guestDeepLinkSettled, setGuestDeepLinkSettled] = useState(
    () => feedDeepLinkTarget == null
  )
  const [guestDeepLinkNeedsSignIn, setGuestDeepLinkNeedsSignIn] = useState(false)
  const [posts, setPosts] = useState<any[]>([])
  const [blockedListRevision, setBlockedListRevision] = useState(0)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const pageRef = useRef(0)
  const loadingRef = useRef(false)
  const hasMoreRef = useRef(true)
  const [mode, setMode] = useState<"global" | "following">("global")
  const [feedDefaultModeReady, setFeedDefaultModeReady] = useState(false)
  const userPickedModeRef = useRef(false)
  const defaultModeResolvedRef = useRef(false)
  const defaultModeUserIdRef = useRef<string | null>(null)
  const [contentType, setContentType] = useState<FeedContentFilter>("all")
  const mergeBufferRef = useRef<FeedItem[]>([])
  const tradePageRef = useRef(0)
  const profilePageRef = useRef(0)
  const achievementPageRef = useRef(0)
  const reelPageRef = useRef(0)
  const tradeExhaustedRef = useRef(false)
  const profileExhaustedRef = useRef(false)
  const achievementExhaustedRef = useRef(false)
  const reelExhaustedRef = useRef(false)
  /** Backend V2 cursor for feed pages when backendV2.feed is ON. */
  const feedV2CursorRef = useRef<string | null>(null)
  const feedColumnRef = useRef<HTMLDivElement | null>(null)
  const discoveryRailEligible = useFeedDiscoveryRailEligible(feedColumnRef)
  const [feedImpressionActive, setFeedImpressionActive] = useState(true)
  const { observeCard: observeFeedImpression } = useFeedImpressionTracker({
    active: feedImpressionActive,
    supabase: user?.id ? supabase : null,
  })
  const userIdRef = useRef<string | null>(null)
  userIdRef.current = user?.id ?? null

  useEffect(() => {
    if (!user?.id) return
    void loadBlockedPeerIdsForViewer(user.id).then((ids) => {
      replaceBlockedPeerIds(ids)
      setBlockedListRevision((n) => n + 1)
    })
  }, [user?.id])

  useEffect(() => {
    const sync = () => {
      setFeedImpressionActive(
        document.visibilityState === "visible" && pathname.startsWith("/feed")
      )
    }
    sync()
    document.addEventListener("visibilitychange", sync)
    return () => document.removeEventListener("visibilitychange", sync)
  }, [pathname])

  useEffect(() => {
    return subscribeBlockedPeerList(() => {
      setPosts((prev) =>
        prev.filter((post) => !isAuthorBlocked(feedContentOwnerUserId(post)))
      )
      setBlockedListRevision((n) => n + 1)
      applySocialRelationshipCacheInvalidation(userIdRef.current)
    })
  }, [])

  useEffect(() => {
    function onTradeDeleted(event: Event) {
      const detail = (event as CustomEvent<TradeDeletedDetail>).detail
      const tradeId = String(detail?.tradeId ?? "").trim()
      if (!tradeId) return
      const uid = userIdRef.current
      if (detail.userId && uid && detail.userId !== uid) return

      setPosts((prev) =>
        prev.map((post) => patchFeedItemUnlinkedFromTrade(post, tradeId))
      )
      setFeedModalPost((prev) => {
        if (!prev) return prev
        const patched = patchFeedItemUnlinkedFromTrade(prev, tradeId)
        return patched === prev ? prev : (patched as FeedItem)
      })
      const buffer = mergeBufferRef.current
      const nextBuffer = buffer.map(
        (item) => patchFeedItemUnlinkedFromTrade(item, tradeId) as FeedItem
      )
      if (nextBuffer.some((item, index) => item !== buffer[index])) {
        mergeBufferRef.current = nextBuffer
      }
    }

    function onTradeVisibility(event: Event) {
      const detail = (event as CustomEvent<TradeVisibilityDetail>).detail
      const tradeId = String(detail?.tradeId ?? "").trim()
      if (!tradeId) return
      const uid = userIdRef.current
      if (detail.userId && uid && detail.userId !== uid) return
      const isPublic = detail.isPublic === true

      setPosts((prev) =>
        prev.map((post) => patchFeedItemTradeVisibility(post, tradeId, isPublic))
      )
      setFeedModalPost((prev) => {
        if (!prev) return prev
        const patched = patchFeedItemTradeVisibility(prev, tradeId, isPublic)
        return patched === prev ? prev : (patched as FeedItem)
      })
      const buffer = mergeBufferRef.current
      const nextBuffer = buffer.map(
        (item) => patchFeedItemTradeVisibility(item, tradeId, isPublic) as FeedItem
      )
      if (nextBuffer.some((item, index) => item !== buffer[index])) {
        mergeBufferRef.current = nextBuffer
      }
    }

    window.addEventListener(TRADE_DELETED_EVENT, onTradeDeleted)
    window.addEventListener(TRADE_VISIBILITY_EVENT, onTradeVisibility)
    return () => {
      window.removeEventListener(TRADE_DELETED_EVENT, onTradeDeleted)
      window.removeEventListener(TRADE_VISIBILITY_EVENT, onTradeVisibility)
    }
  }, [])
  const profileRef = useRef(profile)
  profileRef.current = profile
  const feedInitKeyRef = useRef<string | null>(null)
  const hasLoadedFeedRef = useRef(false)
  const followingIdsRef = useRef<string[]>([])
  const [followingRealtimeKey, setFollowingRealtimeKey] = useState("")
  const setFollowingIds = useCallback((ids: string[]) => {
    followingIdsRef.current = ids
    setFollowingRealtimeKey(stableIdKey(ids))
  }, [])
  const [likesByPost, setLikesByPost] = useState<Record<string, LikeMeta>>({})
  const [commentCountsByPost, setCommentCountsByPost] = useState<
    Record<string, number>
  >({})
  const [commentsByPost, setCommentsByPost] = useState<Record<string, any[]>>({})
  const postsRef = useRef<any[]>([])
  postsRef.current = posts
  const likesByPostRef = useRef(likesByPost)
  likesByPostRef.current = likesByPost
  const commentCountsByPostRef = useRef(commentCountsByPost)
  commentCountsByPostRef.current = commentCountsByPost
  const commentsByPostRef = useRef(commentsByPost)
  commentsByPostRef.current = commentsByPost
  const commentsLoadedRef = useRef<Set<string>>(new Set())
  const commentsLoadingRef = useRef<Map<string, Promise<any[]>>>(new Map())
  const [commentSubmitting, setCommentSubmitting] = useState<Record<string, boolean>>({})
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null)
  const [tradeExpandSignal, setTradeExpandSignal] = useState(0)
  /** Modal-owned post data for URL deep links — independent of the feed array. */
  const [feedModalPost, setFeedModalPost] = useState<FeedItem | null>(null)
  /** Clip opened from Trade Details — stacked above the trade modal without closing it. */
  const [stackedAttachedReel, setStackedAttachedReel] = useState<FeedItem | null>(
    null
  )
  const [sharePostId, setSharePostId] = useState<string | null>(null)
  const [openReelMenuId, setOpenReelMenuId] = useState<string | null>(null)
  const [editingReel, setEditingReel] = useState<ReelRow | null>(null)
  const replaceReelInputRef = useRef<HTMLInputElement>(null)
  const [replacingReelPost, setReplacingReelPost] = useState<any | null>(null)
  const [followingStoryUserIds, setFollowingStoryUserIds] = useState<string[]>(
    []
  )
  const [users, setUsers] = useState<StoryBarProfile[]>([])
  const [currentUserProfile, setCurrentUserProfile] =
    useState<StoryBarProfile | null>(null)
  const [activeStoryUser, setActiveStoryUser] = useState<string | null>(null)
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0)
  const [storyAdvancePaused, setStoryAdvancePaused] = useState(false)
  const [storyComposeOpen, setStoryComposeOpen] = useState(false)
  const [pendingStoryFile, setPendingStoryFile] = useState<File | null>(null)
  const [pendingStoryPreviewUrl, setPendingStoryPreviewUrl] = useState<
    string | null
  >(null)
  const [postingStory, setPostingStory] = useState(false)
  const [feedEmptyState, setFeedEmptyState] = useState<FeedEmptyState | null>(
    null
  )
  const [feedLoadError, setFeedLoadError] = useState<string | null>(null)
  const feedEmptyStateRef = useRef<FeedEmptyState | null>(null)
  feedEmptyStateRef.current = feedEmptyState
  const scrollYRef = useRef(0)
  /** Incremented on tab/filter change; stale async work must not mutate state. */
  const feedRequestGenerationRef = useRef(0)
  const [feedReady, setFeedReady] = useState(false)

  const bumpFeedRequestGeneration = useCallback(() => {
    feedRequestGenerationRef.current += 1
    return feedRequestGenerationRef.current
  }, [])

  const handleFeedModeChange = useCallback((next: "global" | "following") => {
    userPickedModeRef.current = true
    defaultModeResolvedRef.current = true
    setMode(next)
  }, [])

  useLayoutEffect(() => {
    if (!user?.id) {
      setFeedDefaultModeReady(false)
      defaultModeUserIdRef.current = null
      return
    }

    if (defaultModeUserIdRef.current !== user.id) {
      defaultModeUserIdRef.current = user.id
      defaultModeResolvedRef.current = false
      userPickedModeRef.current = false
      setMode("global")
    }

    if (userPickedModeRef.current) {
      defaultModeResolvedRef.current = true
      setFeedDefaultModeReady(true)
      return
    }

    if (!defaultModeResolvedRef.current) {
      const explore = readExploreSession()
      if (explore && explore.currentUserId === user.id) {
        setFollowingIds(explore.followingIds)
        if (explore.followingIds.length > 0) {
          setMode("following")
        }
        defaultModeResolvedRef.current = true
      } else {
        // Prefer Session-owned following_ids so the first Feed RPC uses the
        // correct scope (avoids global→following double bootstrap).
        const sessionFollowing = getSessionFollowingIds(user.id)
        if (sessionFollowing != null) {
          setFollowingIds(sessionFollowing)
          if (sessionFollowing.length > 0) {
            setMode("following")
          }
          defaultModeResolvedRef.current = true
        } else if (
          isBackendV2Enabled("feed") &&
          isBackendV2Enabled("session")
        ) {
          // Wait briefly for Session bootstrap before the first Feed RPC.
          setFeedDefaultModeReady(false)
          const unsub = subscribeSessionBootstrapCache(() => {
            if (defaultModeUserIdRef.current !== user.id) return
            if (userPickedModeRef.current) {
              defaultModeResolvedRef.current = true
              setFeedDefaultModeReady(true)
              return
            }
            const ids = getSessionFollowingIds(user.id)
            if (ids == null) return
            setFollowingIds(ids)
            if (ids.length > 0) {
              setMode("following")
            }
            defaultModeResolvedRef.current = true
            setFeedDefaultModeReady(true)
          })
          const timeout = window.setTimeout(() => {
            if (defaultModeResolvedRef.current) return
            defaultModeResolvedRef.current = true
            setFeedDefaultModeReady(true)
          }, 2500)
          return () => {
            unsub()
            window.clearTimeout(timeout)
          }
        }
      }
    }

    setFeedDefaultModeReady(true)
  }, [user?.id, setFollowingIds])

  const buildFeedSnapshot = useCallback(
    (
      nextPosts: any[],
      nextLikes: Record<string, LikeMeta>,
      nextComments: Record<string, any[]>,
      overrides?: Partial<FeedSessionSnapshot>
    ): FeedSessionSnapshot => ({
      posts: nextPosts,
      likesByPost: nextLikes,
      commentCountsByPost: { ...commentCountsByPostRef.current },
      commentsByPost: nextComments,
      page: pageRef.current,
      hasMore: hasMoreRef.current,
      feedEmptyState: feedEmptyStateRef.current,
      mergeBuffer: [...mergeBufferRef.current],
      tradePage: tradePageRef.current,
      profilePage: profilePageRef.current,
      achievementPage: achievementPageRef.current,
      reelPage: reelPageRef.current,
      tradeExhausted: tradeExhaustedRef.current,
      profileExhausted: profileExhaustedRef.current,
      achievementExhausted: achievementExhaustedRef.current,
      reelExhausted: reelExhaustedRef.current,
      hasLoaded: hasLoadedFeedRef.current,
      scrollY: scrollYRef.current,
      ...overrides,
    }),
    []
  )

  const persistFeedSnapshot = useCallback(
    (
      nextPosts: any[],
      nextLikes: Record<string, LikeMeta>,
      nextComments: Record<string, any[]>,
      overrides?: Partial<FeedSessionSnapshot>,
      requestGeneration?: number
    ) => {
      if (
        requestGeneration != null &&
        requestGeneration !== feedRequestGenerationRef.current
      ) {
        return
      }
      const key = feedInitKeyRef.current
      if (!key) return
      const viewerId = userIdRef.current ?? key.split(":")[0] ?? null
      const sanitizedPosts = excludeViewerOwnFeedItems(nextPosts, viewerId)
      writeFeedSession(
        key,
        buildFeedSnapshot(sanitizedPosts, nextLikes, nextComments, overrides)
      )
    },
    [buildFeedSnapshot]
  )

  const clearFeedDeepLinkParams = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("post")
    params.delete("trade")
    params.delete("achievement")
    params.delete("reel")
    params.delete("comments")
    params.delete("comment")
    params.delete("story")
    params.delete("storyOwner")
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [pathname, router, searchParams])

  const draftSyncRef = useRef<Record<string, string>>({})
  const openCommentsRef = useRef<Record<string, boolean>>({})
  const openTradeRef = useRef<Record<string, boolean>>({})
  const feedDeepLinkHandledRef = useRef<string | null>(null)
  const storyFeedDeepLinkHandledRef = useRef<string | null>(null)
  const likeBusyRef = useRef<Set<string>>(new Set())
  const commentSubmittingRef = useRef<Set<string>>(new Set())
  const postingStoryRef = useRef(false)
  const uploadingStoryRef = useRef(false)
  const { runUpload } = useUploadProgress()
  const [likeBusyByPost, setLikeBusyByPost] = useState<Record<string, boolean>>({})

  const {
    storiesByUser,
    loadStories: reloadActiveStories,
    setStoriesByUser,
  } = useActiveStories(
    followingStoryUserIds,
    !!user?.id &&
      mode === "following" &&
      followingStoryUserIds.length > 0 &&
      // When Feed RPC owns stories, wait until bootstrap seeded storiesSessionCache
      // so useActiveStories does not fan-out a parallel stories REST on cold load.
      (!isBackendV2Enabled("feed") || feedReady),
    true,
    {
      preferFollowingCatalog:
        followingStoryUserIds.length > STORY_BOUNDED_AUTHOR_FETCH_MAX,
    }
  )

  const currentStories = useMemo(
    () =>
      activeStoryUser
        ? storiesByUser[activeStoryUser] ?? EMPTY_STORY_LIST
        : EMPTY_STORY_LIST,
    [activeStoryUser, storiesByUser]
  )
  const currentStory = useMemo(
    () => currentStories[currentStoryIndex] ?? null,
    [currentStories, currentStoryIndex]
  )

  const currentUserHasStory = useMemo(
    () => userHasActiveStory(storiesByUser, user?.id),
    [user?.id, storiesByUser]
  )

  useEffect(() => {
    if (!user?.id || mode !== "following") {
      if (mode !== "following") {
        setFollowingStoryUserIds([])
      }
      return
    }

    if (followingIdsRef.current.length > 0) {
      setFollowingStoryUserIds([
        ...new Set([...followingIdsRef.current, user.id]),
      ])
    }
  }, [user?.id, mode])

  useEffect(() => {
    if (!user?.id) {
      setCurrentUserProfile(null)
      setUsers([])
      return
    }

    setCurrentUserProfile(
      profile
        ? {
            id: profile.id,
            username: profile.username,
            avatar_url: profile.avatar_url,
          }
        : { id: user.id, username: null, avatar_url: null }
    )

    const userIdsWithStories = Object.keys(storiesByUser)
    if (userIdsWithStories.length === 0) {
      setUsers([])
      return
    }

    let cancelled = false

    void (async () => {
      if (isDemoModeActive()) {
        if (cancelled) return
        const list = getDemoStoryBarProfiles(userIdsWithStories)
        const latestStoryMs = (id: string) =>
          new Date(storiesByUser[id][0].created_at).getTime()
        list.sort((a, b) => latestStoryMs(b.id) - latestStoryMs(a.id))
        setUsers(list)
        return
      }

      const { data: profiles, error } = await supabase
        .from("profiles")
        .select("id, username, avatar_url")
        .in("id", userIdsWithStories)

      if (cancelled) return

      if (error) {
        console.error("[feed] story bar profiles:", error)
        setUsers([])
        return
      }

      const latestStoryMs = (id: string) =>
        new Date(storiesByUser[id][0].created_at).getTime()

      const list = [...(profiles ?? [])] as StoryBarProfile[]
      list.sort((a, b) => latestStoryMs(b.id) - latestStoryMs(a.id))
      setUsers(list)
    })()

    return () => {
      cancelled = true
    }
  }, [profile, storiesByUser, user?.id])

  const storyNavigation = useMemo(() => {
    const list = activeStoryUser
      ? (storiesByUser[activeStoryUser] ?? [])
      : []
    const userIds = users.map((u) => u.id)
    const currentUserIndex = activeStoryUser
      ? userIds.indexOf(activeStoryUser)
      : -1

    return {
      canGoPrevSlide: currentStoryIndex > 0,
      canGoNextSlide: currentStoryIndex < list.length - 1,
      canGoPrevUser: currentUserIndex > 0,
      canGoNextUser:
        currentUserIndex >= 0 && currentUserIndex < userIds.length - 1,
    }
  }, [activeStoryUser, currentStoryIndex, storiesByUser, users])

  useEffect(() => {
    return () => {
      revokeStoryPreviewUrl(pendingStoryPreviewUrl)
    }
  }, [pendingStoryPreviewUrl])

  const closeStoryCompose = useCallback(() => {
    revokeStoryPreviewUrl(pendingStoryPreviewUrl)
    setPendingStoryPreviewUrl(null)
    setPendingStoryFile(null)
    setStoryComposeOpen(false)
  }, [pendingStoryPreviewUrl])

  const openStoryEditor = useCallback(
    (file: File) => {
      void (async () => {
        const validationError = validateStorySourceFile(file)
        if (validationError) {
          showPopup({ type: "error", message: validationError })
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
          showPopup({ type: "error", message: durationError })
          return
        }
        revokeStoryPreviewUrl(pendingStoryPreviewUrl)
        setPendingStoryFile(file)
        setPendingStoryPreviewUrl(preview)
        setStoryComposeOpen(true)
      })()
    },
    [pendingStoryPreviewUrl, showPopup]
  )

  const handleStoryFileSelect = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const input = e.target
      const file = input.files?.[0]
      input.value = ""
      if (!file || !user?.id) return
      openStoryEditor(file)
    },
    [openStoryEditor, user?.id]
  )

  useEffect(() => {
    if (!user?.id || mode !== "following") {
      setFollowingStoryUserIds([])
      setUsers([])
      setCurrentUserProfile(null)
      setActiveStoryUser(null)
      setCurrentStoryIndex(0)
    }
  }, [user?.id, mode])

  const handlePostStory = useCallback(
    async (payload: import("@/lib/storyEditor/prepareStoryForPublish").StoryPublishPayload) => {
    if (guardDemoFeedWrite("upload")) return
    if (
      !payload.uploadFile ||
      !user?.id ||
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

          const result = await publishStory(supabase, user.id, payload.uploadFile, {
            onProgress: report,
            textOverlays: payload.textOverlays,
          })

          if (!result.ok) {
            throw new Error(result.message)
          }

          showPopup({ type: "success", message: "Story uploaded!" })
          await reloadActiveStories()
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
    user?.id,
    postingStory,
    showPopup,
    closeStoryCompose,
    reloadActiveStories,
    runUpload,
  ]
  )

  const openStory = useCallback(
    (userId: string) => {
      const list = storiesByUser[userId] ?? []
      setActiveStoryUser(userId)
      setCurrentStoryIndex(preferredStoryEntryIndex(list))
    },
    [storiesByUser]
  )

  const handleCloseStoryViewer = useCallback(() => {
    setActiveStoryUser(null)
    setCurrentStoryIndex(0)
  }, [])

  const handleDeleteStory = useCallback(
    async (storyId: string) => {
      if (!user?.id) return false

      const { error } = await deleteStoryById(supabase, storyId)
      if (error) {
        showPopup({
          type: "error",
          message: "Couldn't delete story. Please try again.",
        })
        return false
      }

      const ownerId = String(user.id)
      setStoriesByUser((current) => {
        const next = removeStoryFromStoriesByUser(current, ownerId, storyId)
        const userIdsKey = [...new Set([...followingStoryUserIds, ownerId])]
          .sort()
          .join(",")
        writeStoriesSession(userIdsKey, next)
        return next
      })
      invalidateBackendV2SocialCaches({ userId: ownerId })

      return true
    },
    [followingStoryUserIds, setStoriesByUser, showPopup, user?.id]
  )

  const nextSlide = useCallback(() => {
    const list = activeStoryUser
      ? (storiesByUser[activeStoryUser] ?? [])
      : []

    if (currentStoryIndex < list.length - 1) {
      setCurrentStoryIndex((prev) => prev + 1)
    }
  }, [activeStoryUser, currentStoryIndex, storiesByUser])

  const prevSlide = useCallback(() => {
    if (currentStoryIndex > 0) {
      setCurrentStoryIndex((prev) => prev - 1)
    }
  }, [currentStoryIndex])

  const nextUser = useCallback(() => {
    const userIds = users.map((u) => u.id)
    const currentUserIndex = activeStoryUser
      ? userIds.indexOf(activeStoryUser)
      : -1

    if (currentUserIndex >= 0 && currentUserIndex < userIds.length - 1) {
      const nextUserId = userIds[currentUserIndex + 1]
      const list = storiesByUser[nextUserId] ?? []
      setActiveStoryUser(nextUserId)
      setCurrentStoryIndex(preferredStoryEntryIndex(list))
    }
  }, [activeStoryUser, storiesByUser, users])

  const prevUser = useCallback(() => {
    const userIds = users.map((u) => u.id)
    const currentUserIndex = activeStoryUser
      ? userIds.indexOf(activeStoryUser)
      : -1

    if (currentUserIndex > 0) {
      const prevUserId = userIds[currentUserIndex - 1]
      const prevUserStories = storiesByUser[prevUserId] ?? []
      setActiveStoryUser(prevUserId)
      setCurrentStoryIndex(preferredStoryEntryIndex(prevUserStories))
    }
  }, [activeStoryUser, storiesByUser, users])

  const nextStory = useCallback(() => {
    const list = activeStoryUser
      ? (storiesByUser[activeStoryUser] ?? [])
      : []

    if (currentStoryIndex < list.length - 1) {
      setCurrentStoryIndex((prev) => prev + 1)
      return
    }

    nextUser()
  }, [activeStoryUser, currentStoryIndex, storiesByUser, nextUser])

  const prevStory = useCallback(() => {
    if (currentStoryIndex > 0) {
      setCurrentStoryIndex((prev) => prev - 1)
      return
    }

    prevUser()
  }, [currentStoryIndex, prevUser])

  useEffect(() => {
    if (!activeStoryUser) return
    const list = storiesByUser[activeStoryUser] ?? []
    if (list.length === 0) {
      setActiveStoryUser(null)
      setCurrentStoryIndex(0)
      return
    }
    if (currentStoryIndex >= list.length) {
      setCurrentStoryIndex(Math.max(0, list.length - 1))
    }
  }, [activeStoryUser, storiesByUser, currentStoryIndex])

  useEffect(() => {
    if (!activeStoryUser || storyAdvancePaused) return
    const list = storiesByUser[activeStoryUser] ?? []
    if (list.length === 0) return
    if (currentStoryIndex >= list.length - 1) return

    const timer = window.setTimeout(() => {
      nextSlide()
    }, STORY_SLIDE_MS)

    return () => clearTimeout(timer)
  }, [
    activeStoryUser,
    currentStoryIndex,
    nextSlide,
    storiesByUser,
    storyAdvancePaused,
  ])

  useEffect(() => {
    if (!activeStoryUser || !currentStory?.id || !user?.id) return
    const ownerId = String(activeStoryUser)
    if (ownerId !== String(user.id)) {
      void recordStoryView(supabase, currentStory.id)
    }
    setStoriesByUser((current) => {
      const next = markStoryViewedInStoriesByUser(
        current,
        ownerId,
        currentStory.id
      )
      if (next === current) return current
      const storyKey = [...new Set([...followingStoryUserIds, user.id])]
        .sort()
        .join(",")
      writeStoriesSession(storyKey, next)
      return next
    })
  }, [
    activeStoryUser,
    currentStory?.id,
    followingStoryUserIds,
    setStoriesByUser,
    user?.id,
  ])

  useEffect(() => {
    if (!activeStoryUser) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setActiveStoryUser(null)
        setCurrentStoryIndex(0)
        return
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault()
        prevStory()
      }
      if (e.key === "ArrowRight") {
        e.preventDefault()
        nextStory()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [activeStoryUser, nextStory, prevStory])

  const feedOverlayOpen = Boolean(selectedPostId || activeStoryUser)
  useModalScrollLock(feedOverlayOpen)

  const loadEngagementForPosts = useCallback(async (postList: any[], currentUser: any) => {
    if (!postList.length) {
      return {
        enriched: [] as any[],
        likesMap: {} as Record<string, LikeMeta>,
        commentCountsMap: {} as Record<string, number>,
      }
    }

    if (isDemoUserId(currentUser?.id)) {
      const demo = await loadDemoFeedEngagement(postList, currentUser)
      return {
        enriched: demo.enriched,
        likesMap: demo.likesMap,
        commentCountsMap: Object.fromEntries(
          Object.entries(demo.commentsMap).map(([id, comments]) => [
            id,
            comments.length,
          ])
        ),
      }
    }

    const tradeIds = postList
      .filter(
        (p) =>
          !isProfileFeedPost(p) &&
          !isAchievementFeedPost(p) &&
          !isReelFeedPost(p)
      )
      .map((p) => String(p.id))
    const profileIds = postList
      .filter((p) => isProfileFeedPost(p))
      .map((p) => String(p.id))
    const achievementIds = postList
      .filter((p) => isAchievementFeedPost(p))
      .map((p) => String(p.id))
    const reelIds = [
      ...postList.filter((p) => isReelFeedPost(p)).map((p) => String(p.id)),
      ...postList
        .filter(
          (p) =>
            !isProfileFeedPost(p) &&
            !isAchievementFeedPost(p) &&
            !isReelFeedPost(p)
        )
        .map((p) => postAttachedReel(p)?.id)
        .filter((id): id is string => id != null && String(id).trim() !== "")
        .map(String),
    ].filter((id, index, arr) => arr.indexOf(id) === index)

    const seedIds = [
      ...postList.map((p) => String(p.id)),
      ...reelIds,
    ].filter((id, index, arr) => arr.indexOf(id) === index)

    const { likesMap, commentCountsMap } = await fetchFeedEngagementMaps(
      supabase,
      {
        tradeIds,
        profileIds,
        achievementIds,
        reelIds,
        seedIds,
        currentUserId: currentUser?.id ?? null,
      }
    )

    const enriched = postList.map((p) => {
      const key = String(p.id)
      return {
        ...p,
        likesCount: likesMap[key]?.count ?? 0,
      }
    })
    return { enriched, likesMap, commentCountsMap }
  }, [])

  const loadCommentsForPost = useCallback(
    (post: any): Promise<any[]> => {
      const pid = String(post.id)
      if (commentsLoadedRef.current.has(pid)) {
        return Promise.resolve(commentsByPostRef.current[pid] ?? EMPTY_COMMENTS)
      }

      const pending = commentsLoadingRef.current.get(pid)
      if (pending) return pending

      const request = (async () => {
        try {
          let comments: any[] = []

          if (isDemoUserId(userIdRef.current)) {
            const demoUserId = userIdRef.current
            if (!demoUserId) return EMPTY_COMMENTS
            const demo = await loadDemoFeedEngagement(
              [post],
              { id: demoUserId }
            )
            comments = demo.commentsMap[pid] ?? []
          } else if (isProfileFeedPost(post)) {
            const result = await queryProfilePostComments(async (select) =>
              supabase
                .from("profile_post_comments")
                .select(select)
                .eq("profile_post_id", pid)
                .order("created_at", { ascending: true })
            )
            if (result.error) throw result.error
            comments = (result.data ?? []) as any[]
          } else if (isAchievementFeedPost(post)) {
            const result = await queryAchievementPostComments(async (select) =>
              supabase
                .from("achievement_post_comments")
                .select(select)
                .eq("achievement_post_id", pid)
                .order("created_at", { ascending: true })
            )
            if (result.error) throw result.error
            comments = (result.data ?? []) as any[]
          } else if (isReelFeedPost(post)) {
            const result = await queryReelComments(async (select) =>
              supabase
                .from("reel_comments")
                .select(select)
                .eq("reel_id", pid)
                .order("created_at", { ascending: true })
            )
            if (result.error) throw result.error
            comments = (result.data ?? []) as any[]
          } else {
            const result = await queryFeedComments(async (select) =>
              supabase
                .from("comments")
                .select(select)
                .eq("post_id", pid)
                .order("created_at", { ascending: true })
            )
            if (result.error) throw result.error
            comments = (result.data ?? []) as any[]
          }

          const nextComments = {
            ...commentsByPostRef.current,
            [pid]: comments,
          }
          const nextCounts = {
            ...commentCountsByPostRef.current,
            [pid]: comments.length,
          }
          commentsByPostRef.current = nextComments
          commentCountsByPostRef.current = nextCounts
          commentsLoadedRef.current.add(pid)
          setCommentsByPost(nextComments)
          setCommentCountsByPost(nextCounts)
          persistFeedSnapshot(
            postsRef.current,
            likesByPostRef.current,
            nextComments
          )
          return comments
        } catch (error) {
          console.error("[feed] load comments:", error)
          return commentsByPostRef.current[pid] ?? EMPTY_COMMENTS
        } finally {
          commentsLoadingRef.current.delete(pid)
        }
      })()

      commentsLoadingRef.current.set(pid, request)
      return request
    },
    [persistFeedSnapshot]
  )

  const appendLoadedComment = useCallback(
    (pid: string, comment: any) => {
      const current = commentsByPostRef.current[pid] ?? EMPTY_COMMENTS
      if (current.some((row: any) => row.id === comment.id)) return

      const nextComments = {
        ...commentsByPostRef.current,
        [pid]: [...current, comment],
      }
      const nextCounts = {
        ...commentCountsByPostRef.current,
        [pid]: (commentCountsByPostRef.current[pid] ?? current.length) + 1,
      }
      commentsByPostRef.current = nextComments
      commentCountsByPostRef.current = nextCounts
      commentsLoadedRef.current.add(pid)
      setCommentsByPost(nextComments)
      setCommentCountsByPost(nextCounts)
      persistFeedSnapshot(
        postsRef.current,
        likesByPostRef.current,
        nextComments
      )
    },
    [persistFeedSnapshot]
  )

  const removeLoadedComment = useCallback(
    (pid: string, commentId: string) => {
      const current = commentsByPostRef.current[pid] ?? EMPTY_COMMENTS
      const filtered = filterCommentsAfterDelete(current, commentId)
      if (filtered.length === current.length) return

      const nextComments = {
        ...commentsByPostRef.current,
        [pid]: filtered,
      }
      const nextCounts = {
        ...commentCountsByPostRef.current,
        [pid]: Math.max(
          0,
          (commentCountsByPostRef.current[pid] ?? current.length) -
            (current.length - filtered.length)
        ),
      }
      commentsByPostRef.current = nextComments
      commentCountsByPostRef.current = nextCounts
      setCommentsByPost(nextComments)
      setCommentCountsByPost(nextCounts)
      persistFeedSnapshot(
        postsRef.current,
        likesByPostRef.current,
        nextComments
      )
    },
    [persistFeedSnapshot]
  )

  const patchLoadedComment = useCallback(
    (pid: string, commentId: string, patch: Record<string, unknown>) => {
      const current = commentsByPostRef.current[pid] ?? EMPTY_COMMENTS
      let changed = false
      const nextList = current.map((row: any) => {
        if (String(row.id) !== String(commentId)) return row
        changed = true
        return { ...row, ...patch }
      })
      if (!changed) return

      const nextComments = {
        ...commentsByPostRef.current,
        [pid]: nextList,
      }
      commentsByPostRef.current = nextComments
      setCommentsByPost(nextComments)
      persistFeedSnapshot(
        postsRef.current,
        likesByPostRef.current,
        nextComments
      )
    },
    [persistFeedSnapshot]
  )

  const replaceLoadedComment = useCallback(
    (pid: string, tempId: string, row: any) => {
      const current = commentsByPostRef.current[pid] ?? EMPTY_COMMENTS
      let replaced = false
      const nextList = current.map((comment: any) => {
        if (String(comment.id) !== String(tempId)) return comment
        replaced = true
        return row
      })
      const nextComments = {
        ...commentsByPostRef.current,
        [pid]: replaced ? nextList : [...current, row],
      }
      commentsByPostRef.current = nextComments
      setCommentsByPost(nextComments)
      persistFeedSnapshot(
        postsRef.current,
        likesByPostRef.current,
        nextComments
      )
    },
    [persistFeedSnapshot]
  )

  type LoadPostsOptions = {
    /** Pull-to-refresh / explicit reload: flush impressions, new rank session, bypass bootstrap cache. */
    forceRefresh?: boolean
  }

  const loadPosts = useCallback(
    async (pageOverride?: number, options?: LoadPostsOptions) => {
      const userId = userIdRef.current
      if (!userId || loadingRef.current || !hasMoreRef.current) return

      const requestGen = feedRequestGenerationRef.current
      const isActive = () => feedRequestGenerationRef.current === requestGen

      const currentPage = pageOverride ?? pageRef.current

      const isInitialPage = currentPage === 0
      if (isInitialPage && !hasLoadedFeedRef.current) {
        if (!isActive()) return
        setLoading(true)
      }
      loadingRef.current = true

      if (currentPage === 0 && isActive()) {
        feedEmptyStateRef.current = null
        setFeedEmptyState(null)
        setFeedLoadError(null)
      }

      try {
        if (
          isBackendV2Enabled("feed") &&
          !isDemoUserId(userId) &&
          !isDemoModeActive()
        ) {
          // Resolve Following before the first bootstrap so a user with
          // follows does not pay for a Global page that is immediately discarded.
          if (
            currentPage === 0 &&
            mode === "global" &&
            !defaultModeResolvedRef.current &&
            !userPickedModeRef.current
          ) {
            const sessionFollowing = getSessionFollowingIds(userId)
            const knownFollowing =
              sessionFollowing ?? (await fetchFollowingIds(supabase, userId))
            if (!isActive()) return
            setFollowingIds(knownFollowing)
            defaultModeResolvedRef.current = true
            if (knownFollowing.length > 0) {
              setFollowingStoryUserIds([
                ...new Set([...knownFollowing, userId]),
              ])
              setMode("following")
              return
            }
          }

          if (currentPage === 0) {
            feedV2CursorRef.current = null
          }
          const cursor =
            currentPage === 0 ? null : feedV2CursorRef.current

          const rotatingEnabled = isBackendV2Enabled("feedRotatingRank")
          const forceRefresh = options?.forceRefresh === true
          if (forceRefresh && currentPage === 0) {
            await flushFeedImpressionQueue(supabase)
            if (!isActive()) return
            if (process.env.NODE_ENV === "development") {
              console.debug("[FeedRotating] impression.flushDrained before bootstrap")
            }
          }
          let rankSession: {
            sessionSeed: string
            rankFrozenAt: string
            scanCursor: string | null
          } | null = null
          if (rotatingEnabled) {
            if (currentPage === 0) {
              beginFeedRotatingSession(userId, mode, contentType, {
                forceNew: forceRefresh,
              })
            }
            const session = getFeedRotatingSession(userId, mode, contentType)
            if (session?.usingV2) {
              rankSession = {
                sessionSeed: session.sessionId,
                rankFrozenAt: session.rankFrozenAt,
                scanCursor: forceRefresh ? null : session.scanCursor,
              }
              if (
                process.env.NODE_ENV === "development" &&
                currentPage === 0
              ) {
                console.debug("[FeedRotating] rank.bootstrap", {
                  scope: mode,
                  contentType,
                  sessionId: session.sessionId,
                  rankFrozenAt: session.rankFrozenAt,
                  scanCursor: rankSession.scanCursor,
                  forceNew: forceRefresh,
                })
              }
            }
          }

          const result = await loadFeedBootstrapForUser(supabase, userId, {
            scope: mode,
            contentFilter: webContentToFilter(contentType),
            cursor,
            limit: FEED_PAGE_SIZE,
            caller: forceRefresh ? "feed.loadPosts.forceRefresh" : "feed.loadPosts",
            rankSession,
            force: forceRefresh && currentPage === 0,
          })
          if (!isActive()) return

          if (result.rotatingRankFallback) {
            feedV2CursorRef.current = null
            pageRef.current = 0
            setPage(0)
            markFeedRotatingV1Fallback(userId, mode, contentType)
            postsRef.current = []
            setPosts([])
            mergeBufferRef.current = []
          }

          const bootstrap = result.bootstrap
          const followingIds = bootstrap.data.following_ids_echo.map(String)
          setFollowingIds(followingIds)
          if (mode === "following") {
            setFollowingStoryUserIds([...new Set([...followingIds, userId])])
            const storyKey = [...new Set([...followingIds, userId])]
              .map(String)
              .sort()
              .join(",")
            writeStoriesSession(
              storyKey,
              groupActiveStoriesByUser(
                feedStoryPreviewsToActiveRows(bootstrap.data.stories)
              )
            )
          }

          if (
            !defaultModeResolvedRef.current &&
            !userPickedModeRef.current
          ) {
            defaultModeResolvedRef.current = true
            if (followingIds.length > 0 && mode === "global") {
              if (!isActive()) return
              setMode("following")
              return
            }
          }

          if (
            mode === "following" &&
            followingIds.length === 0 &&
            currentPage === 0
          ) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
            feedEmptyStateRef.current = "following_nobody"
            setFeedEmptyState("following_nobody")
            hasLoadedFeedRef.current = true
            setFeedReady(true)
            return
          }

          const list = feedBootstrapToFeedItems(bootstrap, userId)
          if (
            process.env.NODE_ENV === "development" &&
            currentPage === 0 &&
            rotatingEnabled &&
            !result.rotatingRankFallback
          ) {
            console.debug("[FeedRotating] rank.bootstrapDone", {
              scope: mode,
              contentType,
              sessionId: rankSession?.sessionSeed ?? null,
              items: list.length,
            })
          }
          if (rotatingEnabled && !result.rotatingRankFallback) {
            const next = bootstrap.data.next_cursor
            if (next && isFeedRankCursor(next)) {
              feedV2CursorRef.current = next
            } else if (next) {
              feedV2CursorRef.current = null
              setFeedScanCursor(userId, mode, contentType, next)
            } else {
              feedV2CursorRef.current = null
            }
          } else {
            feedV2CursorRef.current = bootstrap.data.next_cursor
          }
          const more = Boolean(bootstrap.data.page_meta.has_more)
          hasMoreRef.current = more
          setHasMore(more)

          if (currentPage === 0 && list.length === 0) {
            feedEmptyStateRef.current = "no_posts"
            setFeedEmptyState("no_posts")
          }

          const viewerFiltered = excludeViewerOwnFeedItems(list, userId)
          const painted =
            result.rotatingRankFallback || currentPage === 0
              ? viewerFiltered
              : excludeViewerOwnFeedItems(
                  dedupeFeedItems([...postsRef.current, ...viewerFiltered]),
                  userId
                )
          const { likesMap, commentCountsMap } =
            feedBootstrapEngagementMaps(bootstrap)
          const mergedLikes = { ...likesByPostRef.current, ...likesMap }
          const mergedCommentCounts = {
            ...commentCountsByPostRef.current,
            ...commentCountsMap,
          }
          postsRef.current = painted
          setPosts(painted)
          setLikesByPost(mergedLikes)
          commentCountsByPostRef.current = mergedCommentCounts
          setCommentCountsByPost(mergedCommentCounts)

          if (currentPage === 0) {
            hasLoadedFeedRef.current = true
            setFeedReady(true)
          }

          persistFeedSnapshot(
            painted,
            mergedLikes,
            commentsByPostRef.current,
            {
              hasLoaded: hasLoadedFeedRef.current,
              feedEmptyState: feedEmptyStateRef.current,
            },
            requestGen
          )

          const nextPage =
            pageOverride != null ? pageOverride + 1 : pageRef.current + 1
          pageRef.current = nextPage
          setPage(nextPage)
          return
        }

        const sessionFollowing = getSessionFollowingIds(userId)
        const followingIds =
          sessionFollowing ?? (await fetchFollowingIds(supabase, userId))
        if (!isActive()) return

        setFollowingIds(followingIds)
        if (mode === "following") {
          setFollowingStoryUserIds([...new Set([...followingIds, userId])])
        }

        // Prefer explore/following cache when present; otherwise resolve once from this
        // fetch (already required for scoped feed queries) — no extra DB round-trip.
        if (!defaultModeResolvedRef.current && !userPickedModeRef.current) {
          defaultModeResolvedRef.current = true
          if (followingIds.length > 0 && mode === "global") {
            if (!isActive()) return
            setMode("following")
            return
          }
        }

        let list: FeedItem[] = []

        if (contentType === "all") {
          const toppedUp = await topUpMergedFeedBuffer(supabase, {
            scope: mode,
            userId,
            followingIds,
            buffer: mergeBufferRef.current,
            tradePage: tradePageRef.current,
            profilePage: profilePageRef.current,
            achievementPage: achievementPageRef.current,
            reelPage: reelPageRef.current,
            tradeExhausted: tradeExhaustedRef.current,
            profileExhausted: profileExhaustedRef.current,
            achievementExhausted: achievementExhaustedRef.current,
            reelExhausted: reelExhaustedRef.current,
            targetSize: FEED_PAGE_SIZE,
            pageSize: FEED_PAGE_SIZE,
          })
          if (!isActive()) return

          mergeBufferRef.current = toppedUp.buffer
          tradePageRef.current = toppedUp.tradePage
          profilePageRef.current = toppedUp.profilePage
          achievementPageRef.current = toppedUp.achievementPage
          reelPageRef.current = toppedUp.reelPage
          tradeExhaustedRef.current = toppedUp.tradeExhausted
          profileExhaustedRef.current = toppedUp.profileExhausted
          achievementExhaustedRef.current = toppedUp.achievementExhausted
          reelExhaustedRef.current = toppedUp.reelExhausted

          list = mergeBufferRef.current.splice(0, FEED_PAGE_SIZE)

          if (
            mode === "following" &&
            followingIds.length === 0 &&
            currentPage === 0
          ) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
            feedEmptyStateRef.current = "following_nobody"
            setFeedEmptyState("following_nobody")
            hasLoadedFeedRef.current = true
            setFeedReady(true)
            return
          }

          if (
            toppedUp.tradeExhausted &&
            toppedUp.profileExhausted &&
            toppedUp.achievementExhausted &&
            toppedUp.reelExhausted &&
            list.length < FEED_PAGE_SIZE
          ) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
          }

          // All-tab empty: no merged items after every stream is exhausted (or empty).
          if (currentPage === 0 && list.length === 0) {
            feedEmptyStateRef.current = "no_posts"
            setFeedEmptyState("no_posts")
          }
        } else if (contentType === "trades") {
          const result = await fetchTradeFeedBatch(supabase, {
            scope: mode,
            userId,
            followingIds,
            page: currentPage,
            pageSize: FEED_PAGE_SIZE,
          })
          if (!isActive()) return

          if (result.emptyFollowing && currentPage === 0) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
            feedEmptyStateRef.current = "following_nobody"
            setFeedEmptyState("following_nobody")
            hasLoadedFeedRef.current = true
            setFeedReady(true)
            return
          }

          list = result.items

          if (list.length < FEED_PAGE_SIZE) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
          }
        } else if (contentType === "posts") {
          const result = await fetchProfileFeedBatch(supabase, {
            scope: mode,
            userId,
            followingIds,
            page: currentPage,
            pageSize: FEED_PAGE_SIZE,
          })
          if (!isActive()) return

          if (result.emptyFollowing && currentPage === 0) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
            feedEmptyStateRef.current = "following_nobody"
            setFeedEmptyState("following_nobody")
            hasLoadedFeedRef.current = true
            setFeedReady(true)
            return
          }

          list = result.items

          if (list.length < FEED_PAGE_SIZE) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
          }
        } else if (contentType === "achievements") {
          const result = await fetchAchievementFeedBatch(supabase, {
            scope: mode,
            userId,
            followingIds,
            page: currentPage,
            pageSize: FEED_PAGE_SIZE,
          })
          if (!isActive()) return

          if (result.emptyFollowing && currentPage === 0) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
            feedEmptyStateRef.current = "following_nobody"
            setFeedEmptyState("following_nobody")
            hasLoadedFeedRef.current = true
            setFeedReady(true)
            return
          }

          list = result.items

          if (list.length < FEED_PAGE_SIZE) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
          }
        } else if (contentType === "reels") {
          const result = await fetchReelFeedBatch(supabase, {
            scope: mode,
            userId,
            followingIds,
            page: currentPage,
            pageSize: FEED_PAGE_SIZE,
          })
          if (!isActive()) return

          if (result.emptyFollowing && currentPage === 0) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
            feedEmptyStateRef.current = "following_nobody"
            setFeedEmptyState("following_nobody")
            hasLoadedFeedRef.current = true
            setFeedReady(true)
            return
          }

          list = result.items

          if (list.length < FEED_PAGE_SIZE) {
            if (!isActive()) return
            hasMoreRef.current = false
            setHasMore(false)
          }
        }

        if (!isActive()) return

        const viewerFiltered = excludeViewerOwnFeedItems(list, userId)
        const painted =
          currentPage === 0
            ? viewerFiltered
            : excludeViewerOwnFeedItems(
                dedupeFeedItems([...postsRef.current, ...viewerFiltered]),
                userId
              )

        postsRef.current = painted
        setPosts(painted)

        if (currentPage === 0 && viewerFiltered.length === 0) {
          // Keep ref in sync so session snapshots never persist an empty feed
          // without an empty-state marker (which rendered as a blank All tab).
          if (feedEmptyStateRef.current == null) {
            feedEmptyStateRef.current = "no_posts"
            setFeedEmptyState("no_posts")
          }
        }

        const { enriched, likesMap, commentCountsMap } = await loadEngagementForPosts(
          list,
          { id: userId }
        )
        if (!isActive()) return

        const enrichedById = new Map(
          enriched.map((p) => [String(p.id), p] as const)
        )
        const nextPosts = painted.map(
          (p) => enrichedById.get(String(p.id)) ?? p
        )
        const mergedLikes = { ...likesByPostRef.current, ...likesMap }
        const mergedCommentCounts = {
          ...commentCountsByPostRef.current,
          ...commentCountsMap,
        }
        postsRef.current = nextPosts
        setPosts(nextPosts)
        setLikesByPost(mergedLikes)
        commentCountsByPostRef.current = mergedCommentCounts
        setCommentCountsByPost(mergedCommentCounts)

        if (currentPage === 0) {
          hasLoadedFeedRef.current = true
          setFeedReady(true)
        }

        persistFeedSnapshot(nextPosts, mergedLikes, commentsByPostRef.current, {
          hasLoaded: hasLoadedFeedRef.current,
          feedEmptyState: feedEmptyStateRef.current,
        }, requestGen)

        const nextPage =
          pageOverride != null ? pageOverride + 1 : pageRef.current + 1
        pageRef.current = nextPage
        setPage(nextPage)
      } catch (error) {
        const supabaseError =
          error &&
          typeof error === "object" &&
          "code" in error &&
          "message" in error
        if (supabaseError) {
          console.error(
            "[feed] loadPosts FULL ERROR",
            JSON.stringify(error, null, 2)
          )
        } else {
          console.error("[feed] loadPosts FULL ERROR", error)
        }
        if (isActive() && currentPage === 0) {
          setFeedLoadError(
            mobileWebNetworkErrorMessage(error, MOBILE_WEB_FEED_LOAD_FAILED)
          )
          hasLoadedFeedRef.current = true
          setFeedReady(true)
        }
      } finally {
        if (isActive()) {
          loadingRef.current = false
          setLoading(false)
        }
      }
    },
    [mode, contentType, loadEngagementForPosts, persistFeedSnapshot]
  )

  const resetFeedState = useCallback(() => {
    hasLoadedFeedRef.current = false
    setFeedReady(false)
    setPosts([])
    setLikesByPost({})
    setCommentCountsByPost({})
    setCommentsByPost({})
    commentCountsByPostRef.current = {}
    feedV2CursorRef.current = null
    if (userIdRef.current) {
      resetFeedRotatingSessionForUser(userIdRef.current)
    }
    commentsLoadedRef.current.clear()
    commentsLoadingRef.current.clear()
    setFeedEmptyState(null)
    feedEmptyStateRef.current = null
    setFeedLoadError(null)
    setPage(0)
    setHasMore(true)
    pageRef.current = 0
    hasMoreRef.current = true
    loadingRef.current = false
    mergeBufferRef.current = []
    tradePageRef.current = 0
    profilePageRef.current = 0
    achievementPageRef.current = 0
    reelPageRef.current = 0
    tradeExhaustedRef.current = false
    profileExhaustedRef.current = false
    achievementExhaustedRef.current = false
    reelExhaustedRef.current = false
  }, [])

  const restoreFeedSession = useCallback((key: string, cached: FeedSessionSnapshot) => {
    feedInitKeyRef.current = key
    const viewerId = userIdRef.current ?? key.split(":")[0] ?? null
    const posts = excludeViewerOwnFeedItems(cached.posts, viewerId)
    postsRef.current = posts
    setPosts(posts)
    setLikesByPost(cached.likesByPost)
    const cachedCommentCounts =
      cached.commentCountsByPost ??
      Object.fromEntries(
        Object.entries(cached.commentsByPost).map(([id, comments]) => [
          id,
          comments.length,
        ])
      )
    commentCountsByPostRef.current = cachedCommentCounts
    setCommentCountsByPost(cachedCommentCounts)
    setCommentsByPost(cached.commentsByPost)
    commentsByPostRef.current = cached.commentsByPost
    commentsLoadedRef.current = new Set(Object.keys(cached.commentsByPost))
    feedEmptyStateRef.current = cached.feedEmptyState
    setFeedEmptyState(cached.feedEmptyState)
    setFeedLoadError(null)
    setPage(cached.page)
    setHasMore(cached.hasMore)
    pageRef.current = cached.page
    hasMoreRef.current = cached.hasMore
    mergeBufferRef.current = excludeViewerOwnFeedItems(
      [...cached.mergeBuffer],
      viewerId
    )
    tradePageRef.current = cached.tradePage
    profilePageRef.current = cached.profilePage
    achievementPageRef.current = cached.achievementPage ?? 0
    reelPageRef.current = cached.reelPage ?? 0
    tradeExhaustedRef.current = cached.tradeExhausted
    profileExhaustedRef.current = cached.profileExhausted
    achievementExhaustedRef.current = cached.achievementExhausted ?? false
    reelExhaustedRef.current = cached.reelExhausted ?? false
    hasLoadedFeedRef.current = cached.hasLoaded
    setFeedReady(cached.hasLoaded)
    loadingRef.current = false
    setLoading(false)
    scrollYRef.current = cached.scrollY
    if (cached.scrollY > 0) {
      requestAnimationFrame(() => {
        window.scrollTo(0, cached.scrollY)
      })
    }
  }, [])

  useEffect(() => {
    if (!user?.id || !feedDefaultModeReady) return

    const feedInitKey = `${user.id}:${mode}:${contentType}`
    const scopeOrFilterChanged =
      feedInitKeyRef.current != null && feedInitKeyRef.current !== feedInitKey
    if (feedInitKeyRef.current === feedInitKey && hasLoadedFeedRef.current) {
      return
    }

    const cached = readFeedSession(feedInitKey)
    if (cached?.hasLoaded && !scopeOrFilterChanged) {
      bumpFeedRequestGeneration()
      restoreFeedSession(feedInitKey, cached)
      feedInitKeyRef.current = feedInitKey
      return
    }

    bumpFeedRequestGeneration()
    feedInitKeyRef.current = feedInitKey
    resetFeedState()
    setLoading(true)
    void loadPosts(0, { forceRefresh: scopeOrFilterChanged })
  }, [
    user?.id,
    mode,
    contentType,
    feedDefaultModeReady,
    loadPosts,
    resetFeedState,
    restoreFeedSession,
    bumpFeedRequestGeneration,
  ])

  useEffect(() => {
    if (!user?.id || isDemoModeActive()) return
    if (contentType !== "all" && contentType !== "trades") return
    // Global feed uses bootstrap, pagination, and refresh. No whole-table INSERT listen.
    if (mode !== "following" || !followingRealtimeKey) return

    const authorFilters = buildRealtimeInFilterChunks(
      "user_id",
      followingIdsRef.current
    )
    if (authorFilters.length === 0) return

    const userId = user.id
    const realtimeGeneration = feedRequestGenerationRef.current
    const channel = supabase.channel(`feed-trade-posts-${userId}`)

    const onInsert = async (payload: { new: Record<string, unknown> }) => {
        const row = payload.new as Record<string, unknown>
        const authorId = String(row.user_id ?? "")
        if (!authorId || authorId === userId) return
        if (!followingIdsRef.current.includes(authorId)) return

        const { data } = await supabase
          .from("posts")
          .select(FEED_POSTS_SELECT)
          .eq("id", String(row.id))
          .maybeSingle()
          .overrideTypes<Record<string, unknown> | null, { merge: false }>()

        if (!data) return
        if (realtimeGeneration !== feedRequestGenerationRef.current) return

        // INSERT rows cannot have engagement yet in the normal creation flow.
        // Seed empty metadata and let the existing engagement realtime handlers
        // apply later changes instead of issuing a global engagement refetch.
        const post = normalizeTradeFeedItem(asJsonObject(data) ?? {})
        const postId = String(post.id)
        const likesMap = { [postId]: { count: 0, liked: false } }
        const commentCountsMap = { [postId]: 0 }

        setPosts((prev) => {
          if (realtimeGeneration !== feedRequestGenerationRef.current) return prev
          if (prev.some((p) => String(p.id) === String(post.id))) return prev
          const next = [post, ...prev]
          const mergedLikes = {
            ...likesByPostRef.current,
            ...likesMap,
          }
          const mergedCommentCounts = {
            ...commentCountsByPostRef.current,
            ...commentCountsMap,
          }
          commentCountsByPostRef.current = mergedCommentCounts
          setCommentCountsByPost(mergedCommentCounts)
          persistFeedSnapshot(
            next,
            mergedLikes,
            commentsByPostRef.current,
            undefined,
            realtimeGeneration
          )
          setLikesByPost(mergedLikes)
          return next
        })
      }

    for (const authorFilter of authorFilters) {
      channel.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "posts",
          filter: authorFilter,
        },
        onInsert
      )
    }

    channel.subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [user?.id, mode, contentType, followingRealtimeKey, persistFeedSnapshot])

  useEffect(() => {
    if (!user?.id || isDemoModeActive()) return
    if (contentType !== "all" && contentType !== "posts") return
    if (mode !== "following" || !followingRealtimeKey) return

    const authorFilters = buildRealtimeInFilterChunks(
      "user_id",
      followingIdsRef.current
    )
    if (authorFilters.length === 0) return

    const userId = user.id
    const realtimeGeneration = feedRequestGenerationRef.current
    const channel = supabase.channel(`feed-profile-posts-${userId}`)

    const onInsert = async (payload: { new: Record<string, unknown> }) => {
        const row = payload.new as Record<string, unknown>
        const authorId = String(row.user_id ?? "")
        if (!authorId || authorId === userId) return
        if (!followingIdsRef.current.includes(authorId)) return

        const { data } = await supabase
          .from("profile_posts")
          .select(FEED_PROFILE_POSTS_SELECT)
          .eq("id", String(row.id))
          .maybeSingle()

        if (!data) return
        if (realtimeGeneration !== feedRequestGenerationRef.current) return

        const post = normalizeProfileFeedItem(data as Record<string, unknown>)
        const postId = String(post.id)
        const likesMap = { [postId]: { count: 0, liked: false } }
        const commentCountsMap = { [postId]: 0 }

        setPosts((prev) => {
          if (realtimeGeneration !== feedRequestGenerationRef.current) return prev
          if (prev.some((p) => String(p.id) === String(post.id))) return prev
          const next = [post, ...prev]
          const mergedLikes = {
            ...likesByPostRef.current,
            ...likesMap,
          }
          const mergedCommentCounts = {
            ...commentCountsByPostRef.current,
            ...commentCountsMap,
          }
          commentCountsByPostRef.current = mergedCommentCounts
          setCommentCountsByPost(mergedCommentCounts)
          persistFeedSnapshot(
            next,
            mergedLikes,
            commentsByPostRef.current,
            undefined,
            realtimeGeneration
          )
          setLikesByPost(mergedLikes)
          return next
        })
      }

    for (const authorFilter of authorFilters) {
      channel.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "profile_posts",
          filter: authorFilter,
        },
        onInsert
      )
    }

    channel.subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [user?.id, mode, contentType, followingRealtimeKey, persistFeedSnapshot])

  useEffect(() => {
    if (!user?.id || isDemoModeActive()) return
    if (contentType !== "all" && contentType !== "achievements") return
    if (mode !== "following" || !followingRealtimeKey) return

    const authorFilters = buildRealtimeInFilterChunks(
      "user_id",
      followingIdsRef.current
    )
    if (authorFilters.length === 0) return

    const userId = user.id
    const realtimeGeneration = feedRequestGenerationRef.current
    const channel = supabase.channel(`feed-achievement-posts-${userId}`)

    const onInsert = async (payload: { new: Record<string, unknown> }) => {
        const row = payload.new as Record<string, unknown>
        const authorId = String(row.user_id ?? "")
        if (!authorId || authorId === userId) return
        if (!followingIdsRef.current.includes(authorId)) return

        const { data } = await supabase
          .from("achievement_posts")
          .select(FEED_ACHIEVEMENT_POSTS_SELECT)
          .eq("id", String(row.id))
          .eq("achievements.is_public", true)
          .maybeSingle()

        if (!data) return
        if (realtimeGeneration !== feedRequestGenerationRef.current) return

        const post = normalizeAchievementFeedItem(data as Record<string, unknown>)
        const postId = String(post.id)
        const likesMap = { [postId]: { count: 0, liked: false } }
        const commentCountsMap = { [postId]: 0 }

        setPosts((prev) => {
          if (realtimeGeneration !== feedRequestGenerationRef.current) return prev
          if (prev.some((p) => String(p.id) === String(post.id))) return prev
          const next = [post, ...prev]
          const mergedLikes = {
            ...likesByPostRef.current,
            ...likesMap,
          }
          const mergedCommentCounts = {
            ...commentCountsByPostRef.current,
            ...commentCountsMap,
          }
          commentCountsByPostRef.current = mergedCommentCounts
          setCommentCountsByPost(mergedCommentCounts)
          persistFeedSnapshot(
            next,
            mergedLikes,
            commentsByPostRef.current,
            undefined,
            realtimeGeneration
          )
          setLikesByPost(mergedLikes)
          return next
        })
      }

    for (const authorFilter of authorFilters) {
      channel.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "achievement_posts",
          filter: authorFilter,
        },
        onInsert
      )
    }

    channel.subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [user?.id, mode, contentType, followingRealtimeKey, persistFeedSnapshot])

  useEffect(() => {
    if (!user?.id || isDemoModeActive()) return
    if (contentType !== "all" && contentType !== "reels") return
    if (mode !== "following" || !followingRealtimeKey) return

    const authorFilters = buildRealtimeInFilterChunks(
      "user_id",
      followingIdsRef.current
    )
    if (authorFilters.length === 0) return

    const userId = user.id
    const realtimeGeneration = feedRequestGenerationRef.current
    const channel = supabase.channel(`feed-reels-${userId}`)

    const onInsert = async (payload: { new: Record<string, unknown> }) => {
        const row = payload.new as Record<string, unknown>
        const authorId = String(row.user_id ?? "")
        if (!authorId || authorId === userId) return
        if (!followingIdsRef.current.includes(authorId)) return

        const { data } = await supabase
          .from("reels")
          .select(FEED_REELS_SELECT)
          .eq("id", String(row.id))
          .maybeSingle()
          .overrideTypes<Record<string, unknown> | null, { merge: false }>()

        if (!data) return
        if (realtimeGeneration !== feedRequestGenerationRef.current) return

        const post = normalizeReelFeedItem(asJsonObject(data) ?? {})
        // Match dedupeFeedItems: trade-attached reels already render on the trade card.
        if (
          post.trade_id != null &&
          String(post.trade_id).trim() !== "" &&
          contentType === "all"
        ) {
          return
        }
        const postId = String(post.id)
        const likesMap = { [postId]: { count: 0, liked: false } }
        const commentCountsMap = { [postId]: 0 }

        setPosts((prev) => {
          if (realtimeGeneration !== feedRequestGenerationRef.current) return prev
          if (prev.some((p) => String(p.id) === String(post.id))) return prev
          const next = [post, ...prev]
          const mergedLikes = {
            ...likesByPostRef.current,
            ...likesMap,
          }
          const mergedCommentCounts = {
            ...commentCountsByPostRef.current,
            ...commentCountsMap,
          }
          commentCountsByPostRef.current = mergedCommentCounts
          setCommentCountsByPost(mergedCommentCounts)
          persistFeedSnapshot(
            next,
            mergedLikes,
            commentsByPostRef.current,
            undefined,
            realtimeGeneration
          )
          setLikesByPost(mergedLikes)
          return next
        })
      }

    for (const authorFilter of authorFilters) {
      channel.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "reels",
          filter: authorFilter,
        },
        onInsert
      )
    }

    channel.subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [user?.id, mode, contentType, followingRealtimeKey, persistFeedSnapshot])

  const feedReelIdsKey = useMemo(
    () =>
      stableIdKey(
        posts.filter((p) => isReelFeedPost(p)).map((p) => String(p.id))
      ),
    [posts]
  )

  useEffect(() => {
    if (!user?.id || isDemoModeActive()) return

    const userId = user.id
    const reelIds = feedReelIdsKey
      ? feedReelIdsKey.split(",").filter(Boolean)
      : []

    const likeFilters = buildRealtimeInFilterChunks("reel_id", reelIds)
    if (likeFilters.length === 0) return

    const realtimeGeneration = feedRequestGenerationRef.current
    const channel = supabase.channel(`feed-reel-likes-${userId}`)

    const refreshReelLike = (reelId: string) => {
      void (async () => {
        const metaById = await fetchReelLikeMetaByIds(
          supabase,
          [reelId],
          userId
        )
        if (realtimeGeneration !== feedRequestGenerationRef.current) return
        const next = metaById[reelId]
        if (!next) return

        setLikesByPost((prev) => {
          if (realtimeGeneration !== feedRequestGenerationRef.current) return prev
          const merged = { ...prev, [reelId]: next }
          persistFeedSnapshot(
            postsRef.current,
            merged,
            commentsByPostRef.current,
            undefined,
            realtimeGeneration
          )
          return merged
        })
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
  }, [user?.id, feedReelIdsKey, persistFeedSnapshot])

  useEffect(() => {
    const handleScroll = () => {
      scrollYRef.current = window.scrollY
      const key = feedInitKeyRef.current
      if (key && hasLoadedFeedRef.current) {
        const cached = readFeedSession(key)
        if (cached) {
          writeFeedSession(key, { ...cached, scrollY: window.scrollY })
        }
      }
      if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 200) {
        void loadPosts()
      }
    }

    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [loadPosts])

  const handleSelectPost = useCallback(
    (post: any) => {
      void import("@/lib/nativeHaptics").then(({ hapticLight }) => {
        hapticLight("open-trade-card")
      })
      void loadCommentsForPost(post)
      setFeedModalPost(null)
      feedDeepLinkHandledRef.current = null
      clearFeedDeepLinkParams()
      setSelectedPostId(String(post.id))
    },
    [clearFeedDeepLinkParams, loadCommentsForPost]
  )

  const handleOpenPostComments = useCallback(
    (post: any) => {
      const pid = String(post.id)
      void loadCommentsForPost(post)
      openCommentsRef.current[pid] = true
      setFeedModalPost(null)
      feedDeepLinkHandledRef.current = null
      clearFeedDeepLinkParams()
      setSelectedPostId(pid)
    },
    [clearFeedDeepLinkParams, loadCommentsForPost]
  )

  const handleOpenLinkedTrade = useCallback(
    (post: any) => {
      const pid = String(post.id)
      void loadCommentsForPost(post)
      openTradeRef.current[pid] = true
      if (selectedPostId === pid) {
        setTradeExpandSignal((value) => value + 1)
        return
      }
      setFeedModalPost(null)
      feedDeepLinkHandledRef.current = null
      clearFeedDeepLinkParams()
      setSelectedPostId(pid)
    },
    [clearFeedDeepLinkParams, loadCommentsForPost, selectedPostId]
  )

  const handleOpenAttachedReel = useCallback(
    (post: any, reel: ReelRow) => {
      const reelPost = reelDetailFeedItem(
        {
          ...reel,
          user_id: reel.user_id ?? post.user_id,
        },
        post.profiles
      )
      void loadCommentsForPost(reelPost)
      setStackedAttachedReel(reelPost)
    },
    [loadCommentsForPost]
  )

  const handleCloseStackedAttachedReel = useCallback(() => {
    setStackedAttachedReel(null)
  }, [])

  const handleSharePost = useCallback((post: any) => {
    if (guardDemoFeedWrite("default")) return
    setSharePostId(String(post.id))
  }, [])

  const handleCloseDetailModal = useCallback(() => {
    setSelectedPostId(null)
    setFeedModalPost(null)
    setStackedAttachedReel(null)
    feedDeepLinkHandledRef.current = null
    clearFeedDeepLinkParams()
  }, [clearFeedDeepLinkParams])

  const handleCloseShareOverlay = useCallback(() => {
    setSharePostId(null)
  }, [])

  const patchFeedReel = useCallback(
    (reelId: string, patch: Record<string, unknown>) => {
      setPosts((prev) => {
        const next = prev.map((p) =>
          isReelFeedPost(p) && String(p.id) === reelId ? { ...p, ...patch } : p
        )
        postsRef.current = next
        persistFeedSnapshot(
          next,
          likesByPostRef.current,
          commentsByPostRef.current
        )
        return next
      })
      setFeedModalPost((prev) =>
        prev && isReelFeedPost(prev) && String(prev.id) === reelId
          ? { ...prev, ...patch }
          : prev
      )
      const uid = userIdRef.current
      if (uid) patchFeedReelInSessionsForUser(uid, reelId, patch)
    },
    [persistFeedSnapshot]
  )

  const handleReelMenuToggle = useCallback((reelId: string) => {
    setOpenReelMenuId((prev) => (prev === reelId ? null : reelId))
  }, [])

  const handleStartEditReel = useCallback(
    (post: any) => {
      if (guardDemoFeedWrite("edit")) return
      if (!user?.id || String(post.user_id) !== String(user.id)) return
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
      setOpenReelMenuId(null)
    },
    [user?.id]
  )

  const handleReplaceReelVideo = useCallback(
    (post: any) => {
      if (guardDemoFeedWrite("edit")) return
      if (!user?.id || String(post.user_id) !== String(user.id)) return
      if (!isTradeAttachedReel(post)) return
      setReplacingReelPost(post)
      setOpenReelMenuId(null)
      replaceReelInputRef.current?.click()
    },
    [user?.id]
  )

  const handleReplaceReelFileSelected = useCallback(
    async (file: File | null) => {
      if (!file || !replacingReelPost || !user?.id) return

      const reelId = String(replacingReelPost.id)
      const snapshotPost = replacingReelPost
      setReplacingReelPost(null)

      try {
        await runUpload({
          title: "Uploading Clip",
          execute: async (report) => {
            const result = await replaceTradeReelVideo(supabase, {
              reelId,
              userId: user.id,
              file,
              onProgress: report,
            })

            if ("error" in result) {
              throw new Error(result.error)
            }

            const updated = result.reel
            patchFeedReel(reelId, {
              video_url: updated.video_url,
              thumbnail_url: updated.thumbnail_url,
              duration_seconds: updated.duration_seconds,
              updated_at: updated.updated_at,
            })
            if (selectedPostId === reelId) {
              setFeedModalPost((prev) =>
                prev && String(prev.id) === reelId ? { ...prev, ...updated } : prev
              )
            }
          },
        })
      } catch {
        setReplacingReelPost(snapshotPost)
      }
    },
    [patchFeedReel, replacingReelPost, runUpload, selectedPostId, user?.id]
  )

  const handleReelSaved = useCallback(
    (reel: ReelRow) => {
      if (guardDemoFeedWrite("save")) return
      patchFeedReel(String(reel.id), {
        caption: reel.caption,
        updated_at: reel.updated_at,
      })
      setEditingReel(null)
      setOpenReelMenuId(null)
    },
    [patchFeedReel]
  )

  const performDeleteReel = useCallback(
    async (post: any) => {
      if (guardDemoFeedWrite("delete")) return
      if (!user?.id || String(post.user_id) !== String(user.id)) return

      const reelId = String(post.id)
      const result = await deleteReel(supabase, {
        reelId,
        userId: user.id,
      })

      if ("error" in result) {
        showPopup({ type: "error", message: handleSupabaseError(result.error) })
        return
      }

      setPosts((prev) => {
        const next = prev.filter(
          (p) => !(isReelFeedPost(p) && String(p.id) === reelId)
        )
        postsRef.current = next
        persistFeedSnapshot(
          next,
          likesByPostRef.current,
          commentsByPostRef.current
        )
        return next
      })
      removeFeedReelFromSessionsForUser(user.id, reelId)
      setOpenReelMenuId(null)
      if (selectedPostId === reelId) {
        setSelectedPostId(null)
        setFeedModalPost(null)
        feedDeepLinkHandledRef.current = null
        clearFeedDeepLinkParams()
      }
    },
    [user?.id, persistFeedSnapshot, selectedPostId, showPopup, clearFeedDeepLinkParams]
  )

  const {
    requestDelete: requestDeleteReel,
    confirmModalProps: deleteReelConfirmProps,
  } = useDeleteReelConfirmation(performDeleteReel)

  const toggleLike = useCallback(
    async (post: any) => {
      if (guardDemoFeedWrite("like")) return
      if (!user) return

      const pid = String(post.id)
      const isProfile = isProfileFeedPost(post)
      const isAchievement = isAchievementFeedPost(post)
      const isReel = isReelFeedPost(post)
      if (likeBusyRef.current.has(pid)) return

      likeBusyRef.current.add(pid)
      setLikeBusyByPost((prev) => ({ ...prev, [pid]: true }))

      const applyMeta = (next: { count: number; liked: boolean }) => {
        setLikesByPost((prev) => {
          const merged = { ...prev, [pid]: next }
          persistFeedSnapshot(
            postsRef.current,
            merged,
            commentsByPostRef.current
          )
          return merged
        })
      }

      try {
        const meta = likesByPostRef.current[pid] ?? EMPTY_LIKE_META

        if (isReel) {
          const ok = await toggleReelLike(supabase, {
            reelId: pid,
            userId: user.id,
            ownerUserId: reelOwnerUserId(post),
            meta,
            onMetaChange: applyMeta,
          })
          if (!ok) {
            showPopup({
              type: "error",
              message: "Couldn't update like. Please try again.",
            })
          }
          return
        }

        const kind = isProfile
          ? "profile_post"
          : isAchievement
            ? "achievement_post"
            : "post"
        const ownerId = isProfile
          ? profilePostOwnerUserId(post)
          : isAchievement
            ? achievementPostOwnerUserId(post)
            : postTradeOwnerUserId(post)

        const ok = await toggleContentLike(supabase, {
          kind,
          contentId: pid,
          userId: user.id,
          ownerUserId: ownerId,
          meta,
          tradeId: post.trade_id ?? null,
          onMetaChange: applyMeta,
        })
        if (!ok) {
          showPopup({
            type: "error",
            message: "Couldn't update like. Please try again.",
          })
        }
      } finally {
        likeBusyRef.current.delete(pid)
        setLikeBusyByPost((prev) => ({ ...prev, [pid]: false }))
      }
    },
    [user, persistFeedSnapshot, showPopup]
  )

  const submitComment = useCallback(
    async (
      post: any,
      text: string,
      parentCommentId?: string | null,
      retryTempId?: string | null,
      sharedTradeId?: string | null
    ) => {
      if (guardDemoFeedWrite("comment")) return false
      if (!user) return false

      const pid = String(post.id)
      const trimmed = (text || "").trim()
      const shared =
        sharedTradeId != null && String(sharedTradeId).trim() !== ""
          ? String(sharedTradeId).trim()
          : null
      if (!trimmed && !shared) return false
      if (commentSubmittingRef.current.has(pid)) return false

      commentSubmittingRef.current.add(pid)
      setCommentSubmitting((s) => ({ ...s, [pid]: true }))

      void import("@/lib/nativeHaptics").then(({ hapticMedium }) => {
        hapticMedium("submit-comment")
      })

      try {
      const isProfile = isProfileFeedPost(post)
      const isAchievement = isAchievementFeedPost(post)
      const isReel = isReelFeedPost(post)
      const existingComments = commentsByPostRef.current[pid] ?? EMPTY_COMMENTS
      const tempId = retryTempId ?? createOptimisticTempId("temp-c")

      if (retryTempId) {
        patchLoadedComment(pid, tempId, { sync_status: "posting", content: trimmed })
      } else {
        const optimisticComment = {
          id: tempId,
          content: trimmed,
          user_id: user.id,
          created_at: new Date().toISOString(),
          parent_comment_id: parentCommentId ?? null,
          shared_trade_id: shared,
          sync_status: "posting",
          profiles: { username: null, avatar_url: null },
        }
        appendLoadedComment(pid, optimisticComment)
      }

      const failOptimistic = () =>
        patchLoadedComment(pid, tempId, { sync_status: "failed" })
      const confirmOptimistic = (row: any) => {
        replaceLoadedComment(pid, tempId, row)
      }

      if (isProfile) {
        const insertPayload = {
          profile_post_id: pid,
          user_id: user.id,
          content: trimmed || null,
          ...(parentCommentId ? { parent_comment_id: parentCommentId } : {}),
          ...(shared ? { shared_trade_id: shared } : {}),
        } as TableInsert<"profile_post_comments">

        const { data: newRow, error } = await supabase
          .from("profile_post_comments")
          .insert(insertPayload)
          .select(PROFILE_POST_COMMENT_INSERT_SELECT)
          .single()
          .overrideTypes<Record<string, unknown> | null, { merge: false }>()

        if (error) {
          console.error("[profile-post-comment] insert failed", {
            userId: user.id,
            profilePostId: pid,
            commentText: trimmed,
            parentCommentId: parentCommentId ?? null,
            payload: insertPayload,
            supabaseError: {
              code: error.code,
              message: error.message,
              details: error.details,
              hint: error.hint,
            },
          })
          failOptimistic()
          return true
        }

        const insertedRow = withInsertedProfilePostParentCommentId(
          asJsonObject(newRow) ?? {},
          parentCommentId
        )

        confirmOptimistic(insertedRow)

        const ownerId = profilePostOwnerUserId(post)
        if (ownerId) {
          await insertProfilePostCommentNotifications(supabase, {
            profilePostId: pid,
            commentId: String(insertedRow.id),
            ownerUserId: ownerId,
            senderUserId: user.id,
            content: trimmed,
            parentCommentId,
            existingComments,
          })
        }

        return true
      }

      if (isReel) {
        const insertPayload = {
          reel_id: pid,
          user_id: user.id,
          content: trimmed || null,
          ...(parentCommentId ? { parent_comment_id: parentCommentId } : {}),
          ...(shared ? { shared_trade_id: shared } : {}),
        } as TableInsert<"reel_comments">

        const { data: newRow, error } = await supabase
          .from("reel_comments")
          .insert(insertPayload)
          .select(REEL_COMMENT_INSERT_SELECT)
          .single()
          .overrideTypes<Record<string, unknown> | null, { merge: false }>()

        if (error) {
          console.error("[reel-comment] insert failed", {
            userId: user.id,
            reelId: pid,
            commentText: trimmed,
            parentCommentId: parentCommentId ?? null,
            payload: insertPayload,
            supabaseError: {
              code: error.code,
              message: error.message,
              details: error.details,
              hint: error.hint,
            },
          })
          failOptimistic()
          return true
        }

        const insertedRow = withInsertedReelParentCommentId(
          asJsonObject(newRow) ?? {},
          parentCommentId
        )

        confirmOptimistic(insertedRow)

        const ownerId = reelOwnerUserId(post)
        if (ownerId) {
          await insertReelCommentNotifications(supabase, {
            reelId: pid,
            commentId: String(insertedRow.id),
            ownerUserId: ownerId,
            senderUserId: user.id,
            content: trimmed,
            parentCommentId,
            existingComments,
          })
        }

        return true
      }

      if (isAchievement) {
        const insertPayload = {
          achievement_post_id: pid,
          user_id: user.id,
          content: trimmed || null,
          ...(parentCommentId ? { parent_comment_id: parentCommentId } : {}),
          ...(shared ? { shared_trade_id: shared } : {}),
        } as TableInsert<"achievement_post_comments">

        const { data: newRow, error } = await supabase
          .from("achievement_post_comments")
          .insert(insertPayload)
          .select(ACHIEVEMENT_POST_COMMENT_INSERT_SELECT)
          .single()
          .overrideTypes<Record<string, unknown> | null, { merge: false }>()

        if (error) {
          console.error("[achievement-post-comment] insert failed", {
            userId: user.id,
            achievementPostId: pid,
            commentText: trimmed,
            parentCommentId: parentCommentId ?? null,
            payload: insertPayload,
            supabaseError: {
              code: error.code,
              message: error.message,
              details: error.details,
              hint: error.hint,
            },
          })
          failOptimistic()
          return true
        }

        const insertedRow = withInsertedAchievementPostParentCommentId(
          asJsonObject(newRow) ?? {},
          parentCommentId
        )

        confirmOptimistic(insertedRow)

        const ownerId = achievementPostOwnerUserId(post)
        if (ownerId) {
          await insertAchievementPostCommentNotifications(supabase, {
            achievementPostId: pid,
            commentId: String(insertedRow.id),
            ownerUserId: ownerId,
            senderUserId: user.id,
            content: trimmed,
            parentCommentId,
            existingComments,
          })
        }

        return true
      }

      const insertPayload = {
        post_id: pid,
        user_id: user.id,
        content: trimmed || null,
        ...(parentCommentId ? { parent_comment_id: parentCommentId } : {}),
        ...(shared ? { shared_trade_id: shared } : {}),
      } as TableInsert<"comments">

      const { data: newRow, error } = await supabase
        .from("comments")
        .insert(insertPayload)
        .select(FEED_COMMENT_INSERT_SELECT)
        .single()
        .overrideTypes<Record<string, unknown> | null, { merge: false }>()

      if (error) {
        console.error("[post-comment] insert failed", {
          userId: user.id,
          postId: pid,
          feedKind: post.feedKind ?? "unknown",
          commentText: trimmed,
          parentCommentId: parentCommentId ?? null,
          payload: insertPayload,
          supabaseError: {
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint,
          },
        })
        failOptimistic()
        return true
      }

      const insertedRow = withInsertedParentCommentId(
        asJsonObject(newRow) ?? {},
        parentCommentId
      )

      confirmOptimistic(insertedRow)

      const notifyUserId = postTradeOwnerUserId(post)
      await ensureCommentNotificationsForInsert(supabase, {
        commentId: String(insertedRow.id),
        senderUserId: user.id,
        content: trimmed,
        target: { kind: "post", postId: pid, tradeId: post.trade_id ?? null },
        ownerUserId: notifyUserId,
        parentCommentId,
        existingComments,
      })

      return true
      } finally {
        commentSubmittingRef.current.delete(pid)
        setCommentSubmitting((s) => ({ ...s, [pid]: false }))
      }
    },
    [user, appendLoadedComment, patchLoadedComment, replaceLoadedComment]
  )

  const deleteComment = useCallback(
    async (comment: any) => {
      if (guardDemoFeedWrite("delete")) return false
      if (!user) {
        console.warn("[comment-delete] aborted: no user")
        return false
      }

      const restoreComment = (postId: string, snapshot: any[]) => {
        const nextComments = {
          ...commentsByPostRef.current,
          [postId]: snapshot,
        }
        commentsByPostRef.current = nextComments
        setCommentsByPost(nextComments)
        persistFeedSnapshot(
          postsRef.current,
          likesByPostRef.current,
          nextComments
        )
      }

      const profilePostId = String(comment.profile_post_id ?? "")
      if (profilePostId) {
        const snapshot =
          commentsByPostRef.current[profilePostId] ?? EMPTY_COMMENTS
        removeLoadedComment(profilePostId, String(comment.id))
        const { error, deleted } = await deleteProfilePostComment(supabase, {
          id: String(comment.id),
          user_id: user.id,
          content: comment.content,
          profile_post_id: profilePostId,
        })

        if (error || !deleted) {
          console.error("[comment-delete] failed", {
            commentId: String(comment.id),
            userId: user.id,
            profilePostId,
            error,
          })
          restoreComment(profilePostId, snapshot)
          showPopup({ type: "error", message: handleSupabaseError(error) })
          return false
        }

        return true
      }

      const achievementPostId = String(comment.achievement_post_id ?? "")
      if (achievementPostId) {
        const snapshot =
          commentsByPostRef.current[achievementPostId] ?? EMPTY_COMMENTS
        removeLoadedComment(achievementPostId, String(comment.id))
        const { error, deleted } = await deleteAchievementPostComment(supabase, {
          id: String(comment.id),
          user_id: user.id,
          content: comment.content,
          achievement_post_id: achievementPostId,
        })

        if (error || !deleted) {
          console.error("[comment-delete] failed", {
            commentId: String(comment.id),
            userId: user.id,
            achievementPostId,
            error,
          })
          restoreComment(achievementPostId, snapshot)
          showPopup({ type: "error", message: handleSupabaseError(error) })
          return false
        }

        return true
      }

      const reelId = String(comment.reel_id ?? "")
      if (reelId) {
        const snapshot = commentsByPostRef.current[reelId] ?? EMPTY_COMMENTS
        removeLoadedComment(reelId, String(comment.id))
        const { error, deleted } = await deleteReelComment(supabase, {
          id: String(comment.id),
          user_id: user.id,
          content: comment.content,
          reel_id: reelId,
        })

        if (error || !deleted) {
          console.error("[comment-delete] failed", {
            commentId: String(comment.id),
            userId: user.id,
            reelId,
            error,
          })
          restoreComment(reelId, snapshot)
          showPopup({ type: "error", message: handleSupabaseError(error) })
          return false
        }

        return true
      }

      const postId = String(comment.post_id ?? "")
      if (!postId) return false
      const snapshot = commentsByPostRef.current[postId] ?? EMPTY_COMMENTS
      removeLoadedComment(postId, String(comment.id))
      const { error, deleted } = await deleteFeedComment(supabase, {
        id: String(comment.id),
        user_id: user.id,
        content: comment.content,
        post_id: postId,
      })

      if (error || !deleted) {
        console.error("[comment-delete] failed", {
          commentId: String(comment.id),
          userId: user.id,
          postId,
          error,
        })
        restoreComment(postId, snapshot)
        showPopup({ type: "error", message: handleSupabaseError(error) })
        return false
      }

      return true
    },
    [user, showPopup, removeLoadedComment, persistFeedSnapshot]
  )

  const postsVisibleToViewer = useMemo(() => {
    void blockedListRevision
    return posts.filter(
      (post) => !isAuthorBlocked(feedContentOwnerUserId(post))
    )
  }, [blockedListRevision, posts])

  const { uniquePosts, postsById } = useMemo(
    () => buildFeedPostsIndex(postsVisibleToViewer),
    [postsVisibleToViewer]
  )

  const togglePinComment = useCallback(
    async (comment: any, pinned: boolean) => {
      if (!user) return false
      if (comment.parent_comment_id) return false

      const target = resolveCommentPinTarget(comment)
      if (!target) {
        console.error("[comment-pin] aborted: missing comment target", comment)
        return false
      }

      const contentPost =
        postsById.get(target.stateKey) ??
        (feedModalPost && String(feedModalPost.id) === target.stateKey
          ? feedModalPost
          : null)
      const ownerId = feedContentOwnerUserId(contentPost)

      if (
        !canPinComment({
          viewerUserId: user.id,
          contentOwnerUserId: ownerId,
        })
      ) {
        return false
      }

      const commentId = String(comment.id)
      let previous: any[] = []
      setCommentsByPost((prev) => {
        previous = prev[target.stateKey] ?? EMPTY_COMMENTS
        return {
          ...prev,
          [target.stateKey]: applyPinnedCommentState(previous, commentId, pinned),
        }
      })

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
        showPopup({ type: "error", message: handleSupabaseError(error) })
        return false
      }

      return true
    },
    [feedModalPost, postsById, showPopup, user]
  )

  const selectedPost = useMemo(() => {
    if (!selectedPostId) return null
    if (feedModalPost && String(feedModalPost.id) === selectedPostId) {
      return feedModalPost
    }
    return postsById.get(selectedPostId) ?? null
  }, [feedModalPost, selectedPostId, postsById])

  const sharePost = useMemo(() => {
    if (!sharePostId) return null
    if (feedModalPost && String(feedModalPost.id) === sharePostId) {
      return feedModalPost
    }
    return postsById.get(sharePostId) ?? null
  }, [feedModalPost, sharePostId, postsById])

  const selectedPostComments = useMemo(() => {
    if (!selectedPostId) return EMPTY_COMMENTS
    return commentsByPost[selectedPostId] ?? EMPTY_COMMENTS
  }, [selectedPostId, commentsByPost])

  const selectedPostLikeMeta = useMemo(() => {
    if (!selectedPostId) return EMPTY_LIKE_META
    return likesByPost[selectedPostId] ?? EMPTY_LIKE_META
  }, [selectedPostId, likesByPost])

  const selectedPostCommentSubmitting = useMemo(() => {
    if (!selectedPostId) return false
    return !!commentSubmitting[selectedPostId]
  }, [selectedPostId, commentSubmitting])

  useEffect(() => {
    if (!feedDeepLinkTarget) {
      setGuestDeepLinkSettled(true)
      setGuestDeepLinkNeedsSignIn(false)
      return
    }
    if (!authResolved) return

    const target = feedDeepLinkTarget
    const key = feedDeepLinkSessionKey(target)
    if (feedDeepLinkHandledRef.current === key) {
      setGuestDeepLinkSettled(true)
      return
    }

    if (!user?.id) {
      setGuestDeepLinkSettled(false)
      setGuestDeepLinkNeedsSignIn(false)
    }

    const viewer = user?.id ? { id: user.id } : null

    void (async () => {
      const row = await fetchFeedDeepLinkContent(supabase, target)
      feedDeepLinkHandledRef.current = key

      if (!row) {
        if (!viewer) {
          setGuestDeepLinkNeedsSignIn(true)
          setFeedReady(true)
        }
        setGuestDeepLinkSettled(true)
        return
      }

      const { enriched, likesMap, commentCountsMap } =
        await loadEngagementForPosts([row], viewer)
      const post = enriched[0]
      if (!post) {
        if (!viewer) {
          setGuestDeepLinkNeedsSignIn(true)
          setFeedReady(true)
        }
        setGuestDeepLinkSettled(true)
        return
      }

      setFeedModalPost(post)
      setSelectedPostId(String(post.id))
      setLikesByPost((prev) => ({ ...prev, ...likesMap }))
      commentCountsByPostRef.current = {
        ...commentCountsByPostRef.current,
        ...commentCountsMap,
      }
      setCommentCountsByPost(commentCountsByPostRef.current)
      void loadCommentsForPost(post)
      if (target.openComments) {
        openCommentsRef.current[String(post.id)] = true
      }
      if (!viewer) {
        setGuestDeepLinkNeedsSignIn(false)
        setFeedReady(true)
      }
      setGuestDeepLinkSettled(true)
    })()
  }, [
    authResolved,
    feedDeepLinkTarget,
    user?.id,
    loadEngagementForPosts,
    loadCommentsForPost,
  ])

  useEffect(() => {
    if (!authResolved || user?.id || feedDeepLinkTarget) return
    setFeedReady(true)
  }, [authResolved, feedDeepLinkTarget, user?.id])

  useEffect(() => {
    if (!storyFeedDeepLink || feedDeepLinkTarget) return
    if (!authResolved || !user?.id) return

    const key = `${storyFeedDeepLink.storyId}:${storyFeedDeepLink.ownerUserId ?? ""}`
    if (storyFeedDeepLinkHandledRef.current === key) return

    const ownerUserId =
      storyFeedDeepLink.ownerUserId ??
      findStoryOwnerInCatalog(storiesByUser, storyFeedDeepLink.storyId)

    if (!ownerUserId) {
      if (Object.keys(storiesByUser).length === 0) return
      storyFeedDeepLinkHandledRef.current = key
      return
    }

    const list = storiesByUser[ownerUserId] ?? []
    if (list.length === 0) {
      storyFeedDeepLinkHandledRef.current = key
      return
    }

    const index = indexOfStoryInUserCatalog(list, storyFeedDeepLink.storyId)
    if (index < 0) {
      storyFeedDeepLinkHandledRef.current = key
      return
    }

    setActiveStoryUser(ownerUserId)
    setCurrentStoryIndex(index)
    storyFeedDeepLinkHandledRef.current = key
  }, [
    storyFeedDeepLink,
    feedDeepLinkTarget,
    authResolved,
    user?.id,
    storiesByUser,
  ])

  const handleNativePullToRefresh = useCallback(async () => {
    bumpFeedRequestGeneration()
    pageRef.current = 0
    hasMoreRef.current = true
    loadingRef.current = false
    setPage(0)
    setHasMore(true)
    setFeedLoadError(null)
    await loadPosts(0, { forceRefresh: true })
  }, [bumpFeedRequestGeneration, loadPosts])

  const followingIdsForUi = useMemo(() => {
    void followingRealtimeKey
    return followingIdsRef.current
  }, [followingRealtimeKey])

  const phoneClipsImmersive = !isNativeIos && contentType === "reels"
  const phoneSocialDetail =
    !isNativeIos &&
    Boolean(selectedPostId || stackedAttachedReel || sharePostId)

  useEffect(() => {
    setMobileWebClipsImmersive(phoneClipsImmersive)
    return () => setMobileWebClipsImmersive(false)
  }, [phoneClipsImmersive])

  useEffect(() => {
    setMobileWebSocialDetail(phoneSocialDetail && !phoneClipsImmersive)
    return () => setMobileWebSocialDetail(false)
  }, [phoneSocialDetail, phoneClipsImmersive])

  const handleSuggestedFollowingChange = useCallback(
    (targetUserId: string, following: boolean) => {
      const current = followingIdsRef.current
      const next = following
        ? [...new Set([...current, targetUserId])]
        : current.filter((id) => id !== targetUserId)
      setFollowingIds(next)
      const viewerId = userIdRef.current
      if (viewerId) patchSessionFollowingIds(viewerId, next)
      patchExploreSession({ followingIds: next })
      if (mode === "following" && hasLoadedFeedRef.current) {
        bumpFeedRequestGeneration()
        pageRef.current = 0
        feedV2CursorRef.current = null
        setPage(0)
        setHasMore(true)
        hasMoreRef.current = true
        void loadPosts(0, { forceRefresh: true })
      }
    },
    [setFollowingIds, mode, bumpFeedRequestGeneration, loadPosts]
  )

  const [clipFollowBusyUserId, setClipFollowBusyUserId] = useState<string | null>(null)
  const handleFollowFromClip = useCallback(
    async (userId: string, isPrivate: boolean) => {
      if (!user?.id || clipFollowBusyUserId) return
      setClipFollowBusyUserId(userId)
      try {
        const result = await followOrRequest(supabase, user.id, {
          id: userId,
          is_private: isPrivate,
        })
        if (!result.ok) {
          showPopup({ type: "error", message: result.message })
          return
        }
        if (result.state === "following") {
          handleSuggestedFollowingChange(userId, true)
        }
      } finally {
        setClipFollowBusyUserId(null)
      }
    },
    [clipFollowBusyUserId, handleSuggestedFollowingChange, showPopup, user?.id]
  )

  return (
    <NativeIosPullToRefresh
      onRefresh={handleNativePullToRefresh}
      disabled={phoneClipsImmersive}
    >
    <div
      data-tt-feed-v2
      data-tt-native-surface="feed"
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={`tt-feed-v2-page w-full ${
        isNativeIos ? "tt-phase1-dark text-white" : ""
      } ${MOBILE_WEB_SOCIAL_PAGE_SHELL}`}
    >
      <PlatformFeedHeader mode={mode} onModeChange={handleFeedModeChange} />
      {feedbackModalProps.isOpen ? (
        <FeedbackModal {...feedbackModalProps} />
      ) : null}
      {deleteReelConfirmProps.open ? (
        <ConfirmModal {...deleteReelConfirmProps} />
      ) : null}
      <FeedV2Workspace
        columnRef={feedColumnRef}
        phoneClipsImmersive={phoneClipsImmersive}
        isNativeIos={isNativeIos}
        railEligible={discoveryRailEligible}
        rail={
          isNativeIos || !user?.id ? null : (
            <FeedRightRail
              viewerId={user.id}
              followingIds={followingIdsRef.current}
              onFollowingChange={handleSuggestedFollowingChange}
              discoveryActive={discoveryRailEligible}
            />
          )
        }
      >
          <div
            className={
              phoneClipsImmersive
                ? "max-lg:hidden lg:contents"
                : "max-lg:px-3 lg:contents"
            }
          >
            <div
              data-tt-feed-chrome
              className="tt-feed-v2-chrome-stack w-full min-w-0"
            >
              <div className="tt-feed-v2-nav-cluster w-full min-w-0 max-lg:border-0 max-lg:bg-transparent max-lg:p-0">
                <PlatformFeedModeToggle
                  mode={mode}
                  onModeChange={handleFeedModeChange}
                />
                <div
                  data-tt-tour-target="feedContentFilters"
                  className="w-full min-w-0"
                >
                  <FeedContentToggle
                    contentType={contentType}
                    onContentTypeChange={setContentType}
                  />
                </div>
              </div>

              {mode === "following" && user ? (
                <div
                  className={`tt-feed-v2-stories-slot w-full min-w-0${
                    phoneClipsImmersive ? " max-lg:hidden" : ""
                  }`}
                >
                  <FeedStoriesBar
                    currentUser={currentUserProfile}
                    currentUserHasStory={currentUserHasStory}
                    users={users}
                    storiesByUser={storiesByUser}
                    onStoryUpload={handleStoryFileSelect}
                    onOpenStory={openStory}
                  />
                </div>
              ) : null}
            </div>
          </div>

          <FeedContentFilterSwipeSurface
            filter={contentType}
            onSelect={setContentType}
            disabled={
              phoneClipsImmersive ||
              phoneSocialDetail ||
              Boolean(selectedPostId || stackedAttachedReel || sharePostId)
            }
          >
          {!authResolved ||
          (feedDeepLinkTarget &&
            !user?.id &&
            !guestDeepLinkSettled) ||
          (user?.id && !feedReady && uniquePosts.length === 0) ? (
            <div className="tt-feed-v2-skeleton-boundary max-lg:px-3">
            <SkeletonFeedPage count={3} />
            </div>
          ) : !user?.id &&
            authResolved &&
            guestDeepLinkNeedsSignIn &&
            uniquePosts.length === 0 ? (
            <EmptyState
              title="Sign in to view this post"
              description="This content may be private, or you need an account to open shared links on TradeTraxs."
              className="py-10 max-lg:px-3"
              action={
                <Link
                  href={guestLoginHref}
                  prefetch={false}
                  className="tt-feed-v2-empty-link"
                >
                  Sign in →
                </Link>
              }
            />
          ) : !user?.id &&
            authResolved &&
            uniquePosts.length === 0 &&
            !feedDeepLinkTarget &&
            !selectedPostId &&
            !feedModalPost ? (
            <EmptyState
              title="Sign in to see your feed"
              description="Follow traders, react to posts, and share your own trades after you sign in."
              className="py-10 max-lg:px-3"
              action={
                <Link
                  href={guestLoginHref}
                  prefetch={false}
                  className="tt-feed-v2-empty-link"
                >
                  Sign in →
                </Link>
              }
            />
          ) : feedLoadError && uniquePosts.length === 0 ? (
            <>
              <MobileWebViewport>
                <MobileWebNetworkNotice
                  variant="panel"
                  title="Couldn't load feed"
                  message={feedLoadError}
                  onRetry={() => {
                    bumpFeedRequestGeneration()
                    resetFeedState()
                    setFeedLoadError(null)
                    setLoading(true)
                    void loadPosts(0, { forceRefresh: true })
                  }}
                  retrying={loading}
                />
              </MobileWebViewport>
              <DesktopWebViewport>
                <EmptyState
                  title="Couldn't Load Feed"
                  description={feedLoadError}
                  className="py-10"
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        bumpFeedRequestGeneration()
                        resetFeedState()
                        setFeedLoadError(null)
                        setLoading(true)
                        void loadPosts(0, { forceRefresh: true })
                      }}
                      className="tt-feed-v2-retry-btn"
                    >
                      Retry
                    </button>
                  }
                />
              </DesktopWebViewport>
            </>
          ) : feedReady && !loading && uniquePosts.length === 0 && user?.id ? (
            <EmptyState
              title={
                feedEmptyState === "following_nobody"
                  ? "You're not following anyone yet"
                  : "No posts yet"
              }
              description={
                feedEmptyState === "following_nobody"
                  ? "Follow traders on Explore to see their posts and activity here."
                  : mode === "following"
                    ? contentType === "trades"
                      ? "Trade posts from traders you follow will show up here when they share."
                      : contentType === "posts"
                        ? "Profile posts from traders you follow will show up here when they share."
                        : "Posts from traders you follow will show up here when they share."
                    : contentType === "trades"
                      ? "Public trade posts will show up here as traders share."
                      : contentType === "posts"
                        ? "Public profile posts will show up here as traders share."
                        : "The feed is quiet for now. Check back as traders post updates."
              }
              action={
                feedEmptyState === "following_nobody" ? (
                  <Link
                    href="/explore"
                    prefetch={false}
                    className="tt-feed-v2-empty-link"
                  >
                    Explore traders →
                  </Link>
                ) : undefined
              }
              className="py-10 max-lg:px-3"
            />
          ) : uniquePosts.length > 0 ? (
            phoneClipsImmersive ? (
              <>
                <div className="contents lg:hidden">
                  <div className="relative min-h-0 flex-1 overflow-hidden">
                    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/55 to-transparent pt-[max(8px,env(safe-area-inset-top,0px))]">
                      <div className="pointer-events-auto px-2">
                        <FeedContentToggle
                          contentType={contentType}
                          onContentTypeChange={setContentType}
                        />
                      </div>
                    </div>
                    <MobileWebClipsPager
                      observeImpression={observeFeedImpression}
                      posts={uniquePosts}
                      user={user}
                      likesByPost={likesByPost}
                      likeBusyByPost={likeBusyByPost}
                      commentCountsByPost={commentCountsByPost}
                      followingIds={followingIdsForUi}
                      onToggleLike={toggleLike}
                      onOpenComments={handleOpenPostComments}
                      onSharePost={handleSharePost}
                      onOpenLinkedTrade={handleOpenLinkedTrade}
                      onFollow={handleFollowFromClip}
                      followBusyUserId={clipFollowBusyUserId}
                      onLoadMore={loadPosts}
                      hasMore={hasMore}
                      loadingMore={loading}
                      canManageReel={(post) =>
                        Boolean(
                          user?.id != null &&
                            String(user.id) === String(post.user_id)
                        )
                      }
                      openReelMenuId={openReelMenuId}
                      onReelMenuToggle={handleReelMenuToggle}
                      onEditReel={handleStartEditReel}
                      onDeleteReel={requestDeleteReel}
                      onReplaceReelVideo={handleReplaceReelVideo}
                      initialReelId={searchParams.get("reel")}
                    />
                  </div>
                </div>
                <div className="hidden min-h-0 lg:block lg:h-[min(85vh,44rem)] lg:max-w-[24rem] lg:w-full lg:mx-auto">
                  <MobileWebClipsPager
                    variant="desktop"
                    observeImpression={observeFeedImpression}
                    posts={uniquePosts}
                    user={user}
                    likesByPost={likesByPost}
                    likeBusyByPost={likeBusyByPost}
                    commentCountsByPost={commentCountsByPost}
                    followingIds={followingIdsForUi}
                    onToggleLike={toggleLike}
                    onOpenComments={handleOpenPostComments}
                    onSharePost={handleSharePost}
                    onOpenLinkedTrade={handleOpenLinkedTrade}
                    onFollow={handleFollowFromClip}
                    followBusyUserId={clipFollowBusyUserId}
                    onLoadMore={loadPosts}
                    hasMore={hasMore}
                    loadingMore={loading}
                    canManageReel={(post) =>
                      Boolean(
                        user?.id != null &&
                          String(user.id) === String(post.user_id)
                      )
                    }
                    openReelMenuId={openReelMenuId}
                    onReelMenuToggle={handleReelMenuToggle}
                    onEditReel={handleStartEditReel}
                    onDeleteReel={requestDeleteReel}
                    onReplaceReelVideo={handleReplaceReelVideo}
                    initialReelId={searchParams.get("reel")}
                  />
                </div>
              </>
            ) : (
              <FeedPostList
                posts={uniquePosts}
                user={user}
                likesByPost={likesByPost}
                likeBusyByPost={likeBusyByPost}
                commentCountsByPost={commentCountsByPost}
                onSelectPost={handleSelectPost}
                onOpenComments={handleOpenPostComments}
                onOpenLinkedTrade={handleOpenLinkedTrade}
                onOpenAttachedReel={handleOpenAttachedReel}
                onToggleLike={toggleLike}
                onSharePost={handleSharePost}
                openReelMenuId={openReelMenuId}
                onReelMenuToggle={handleReelMenuToggle}
                onEditReel={handleStartEditReel}
                onDeleteReel={requestDeleteReel}
                onReplaceReelVideo={handleReplaceReelVideo}
                observeImpression={observeFeedImpression}
              />
            )
          ) : null}
          </FeedContentFilterSwipeSurface>

          <div className={phoneClipsImmersive ? "max-lg:hidden" : undefined}>
            <FeedLoadMoreFooter
              loading={loading}
              hasMore={hasMore}
              onLoadMore={loadPosts}
            />
          </div>
      </FeedV2Workspace>

      {activeStoryUser && currentStory ? (
        <FeedStoryViewer
          entryKind="feedCarousel"
          activeStoryUser={activeStoryUser}
          users={users}
          storiesByUser={storiesByUser}
          currentStories={currentStories}
          currentStoryIndex={currentStoryIndex}
          currentStory={currentStory}
          currentUserId={user?.id}
          canGoPrevSlide={storyNavigation.canGoPrevSlide}
          canGoNextSlide={storyNavigation.canGoNextSlide}
          canGoPrevUser={storyNavigation.canGoPrevUser}
          canGoNextUser={storyNavigation.canGoNextUser}
          onClose={handleCloseStoryViewer}
          onPrevSlide={prevSlide}
          onNextSlide={nextSlide}
          onPrevUser={prevUser}
          onNextUser={nextUser}
          onStoryReplyError={(message) =>
            showPopup({ type: "error", message })
          }
          onDeleteStory={handleDeleteStory}
          onAutoAdvancePausedChange={setStoryAdvancePaused}
        />
      ) : null}

      {selectedPostId || sharePostId || stackedAttachedReel ? (
        <FeedPostOverlays
          selectedPostId={selectedPostId}
          selectedPost={selectedPost}
          sharePostId={sharePostId}
          sharePost={sharePost}
          user={user}
          selectedPostComments={selectedPostComments}
          selectedPostCommentCount={
            selectedPostId ? commentCountsByPost[selectedPostId] ?? 0 : 0
          }
          selectedPostLikeMeta={selectedPostLikeMeta}
          selectedPostLikeBusy={
            selectedPostId ? !!likeBusyByPost[selectedPostId] : false
          }
          selectedPostCommentSubmitting={selectedPostCommentSubmitting}
          draftSyncRef={draftSyncRef}
          openCommentsRef={openCommentsRef}
          openTradeRef={openTradeRef}
          tradeExpandSignal={tradeExpandSignal}
          stackedAttachedReel={stackedAttachedReel}
          stackedAttachedReelComments={
            stackedAttachedReel
              ? commentsByPost[String(stackedAttachedReel.id)] ?? EMPTY_COMMENTS
              : EMPTY_COMMENTS
          }
          stackedAttachedReelCommentCount={
            stackedAttachedReel
              ? commentCountsByPost[String(stackedAttachedReel.id)] ?? 0
              : 0
          }
          stackedAttachedReelLikeMeta={
            stackedAttachedReel
              ? likesByPost[String(stackedAttachedReel.id)] ?? EMPTY_LIKE_META
              : EMPTY_LIKE_META
          }
          stackedAttachedReelLikeBusy={
            stackedAttachedReel
              ? !!likeBusyByPost[String(stackedAttachedReel.id)]
              : false
          }
          stackedAttachedReelCommentSubmitting={
            stackedAttachedReel
              ? !!commentSubmitting[String(stackedAttachedReel.id)]
              : false
          }
          onCloseStackedAttachedReel={handleCloseStackedAttachedReel}
          onCloseDetailModal={handleCloseDetailModal}
          onCloseShareOverlay={handleCloseShareOverlay}
          onToggleLike={toggleLike}
          onSubmitComment={submitComment}
          onDeleteComment={deleteComment}
          onTogglePinComment={togglePinComment}
          onSharePost={handleSharePost}
          openReelMenuId={openReelMenuId}
          onReelMenuToggle={handleReelMenuToggle}
          onEditReel={handleStartEditReel}
          onDeleteReel={requestDeleteReel}
          onReplaceReelVideo={handleReplaceReelVideo}
          onOpenAttachedReel={handleOpenAttachedReel}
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

      {editingReel ? (
        <ReelComposerModal
          open
          userId={user?.id ?? null}
          editReel={editingReel}
          onClose={() => setEditingReel(null)}
          onSaved={handleReelSaved}
        />
      ) : null}

      {storyComposeOpen ? (
        <StoryComposeModal
          open
          posting={postingStory}
          profile={currentUserProfile}
          storyFile={pendingStoryFile}
          previewUrl={pendingStoryPreviewUrl}
          onClose={closeStoryCompose}
          onPost={(payload) => void handlePostStory(payload)}
          onReplaceImage={openStoryEditor}
        />
      ) : null}
    </div>
    </NativeIosPullToRefresh>
  )
}
