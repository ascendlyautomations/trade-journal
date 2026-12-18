"use client"

import Link from "next/link"
import { useMemo } from "react"
import EmptyState from "@/app/components/ui/EmptyState"
import { countNoun } from "@/lib/countNoun"
import {
  resolveRoomAvatarUrl,
  roomDisplayInitials,
  type PopularTradeRoom,
} from "@/lib/popularTradeRooms"
import { tradeRoomSharePath } from "@/lib/tradeRoomShareUrl"
import {
  EXPLORE_V2_DISCOVERY_CARD_CLASS,
  EXPLORE_V2_PANEL_CLASS,
} from "@/lib/exploreUi"
import ExploreDiscoverSectionHead from "@/app/components/explore/ExploreDiscoverSectionHead"

export const EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT = 4

function RoomAvatar({ room }: { room: PopularTradeRoom }) {
  const url = resolveRoomAvatarUrl(room)
  const initials = roomDisplayInitials(room.name)
  return url ? (
    <img
      src={url}
      alt=""
      className="h-10 w-10 shrink-0 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] object-cover"
    />
  ) : (
    <div
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-hover)] text-xs font-semibold text-[color:var(--tt-text-secondary)]"
      aria-hidden
    >
      {initials}
    </div>
  )
}

type Props = {
  rooms: PopularTradeRoom[] | null | undefined
  memberRoomIds: Set<string>
  onViewAll: () => void
}

export default function ExploreDiscoverRoomsPreview({
  rooms,
  memberRoomIds,
  onViewAll,
}: Props) {
  const eligible = useMemo(() => {
    const list = rooms ?? []
    return list
      .filter((room) => !memberRoomIds.has(room.id))
      .slice(0, EXPLORE_DISCOVER_ROOMS_PREVIEW_LIMIT)
  }, [memberRoomIds, rooms])

  if (eligible.length === 0) {
    return (
      <section className={EXPLORE_V2_PANEL_CLASS} aria-labelledby="explore-discover-rooms-heading">
        <ExploreDiscoverSectionHead
          titleId="explore-discover-rooms-heading"
          title="Trade Rooms"
          subtitle="Public rooms to join"
          onViewAll={onViewAll}
        />
        <EmptyState
          title="No rooms to suggest"
          description="Browse Trade Rooms for communities you can join."
          className="py-6"
        />
      </section>
    )
  }

  return (
    <section className={EXPLORE_V2_PANEL_CLASS} aria-labelledby="explore-discover-rooms-heading">
      <ExploreDiscoverSectionHead
        titleId="explore-discover-rooms-heading"
        title="Trade Rooms"
        subtitle="Public rooms you can join"
        onViewAll={onViewAll}
      />
      <div className="tt-explore-v2-room-grid">
        {eligible.map((room) => (
          <Link
            key={room.id}
            href={tradeRoomSharePath(room.id)}
            prefetch={false}
            className={`flex items-center gap-3 p-3 ${EXPLORE_V2_DISCOVERY_CARD_CLASS}`}
          >
            <RoomAvatar room={room} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[color:var(--tt-text)]">
                {room.name}
              </p>
              <p className="truncate text-xs text-[color:var(--tt-text-muted)]">
                {countNoun(room.memberCount, "member")}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}