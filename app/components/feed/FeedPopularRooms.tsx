"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import Skeleton from "@/app/components/ui/Skeleton"
import { isNativeIos } from "@/lib/nativePlatform"
import {
  fetchPopularTradeRooms,
  resolveRoomAvatarUrl,
  roomDisplayInitials,
  type PopularTradeRoom,
} from "@/lib/popularTradeRooms"
import { scheduleDeferredWork } from "@/lib/scheduleDeferredWork"
import { tradeRoomSharePath } from "@/lib/tradeRoomShareUrl"
import { supabase } from "@/lib/supabaseClient"

const FEED_POPULAR_ROOMS_LIMIT = 4

function roomHref(room: PopularTradeRoom): string {
  const key = room.slug?.trim() || room.id
  return tradeRoomSharePath(key)
}

function RoomAvatar({ room }: { room: PopularTradeRoom }) {
  const [imageFailed, setImageFailed] = useState(false)
  const avatarSrc = resolveRoomAvatarUrl(room)

  if (avatarSrc && !imageFailed) {
    return (
      <img
        src={avatarSrc}
        alt=""
        loading="lazy"
        decoding="async"
        className="tt-feed-v2-rail-avatar h-9 w-9 shrink-0 rounded-full object-cover"
        onError={() => setImageFailed(true)}
      />
    )
  }

  return (
    <div
        className="tt-feed-v2-rail-avatar flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--tt-surface-hover)] text-[10px] font-semibold text-[color:var(--tt-text-muted)]"
      aria-hidden
    >
      {roomDisplayInitials(room.name)}
    </div>
  )
}

type FeedPopularRoomsProps = {
  discoveryActive?: boolean
}

export default function FeedPopularRooms({
  discoveryActive = false,
}: FeedPopularRoomsProps) {
  const [rooms, setRooms] = useState<PopularTradeRoom[] | null>(null)

  useEffect(() => {
    if (!discoveryActive) return
    let cancelled = false
    let started = false

    const load = () => {
      if (cancelled || started || isNativeIos() || !discoveryActive) return
      started = true
      scheduleDeferredWork(() => {
        if (cancelled) return
        void fetchPopularTradeRooms(supabase, FEED_POPULAR_ROOMS_LIMIT).then(
          (result) => {
            if (cancelled) return
            setRooms(result.slice(0, FEED_POPULAR_ROOMS_LIMIT))
          }
        )
      })
    }

    load()
    return () => {
      cancelled = true
    }
  }, [discoveryActive])

  if (rooms && rooms.length === 0) return null

  return (
    <section
      aria-label="Popular Trade Rooms"
      className="tt-feed-v2-rail-panel"
    >
      <div className="tt-feed-v2-rail-panel-header flex items-center justify-between gap-3">
        <h2 className="tt-feed-v2-rail-title">Popular Trade Rooms</h2>
        <Link
          href="/community"
          prefetch={false}
          className="tt-feed-v2-rail-link shrink-0"
        >
          See All
        </Link>
      </div>

      {rooms == null ? (
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: FEED_POPULAR_ROOMS_LIMIT }, (_, index) => (
            <div key={index} className="flex items-center gap-2.5">
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-2.5 w-16" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <ul className="tt-feed-v2-rail-list space-y-0">
          {rooms.map((room) => (
            <li key={room.id}>
              <Link
                href={roomHref(room)}
                prefetch={false}
                className="tt-feed-v2-rail-row min-w-0"
              >
                <RoomAvatar room={room} />
                <span className="min-w-0 flex-1">
                  <span className="tt-feed-v2-rail-primary block truncate">
                    {room.name}
                  </span>
                  <span className="tt-feed-v2-rail-secondary block truncate">
                    {room.memberCount.toLocaleString()} member
                    {room.memberCount === 1 ? "" : "s"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
