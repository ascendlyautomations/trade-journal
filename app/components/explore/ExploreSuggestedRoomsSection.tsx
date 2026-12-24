"use client"

import Link from "next/link"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { useCallback, useEffect, useMemo, useState } from "react"
import EmptyState from "@/app/components/ui/EmptyState"
import { supabase } from "@/lib/supabaseClient"
import { joinTradeRoom } from "@/lib/joinTradeRoom"
import {
  EXPLORE_COMMUNITY_ROOMS_PAGE_SIZE,
  fetchExploreSuggestedTradeRooms,
} from "@/lib/exploreCommunityTradeRooms"
import {
  resolveRoomAvatarUrl,
  roomDisplayInitials,
  type PopularTradeRoom,
} from "@/lib/popularTradeRooms"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { countNoun } from "@/lib/countNoun"
import { exploreRoomSecondaryMetaLine } from "@/lib/exploreCommunityTradeRoomsSelection"
import { tradeRoomSharePath } from "@/lib/tradeRoomShareUrl"
import {
  EXPLORE_V2_DISCOVERY_CARD_CLASS,
  EXPLORE_V2_PANEL_CLASS,
  EXPLORE_V2_SECTION_SUB_CLASS,
  EXPLORE_V2_SECTION_TITLE_CLASS,
} from "@/lib/exploreUi"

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

type Props = {
  memberRoomIds: ReadonlySet<string>
  /** When explore bootstrap already hydrated rooms, skip discovery RPC fan-out. */
  seedRooms?: PopularTradeRoom[] | null
}

