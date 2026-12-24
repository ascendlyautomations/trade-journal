"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { Search } from "lucide-react"
import EmptyState from "@/app/components/ui/EmptyState"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import Skeleton from "@/app/components/ui/Skeleton"
import InlineMicroSpinner from "@/app/components/ui/InlineMicroSpinner"
import FollowButton from "@/app/components/FollowButton"
import {
  MODAL_OVERLAY_SAFE_PADDING_CLASS,
  MODAL_PANEL_SHELL_CLASS,
  useModalScrollLock,
} from "@/app/components/ui/modalLayout"
import {
  UI_BUTTON_SECONDARY,
  UI_MODAL_BACKDROP,
} from "@/lib/uiPrimitiveStyles"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import { ProfileLink } from "@/app/components/ProfileLink"
import { supabase } from "@/lib/supabaseClient"
import { removeIncomingFollower } from "@/lib/followActions"
import {
  FOLLOW_LIST_PAGE_SIZE,
  fetchAllFollowListUsers,
  fetchFollowListPage,
  filterFollowListUsers,
  getFollowListCache,
  loadViewerFollowRelations,
  setFollowListCache,
  type FollowListKind,
  type FollowListUser,
} from "@/lib/followListPage"

type FollowListModalProps = {
  open: boolean
  onClose: () => void
  profileId: string
  kind: FollowListKind
  isOwnProfile: boolean
  currentUserId: string | null
  presentation?: "legacy" | "profileV2"
  onFollowGraphChange?: () => void
}

function displayHandle(user: FollowListUser): string {
  return user.username?.trim() || user.name?.trim() || "Trader"
}

function FollowListEmpty({
  kind,
  isOwnProfile,
  profileV2 = false,
}: {
  kind: FollowListKind
  isOwnProfile: boolean
  profileV2?: boolean
}) {
  if (kind === "followers") {
    if (isOwnProfile) {
      return (
        <EmptyState
          title="No Followers Yet"
          description="Post consistently and engage with other traders to grow your audience."
          className="border-0 bg-transparent py-6"
        />
      )
    }
    return (
      <p
        className={
          profileV2 ? "tt-profile-v2-follow-empty" : "text-sm text-gray-400"
        }
      >
        No followers yet.
      </p>
    )
  }

  if (isOwnProfile) {
    return (
      <EmptyState
        title="Not Following Anyone"
        description="Follow traders to customize your feed."
        action={
          <Link
            href="/explore"
            className="text-sm font-medium text-blue-300 hover:text-blue-200"
          >
            Explore Traders →
          </Link>
        }
        className="border-0 bg-transparent py-6"
      />
    )
  }

  return (
    <p
      className={
        profileV2 ? "tt-profile-v2-follow-empty" : "text-sm text-gray-400"
      }
    >
      Not following anyone yet.
    </p>
  )
}

function UserRowsSkeleton() {
  return (
    <div className="flex flex-col gap-0.5" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-[var(--tt-radius-md)] px-2 py-2"
        >
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          <Skeleton className="h-4 w-32" />
        </div>
      ))}
    </div>
  )
}

function appendUniqueUsers(
  prev: FollowListUser[],
  next: FollowListUser[]
): FollowListUser[] {
  if (next.length === 0) return prev
  const seen = new Set(prev.map((u) => u.id))
  const merged = [...prev]
  for (const user of next) {
    if (seen.has(user.id)) continue
    seen.add(user.id)
    merged.push(user)
  }
  return merged
}

