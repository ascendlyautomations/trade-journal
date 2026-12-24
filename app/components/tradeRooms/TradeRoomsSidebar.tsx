"use client"

import CreateFirstTradeRoomCard from "@/app/components/CreateFirstTradeRoomCard"
import ExploreMoreTradeRoomsCard from "@/app/components/ExploreMoreTradeRoomsCard"
import MobileWebTradeRoomsHome from "@/app/components/mobile/tradeRooms/MobileWebTradeRoomsHome"
import ShareRoomMenu from "@/app/components/ShareRoomMenu"
import StorageImage from "@/app/components/ui/StorageImage"
import { TRADE_ROOMS_V2_MOBILE_HEADER_ICON_CLASS } from "@/app/components/tradeRooms/tradeRoomsV2Chrome"
import { resolveStoredRoomImageUrl } from "@/lib/storageOptimizedMedia"
import type { TradeRoomRow } from "@/lib/tradeRoomClient"
import { viewerOwnsTradeRoom } from "@/lib/tradeRoomViewerOwnership"
import { cn } from "@/app/components/ui/cn"
import { Star } from "lucide-react"

export type TradeRoomsSidebarRoom = TradeRoomRow & {
  avatar_url?: string | null
  viewer_is_owner?: boolean | null
}

type Props = {
  className?: string
  mobileWebRoomsHome: boolean
  nativeIos: boolean
  roomParam: string | null | undefined
  showCreateDiscoverView: boolean
  mobileWebInRoomConversation: boolean
  phoneWebRoomList: TradeRoomsSidebarRoom[]
  loadingRooms: boolean
  memberRoomsLoadError: string | null
  mobileRoomQuery: string
  onMobileRoomQueryChange: (value: string) => void
  userId: string | null
  showCreateFirstRoomCard: boolean
  needsJoin: boolean
  onSelectRoomMobile: (room: TradeRoomsSidebarRoom) => void
  onRetryLoadRooms: () => void
  onNavigateCreate: () => void
  onNavigateExplore: () => void
  createSidebarSelected: boolean
  exploreSidebarSelected: boolean
  onRefreshRooms: () => Promise<void>
  rooms: TradeRoomsSidebarRoom[]
  selectedRoomId: string | null
  unreadByRoomId: Record<string, boolean>
  showCreateFirstRoomCardInList: boolean
  creatingRoom: boolean
  onSelectRoom: (room: TradeRoomsSidebarRoom) => void
  mobileRoomsOpen: boolean
  onToggleMobileRoomsOpen: () => void
  selectedRoom: TradeRoomsSidebarRoom | null
  inviteTargetRoom: TradeRoomsSidebarRoom | null
  roomBellEnabled: boolean
  onOpenNotifications: () => void
  isOwner: boolean
  onOpenManageRoom: () => void
  inviteLink: string | null
  user: { id: string; username?: string | null } | null
  onCopyLink: () => void
  onLeaveRoom: () => void
  favoriteRoomIds?: ReadonlySet<string>
}

function sidebarAvatarSrc(room: TradeRoomsSidebarRoom): string {
  const resolved =
    [room.image_url, room.avatar_url]
      .map((v) =>
        v != null && String(v).trim() !== ""
          ? resolveStoredRoomImageUrl(String(v).trim())
          : null
      )
      .find((value): value is string => Boolean(value)) || "/default-avatar.png"
  return resolved
}

