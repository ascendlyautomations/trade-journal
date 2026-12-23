"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { cn } from "@/app/components/ui/cn"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import EmptyState from "@/app/components/ui/EmptyState"
import { supabase } from "@/lib/supabaseClient"
import { joinTradeRoom } from "@/lib/joinTradeRoom"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import {
  fetchPopularTradeRooms,
  resolveRoomAvatarUrl,
  roomDisplayInitials,
  searchPublicTradeRooms,
  type PopularTradeRoom,
} from "@/lib/popularTradeRooms"
import { fetchPopularTradeRoomsViaHomeBootstrap } from "@/lib/backendV2/tradeRoomsHomeDiscovery"
import { useUserProfile } from "@/lib/useUserProfile"

export type PopularTradeRoomsPanelProps = {
  /** When true, loads and displays recommended rooms. */
  active: boolean
  onJoined?: (room: PopularTradeRoom) => void
  /** Navigate to room preview / join gate without joining. */
  onOpenRoom?: (room: PopularTradeRoom) => void
  /** Room ids the viewer is already a member of — hidden from recommendations. */
  memberRoomIds?: ReadonlySet<string>
  heading?: string
  subheading?: string
  className?: string
  listClassName?: string
}

const SEARCH_DEBOUNCE_MS = 300

function RoomAvatar({ room }: { room: PopularTradeRoom }) {
  const [imageFailed, setImageFailed] = useState(false)
  const avatarSrc = resolveRoomAvatarUrl(room)
  const initials = roomDisplayInitials(room.name)

  if (avatarSrc && !imageFailed) {
    return (
      <img
        src={avatarSrc}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-10 w-10 shrink-0 rounded-full object-cover"
        onError={() => setImageFailed(true)}
      />
    )
  }

  return (
    <div
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-hover)] text-xs font-semibold text-[color:var(--tt-text-secondary)]"
      aria-hidden
    >
      {initials}
    </div>
  )
}

function memberCountLabel(count: number): string {
  const n = count.toLocaleString()
  return `${n} member${count === 1 ? "" : "s"}`
}

function RoomListItem({
  room,
  joiningId,
  onJoin,
  onOpenRoom,
}: {
  room: PopularTradeRoom
  joiningId: string | null
  onJoin: (room: PopularTradeRoom) => void
  onOpenRoom?: (room: PopularTradeRoom) => void
}) {
  const viewLabel = `View ${room.name}`

  function openRoomPreview() {
    onOpenRoom?.(room)
  }

  function handleCardKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      openRoomPreview()
    }
  }

  return (
    <li className="tt-trade-rooms-v2-popular-room-row group relative flex flex-col gap-3 p-3 sm:flex-row sm:items-stretch sm:gap-4 sm:p-3">
      <div
        role="button"
        tabIndex={onOpenRoom ? 0 : -1}
        aria-label={onOpenRoom ? viewLabel : undefined}
        onClick={onOpenRoom ? openRoomPreview : undefined}
        onKeyDown={onOpenRoom ? handleCardKeyDown : undefined}
        className={cn(
          "flex min-w-0 flex-1 gap-3 rounded-[var(--tt-radius-md)] text-left outline-none sm:pr-2",
          onOpenRoom &&
            "cursor-pointer transition-colors hover:bg-[color:var(--tt-surface-hover)] focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)]"
        )}
      >
        <RoomAvatar room={room} />
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold leading-snug text-[color:var(--tt-text)]">
            <span>{room.name}</span>
            <span className="font-normal text-[color:var(--tt-text-secondary)]">
              {" "}
              · {memberCountLabel(room.memberCount)}
            </span>
          </p>
          {room.description ? (
            <p className="mt-1 line-clamp-2 text-sm leading-snug text-[color:var(--tt-text-secondary)]">
              {room.description}
            </p>
          ) : null}
        </div>
      </div>
      <div className="relative z-10 flex shrink-0 items-center sm:items-center">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            onJoin(room)
          }}
          disabled={joiningId === room.id}
          className="tt-v2-btn-primary w-full px-4 py-2 text-sm font-semibold disabled:opacity-60 sm:w-auto"
        >
          {joiningId === room.id ? "Joining…" : "Join"}
        </button>
      </div>
    </li>
  )
}

