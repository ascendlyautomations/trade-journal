"use client"

import TradeRoomConversationOverflowMenu from "@/app/components/tradeRooms/TradeRoomConversationOverflowMenu"
import StorageImage from "@/app/components/ui/StorageImage"
import {
  TRADE_ROOMS_V2_HEADER_ICON_ACTION_CLASS,
  TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS,
} from "@/app/components/tradeRooms/tradeRoomsV2Chrome"
import type { TradeRoomRow } from "@/lib/tradeRoomClient"
import { resolveStoredRoomImageUrl } from "@/lib/storageOptimizedMedia"
import { Bell, BellOff, Info } from "lucide-react"
import { cn } from "@/app/components/ui/cn"

type Props = {
  roomImageSrc: string
  roomName: string
  selectedRoomId: string | null
  needsJoin: boolean
  roomBellEnabled: boolean
  onOpenNotifications: () => void
  onOpenRoomInfo: () => void
  isOwner: boolean
  canModerateRoom: boolean
  onOpenModeration: () => void
  onLeaveRoom: () => void
  onOpenManageRoom: () => void
  selectedRoom: TradeRoomRow | null
  inviteLink: string | null
  user: { id: string; username?: string | null } | null
  onCopyLink: () => void
  activeMembers: number
  leftMembers: number
  isRoomFavorited?: boolean
  onToggleFavorite?: () => void
}

export default function TradeRoomWorkspaceHeader({
  roomImageSrc,
  roomName,
  selectedRoomId,
  needsJoin,
  roomBellEnabled,
  onOpenNotifications,
  onOpenRoomInfo,
  isOwner,
  canModerateRoom,
  onOpenModeration,
  onLeaveRoom,
  onOpenManageRoom,
  selectedRoom,
  inviteLink,
  user,
  onCopyLink,
  activeMembers,
  leftMembers,
  isRoomFavorited = false,
  onToggleFavorite,
}: Props) {
  const memberMeta =
    selectedRoomId && !needsJoin
      ? `${activeMembers} members${leftMembers ? ` • ${leftMembers} left` : ""}`
      : null

  return (
    <header className="tt-trade-rooms-v2-workspace-header hidden md:block">
      <div className="flex items-center gap-3">
        <StorageImage
          src={roomImageSrc}
          preset="room-thumb"
          localTransformWidth={96}
          fallbackToOriginal={false}
          priority
          intrinsicWidth={48}
          intrinsicHeight={48}
          alt=""
          className="h-12 w-12 shrink-0 rounded-full object-cover"
        />

        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <h2 className="truncate text-lg font-semibold">{roomName}</h2>
          {memberMeta ? (
            <p className="tt-trade-rooms-v2-member-meta">{memberMeta}</p>
          ) : null}
        </div>

        {selectedRoomId && !needsJoin ? (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={
                roomBellEnabled
                  ? "Notifications enabled"
                  : "Notifications muted"
              }
              title={
                roomBellEnabled
                  ? "Notifications enabled"
                  : "Notifications muted"
              }
              className={cn(
                TRADE_ROOMS_V2_HEADER_ICON_ACTION_CLASS,
                roomBellEnabled
                  ? "text-[color:var(--tt-accent)]"
                  : "text-[color:var(--tt-text-muted)]"
              )}
            >
              {roomBellEnabled ? (
                <Bell className={TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS} aria-hidden />
              ) : (
                <BellOff className={TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS} aria-hidden />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenRoomInfo}
              aria-label="Room information"
              title="Room information"
              className={TRADE_ROOMS_V2_HEADER_ICON_ACTION_CLASS}
            >
              <Info className={TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS} aria-hidden />
            </button>

            <TradeRoomConversationOverflowMenu
              room={selectedRoom}
              inviteLink={inviteLink}
              user={user}
              isOwner={isOwner}
              canModerateRoom={canModerateRoom}
              needsJoin={needsJoin}
              isRoomFavorited={isRoomFavorited}
              onCopyLink={onCopyLink}
              onOpenNotifications={onOpenNotifications}
              onOpenManageRoom={onOpenManageRoom}
              onOpenModeration={onOpenModeration}
              onLeaveRoom={onLeaveRoom}
              onToggleFavorite={onToggleFavorite}
            />
          </div>
        ) : null}
      </div>
    </header>
  )
}

export function resolveTradeRoomHeaderImageSrc(options: {
  roomImage: string | null | undefined
  selectedRoomImage: string | null | undefined
  inviteTargetImage: string | null | undefined
}): string {
  const raw =
    options.roomImage ??
    options.selectedRoomImage ??
    options.inviteTargetImage
  return (
    resolveStoredRoomImageUrl(raw != null ? String(raw).trim() : null) ||
    "/default-avatar.png"
  )
}