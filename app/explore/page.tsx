"use client"

import "./exploreV2Canvas.css"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import ExploreDiscoverBar from "../components/explore/ExploreDiscoverBar"
import ExploreSearchResultsPanel from "../components/explore/ExploreSearchResultsPanel"
import ExploreSuggestedRoomsSection from "../components/explore/ExploreSuggestedRoomsSection"
import ExploreTopPerformersSection from "../components/explore/ExploreTopPerformersSection"
import ExploreLiveTradersNowSection from "../components/explore/ExploreLiveTradersNowSection"
import ExploreTraderCard from "../components/explore/ExploreTraderCard"
import MobileWebExploreHome from "../components/mobile/explore/MobileWebExploreHome"
import {
  isExploreSearchGenerationStale,
  nextExploreSearchGeneration,
} from "@/lib/exploreSearchGeneration"
import { countNoun } from "@/lib/countNoun"
import EmptyState from "../components/ui/EmptyState"
import { SkeletonExplorePage, SkeletonTraderCard } from "../components/ui/skeletons"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { supabase } from "../../lib/supabaseClient"
import {
  buildPostSummaries,
  enrichExploreProfilesWithSocialCounts,
  fetchExploreSocialCounts,
  fetchExploreTradeMetaAggregates,
  mergeExploreProfiles,
  rankExploreDiscoverList,
  type ExploreProfile,
  type ExploreTradeMetaPayload,
} from "@/lib/exploreDiscover"
import {
  exploreGridColumnCount,
  exploreSuggestedVisibleBatch,
  orderExploreSuggestedTraders,
} from "@/lib/exploreSuggestedTraders"
import {
  fetchExploreWeeklyTopPerformers,
  type WeeklyTopPerformersPayload,
} from "@/lib/exploreWeeklyTopPerformers"
import {
  discoverFilterAvailability,
  EXPLORE_DEFAULT_FILTERS,
  filterExploreProfiles,
  type ExploreDiscoverFilters,
} from "@/lib/exploreFilters"
import { readExploreSession, writeExploreSession } from "@/lib/exploreSessionCache"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import {
  getDemoExploreFollowingIds,
  getDemoExploreFollowsYouIds,
  getDemoExploreProfiles,
  searchDemoExploreProfiles,
} from "@/lib/demo/demoExplore"
import { searchDemoPopularTradeRooms } from "@/lib/demo/demoRooms"
import {
  sortExploreProfileSearchResults,
  sortExploreRoomSearchResults,
} from "@/lib/exploreSearchRanking"
import { joinTradeRoom } from "@/lib/joinTradeRoom"
import {
  searchPublicTradeRooms,
  type PopularTradeRoom,
} from "@/lib/popularTradeRooms"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { useUserProfile } from "@/lib/UserProfileProvider"
import {
  exploreBootstrapEligible,
  exploreTraderOffsetFromCursor,
  loadExploreBootstrap,
} from "@/lib/backendV2/exploreBootstrapRepository.ts"
import {
  applyExploreBootstrapTraderPage,
  applyExploreBootstrapV1,
} from "@/lib/exploreBootstrapApply.ts"
import { buildExploreProfileSearchFilter } from "@/lib/exploreSearchQuery"
import { scheduleDeferredWork } from "@/lib/scheduleDeferredWork"
import {
  ExploreLiveTradersFetchError,
  fetchExploreLiveTradersNow,
} from "@/lib/exploreLiveTradersNowClient"
import type { ExploreLiveTraderNow } from "@/lib/exploreLiveTradersNowClient"

const EXPLORE_PAGE_SIZE = 16

const PROFILE_FIELDS =
  "id, username, name, avatar_url, bio, created_at, is_private, trader_type, trading_style, trading_model, primary_market, started_trading" as const

const SEARCH_PROFILE_FIELDS =
  "id, username, name, avatar_url, is_private" as const

const SEARCH_MIN_CHARS = 2

const EMPTY_TRADE_META: ExploreTradeMetaPayload = {
  tradeSummaries: {},
  tradeMetaByUserId: {},
}