export default function ExploreSuggestedRoomsSection({
  memberRoomIds,
  seedRooms,
}: Props) {
  const { user } = useUserProfile()
  const [allRooms, setAllRooms] = useState<PopularTradeRoom[]>([])
  const [visibleCount, setVisibleCount] = useState(
    EXPLORE_COMMUNITY_ROOMS_PAGE_SIZE
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [joiningId, setJoiningId] = useState<string | null>(null)

  const loadInitial = useCallback(async () => {
    if (seedRooms && seedRooms.length > 0) {
      setAllRooms(seedRooms)
      setVisibleCount(EXPLORE_COMMUNITY_ROOMS_PAGE_SIZE)
      setLoading(false)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await fetchExploreSuggestedTradeRooms(supabase)
      if (result.status === "rpc_error") {
        setError("Couldn't load Trade Rooms. Please try again.")
        setAllRooms([])
        setVisibleCount(EXPLORE_COMMUNITY_ROOMS_PAGE_SIZE)
        return
      }
      setAllRooms(result.rooms)
      setVisibleCount(EXPLORE_COMMUNITY_ROOMS_PAGE_SIZE)
    } catch (e) {
      console.error("[explore] suggested rooms:", e)
      setError("Couldn't load Trade Rooms. Please try again.")
      setAllRooms([])
      setVisibleCount(EXPLORE_COMMUNITY_ROOMS_PAGE_SIZE)
    } finally {
      setLoading(false)
    }
  }, [seedRooms])

  useEffect(() => {
    void loadInitial()
  }, [loadInitial])

  const eligibleRooms = useMemo(
    () => allRooms.filter((room) => !memberRoomIds.has(room.id)),
    [allRooms, memberRoomIds]
  )

  const visibleRooms = useMemo(
    () => eligibleRooms.slice(0, visibleCount),
    [eligibleRooms, visibleCount]
  )

  const showLoadMore = visibleCount < eligibleRooms.length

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

  return (
    <section
      className={EXPLORE_V2_PANEL_CLASS}
      aria-labelledby="explore-suggested-rooms-heading"
    >
      <div className="tt-explore-v2-section-head mb-3">
        <h2 id="explore-suggested-rooms-heading" className={EXPLORE_V2_SECTION_TITLE_CLASS}>
          Trade Rooms
        </h2>
        <p className={EXPLORE_V2_SECTION_SUB_CLASS}>
          Public rooms you can join · member-only rooms stay hidden
        </p>
      </div>

      {loading ? (
        <>
          <div className="-mx-1 mt-1 flex gap-2.5 overflow-hidden px-1 md:hidden">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className={`${EXPLORE_V2_DISCOVERY_CARD_CLASS} tt-explore-v2-discovery-card--compact h-40 w-[160px] shrink-0 animate-pulse`}
              />
            ))}
          </div>
          <div className="hidden grid-cols-1 gap-2 sm:grid-cols-2 md:grid lg:grid-cols-3">
            {Array.from({ length: EXPLORE_COMMUNITY_ROOMS_PAGE_SIZE }).map((_, i) => (
              <div
                key={i}
                className={`${EXPLORE_V2_DISCOVERY_CARD_CLASS} h-36 animate-pulse`}
              />
            ))}
          </div>
        </>
      ) : error && visibleRooms.length === 0 ? (
        <EmptyState
          title="Couldn't load Trade Rooms"
          description={error}
          className="py-6"
          action={
            <button
              type="button"
              onClick={() => void loadInitial()}
              className="tt-explore-v2-primary-btn"
            >
              Retry
            </button>
          }
        />
      ) : visibleRooms.length === 0 ? (
        <EmptyState
          title="No suggested rooms"
          description="Public Trade Rooms will appear here as the community grows."
          className="py-6"
        />
      ) : (
        <>
          <div className="tt-mobile-web-hscroll -mx-1 mt-1 flex gap-2.5 overflow-x-auto px-1 pb-1 md:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {visibleRooms.map((room) => (
              <article
                key={`rail-${room.id}`}
                className={`flex w-[160px] shrink-0 flex-col ${EXPLORE_V2_DISCOVERY_CARD_CLASS} tt-explore-v2-discovery-card--compact`}
              >
                <Link href={roomHref(room)} className="min-w-0">
                  <RoomAvatar room={room} />
                  <p className="mt-2 line-clamp-2 text-[13px] font-semibold text-[color:var(--tt-text)]">
                    {room.name}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-[color:var(--tt-text-muted)]">
                    {countNoun(room.memberCount, "member")}
                  </p>
                </Link>
                <button
                  type="button"
                  disabled={!user?.id || joiningId === room.id}
                  onClick={() => void handleJoin(room)}
                  className="tt-v2-btn-primary tt-explore-v2-action-btn tt-mobile-web-hit-y mt-2 min-h-8 w-full px-2 text-[12px] font-semibold disabled:opacity-60"
                >
                  {joiningId === room.id ? "Joining…" : "Join"}
                </button>
              </article>
            ))}
          </div>
          <div className="tt-explore-v2-room-grid hidden md:grid">
            {visibleRooms.map((room) => (
              <article
                key={room.id}
                className={`tt-explore-v2-room-card flex h-full flex-col p-3 ${EXPLORE_V2_DISCOVERY_CARD_CLASS}`}
              >
                <div className="flex gap-3">
                  <RoomAvatar room={room} />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={roomHref(room)}
                      className="line-clamp-2 text-sm font-semibold leading-snug text-[color:var(--tt-text)] hover:text-[color:var(--tt-accent)]"
                    >
                      {room.name}
                    </Link>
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
                <div className="mt-2.5 flex gap-2">
                  <Link
                    href={roomHref(room)}
                    className="tt-v2-btn-secondary tt-explore-v2-action-btn flex-1 px-3 py-2 text-center text-sm font-medium"
                  >
                    Open
                  </Link>
                  <button
                    type="button"
                    disabled={!user?.id || joiningId === room.id}
                    onClick={() => void handleJoin(room)}
                    className="tt-v2-btn-primary tt-explore-v2-action-btn flex-1 px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {joiningId === room.id ? "Joining…" : "Join"}
                  </button>
                </div>
              </article>
            ))}
          </div>
          {showLoadMore ? (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() =>
                  setVisibleCount(
                    (count) =>
                      count + EXPLORE_COMMUNITY_ROOMS_PAGE_SIZE
                  )
                }
                className="tt-explore-v2-primary-btn"
              >
                Load More
              </button>
            </div>
          ) : null}
        </>
      )}
      {error && visibleRooms.length > 0 ? (
        <p className="mt-2 text-xs text-red-400" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  )
}