export default function PopularTradeRoomsPanel({
  active,
  onJoined,
  onOpenRoom,
  memberRoomIds,
  heading,
  subheading,
  className = "",
  listClassName = "max-h-[min(60vh,24rem)] space-y-3 overflow-y-auto pr-1",
}: PopularTradeRoomsPanelProps) {
  const { user } = useUserProfile()
  const [popularRooms, setPopularRooms] = useState<PopularTradeRoom[]>([])
  const [searchResults, setSearchResults] = useState<PopularTradeRoom[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [loadingPopular, setLoadingPopular] = useState(false)
  const [searching, setSearching] = useState(false)
  const [joiningId, setJoiningId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const isSearchActive = debouncedSearch.trim().length > 0

  const filterMemberRooms = useCallback(
    (list: PopularTradeRoom[]) => {
      if (!memberRoomIds || memberRoomIds.size === 0) return list
      return list.filter((room) => !memberRoomIds.has(room.id))
    },
    [memberRoomIds]
  )

  const displayRooms = useMemo(
    () =>
      filterMemberRooms(isSearchActive ? searchResults : popularRooms),
    [filterMemberRooms, isSearchActive, popularRooms, searchResults]
  )

  useEffect(() => {
    if (!active) {
      setSearchQuery("")
      setDebouncedSearch("")
      setSearchResults([])
      return
    }

    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery)
    }, SEARCH_DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
  }, [active, searchQuery])

  useEffect(() => {
    if (!active) return

    let cancelled = false
    setLoadingPopular(true)
    setError(null)

    void (async () => {
      const list = await fetchPopularTradeRoomsViaHomeBootstrap(
        supabase,
        user?.id ?? null
      )
      if (cancelled) return
      setPopularRooms(list)
      setLoadingPopular(false)
    })()

    return () => {
      cancelled = true
    }
  }, [active])

  useEffect(() => {
    if (!active) return

    const query = debouncedSearch.trim()
    if (!query) {
      setSearchResults([])
      setSearching(false)
      return
    }

    let cancelled = false
    setSearching(true)
    setError(null)

    void (async () => {
      const list = await searchPublicTradeRooms(supabase, query)
      if (cancelled) return
      setSearchResults(list)
      setSearching(false)
    })()

    return () => {
      cancelled = true
    }
  }, [active, debouncedSearch])

  const handleJoin = useCallback(
    async (room: PopularTradeRoom) => {
      if (isExploreWriteBlocked()) {
        requestDemoSignup("room")
        return
      }

      setJoiningId(room.id)
      setError(null)

      if (!user?.id) {
        setError("Sign in to join a room.")
        setJoiningId(null)
        return
      }

      const result = await joinTradeRoom(supabase, room.id, user.id)
      setJoiningId(null)

      if (!result.ok) {
        setError(result.error)
        return
      }

      onJoined?.(room)
    },
    [onJoined, user?.id]
  )

  const listLoading = isSearchActive ? searching : loadingPopular

  if (!active) return null

  return (
    <div className={className}>
      {heading ? (
        <h2 className="text-xl font-semibold text-[color:var(--tt-text)] lg:text-2xl">{heading}</h2>
      ) : null}
      {subheading ? (
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[color:var(--tt-text-secondary)] lg:text-base">
          {subheading}
        </p>
      ) : null}

      <label className={`block ${heading || subheading ? "mt-6" : ""}`}>
        <span className="sr-only">Search Trade Rooms</span>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search Trade Rooms..."
          className="tt-trade-rooms-v2-search"
          autoComplete="off"
        />
      </label>

      {listLoading ? (
        <p className="mt-4 text-sm text-[color:var(--tt-text-muted)]">
          {isSearchActive ? "Searching rooms…" : "Loading rooms…"}
        </p>
      ) : displayRooms.length === 0 ? (
        <EmptyState
          title={isSearchActive ? "No matching rooms" : "No rooms available"}
          description={
            isSearchActive
              ? "Try another name or clear search to see popular rooms again."
              : "Check back soon or browse trade rooms from a trader profile."
          }
          className="py-6"
        />
      ) : (
        <ul className={`mt-4 ${listClassName}`}>
          {displayRooms.map((room) => (
            <RoomListItem
              key={room.id}
              room={room}
              joiningId={joiningId}
              onJoin={(next) => void handleJoin(next)}
              onOpenRoom={onOpenRoom}
            />
          ))}
        </ul>
      )}
      {error ? (
        <p className="mt-3 text-sm text-[color:var(--tt-negative)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