export default function ExplorePage() {
  const { user, loading: authLoading } = useUserProfile()
  const initialLoadDone = useRef(false)
  const searchGenerationRef = useRef(0)
  const exploreTradersNextCursorRef = useRef<string | null>(null)
  const exploreUsesBootstrapRef = useRef(false)
  const [loading, setLoading] = useState(true)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set())
  const [requestedIds, setRequestedIds] = useState<Set<string>>(new Set())
  const [followsYouIds, setFollowsYouIds] = useState<Set<string>>(new Set())
  const [profiles, setProfiles] = useState<ExploreProfile[]>([])
  const [tradeMetaPayload, setTradeMetaPayload] =
    useState<ExploreTradeMetaPayload>(EMPTY_TRADE_META)
  const [postSummaries, setPostSummaries] = useState<
    ReturnType<typeof buildPostSummaries>
  >({})
  const [discoverFilters, setDiscoverFilters] =
    useState<ExploreDiscoverFilters>(EXPLORE_DEFAULT_FILTERS)
  const [draftFilters, setDraftFilters] =
    useState<ExploreDiscoverFilters>(EXPLORE_DEFAULT_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [results, setResults] = useState<
    Pick<ExploreProfile, "id" | "username" | "name" | "avatar_url" | "is_private">[]
  >([])
  const [roomResults, setRoomResults] = useState<PopularTradeRoom[]>([])
  const [loadingSearch, setLoadingSearch] = useState(false)
  const [searchFinished, setSearchFinished] = useState(false)
  const [visibleCount, setVisibleCount] = useState(EXPLORE_PAGE_SIZE)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMoreProfiles, setHasMoreProfiles] = useState(true)
  const [exploreLoadError, setExploreLoadError] = useState<string | null>(null)
  const [exploreSearchError, setExploreSearchError] = useState<string | null>(
    null
  )
  const [gridColumns, setGridColumns] = useState(1)
  const [weeklyTopPayload, setWeeklyTopPayload] = useState<WeeklyTopPerformersPayload>(
    {
      performers: [],
      periodTitle: "Top Performers This Week",
      periodSubtitle:
        "Calendar week rankings from public trades (all accounts)",
      isHistoricalPeriod: false,
      period: null,
    }
  )
  const [weeklyTopLoading, setWeeklyTopLoading] = useState(true)
  const [weeklyTopError, setWeeklyTopError] = useState<string | null>(null)
  const [liveTraders, setLiveTraders] = useState<ExploreLiveTraderNow[]>([])
  const [liveTradersLoading, setLiveTradersLoading] = useState(true)
  const [liveTradersError, setLiveTradersError] = useState<string | null>(null)
  const liveTradersVisitFetchedRef = useRef(false)
  const liveTradersInFlightRef = useRef(false)
  const [memberRoomIds, setMemberRoomIds] = useState<Set<string>>(new Set())
  const [bootstrapSuggestedRooms, setBootstrapSuggestedRooms] = useState<
    PopularTradeRoom[] | null
  >(null)

  const suggestedBatchSize = useMemo(
    () => exploreSuggestedVisibleBatch(gridColumns),
    [gridColumns]
  )

  useEffect(() => {
    const updateColumns = () =>
      setGridColumns(exploreGridColumnCount(window.innerWidth))
    updateColumns()
    window.addEventListener("resize", updateColumns)
    return () => window.removeEventListener("resize", updateColumns)
  }, [])

  useEffect(() => {
    setVisibleCount(suggestedBatchSize)
  }, [
    discoverFilters.category,
    discoverFilters.session,
    discoverFilters.experience,
    discoverFilters.tradingStyle,
    discoverFilters.market,
    suggestedBatchSize,
  ])

  function toggleFiltersPanel() {
    if (filtersOpen) {
      setFiltersOpen(false)
      return
    }
    setDraftFilters(discoverFilters)
    setFiltersOpen(true)
  }

  function applyDiscoverFilters() {
    setDiscoverFilters(draftFilters)
    setFiltersOpen(false)
  }

  async function loadTradeMetaRows() {
    const payload = await fetchExploreTradeMetaAggregates()
    setTradeMetaPayload(payload)
  }

  const loadWeeklyTopPerformers = useCallback(async () => {
    setWeeklyTopLoading(true)
    setWeeklyTopError(null)
    try {
      const payload = await fetchExploreWeeklyTopPerformers({
        viewerId: currentUserId,
      })
      setWeeklyTopPayload(payload)
    } catch (error) {
      console.error("[explore] weekly top performers:", error)
      setWeeklyTopPayload((prev) => ({
        ...prev,
        performers: [],
        period: null,
      }))
      setWeeklyTopError("Couldn't load top performers. Please try again.")
    } finally {
      setWeeklyTopLoading(false)
    }
  }, [currentUserId])

  const loadLiveTradersNow = useCallback(async (force = false) => {
    if (!force && liveTradersVisitFetchedRef.current) return
    if (liveTradersInFlightRef.current && !force) return

    if (isDemoModeActive() && !user?.id) {
      setLiveTraders([])
      setLiveTradersError(null)
      setLiveTradersLoading(false)
      liveTradersVisitFetchedRef.current = true
      return
    }

    liveTradersInFlightRef.current = true
    setLiveTradersLoading(true)
    setLiveTradersError(null)
    try {
      const items = await fetchExploreLiveTradersNow(12)
      setLiveTraders(items)
      liveTradersVisitFetchedRef.current = true
    } catch (error) {
      if (
        !(error instanceof ExploreLiveTradersFetchError) ||
        error.status >= 500
      ) {
        console.error("[explore] live traders:", error)
      }
      setLiveTraders([])
      setLiveTradersError("Couldn't load live traders. Please try again.")
      liveTradersVisitFetchedRef.current = true
    } finally {
      liveTradersInFlightRef.current = false
      setLiveTradersLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    liveTradersVisitFetchedRef.current = false
    void loadLiveTradersNow()
    return () => {
      liveTradersVisitFetchedRef.current = false
      liveTradersInFlightRef.current = false
    }
  }, [loadLiveTradersNow])

  async function loadMemberRoomIds(userId: string | null) {
    if (!userId || isDemoModeActive()) {
      setMemberRoomIds(new Set())
      return
    }
    const { data, error } = await supabase
      .from("room_members")
      .select("room_id")
      .eq("user_id", userId)
      .is("left_at", null)

    if (error) {
      console.error("[explore] member rooms:", error)
      setMemberRoomIds(new Set())
      return
    }

    setMemberRoomIds(
      new Set((data ?? []).map((row) => String(row.room_id)))
    )
  }

  async function fetchProfileBatch(
    offset: number,
    limit = EXPLORE_PAGE_SIZE
  ): Promise<{ added: ExploreProfile[]; hasMore: boolean; error: boolean }> {
    if (isDemoModeActive()) {
      return { added: [], hasMore: false, error: false }
    }

    const { data, error } = await supabase
      .from("profiles")
      .select(PROFILE_FIELDS)
      .not("username", "is", null)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1)

    if (error) {
      console.error("[explore] profile batch fetch error:", error)
      return { added: [], hasMore: false, error: true as const }
    }

    const batch = (data as ExploreProfile[]) || []
    if (batch.length === 0) {
      return { added: [], hasMore: false, error: false as const }
    }

    const profileIds = batch.map((p) => p.id)
    const [socialCounts, postsRes] = await Promise.all([
      fetchExploreSocialCounts(profileIds),
      supabase
        .from("profile_posts")
        .select("user_id, created_at")
        .in("user_id", profileIds)
        .order("created_at", { ascending: false })
        .limit(500),
    ])

    const enriched = enrichExploreProfilesWithSocialCounts(batch, socialCounts)
    setPostSummaries((prev) => ({
      ...prev,
      ...buildPostSummaries(
        (postsRes.data ?? []).flatMap((post) =>
          post.user_id && post.created_at
            ? [{ user_id: post.user_id, created_at: post.created_at }]
            : []
        )
      ),
    }))

    return { added: enriched, hasMore: batch.length >= limit, error: false }
  }

  function restoreExploreSession(
    cached: NonNullable<ReturnType<typeof readExploreSession>>
  ) {
    setCurrentUserId(cached.currentUserId)
    setProfiles(cached.profiles)
    setFollowingIds(new Set(cached.followingIds))
    setRequestedIds(new Set(cached.requestedIds))
    setFollowsYouIds(new Set(cached.followsYouIds))
    setVisibleCount(exploreSuggestedVisibleBatch(exploreGridColumnCount(window.innerWidth)))
    setHasMoreProfiles(
      cached.profiles.length >= EXPLORE_PAGE_SIZE && !isDemoModeActive()
    )
    initialLoadDone.current = true
    setLoading(false)
    if (cached.scrollY > 0) {
      requestAnimationFrame(() => window.scrollTo(0, cached.scrollY))
    }
    void loadMemberRoomIds(cached.currentUserId)
    scheduleDeferredWork(() => {
      void loadTradeMetaRows()
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(min-width: 768px)").matches
      ) {
        void loadWeeklyTopPerformers()
      }
    }, 1000)
  }

  useEffect(() => {
    if (authLoading) return
    if (isDemoModeActive() && !user?.id) return
    const cached = readExploreSession(user?.id ?? null)
    if (cached) {
      restoreExploreSession(cached)
      return
    }
    void init()
  }, [user?.id, authLoading])

  const runExploreSearch = useCallback(async (term: string) => {
    const { generation, next } = nextExploreSearchGeneration(
      searchGenerationRef.current
    )
    searchGenerationRef.current = next

    setLoadingSearch(true)
    setSearchFinished(false)
    setExploreSearchError(null)

    if (isDemoModeActive()) {
      if (isExploreSearchGenerationStale(generation, searchGenerationRef.current)) {
        return
      }
      setResults(
        sortExploreProfileSearchResults(searchDemoExploreProfiles(term), term)
      )
      setRoomResults(
        sortExploreRoomSearchResults(
          searchDemoPopularTradeRooms(term).slice(0, 12),
          term
        )
      )
      setLoadingSearch(false)
      setSearchFinished(true)
      return
    }

    const profileFilter = buildExploreProfileSearchFilter(term)
    type SearchProfileRow = Pick<
      ExploreProfile,
      "id" | "username" | "name" | "avatar_url" | "is_private"
    >
    let searchProfiles: SearchProfileRow[] = []
    let profileSearchError: { message: string } | null = null
    if (profileFilter) {
      let profileReq = supabase
        .from("profiles")
        .select(SEARCH_PROFILE_FIELDS)
        .or(profileFilter)
        .not("username", "is", null)
        .limit(12)
      if (currentUserId) {
        profileReq = profileReq.neq("id", currentUserId)
      }
      const profilesRes = await profileReq
      profileSearchError = profilesRes.error
      searchProfiles = (profilesRes.data ?? []) as SearchProfileRow[]
    }

    const rooms = await searchPublicTradeRooms(supabase, term, 12)

    if (isExploreSearchGenerationStale(generation, searchGenerationRef.current)) {
      return
    }

    if (profileSearchError) {
      console.error("[explore] search error:", profileSearchError)
      setResults([])
      setRoomResults([])
      setExploreSearchError("Couldn't run search. Please try again.")
      setLoadingSearch(false)
      setSearchFinished(true)
      return
    }

    setResults(sortExploreProfileSearchResults(searchProfiles, term))
    setRoomResults(sortExploreRoomSearchResults(rooms, term))
    setLoadingSearch(false)
    setSearchFinished(true)
  }, [currentUserId])

  useEffect(() => {
    const term = search.trim()
    if (term.length < SEARCH_MIN_CHARS) {
      setResults([])
      setRoomResults([])
      setLoadingSearch(false)
      setSearchFinished(false)
      setExploreSearchError(null)
      return
    }

    const delayDebounce = setTimeout(() => {
      void runExploreSearch(term)
    }, 300)

    return () => clearTimeout(delayDebounce)
  }, [search, runExploreSearch])

  async function init() {
    setLoading(true)
    setExploreLoadError(null)

    if (isDemoModeActive()) {
      const uid = user?.id ?? null
      const demoProfiles = getDemoExploreProfiles()
      const followingIdsArr = getDemoExploreFollowingIds(uid)
      const followsYouIdsArr = getDemoExploreFollowsYouIds(uid)

      setCurrentUserId(uid)
      setProfiles(demoProfiles)
      setFollowingIds(new Set(followingIdsArr))
      setRequestedIds(new Set())
      setFollowsYouIds(new Set(followsYouIdsArr))
      setTradeMetaPayload(await fetchExploreTradeMetaAggregates())
      setPostSummaries({})
      setHasMoreProfiles(false)

      writeExploreSession({
        currentUserId: uid,
        profiles: demoProfiles,
        followingIds: followingIdsArr,
        requestedIds: [],
        followsYouIds: followsYouIdsArr,
        tradesByView: {},
        topView: "30D",
        scrollY: 0,
      })

      initialLoadDone.current = true
      setLoading(false)
      void loadMemberRoomIds(uid)
      scheduleDeferredWork(() => {
        if (
          typeof window !== "undefined" &&
          window.matchMedia("(min-width: 768px)").matches
        ) {
          void loadWeeklyTopPerformers()
        }
      }, 400)
      return
    }

    setCurrentUserId(user?.id ?? null)

    if (exploreBootstrapEligible()) {
      try {
        const { bootstrap } = await loadExploreBootstrap(supabase, {
          traderLimit: EXPLORE_PAGE_SIZE,
          roomLimit: 8,
          traderOffset: 0,
        })
        const applied = applyExploreBootstrapV1(bootstrap)
        exploreUsesBootstrapRef.current = true
        exploreTradersNextCursorRef.current = applied.tradersNextCursor
        setProfiles(applied.profiles)
        setTradeMetaPayload(applied.tradeMetaPayload)
        setBootstrapSuggestedRooms(applied.bootstrapRooms)
        setFollowingIds(new Set(applied.followingIds))
        setRequestedIds(new Set())
        setFollowsYouIds(new Set())
        setHasMoreProfiles(applied.tradersNextCursor != null)
        setExploreLoadError(null)
        writeExploreSession({
          currentUserId: user?.id ?? null,
          profiles: applied.profiles,
          followingIds: applied.followingIds,
          requestedIds: [],
          followsYouIds: [],
          tradesByView: {},
          topView: "30D",
          scrollY: 0,
        })
        initialLoadDone.current = true
        setLoading(false)
        void loadMemberRoomIds(user?.id ?? null)
        scheduleDeferredWork(() => {
          if (
            typeof window !== "undefined" &&
            window.matchMedia("(min-width: 768px)").matches
          ) {
            void loadWeeklyTopPerformers()
          }
        }, 400)
        return
      } catch (err) {
        console.warn("[explore] bootstrap RPC failed; legacy explore load", err)
        exploreUsesBootstrapRef.current = false
        exploreTradersNextCursorRef.current = null
        setBootstrapSuggestedRooms(null)
      }
    }

    const [
      [followingRes, requestsRes, followsYouRes],
      { added, hasMore, error: profilesError },
    ] = await Promise.all([
      Promise.all([
        user?.id
          ? supabase
              .from("followers")
              .select("following_id")
              .eq("follower_id", user.id)
          : Promise.resolve({ data: null }),
        user?.id
          ? supabase
              .from("follow_requests")
              .select("target_id")
              .eq("requester_id", user.id)
              .eq("status", "pending")
          : Promise.resolve({ data: null }),
        user?.id
          ? supabase
              .from("followers")
              .select("follower_id")
              .eq("following_id", user.id)
          : Promise.resolve({ data: null }),
      ]),
      fetchProfileBatch(0, EXPLORE_PAGE_SIZE),
    ])
    if (profilesError) {
      setProfiles([])
      setHasMoreProfiles(false)
      setExploreLoadError("Couldn't load traders. Please try again.")
      initialLoadDone.current = true
      setLoading(false)
      return
    }
    setProfiles(added)
    setHasMoreProfiles(hasMore)
    setExploreLoadError(null)

    setFollowingIds(
      new Set((followingRes.data || []).map((row) => String(row.following_id)))
    )
    setRequestedIds(
      new Set((requestsRes.data || []).map((row) => String(row.target_id)))
    )
    setFollowsYouIds(
      new Set((followsYouRes.data || []).map((row) => String(row.follower_id)))
    )

    writeExploreSession({
      currentUserId: user?.id ?? null,
      profiles: added,
      followingIds: (followingRes.data || []).map((row) =>
        String(row.following_id)
      ),
      requestedIds: (requestsRes.data || []).map((row) =>
        String(row.target_id)
      ),
      followsYouIds: (followsYouRes.data || []).map((row) =>
        String(row.follower_id)
      ),
      tradesByView: {},
      topView: "30D",
      scrollY: 0,
    })

    initialLoadDone.current = true
    setLoading(false)
    void loadMemberRoomIds(user?.id ?? null)
    scheduleDeferredWork(() => {
      void loadTradeMetaRows()
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(min-width: 768px)").matches
      ) {
        void loadWeeklyTopPerformers()
      }
    }, 1000)
  }

  useEffect(() => {
    const onScroll = () => {
      const cached = readExploreSession()
      if (!cached || !initialLoadDone.current) return
      writeExploreSession({ ...cached, scrollY: window.scrollY })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const tradeMetaByUserId = tradeMetaPayload.tradeMetaByUserId
  const tradeSummaries = tradeMetaPayload.tradeSummaries

  const filterAvailability = useMemo(
    () =>
      discoverFilterAvailability({
        profiles,
        tradeMetaByUserId,
      }),
    [profiles, tradeMetaByUserId]
  )

  const excludeSelf = useMemo(() => {
    const ids = new Set<string>()
    if (currentUserId) ids.add(currentUserId)
    return ids
  }, [currentUserId])

  const displayedTraders = useMemo(() => {
    const ranked = rankExploreDiscoverList(
      profiles,
      tradeSummaries,
      postSummaries,
      { excludeUserIds: excludeSelf }
    )
    const filtered = filterExploreProfiles(
      ranked,
      discoverFilters,
      tradeMetaByUserId
    )
    return orderExploreSuggestedTraders(filtered)
  }, [
    profiles,
    tradeSummaries,
    postSummaries,
    excludeSelf,
    discoverFilters,
    tradeMetaByUserId,
  ])

  const visibleTraders = useMemo(
    () => displayedTraders.slice(0, visibleCount),
    [displayedTraders, visibleCount]
  )

  const showLoadMore =
    visibleCount < displayedTraders.length || hasMoreProfiles

  async function handleLoadMore() {
    if (loadingMore) return
    setLoadingMore(true)

    try {
      if (visibleCount < displayedTraders.length) {
        setVisibleCount((count) => count + suggestedBatchSize)
        return
      }

      if (!hasMoreProfiles || isDemoModeActive()) {
        return
      }

      if (exploreUsesBootstrapRef.current && exploreBootstrapEligible()) {
        const offset = exploreTraderOffsetFromCursor(
          exploreTradersNextCursorRef.current
        )
        const { bootstrap } = await loadExploreBootstrap(supabase, {
          traderLimit: EXPLORE_PAGE_SIZE,
          traderOffset: offset,
          roomLimit: 8,
        })
        const page = applyExploreBootstrapTraderPage(bootstrap)
        exploreTradersNextCursorRef.current = page.tradersNextCursor
        if (page.traders.length > 0) {
          setProfiles((prev) => {
            const merged = mergeExploreProfiles(prev, page.traders)
            const cached = readExploreSession()
            if (cached) {
              writeExploreSession({ ...cached, profiles: merged })
            }
            return merged
          })
          setTradeMetaPayload((prev) => ({
            tradeSummaries: {
              ...prev.tradeSummaries,
              ...page.tradeMetaPayload.tradeSummaries,
            },
            tradeMetaByUserId: {
              ...prev.tradeMetaByUserId,
              ...page.tradeMetaPayload.tradeMetaByUserId,
            },
          }))
        }
        setHasMoreProfiles(page.tradersNextCursor != null)
        setVisibleCount((count) => count + suggestedBatchSize)
        return
      }

      const { added, hasMore } = await fetchProfileBatch(profiles.length)
      if (added.length > 0) {
        setProfiles((prev) => {
          const merged = mergeExploreProfiles(prev, added)
          const cached = readExploreSession()
          if (cached) {
            writeExploreSession({ ...cached, profiles: merged })
          }
          return merged
        })
      }
      setHasMoreProfiles(hasMore)
      setVisibleCount((count) => count + suggestedBatchSize)
    } finally {
      setLoadingMore(false)
    }
  }

  function handleFollowingChange(targetUserId: string, following: boolean) {
    setFollowingIds((prev) => {
      const next = new Set(prev)
      if (following) next.add(targetUserId)
      else next.delete(targetUserId)
      return next
    })
  }

  function handleRequestedChange(targetUserId: string, requested: boolean) {
    setRequestedIds((prev) => {
      const next = new Set(prev)
      if (requested) next.add(targetUserId)
      else next.delete(targetUserId)
      return next
    })
  }

  const handleJoinSearchRoom = useCallback(
    async (room: PopularTradeRoom) => {
      if (isExploreWriteBlocked()) {
        requestDemoSignup("room")
        return
      }
      if (!currentUserId) return
      const result = await joinTradeRoom(supabase, room.id, currentUserId)
      if (!result.ok) {
        setExploreSearchError(result.error)
        return
      }
      setMemberRoomIds((prev) => new Set(prev).add(room.id))
    },
    [currentUserId]
  )

  const hasSearchResults = results.length > 0 || roomResults.length > 0
  const trimmedSearch = search.trim()
  const isSearching = trimmedSearch.length >= SEARCH_MIN_CHARS
  const showDiscovery = !isSearching

  const mobileFiltersSlot =
    filtersOpen && !loading ? (
      <div
        id="explore-filters-panel-mobile"
        className="border-b border-white/10 bg-[color:var(--tt-surface,#0d1117)] px-3 py-3 md:hidden"
      >
        <ExploreDiscoverBar
          filters={draftFilters}
          onChange={(patch) =>
            setDraftFilters((prev) => ({ ...prev, ...patch }))
          }
          availability={filterAvailability}
        />
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={applyDiscoverFilters}
            className="rounded-xl bg-[color:var(--tt-accent,#4ec4e0)] px-4 py-2 text-sm font-semibold text-[#0d1117]"
          >
            Apply Filters
          </button>
        </div>
      </div>
    ) : null

  return (
  <div
    data-tt-explore-v2
    className="tt-explore-v2-page min-w-0 w-full"
  >
    <MobileWebExploreHome
      search={search}
      onSearchChange={setSearch}
      loadingSearch={loadingSearch}
      searchFinished={searchFinished}
      exploreSearchError={exploreSearchError}
      onRetrySearch={() => void runExploreSearch(search.trim())}
      hasSearchResults={hasSearchResults}
      searchProfiles={results}
      searchRooms={roomResults}
      currentUserId={currentUserId}
      followingIds={followingIds}
      requestedIds={requestedIds}
      followsYouIds={followsYouIds}
      memberRoomIds={memberRoomIds}
      seedSuggestedRooms={bootstrapSuggestedRooms}
      onFollowingChange={handleFollowingChange}
      onRequestedChange={handleRequestedChange}
      onJoinSearchRoom={handleJoinSearchRoom}
      loading={loading}
      exploreLoadError={exploreLoadError}
      onRetryLoad={() => void init()}
      visibleTraders={visibleTraders}
      onLoadMoreTraders={() => void handleLoadMore()}
      loadingMoreTraders={loadingMore}
      showLoadMoreTraders={showLoadMore}
      liveTraders={liveTraders}
      liveTradersLoading={liveTradersLoading}
      liveTradersError={liveTradersError}
      onRetryLiveTraders={() => void loadLiveTradersNow(true)}
      onRefresh={() => init()}
      onToggleFilters={toggleFiltersPanel}
      filtersOpen={filtersOpen}
      filtersSlot={mobileFiltersSlot}
    />
    <div className="hidden w-full min-w-0 pb-8 pt-1 md:block">
      <div className="tt-explore-v2-desktop-inner tt-explore-v2-stack">
        <section
          data-tt-tour-target="feedExplore"
          className="tt-explore-v2-panel relative z-20"
        >
          <div className="tt-explore-v2-search-row">
            <div className="tt-explore-v2-search-wrap">
              <label htmlFor="explore-search" className="sr-only">
                Search people or Trade Rooms
              </label>
              <svg
                className="tt-explore-v2-search-icon"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                id="explore-search"
                type="search"
                inputMode="search"
                enterKeyHint="search"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search people or Trade Rooms…"
                className="tt-explore-v2-search-input"
              />
              {search.length > 0 ? (
                <button
                  type="button"
                  className="tt-explore-v2-search-clear"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                >
                  ×
                </button>
              ) : null}
            </div>
            {!isSearching ? (
              <button
                type="button"
                onClick={toggleFiltersPanel}
                aria-expanded={filtersOpen}
                aria-controls="explore-filters-panel"
                aria-label="Filter suggested traders"
                className="tt-explore-v2-filter-btn"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5 shrink-0"
                  aria-hidden
                >
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                <span>Filter</span>
              </button>
            ) : null}
          </div>

          {search.length > 0 && !isSearching ? (
            <p className="mt-2 text-xs text-gray-400">
              Type at least {SEARCH_MIN_CHARS} characters to search.
            </p>
          ) : null}

          {isSearching && loadingSearch ? (
            <div className="mt-3 space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <SkeletonTraderCard key={i} />
              ))}
            </div>
          ) : null}

          {isSearching &&
          searchFinished &&
          !hasSearchResults &&
          !loadingSearch ? (
            <div className="mt-3">
              <EmptyState
                title={
                  exploreSearchError
                    ? "Couldn't run search"
                    : "No matches"
                }
                description={
                  exploreSearchError ??
                  `Try another name, username, or Trade Room for "${trimmedSearch}".`
                }
                className="py-6"
                action={
                  exploreSearchError ? (
                    <button
                      type="button"
                      onClick={() => void runExploreSearch(trimmedSearch)}
                      className="tt-explore-v2-primary-btn rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-600"
                    >
                      Retry
                    </button>
                  ) : undefined
                }
              />
            </div>
          ) : null}

          {isSearching && hasSearchResults ? (
            <div className="mt-3">
              <ExploreSearchResultsPanel
                profiles={results}
                rooms={roomResults}
                currentUserId={currentUserId}
                followingIds={followingIds}
                requestedIds={requestedIds}
                followsYouIds={followsYouIds}
                memberRoomIds={memberRoomIds}
                onFollowingChange={handleFollowingChange}
                onRequestedChange={handleRequestedChange}
                onJoinRoom={handleJoinSearchRoom}
              />
            </div>
          ) : null}
        </section>

        {showDiscovery && filtersOpen && !loading ? (
          <section id="explore-filters-panel" className="tt-explore-v2-panel">
            <ExploreDiscoverBar
              filters={draftFilters}
              onChange={(patch) =>
                setDraftFilters((prev) => ({ ...prev, ...patch }))
              }
              availability={filterAvailability}
            />
            <div className="mt-3.5 flex justify-end border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={applyDiscoverFilters}
                className="tt-explore-v2-primary-btn rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-600"
              >
                Apply Filters
              </button>
            </div>
          </section>
        ) : null}

        {showDiscovery && loading ? (
          <SkeletonExplorePage />
        ) : null}

        {showDiscovery && !loading && exploreLoadError ? (
          <EmptyState
            title="Couldn't load Explore"
            description={exploreLoadError}
            className="py-12"
            action={
              <button
                type="button"
                onClick={() => void init()}
                className="tt-explore-v2-primary-btn rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-600"
              >
                Retry
              </button>
            }
          />
        ) : null}

        {showDiscovery && !loading && !exploreLoadError ? (
          <>
            <div className="tt-explore-v2-discovery-grid tt-explore-v2-discovery-grid--split">
              <ExploreTopPerformersSection
                performers={weeklyTopPayload.performers}
                periodTitle={weeklyTopPayload.periodTitle}
                periodSubtitle={weeklyTopPayload.periodSubtitle}
                hasLeaderboardPeriod={weeklyTopPayload.period != null}
                loading={weeklyTopLoading}
                error={weeklyTopError}
                onRetry={() => void loadWeeklyTopPerformers()}
              />
              <ExploreLiveTradersNowSection
                items={liveTraders}
                loading={liveTradersLoading}
                error={liveTradersError}
                onRetry={() => void loadLiveTradersNow(true)}
              />
            </div>

            {displayedTraders.length === 0 ? (
              <EmptyState
                title="No traders match these filters"
                description="Try a broader category or clear your filters."
                className="py-12"
              />
            ) : (
              <section className="tt-explore-v2-panel">
                <div className="tt-explore-v2-section-head">
                  <h2 className="tt-explore-v2-section-title">
                    Suggested Traders
                  </h2>
                  <p className="tt-explore-v2-section-sub">
                    Active public profiles worth following
                  </p>
                </div>
                <p className="mb-3 text-xs text-gray-400">
                  Showing {visibleTraders.length.toLocaleString()} of{" "}
                  {countNoun(displayedTraders.length, "trader")}
                  {hasMoreProfiles ? "+" : ""}
                </p>
                <div className="tt-explore-v2-trader-grid">
                  {visibleTraders.map((profile, index) => (
                    <ExploreTraderCard
                      key={profile.id}
                      profile={profile}
                      tradeMeta={tradeMetaByUserId[profile.id]}
                      currentUserId={currentUserId}
                      followingIds={followingIds}
                      requestedIds={requestedIds}
                      followsYouIds={followsYouIds}
                      onFollowingChange={handleFollowingChange}
                      onRequestedChange={handleRequestedChange}
                      eagerAvatar={index < 8}
                    />
                  ))}
                </div>
                {showLoadMore ? (
                  <div className="mt-4 flex justify-center">
                    <button
                      type="button"
                      onClick={() => void handleLoadMore()}
                      disabled={loadingMore}
                      className="tt-explore-v2-primary-btn rounded-lg bg-blue-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loadingMore ? "Loading…" : "Load More"}
                    </button>
                  </div>
                ) : null}
              </section>
            )}
            <ExploreSuggestedRoomsSection
              memberRoomIds={memberRoomIds}
              seedRooms={bootstrapSuggestedRooms}
            />
          </>
        ) : null}
      </div>
    </div>
  </div>
  )
}