export default function TradeRoomsSidebar({
  className,
  mobileWebRoomsHome,
  nativeIos,
  roomParam,
  showCreateDiscoverView,
  mobileWebInRoomConversation,
  phoneWebRoomList,
  loadingRooms,
  memberRoomsLoadError,
  mobileRoomQuery,
  onMobileRoomQueryChange,
  userId,
  showCreateFirstRoomCard,
  needsJoin,
  onSelectRoomMobile,
  onRetryLoadRooms,
  onNavigateCreate,
  onNavigateExplore,
  createSidebarSelected,
  exploreSidebarSelected,
  onRefreshRooms,
  rooms,
  selectedRoomId,
  unreadByRoomId,
  showCreateFirstRoomCardInList,
  creatingRoom,
  onSelectRoom,
  mobileRoomsOpen,
  onToggleMobileRoomsOpen,
  selectedRoom,
  inviteTargetRoom,
  roomBellEnabled,
  onOpenNotifications,
  isOwner,
  onOpenManageRoom,
  inviteLink,
  user,
  onCopyLink,
  onLeaveRoom,
  favoriteRoomIds = new Set<string>(),
}: Props) {
  const asideClass = cn(
    "tt-trade-rooms-v2-rooms-column shrink-0 border-b border-[color:var(--tt-border)] lg:border-b-0",
    mobileWebInRoomConversation
      ? "max-lg:hidden"
      : mobileWebRoomsHome
        ? "max-lg:flex max-lg:min-h-0 max-lg:w-full max-lg:flex-1 max-lg:flex-col max-lg:border-b-0"
        : !nativeIos && (roomParam?.trim() || showCreateDiscoverView)
          ? "max-lg:hidden"
          : !nativeIos
            ? "max-lg:flex max-lg:min-h-0 max-lg:flex-1 max-lg:flex-col max-lg:border-b-0"
            : "",
    className
  )

  return (
    <aside data-tt-trade-rooms-aside className={asideClass} aria-label="Trade Rooms">
      {mobileWebRoomsHome ? (
        <MobileWebTradeRoomsHome
          rooms={phoneWebRoomList}
          loading={loadingRooms}
          loadError={memberRoomsLoadError}
          searchQuery={mobileRoomQuery}
          onSearchChange={onMobileRoomQueryChange}
          userId={userId}
          showCreateFirstRoomCard={showCreateFirstRoomCard}
          needsJoin={needsJoin}
          onSelectRoom={onSelectRoomMobile}
          onRetryLoad={() => onRetryLoadRooms()}
          onNavigateCreate={onNavigateCreate}
          onNavigateExplore={onNavigateExplore}
          createSidebarSelected={createSidebarSelected}
          exploreSidebarSelected={exploreSidebarSelected}
          onRefresh={onRefreshRooms}
        />
      ) : null}

      {!mobileWebRoomsHome ? (
        <>
          <div
            data-tt-trade-rooms-controls
            data-tt-tour-target="feedTradeRooms"
            className="tt-trade-rooms-v2-column-header"
          >
            <h1 className="sr-only">Trade Rooms</h1>
            <p className="tt-trade-rooms-v2-column-title hidden lg:block">
              {rooms.length > 0 ? "My Trade Rooms" : "Trade Rooms"}
            </p>
            <div
              className={cn(
                "flex items-center gap-1 lg:hidden",
                mobileWebInRoomConversation ||
                  (!nativeIos && !roomParam?.trim())
                  ? "hidden"
                  : ""
              )}
            >
              <button
                type="button"
                className="flex min-h-[40px] min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left transition hover:bg-[color:var(--tt-surface-hover)]"
                onClick={onToggleMobileRoomsOpen}
                aria-expanded={mobileRoomsOpen}
                aria-controls="trade-rooms-list"
              >
                <svg
                  className={cn(
                    "h-4 w-4 shrink-0 text-[color:var(--tt-text-secondary)] transition-transform duration-200",
                    mobileRoomsOpen && "rotate-180"
                  )}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
                <span className="truncate text-sm font-semibold text-[color:var(--tt-text)]">
                  {showCreateDiscoverView
                    ? createSidebarSelected
                      ? "Create Trade Room"
                      : "Explore Trade Rooms"
                    : selectedRoom?.name ||
                      inviteTargetRoom?.name ||
                      "Select room"}
                </span>
              </button>
              {selectedRoomId && !needsJoin ? (
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  aria-label="Notification settings"
                  title={
                    roomBellEnabled
                      ? "Notifications enabled"
                      : "Notifications muted"
                  }
                  className={cn(TRADE_ROOMS_V2_MOBILE_HEADER_ICON_CLASS, "shrink-0")}
                >
                  <span aria-hidden>{roomBellEnabled ? "🔔" : "🔕"}</span>
                </button>
              ) : null}
              {isOwner && selectedRoomId && !needsJoin ? (
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    aria-label="Room settings"
                    onClick={onOpenManageRoom}
                    className={TRADE_ROOMS_V2_MOBILE_HEADER_ICON_CLASS}
                  >
                    <span aria-hidden>⚙️</span>
                  </button>
                  <ShareRoomMenu
                    room={selectedRoom!}
                    inviteLink={inviteLink ?? ""}
                    user={user}
                    onCopyLink={onCopyLink}
                    triggerClassName={TRADE_ROOMS_V2_MOBILE_HEADER_ICON_CLASS}
                    iconClassName="h-4 w-4"
                  />
                </div>
              ) : null}
              {!isOwner && selectedRoomId && !needsJoin ? (
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="shrink-0 rounded-md px-2 py-1.5 text-xs text-[color:var(--tt-danger,#f87171)] hover:bg-[color-mix(in_srgb,var(--tt-danger,#ef4444)_12%,transparent)]"
                >
                  Leave
                </button>
              ) : null}
            </div>
          </div>

          <div
            id="trade-rooms-list"
            className={cn(
              "grid min-h-0 grid-rows-[1fr] overflow-hidden lg:min-h-0 lg:flex-1",
              "max-lg:transition-[grid-template-rows] max-lg:duration-200 max-lg:ease-out",
              mobileRoomsOpen ? "max-lg:grid-rows-[1fr]" : "max-lg:grid-rows-[0fr]",
              !nativeIos ? "max-lg:min-h-0 max-lg:flex-1" : ""
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div
                className={cn(
                  "tt-trade-rooms-v2-scroll max-h-[min(50svh,280px)] p-2 lg:max-h-none",
                  !nativeIos ? "max-lg:max-h-none max-lg:h-full" : ""
                )}
              >
                {!nativeIos ? (
                  <div className="mb-2 px-1 lg:hidden">
                    <input
                      type="search"
                      value={mobileRoomQuery}
                      onChange={(event) =>
                        onMobileRoomQueryChange(event.target.value)
                      }
                      placeholder="Search rooms"
                      aria-label="Search rooms"
                      className="tt-trade-rooms-v2-search"
                    />
                  </div>
                ) : null}
                <RoomsListBody
                  loadingRooms={loadingRooms}
                  memberRoomsLoadError={memberRoomsLoadError}
                  rooms={rooms}
                  phoneWebRoomList={phoneWebRoomList}
                  mobileRoomQuery={mobileRoomQuery}
                  showCreateFirstRoomCard={showCreateFirstRoomCardInList}
                  showCreateDiscoverView={showCreateDiscoverView}
                  creatingRoom={creatingRoom}
                  onNavigateCreate={onNavigateCreate}
                  onNavigateExplore={onNavigateExplore}
                  createSidebarSelected={createSidebarSelected}
                  exploreSidebarSelected={exploreSidebarSelected}
                  onRetryLoadRooms={onRetryLoadRooms}
                  userId={userId}
                  needsJoin={needsJoin}
                  selectedRoomId={selectedRoomId}
                  unreadByRoomId={unreadByRoomId}
                  onSelectRoom={onSelectRoom}
                  favoriteRoomIds={favoriteRoomIds}
                />
              </div>
            </div>
          </div>
        </>
      ) : null}
    </aside>
  )
}

function RoomsListBody({
  loadingRooms,
  memberRoomsLoadError,
  rooms,
  phoneWebRoomList,
  mobileRoomQuery,
  showCreateFirstRoomCard,
  showCreateDiscoverView,
  creatingRoom,
  onNavigateCreate,
  onNavigateExplore,
  createSidebarSelected,
  exploreSidebarSelected,
  onRetryLoadRooms,
  userId,
  needsJoin,
  selectedRoomId,
  unreadByRoomId,
  onSelectRoom,
  favoriteRoomIds,
}: {
  loadingRooms: boolean
  memberRoomsLoadError: string | null
  rooms: TradeRoomsSidebarRoom[]
  phoneWebRoomList: TradeRoomsSidebarRoom[]
  mobileRoomQuery: string
  showCreateFirstRoomCard: boolean
  showCreateDiscoverView: boolean
  creatingRoom: boolean
  onNavigateCreate: () => void
  onNavigateExplore: () => void
  createSidebarSelected: boolean
  exploreSidebarSelected: boolean
  onRetryLoadRooms: () => void
  userId: string | null
  needsJoin: boolean
  selectedRoomId: string | null
  unreadByRoomId: Record<string, boolean>
  onSelectRoom: (room: TradeRoomsSidebarRoom) => void
  favoriteRoomIds: ReadonlySet<string>
}) {
  if (loadingRooms) {
    return (
      <div className="space-y-1 px-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 rounded-lg px-3 py-2">
            <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-[color:var(--tt-surface-nested)]" />
            <div className="h-4 max-w-[140px] flex-1 animate-pulse rounded bg-[color:var(--tt-surface-nested)]" />
          </div>
        ))}
      </div>
    )
  }

  if (memberRoomsLoadError && rooms.length === 0) {
    return (
      <div className="space-y-2 px-2 py-3">
        <p className="text-sm text-[color:var(--tt-danger,#f87171)]">
          {memberRoomsLoadError}
        </p>
        <button
          type="button"
          className="text-sm font-medium text-[color:var(--tt-accent)]"
          onClick={onRetryLoadRooms}
        >
          Retry loading rooms
        </button>
      </div>
    )
  }

  if (rooms.length === 0 && !showCreateFirstRoomCard) {
    return (
      <p className="px-2 py-3 text-sm text-[color:var(--tt-text-secondary)]">
        No rooms found.
      </p>
    )
  }

  return (
    <>
      {memberRoomsLoadError && rooms.length > 0 ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-[color:var(--tt-warning-border,theme(colors.amber.500/30))] bg-[color-mix(in_srgb,theme(colors.amber.500)_10%,var(--tt-surface))] px-2 py-1.5 text-xs text-[color:var(--tt-text)]">
          <span className="min-w-0 truncate">{memberRoomsLoadError}</span>
          <button
            type="button"
            className="shrink-0 font-medium text-[color:var(--tt-accent)]"
            onClick={onRetryLoadRooms}
          >
            Retry
          </button>
        </div>
      ) : null}
      {showCreateFirstRoomCard ? (
        <CreateFirstTradeRoomCard
          onClick={onNavigateCreate}
          disabled={creatingRoom}
          selected={createSidebarSelected}
        />
      ) : null}
      {phoneWebRoomList.length === 0 &&
      rooms.length > 0 &&
      mobileRoomQuery.trim() ? (
        <p className="px-2 py-2 text-sm text-[color:var(--tt-text-secondary)]">
          No rooms match your search.
        </p>
      ) : null}
      {phoneWebRoomList.map((room) => {
        const selected =
          room.id === selectedRoomId && !showCreateDiscoverView
        const isOwnRoom = viewerOwnsTradeRoom(room, userId)
        const isFavorited = favoriteRoomIds.has(room.id)
        return (
          <button
            key={room.id}
            type="button"
            onClick={() => onSelectRoom(room)}
            className={cn(
              "tt-trade-rooms-v2-room-row mb-1 max-lg:mb-2 max-lg:min-h-[72px] max-lg:rounded-[14px] max-lg:px-3 max-lg:py-3",
              selected && "tt-trade-rooms-v2-room-row--selected",
              isOwnRoom && "tt-trade-rooms-v2-room-row--owned"
            )}
          >
            <StorageImage
              src={sidebarAvatarSrc(room)}
              preset="room-list-thumb"
              fallbackToOriginal={false}
              alt=""
              intrinsicWidth={32}
              intrinsicHeight={32}
              className="h-8 w-8 shrink-0 rounded-full object-cover max-lg:h-[52px] max-lg:w-[52px]"
            />
            <div className="flex min-w-0 flex-1 items-center max-lg:hidden">
              <span className="tt-trade-rooms-v2-room-row-name">
                {room.name || "Room"}
              </span>
              {isFavorited ? (
                <Star
                  className="tt-trade-rooms-v2-room-row-favorite ml-1.5 h-3.5 w-3.5 fill-current"
                  aria-label="Favorited"
                />
              ) : null}
              {unreadByRoomId[room.id] ? (
                <span
                  className="tt-trade-rooms-v2-unread-dot ml-2"
                  aria-label="Unread messages"
                />
              ) : null}
            </div>
            <div className="hidden min-w-0 flex-1 flex-col lg:hidden max-lg:flex">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-[color:var(--tt-text)]">
                  {room.name || "Room"}
                </span>
                {unreadByRoomId[room.id] ? (
                  <span className="rounded-full bg-[color:var(--tt-accent)] px-1.5 py-0.5 text-[10px] font-semibold text-[color:var(--tt-on-accent)]">
                    New
                  </span>
                ) : null}
              </div>
              <span className="mt-0.5 truncate text-[13px] text-[color:var(--tt-text-secondary)]">
                {room.is_private ? "Private" : "Public"}
                {isOwnRoom ? " · Owner" : ""}
              </span>
            </div>
          </button>
        )
      })}
      {!loadingRooms && !needsJoin ? (
        <ExploreMoreTradeRoomsCard
          onClick={onNavigateExplore}
          selected={exploreSidebarSelected}
          className="mb-1"
        />
      ) : null}
    </>
  )
}