export default function FollowListModal({
  open,
  onClose,
  profileId,
  kind,
  isOwnProfile,
  currentUserId,
  presentation = "legacy",
  onFollowGraphChange,
}: FollowListModalProps) {
  const profileV2 = presentation === "profileV2"
  const [mounted, setMounted] = useState(false)
  const [users, setUsers] = useState<FollowListUser[]>([])
  const [nextOffset, setNextOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [initialLoading, setInitialLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchLoading, setSearchLoading] = useState(false)
  const [viewerFollowingIds, setViewerFollowingIds] = useState<Set<string>>(
    () => new Set()
  )
  const [viewerRequestedIds, setViewerRequestedIds] = useState<Set<string>>(
    () => new Set()
  )
  const [removeBusyIds, setRemoveBusyIds] = useState<Set<string>>(
    () => new Set()
  )

  const scrollRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const fetchInFlightRef = useRef(false)
  const nextOffsetRef = useRef(0)
  const hasMoreRef = useRef(true)
  const fullyLoadedRef = useRef(false)
  const searchRequestRef = useRef(0)

  useModalScrollLock(open)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) {
      setSearchQuery("")
      setSearchLoading(false)
      fullyLoadedRef.current = false
      searchRequestRef.current += 1
    }
  }, [open])

  const persistCache = useCallback(
    (nextUsers: FollowListUser[], offset: number, more: boolean) => {
      setFollowListCache(profileId, kind, {
        users: nextUsers,
        nextOffset: offset,
        hasMore: more,
      })
    },
    [profileId, kind]
  )

  const loadPage = useCallback(
    async (offset: number, mode: "initial" | "more") => {
      if (fetchInFlightRef.current) return
      if (mode === "more" && !hasMoreRef.current) return

      fetchInFlightRef.current = true
      if (mode === "initial") setInitialLoading(true)
      else setLoadingMore(true)

      try {
        const page = await fetchFollowListPage(
          supabase,
          profileId,
          kind,
          offset,
          FOLLOW_LIST_PAGE_SIZE
        )

        setUsers((prev) => {
          const merged =
            mode === "initial"
              ? page.users
              : appendUniqueUsers(prev, page.users)
          nextOffsetRef.current = page.nextOffset
          hasMoreRef.current = page.hasMore
          setNextOffset(page.nextOffset)
          setHasMore(page.hasMore)
          if (!page.hasMore) fullyLoadedRef.current = true
          persistCache(merged, page.nextOffset, page.hasMore)
          return merged
        })
      } catch (err) {
        console.error(`[FollowListModal] ${kind} page failed`, err)
        if (mode === "initial") {
          setUsers([])
          setNextOffset(0)
          setHasMore(false)
          nextOffsetRef.current = 0
          hasMoreRef.current = false
          fullyLoadedRef.current = true
        }
      } finally {
        fetchInFlightRef.current = false
        setInitialLoading(false)
        setLoadingMore(false)
      }
    },
    [kind, persistCache, profileId]
  )

  useEffect(() => {
    if (!open || !profileId) return

    const cached = getFollowListCache(profileId, kind)
    if (cached) {
      setUsers(cached.users)
      setNextOffset(cached.nextOffset)
      setHasMore(cached.hasMore)
      nextOffsetRef.current = cached.nextOffset
      hasMoreRef.current = cached.hasMore
      fullyLoadedRef.current = !cached.hasMore
      setInitialLoading(false)
      setLoadingMore(false)
      return
    }

    fullyLoadedRef.current = false
    setUsers([])
    setNextOffset(0)
    setHasMore(true)
    nextOffsetRef.current = 0
    hasMoreRef.current = true
    void loadPage(0, "initial")
  }, [open, profileId, kind, loadPage])

  useEffect(() => {
    if (!open || initialLoading || !hasMore || searchQuery.trim()) return
    const root = scrollRef.current
    const sentinel = sentinelRef.current
    if (!root || !sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry?.isIntersecting) return
        if (fetchInFlightRef.current || !hasMoreRef.current) return
        void loadPage(nextOffsetRef.current, "more")
      },
      {
        root,
        rootMargin: "120px 0px",
        threshold: 0,
      }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [open, initialLoading, hasMore, users.length, loadPage, searchQuery])

  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (!open || !profileId || !trimmed) {
      setSearchLoading(false)
      return
    }
    if (fullyLoadedRef.current) return

    const requestId = (searchRequestRef.current += 1)
    setSearchLoading(true)

    void (async () => {
      try {
        const all = await fetchAllFollowListUsers(supabase, profileId, kind)
        if (searchRequestRef.current !== requestId) return
        setUsers(all)
        nextOffsetRef.current = all.length
        hasMoreRef.current = false
        fullyLoadedRef.current = true
        setHasMore(false)
        setNextOffset(all.length)
        persistCache(all, all.length, false)
      } catch (err) {
        console.error("[FollowListModal] search load all failed", err)
      } finally {
        if (searchRequestRef.current === requestId) {
          setSearchLoading(false)
        }
      }
    })()
  }, [searchQuery, open, profileId, kind, persistCache])

  useEffect(() => {
    if (!open || !currentUserId || users.length === 0) return

    if (isOwnProfile && kind === "following") {
      setViewerFollowingIds(new Set(users.map((u) => u.id)))
      return
    }

    if (isOwnProfile && kind === "followers") {
      setViewerFollowingIds(new Set())
      setViewerRequestedIds(new Set())
      return
    }

    const ids = users.map((u) => u.id)
    let cancelled = false
    void (async () => {
      try {
        const relations = await loadViewerFollowRelations(
          supabase,
          currentUserId,
          ids
        )
        if (cancelled) return
        setViewerFollowingIds((prev) => {
          const next = new Set(prev)
          for (const id of relations.followingIds) next.add(id)
          return next
        })
        setViewerRequestedIds((prev) => {
          const next = new Set(prev)
          for (const id of relations.requestedIds) next.add(id)
          return next
        })
      } catch (err) {
        console.error("[FollowListModal] viewer relations failed", err)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [open, currentUserId, users, isOwnProfile, kind])

  const visibleUsers = useMemo(
    () => filterFollowListUsers(users, searchQuery),
    [users, searchQuery]
  )

  const handleRemoveFollower = useCallback(
    async (followerId: string) => {
      if (!isOwnProfile || kind !== "followers" || removeBusyIds.has(followerId)) {
        return
      }

      setRemoveBusyIds((prev) => new Set(prev).add(followerId))
      try {
        const result = await removeIncomingFollower(
          supabase,
          profileId,
          followerId
        )
        if (!result.ok) {
          console.error("[FollowListModal] remove follower", result.message)
          return
        }

        setUsers((prev) => {
          const next = prev.filter((u) => u.id !== followerId)
          persistCache(next, nextOffsetRef.current, hasMoreRef.current)
          return next
        })
        onFollowGraphChange?.()
      } finally {
        setRemoveBusyIds((prev) => {
          const next = new Set(prev)
          next.delete(followerId)
          return next
        })
      }
    },
    [
      isOwnProfile,
      kind,
      profileId,
      removeBusyIds,
      persistCache,
      onFollowGraphChange,
    ]
  )

  const handleFollowingChange = useCallback(
    (targetUserId: string, following: boolean) => {
      setViewerFollowingIds((prev) => {
        const next = new Set(prev)
        if (following) next.add(targetUserId)
        else next.delete(targetUserId)
        return next
      })
      if (!following && isOwnProfile && kind === "following") {
        setUsers((prev) => {
          const next = prev.filter((u) => u.id !== targetUserId)
          persistCache(next, nextOffsetRef.current, hasMoreRef.current)
          return next
        })
      }
      onFollowGraphChange?.()
    },
    [isOwnProfile, kind, persistCache, onFollowGraphChange]
  )

  const handleRequestedChange = useCallback(
    (targetUserId: string, requested: boolean) => {
      setViewerRequestedIds((prev) => {
        const next = new Set(prev)
        if (requested) next.add(targetUserId)
        else next.delete(targetUserId)
        return next
      })
    },
    []
  )

  const renderRowAction = (user: FollowListUser) => {
    if (!currentUserId || user.id === currentUserId) return null

    if (isOwnProfile && kind === "followers") {
      const busy = removeBusyIds.has(user.id)
      return (
        <button
          type="button"
          disabled={busy}
          onClick={(e) => {
            e.stopPropagation()
            void handleRemoveFollower(user.id)
          }}
          className={`${UI_BUTTON_SECONDARY} tt-profile-v2-follow-list-action tt-profile-v2-follow-list-remove shrink-0`}
        >
          {busy ? (
            <InlineMicroSpinner className="h-3.5 w-3.5" label="Removing" />
          ) : (
            "Remove"
          )}
        </button>
      )
    }

    if (isOwnProfile && kind === "following") {
      return (
        <FollowButton
          targetUserId={user.id}
          currentUserId={currentUserId}
          targetIsPrivate={user.is_private}
          followingIds={new Set([user.id])}
          requestedIds={viewerRequestedIds}
          onFollowingChange={handleFollowingChange}
          onRequestedChange={handleRequestedChange}
          variant="followList"
          stopPropagation
        />
      )
    }

    return (
      <FollowButton
        targetUserId={user.id}
        currentUserId={currentUserId}
        targetIsPrivate={user.is_private}
        followingIds={viewerFollowingIds}
        requestedIds={viewerRequestedIds}
        onFollowingChange={handleFollowingChange}
        onRequestedChange={handleRequestedChange}
        variant="followList"
        stopPropagation
      />
    )
  }

  if (!open || !mounted) return null

  const title = kind === "followers" ? "Followers" : "Following"
  const trimmedSearch = searchQuery.trim()
  let body: ReactNode

  if (initialLoading) {
    body = <UserRowsSkeleton />
  } else if (users.length === 0) {
    body = (
      <FollowListEmpty
        kind={kind}
        isOwnProfile={isOwnProfile}
        profileV2={profileV2}
      />
    )
  } else if (trimmedSearch && searchLoading) {
    body = (
      <div className="flex flex-col items-center gap-2 py-8 text-sm text-[color:var(--tt-text-muted)]">
        <InlineMicroSpinner label="Searching" />
        <span>Loading list…</span>
      </div>
    )
  } else if (visibleUsers.length === 0) {
    body = (
      <p className="tt-profile-v2-follow-empty py-6 text-center">
        No results for &ldquo;{trimmedSearch}&rdquo;
      </p>
    )
  } else {
    body = (
      <>
        <div className="flex flex-col gap-0.5">
          {visibleUsers.map((u) => (
            <div
              key={u.id}
              className={
                profileV2
                  ? "tt-profile-v2-follow-row flex items-center gap-2"
                  : "flex items-center gap-2 rounded-lg px-2 py-1.5"
              }
            >
              <ProfileLink
                userId={u.id}
                username={u.username}
                onClick={onClose}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3"
              >
                <ProfileAvatarImg
                  src={u.avatar_url}
                  className="h-9 w-9 shrink-0"
                />
                <div className="min-w-0 text-left">
                  <p className="truncate text-sm font-medium text-[color:var(--tt-text)]">
                    {displayHandle(u)}
                  </p>
                  {u.name && u.username && u.name !== u.username ? (
                    <p className="truncate text-xs text-[color:var(--tt-text-muted)]">
                      {u.name}
                    </p>
                  ) : null}
                </div>
              </ProfileLink>
              <div className="shrink-0">{renderRowAction(u)}</div>
            </div>
          ))}
        </div>
        {!trimmedSearch ? (
          <>
            <div ref={sentinelRef} className="h-1 w-full" aria-hidden />
            {loadingMore ? (
              <div className="flex items-center justify-center gap-2 py-2 text-xs text-[color:var(--tt-text-muted)]">
                <InlineMicroSpinner className="h-3.5 w-3.5" label="Loading more" />
                Loading more…
              </div>
            ) : null}
          </>
        ) : null}
      </>
    )
  }

  const panelClass = profileV2
    ? "tt-profile-v2-follow-modal-panel"
    : "tt-pres-overlay-panel rounded-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)]"

  return createPortal(
    <div
      className={`fixed inset-0 z-[10050] flex items-center justify-center ${MODAL_OVERLAY_SAFE_PADDING_CLASS} ${
        profileV2 ? "tt-profile-v2-follow-modal-backdrop" : ""
      }`}
      role="presentation"
    >
      <div
        className={UI_MODAL_BACKDROP}
        aria-hidden
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="follow-list-modal-title"
        className={`tt-profile-v2-follow-modal-shell relative flex w-full max-w-[30rem] flex-col overflow-hidden ${MODAL_PANEL_SHELL_CLASS} ${panelClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tt-profile-v2-follow-modal-header shrink-0 border-b border-[color:var(--tt-border)]">
          <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
            <h2
              id="follow-list-modal-title"
              className="text-lg font-semibold text-[color:var(--tt-text)]"
            >
              {title}
            </h2>
            <ModalCloseButton onClick={onClose} className="relative right-0 top-0" />
          </div>
          <label className="tt-profile-v2-follow-modal-search mx-4 mb-3 block">
            <span className="sr-only">Search {title.toLowerCase()}</span>
            <Search
              className="tt-profile-v2-follow-modal-search-icon"
              aria-hidden
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${title.toLowerCase()}…`}
              autoComplete="off"
              className="tt-profile-v2-follow-modal-search-input"
            />
          </label>
        </div>
        <div
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-1"
        >
          {body}
        </div>
      </div>
    </div>,
    document.body
  )
}