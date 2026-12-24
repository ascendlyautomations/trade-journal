"use client"

import NativeIosPullToRefresh from "@/app/components/NativeIosPullToRefresh"
import CreateFirstTradeRoomCard from "@/app/components/CreateFirstTradeRoomCard"
import ExploreMoreTradeRoomsCard from "@/app/components/ExploreMoreTradeRoomsCard"
import StorageImage from "@/app/components/ui/StorageImage"
import { resolveStoredRoomImageUrl } from "@/lib/storageOptimizedMedia"
import { MOBILE_WEB_NEUTRAL_PAGE_BG } from "@/lib/mobileWebPageSurface"
import { viewerOwnsTradeRoom } from "@/lib/tradeRoomViewerOwnership"

export type MobileWebTradeRoomsHomeRoom = {
  id: string
  name?: string | null
  slug?: string | null
  image_url?: string | null
  avatar_url?: string | null
  is_private?: boolean | null
  owner_user_id?: string | null
  viewer_is_owner?: boolean | null
}

type MobileWebTradeRoomsHomeProps = {
  rooms: MobileWebTradeRoomsHomeRoom[]
  loading: boolean
  loadError: string | null
  searchQuery: string
  onSearchChange: (value: string) => void
  userId: string | null
  showCreateFirstRoomCard: boolean
  needsJoin: boolean
  onSelectRoom: (room: MobileWebTradeRoomsHomeRoom) => void
  onRetryLoad: () => void
  onNavigateCreate: () => void
  onNavigateExplore: () => void
  createSidebarSelected?: boolean
  exploreSidebarSelected?: boolean
  onRefresh: () => Promise<void>
}

function roomAvatarSrc(room: MobileWebTradeRoomsHomeRoom): string {
  const resolved = [room.image_url, room.avatar_url]
    .map((v) =>
      v != null && String(v).trim() !== ""
        ? resolveStoredRoomImageUrl(String(v).trim())
        : null
    )
    .find((value): value is string => Boolean(value))
  return resolved || "/default-avatar.png"
}

export default function MobileWebTradeRoomsHome({
  rooms,
  loading,
  loadError,
  searchQuery,
  onSearchChange,
  userId,
  showCreateFirstRoomCard,
  needsJoin,
  onSelectRoom,
  onRetryLoad,
  onNavigateCreate,
  onNavigateExplore,
  createSidebarSelected = false,
  exploreSidebarSelected = false,
  onRefresh,
}: MobileWebTradeRoomsHomeProps) {
  return (
    <div
      className={`flex min-h-0 flex-1 flex-col ${MOBILE_WEB_NEUTRAL_PAGE_BG}`}
      data-tt-mobile-trade-rooms-home
    >
      <div className="shrink-0 border-b border-[color:var(--tt-border)] px-3 pb-2 pt-1">
        <h1 className="sr-only">Trade Rooms</h1>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search rooms"
          aria-label="Search rooms"
          className="h-11 w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 text-sm text-[color:var(--tt-text)] placeholder:text-[color:var(--tt-text-muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--tt-ring)]"
        />
      </div>

      <NativeIosPullToRefresh
        className="min-h-0 flex-1 overflow-y-auto px-2 py-2"
        onRefresh={onRefresh}
      >
        {loading ? (
          <div className="space-y-2 px-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex min-h-[72px] items-center gap-3 rounded-[14px] bg-[color:var(--tt-surface-nested)] px-3 py-3"
              >
                <div className="h-[52px] w-[52px] shrink-0 animate-pulse rounded-full bg-[color:var(--tt-surface-hover)]" />
                <div className="h-4 max-w-[160px] flex-1 animate-pulse rounded bg-[color:var(--tt-surface-hover)]" />
              </div>
            ))}
          </div>
        ) : loadError && rooms.length === 0 ? (
          <div className="space-y-2 px-2 py-4">
            <p className="text-sm text-[color:var(--tt-danger)]">{loadError}</p>
            <button
              type="button"
              className="text-sm font-medium text-[color:var(--tt-accent)]"
              onClick={onRetryLoad}
            >
              Retry
            </button>
          </div>
        ) : rooms.length === 0 && !showCreateFirstRoomCard ? (
          <p className="px-2 py-6 text-center text-sm text-[color:var(--tt-text-muted,#57606a)]">
            No rooms found.
          </p>
        ) : (
          <div className="space-y-1">
            {loadError && rooms.length > 0 ? (
              <div className="mb-2 rounded-lg border border-[color:color-mix(in_srgb,var(--tt-warning)_35%,var(--tt-border))] bg-[color:color-mix(in_srgb,var(--tt-warning)_10%,var(--tt-surface))] px-2 py-1.5 text-xs text-[color:var(--tt-text)]">
                {loadError}
              </div>
            ) : null}
            {showCreateFirstRoomCard ? (
              <CreateFirstTradeRoomCard
                className="mb-2"
                onClick={onNavigateCreate}
                selected={createSidebarSelected}
              />
            ) : null}
            {rooms.map((room) => {
              const isOwnRoom = viewerOwnsTradeRoom(room, userId)
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => onSelectRoom(room)}
                  className="mb-1 flex min-h-[72px] w-full items-center gap-3 rounded-[14px] bg-[color:var(--tt-surface-nested)] px-3 py-3 text-left transition active:bg-[color:var(--tt-surface-hover)]"
                >
                  <StorageImage
                    src={roomAvatarSrc(room)}
                    preset="room-list-thumb"
                    fallbackToOriginal={false}
                    alt=""
                    intrinsicWidth={52}
                    intrinsicHeight={52}
                    className="h-[52px] w-[52px] shrink-0 rounded-full object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-semibold text-[color:var(--tt-text,#f0f3f6)]">
                      {room.name}
                    </p>
                    <p className="mt-0.5 truncate text-[13px] text-[color:var(--tt-text-muted,#57606a)]">
                      {room.is_private ? "Private" : "Public"}
                      {isOwnRoom ? " · Owner" : ""}
                    </p>
                  </div>
                </button>
              )
            })}
            {!loading && !needsJoin ? (
              <ExploreMoreTradeRoomsCard
                onClick={onNavigateExplore}
                selected={exploreSidebarSelected}
                className="mb-1"
              />
            ) : null}
          </div>
        )}
      </NativeIosPullToRefresh>
    </div>
  )
}
