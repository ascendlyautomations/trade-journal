"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import EmptyState from "@/app/components/ui/EmptyState"
import { exploreRoomSecondaryMetaLine } from "@/lib/exploreCommunityTradeRoomsSelection"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { fetchExploreSuggestedTradeRooms } from "@/lib/exploreCommunityTradeRooms"
import {
  exploreDiscoverRoomsShouldRetryWithDiscovery,
  exploreDiscoverRoomsShouldUseDiscoveryFetch,
  exploreDiscoverTradeRoomsPreview,
  EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT,
} from "@/lib/exploreDiscoverRoomsPreview"
import { joinTradeRoom } from "@/lib/joinTradeRoom"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import {
  resolveRoomAvatarUrl,
  roomDisplayInitials,
  type PopularTradeRoom,
} from "@/lib/popularTradeRooms"
import { supabase } from "@/lib/supabaseClient"
import { tradeRoomSharePath } from "@/lib/tradeRoomShareUrl"
import { useUserProfile } from "@/lib/UserProfileProvider"
import {
  EXPLORE_V2_DISCOVERY_CARD_CLASS,
  EXPLORE_V2_PANEL_CLASS,
} from "@/lib/exploreUi"
import ExploreDiscoverSectionHead from "@/app/components/explore/ExploreDiscoverSectionHead"

function roomHref(room: PopularTradeRoom): string {
  const key = room.slug?.trim() || room.id
  return tradeRoomSharePath(key)
}

function RoomAvatar({ room }: { room: PopularTradeRoom }) {
  const [failed, setFailed] = useState(false)
  const src = resolveRoomAvatarUrl(room)
  const initials = roomDisplayInitials(room.name)

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-12 w-12 shrink-0 rounded-xl object-cover"
        onError={() => setFailed(true)}
      />
    )
  }

  return (
    <div
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-hover)] text-sm font-semibold text-[color:var(--tt-text-secondary)]"
      aria-hidden
    >
      {initials}
    </div>
  )
}

type DiscoverRoomCardProps = {
  room: PopularTradeRoom
  joiningId: string | null
  joinDisabled: boolean
  onJoin: (room: PopularTradeRoom) => void
}

function DiscoverRoomCard({
  room,
  joiningId,
  joinDisabled,
  onJoin,
}: DiscoverRoomCardProps) {
  const router = useRouter()
  const href = roomHref(room)

  return (
    <article
      className={`tt-explore-v2-room-card flex h-full cursor-pointer flex-col p-3 ${EXPLORE_V2_DISCOVERY_CARD_CLASS}`}
      onClick={() => router.push(href)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          router.push(href)
        }
      }}
      role="link"
      tabIndex={0}
      aria-label={`View ${room.name}`}
    >
      <div className="flex gap-3">
        <RoomAvatar room={room} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-semibold leading-snug text-[color:var(--tt-text)]">
            {room.name}
          </p>
          <p className="mt-0.5 line-clamp-2 text-xs text-[color:var(--tt-text-muted)]">
            {exploreRoomSecondaryMetaLine(room)}
          </p>
        </div>
      </div>
      {room.description ? (
        <p className="mt-2 line-clamp-2 flex-1 text-xs leading-snug text-[color:var(--tt-text-secondary)]">
          {room.description}
        </p>
      ) : (
        <div className="flex-1" />
      )}
      <button
        type="button"
        disabled={joinDisabled || joiningId === room.id}
        onClick={(event) => {
          event.stopPropagation()
          onJoin(room)
        }}
        className="tt-v2-btn-primary tt-explore-v2-action-btn mt-2.5 w-full px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
      >
        {joiningId === room.id ? "Joining…" : "Join"}
      </button>
    </article>
  )
}

function DiscoverRoomCardCompact({
  room,
  joiningId,
  joinDisabled,
  onJoin,
}: DiscoverRoomCardProps) {
  const href = roomHref(room)

  return (
    <article
      className={`flex w-[200px] shrink-0 flex-col ${EXPLORE_V2_DISCOVERY_CARD_CLASS} tt-explore-v2-discovery-card--compact`}
    >
      <Link href={href} className="min-w-0 flex-1" prefetch={false}>
        <RoomAvatar room={room} />
        <p className="mt-2 line-clamp-2 text-[13px] font-semibold text-[color:var(--tt-text)]">
          {room.name}
          <span className="font-normal text-[color:var(--tt-text-muted)]">
            {" "}
            · {room.memberCount}
          </span>
        </p>
        {room.description ? (
          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[color:var(--tt-text-secondary)]">
            {room.description}
          </p>
        ) : null}
      </Link>
      <button
        type="button"
        disabled={joinDisabled || joiningId === room.id}
        onClick={() => onJoin(room)}
        className="tt-v2-btn-primary tt-explore-v2-action-btn tt-mobile-web-hit-y mt-2 min-h-8 w-full px-2 text-[12px] font-semibold disabled:opacity-60"
      >
        {joiningId === room.id ? "Joining…" : "Join"}
      </button>
    </article>
  )
}

type Props = {
  rooms: PopularTradeRoom[] | null | undefined
  memberRoomIds: Set<string>
  onViewAll: () => void
}

export default function ExploreDiscoverRoomsPreview({
  rooms: seedRooms,
  memberRoomIds,
  onViewAll,
}: Props) {
  const { user } = useUserProfile()
  const [allRooms, setAllRooms] = useState<PopularTradeRoom[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [joiningId, setJoiningId] = useState<string | null>(null)
  const discoveryRetryRef = useRef(false)

  const loadFromDiscovery = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await fetchExploreSuggestedTradeRooms(supabase, {
        limit: EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT * 4,
      })
      if (result.status === "rpc_error") {
        setError("Couldn't load Trade Rooms. Please try again.")
        setAllRooms([])
        return
      }
      setAllRooms(result.rooms)
    } catch (e) {
      console.error("[explore] discover rooms preview:", e)
      setError("Couldn't load Trade Rooms. Please try again.")
      setAllRooms([])
    } finally {
      setLoading(false)
    }
  }, [])

  const loadInitial = useCallback(
    async (preferDiscovery: boolean) => {
      if (
        !preferDiscovery &&
        !exploreDiscoverRoomsShouldUseDiscoveryFetch(seedRooms)
      ) {
        setAllRooms(seedRooms ?? [])
        setLoading(false)
        setError(null)
        return
      }
      await loadFromDiscovery()
    },
    [loadFromDiscovery, seedRooms]
  )

  useEffect(() => {
    discoveryRetryRef.current = false
    void loadInitial(false)
  }, [loadInitial])

  const previewRooms = useMemo(
    () => exploreDiscoverTradeRoomsPreview(allRooms, memberRoomIds),
    [allRooms, memberRoomIds]
  )

  useEffect(() => {
    if (loading) return
    if (
      !exploreDiscoverRoomsShouldRetryWithDiscovery(
        seedRooms,
        previewRooms.length,
        discoveryRetryRef.current
      )
    ) {
      return
    }
    discoveryRetryRef.current = true
    void loadInitial(true)
  }, [loading, loadInitial, previewRooms.length, seedRooms])

  async function handleJoin(room: PopularTradeRoom) {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("room")
      return
    }
    if (!user?.id) return

    setJoiningId(room.id)
    const result = await joinTradeRoom(supabase, room.id, user.id)
    setJoiningId(null)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setAllRooms((prev) => prev.filter((entry) => entry.id !== room.id))
  }

  const joinDisabled = !user?.id

  return (
    <section
      className={EXPLORE_V2_PANEL_CLASS}
      aria-labelledby="explore-discover-rooms-heading"
    >
      <ExploreDiscoverSectionHead
        titleId="explore-discover-rooms-heading"
        title="Trade Rooms"
        subtitle="Public rooms you can join"
        onViewAll={onViewAll}
      />

      {loading ? (
        <>
          <div className="-mx-1 mt-1 flex gap-2.5 overflow-hidden px-1 md:hidden">
            {Array.from({ length: EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT }).map(
              (_, i) => (
                <div
                  key={i}
                  className={`${EXPLORE_V2_DISCOVERY_CARD_CLASS} tt-explore-v2-discovery-card--compact h-44 w-[200px] shrink-0 animate-pulse`}
                />
              )
            )}
          </div>
          <div className="hidden grid-cols-1 gap-2 sm:grid-cols-2 md:grid lg:grid-cols-3">
            {Array.from({ length: EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT }).map(
              (_, i) => (
                <div
                  key={i}
                  className={`${EXPLORE_V2_DISCOVERY_CARD_CLASS} h-44 animate-pulse`}
                />
              )
            )}
          </div>
        </>
      ) : error && previewRooms.length === 0 ? (
        <EmptyState
          title="Couldn't load Trade Rooms"
          description={error}
          className="py-6"
          action={
            <button
              type="button"
              onClick={() => void loadFromDiscovery()}
              className="tt-explore-v2-primary-btn"
            >
              Retry
            </button>
          }
        />
      ) : previewRooms.length === 0 ? (
        <EmptyState
          title="No suggested rooms"
          description="Public Trade Rooms will appear here as the community grows."
          className="py-6"
        />
      ) : (
        <>
          <div className="tt-mobile-web-hscroll -mx-1 mt-1 flex gap-2.5 overflow-x-auto px-1 pb-1 md:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {previewRooms.map((room) => (
              <DiscoverRoomCardCompact
                key={`rail-${room.id}`}
                room={room}
                joiningId={joiningId}
                joinDisabled={joinDisabled}
                onJoin={(next) => void handleJoin(next)}
              />
            ))}
          </div>
          <div className="tt-explore-v2-room-grid hidden md:grid">
            {previewRooms.map((room) => (
              <DiscoverRoomCard
                key={room.id}
                room={room}
                joiningId={joiningId}
                joinDisabled={joinDisabled}
                onJoin={(next) => void handleJoin(next)}
              />
            ))}
          </div>
        </>
      )}
      {error && previewRooms.length > 0 ? (
        <p className="mt-2 text-xs text-red-400" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  )
}

export { EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT } from "@/lib/exploreDiscoverRoomsPreview"