"use client"

import ExpandableText from "@/app/components/ui/ExpandableText"
import StorageImage from "@/app/components/ui/StorageImage"
import {
  ProfileAvatarLink,
  ProfileUsernameLink,
} from "@/app/components/ProfileLink"
import { profilePath } from "@/lib/profileRoutes"
import { pendingRoomShareFromRoom } from "@/lib/roomSharePost"
import type { TradeRoomRow } from "@/lib/tradeRoomClient"
import type { ReactNode } from "react"
import {
  Bell,
  BellOff,
  ChevronDown,
  ChevronUp,
  Copy,
  Share2,
  Star,
  X,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { cn } from "@/app/components/ui/cn"
import { memberHasModeratorTag } from "@/lib/tradeRoomModerationPermission"

export type RoomInfoMemberRow = {
  user_id: string
  profiles?: {
    id?: string
    username?: string | null
    name?: string | null
    avatar_url?: string | null
  } | null
}

export type RoomInfoOwnerProfile = {
  id: string
  username?: string | null
  name?: string | null
  avatar_url?: string | null
}

type Props = {
  open: boolean
  onClose: () => void
  room: TradeRoomRow | null
  roomImageSrc: string
  needsJoin: boolean
  activeMembers: number
  isOwner: boolean
  isFavorited: boolean
  favoriteBusy: boolean
  onToggleFavorite: () => void
  roomBellEnabled: boolean
  onOpenNotifications: () => void
  onOpenManageRoom: () => void
  onOpenManageMembers: () => void
  onLeaveRoom: () => void
  inviteLink: string | null
  onCopyLink: () => void
  user: { id: string; username?: string | null } | null
  ownerProfile: RoomInfoOwnerProfile | null
  loadingOwner: boolean
  members: RoomInfoMemberRow[]
  loadingMembers: boolean
  ownerUserId: string | null
  memberTagIdsByUser: (userId: string) => string[]
  roomMemberTags: { id: string; name: string }[]
  canModerateRoom: boolean
}

function displayDescription(room: TradeRoomRow | null): string {
  const raw = room?.description?.trim() ?? ""
  if (!raw || raw.toLowerCase() === "personal trade room") {
    return "No description"
  }
  return raw
}

function displayRules(room: TradeRoomRow | null): string {
  const raw = room?.rules?.trim() ?? ""
  if (!raw) return "No trading rules have been set."
  return raw
}

export default function TradeRoomInfoDrawer({
  open,
  onClose,
  room,
  roomImageSrc,
  needsJoin,
  activeMembers,
  isOwner,
  isFavorited,
  favoriteBusy,
  onToggleFavorite,
  roomBellEnabled,
  onOpenNotifications,
  onOpenManageRoom,
  onOpenManageMembers,
  onLeaveRoom,
  inviteLink,
  onCopyLink,
  user,
  ownerProfile,
  loadingOwner,
  members,
  loadingMembers,
  ownerUserId,
  memberTagIdsByUser,
  roomMemberTags,
  canModerateRoom,
}: Props) {
  const router = useRouter()
  const [rulesOpen, setRulesOpen] = useState(false)
  const [membersOpen, setMembersOpen] = useState(false)

  useEffect(() => {
    if (!open) {
      setRulesOpen(false)
      setMembersOpen(false)
    }
  }, [open])

  const visibilityLabel = room?.is_private ? "Private" : "Public"
  const memberLabel = activeMembers === 1 ? "member" : "members"
  const metadataLine = `${visibilityLabel} · ${activeMembers} ${memberLabel}`

  const sortedMembers = useMemo(() => {
    if (!ownerUserId) return members
    const ownerId = ownerUserId
    const mods: RoomInfoMemberRow[] = []
    const regular: RoomInfoMemberRow[] = []
    for (const member of members) {
      if (member.user_id === ownerId) continue
      const isMod = memberHasModeratorTag({
        tagIds: memberTagIdsByUser(member.user_id),
        tags: roomMemberTags,
      })
      if (isMod) mods.push(member)
      else regular.push(member)
    }
    const byName = (a: RoomInfoMemberRow, b: RoomInfoMemberRow) =>
      String(a.profiles?.username ?? "").localeCompare(
        String(b.profiles?.username ?? ""),
        undefined,
        { sensitivity: "base" }
      )
    mods.sort(byName)
    regular.sort(byName)
    return [...mods, ...regular]
  }, [members, ownerUserId, memberTagIdsByUser, roomMemberTags])

  if (!open || !room) return null

  const hasInvite = Boolean(inviteLink?.trim())

  function shareInvite() {
    if (!inviteLink || !room) return
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator
        .share({ title: room.name ?? "Trade Room", url: inviteLink })
        .catch(() => {
          void navigator.clipboard.writeText(inviteLink)
          onCopyLink()
        })
      return
    }
    void navigator.clipboard.writeText(inviteLink)
    onCopyLink()
  }

  function createFeedPost() {
    if (!user?.id || !room) return
    const draft = pendingRoomShareFromRoom(room)
    try {
      sessionStorage.setItem("pendingRoomShareDraft", JSON.stringify(draft))
    } catch {
      // ignore
    }
    const params = new URLSearchParams({
      tab: "posts",
      createPost: "1",
      shareRoom: draft.roomId,
    })
    router.push(`${profilePath(user)}?${params.toString()}`)
  }

  return (
    <>
      <button
        type="button"
        className="tt-trade-rooms-v2-room-info-scrim md:absolute md:inset-0"
        aria-label="Close room info"
        onClick={onClose}
      />
      <aside
        className={cn(
          "tt-trade-rooms-v2-room-info-drawer",
          "fixed inset-0 z-[60] flex flex-col md:absolute md:inset-y-0 md:left-auto md:w-[min(420px,92vw)]"
        )}
        aria-label="Room info"
      >
        <header className="tt-trade-rooms-v2-room-info-header flex shrink-0 items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Room Info</h2>
          <div className="flex items-center gap-1">
            {!needsJoin && user?.id ? (
              <button
                type="button"
                disabled={favoriteBusy}
                className="tt-trade-rooms-v2-header-icon-btn"
                aria-label={isFavorited ? "Unfavorite room" : "Favorite room"}
                onClick={onToggleFavorite}
              >
                <Star
                  className={cn(
                    "tt-trade-rooms-v2-header-icon-glyph",
                    isFavorited && "fill-current text-[color:var(--tt-accent)]"
                  )}
                  aria-hidden
                />
              </button>
            ) : null}
            <button
              type="button"
              className="tt-trade-rooms-v2-header-icon-btn"
              aria-label="Close room info"
              onClick={onClose}
            >
              <X className="tt-trade-rooms-v2-header-icon-glyph" aria-hidden />
            </button>
          </div>
        </header>

        <div className="tt-trade-rooms-v2-room-info-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <section className="tt-trade-rooms-v2-room-info-card">
            <div className="flex gap-3 p-3">
              <StorageImage
                src={roomImageSrc}
                preset="room-thumb"
                localTransformWidth={96}
                fallbackToOriginal={false}
                alt=""
                intrinsicWidth={72}
                intrinsicHeight={72}
                className="h-[72px] w-[72px] shrink-0 rounded-full object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold leading-snug">
                  {room.name ?? "Trade Room"}
                </p>
                <p className="tt-trade-rooms-v2-member-meta mt-0.5 text-xs">
                  {metadataLine}
                </p>
                <ExpandableText
                  collapsedLines={4}
                  textClassName="mt-2 text-sm text-[color:var(--tt-text-secondary)]"
                  toggleClassName="text-[color:var(--tt-accent)]"
                >
                  {displayDescription(room)}
                </ExpandableText>
              </div>
            </div>

            <InfoDivider />

            <div className="px-3 py-2.5">
              <p className="mb-2 text-sm font-medium">Owner</p>
              {loadingOwner ? (
                <div className="h-10 animate-pulse rounded-lg bg-[color:var(--tt-surface-nested)]" />
              ) : ownerProfile ? (
                <div className="flex items-center gap-2.5">
                  <ProfileAvatarLink
                    userId={ownerProfile.id}
                    username={ownerProfile.username}
                    src={ownerProfile.avatar_url}
                    imgClassName="h-9 w-9 shrink-0 rounded-full object-cover"
                  />
                  <InfoRowBody className="min-w-0 flex-1">
                    <ProfileUsernameLink
                      userId={ownerProfile.id}
                      username={ownerProfile.username}
                      className="block truncate text-sm font-medium"
                    />
                    {ownerProfile.name?.trim() ? (
                      <p className="truncate text-xs text-[color:var(--tt-text-secondary)]">
                        {ownerProfile.name}
                      </p>
                    ) : null}
                  </InfoRowBody>
                </div>
              ) : (
                <p className="text-sm text-[color:var(--tt-text-secondary)]">
                  Unknown owner
                </p>
              )}
            </div>

            <InfoDivider />

            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
              onClick={() => {
                setMembersOpen((v) => !v)
                if (!membersOpen && canModerateRoom) {
                  onOpenManageMembers()
                }
              }}
            >
              <span className="flex-1 text-sm font-medium">Members</span>
              <span className="text-sm text-[color:var(--tt-text-secondary)]">
                {activeMembers}
              </span>
              {membersOpen ? (
                <ChevronUp className="h-4 w-4 opacity-60" aria-hidden />
              ) : (
                <ChevronDown className="h-4 w-4 opacity-60" aria-hidden />
              )}
            </button>
            {membersOpen ? (
              <div className="border-t border-[color:var(--tt-border)] px-2 pb-2">
                {canModerateRoom ? (
                  <button
                    type="button"
                    className="mb-2 w-full rounded-lg px-2 py-1.5 text-left text-sm text-[color:var(--tt-accent)]"
                    onClick={onOpenManageMembers}
                  >
                    Manage members & bans
                  </button>
                ) : null}
                {loadingMembers ? (
                  <p className="px-2 py-3 text-sm text-[color:var(--tt-text-secondary)]">
                    Loading members…
                  </p>
                ) : sortedMembers.length === 0 ? (
                  <p className="px-2 py-3 text-sm text-[color:var(--tt-text-secondary)]">
                    No other members to show.
                  </p>
                ) : (
                  <ul className="max-h-56 space-y-1 overflow-y-auto">
                    {sortedMembers.map((member) => {
                      const isMod = memberHasModeratorTag({
                        tagIds: memberTagIdsByUser(member.user_id),
                        tags: roomMemberTags,
                      })
                      return (
                        <li
                          key={member.user_id}
                          className="tt-trade-rooms-v2-room-info-member-row flex items-center gap-2 rounded-lg px-2 py-1.5"
                        >
                          <ProfileAvatarLink
                            userId={member.user_id}
                            username={member.profiles?.username}
                            src={member.profiles?.avatar_url}
                            imgClassName="h-8 w-8 shrink-0 rounded-full object-cover"
                          />
                          <InfoRowBody className="min-w-0 flex-1">
                            <ProfileUsernameLink
                              userId={member.user_id}
                              username={member.profiles?.username}
                              className="block truncate text-sm"
                            />
                            {isMod ? (
                              <span className="text-[10px] font-semibold uppercase tracking-wide text-[color:var(--tt-accent)]">
                                Moderator
                              </span>
                            ) : null}
                          </InfoRowBody>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            ) : null}

            <InfoDivider />

            <div className="px-3 py-2.5">
              <button
                type="button"
                className="flex w-full items-center gap-2 text-left"
                onClick={() => setRulesOpen((v) => !v)}
              >
                <span className="flex-1 text-sm font-medium">Trading Rules</span>
                {rulesOpen ? (
                  <ChevronUp className="h-4 w-4 opacity-60" aria-hidden />
                ) : (
                  <ChevronDown className="h-4 w-4 opacity-60" aria-hidden />
                )}
              </button>
              {rulesOpen ? (
                <p className="mt-2 whitespace-pre-wrap text-sm text-[color:var(--tt-text-secondary)]">
                  {displayRules(room)}
                </p>
              ) : null}
            </div>

            {hasInvite ? (
                <>
                <InfoDivider />
                <div className="px-3 py-2.5">
                  <p className="text-sm font-medium">Invite Link</p>
                  <p className="text-xs text-[color:var(--tt-text-secondary)]">
                    Opens this room in TradeTraxs
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      className="tt-v2-btn-secondary inline-flex flex-1 items-center justify-center gap-1.5 text-sm"
                      onClick={shareInvite}
                    >
                      <Share2 className="h-4 w-4" aria-hidden />
                      Share
                    </button>
                    <button
                      type="button"
                      className="tt-v2-btn-secondary inline-flex flex-1 items-center justify-center gap-1.5 text-sm"
                      onClick={() => {
                        if (!inviteLink) return
                        void navigator.clipboard.writeText(inviteLink)
                        onCopyLink()
                      }}
                    >
                      <Copy className="h-4 w-4" aria-hidden />
                      Copy
                    </button>
                  </div>
                </div>
              </>
            ) : null}

            {user?.id ? (
                <>
                <InfoDivider />
                <button
                  type="button"
                  className="w-full px-3 py-2.5 text-left text-sm"
                  onClick={createFeedPost}
                >
                  <span className="font-medium">Create Feed Post</span>
                  <span className="mt-0.5 block text-xs text-[color:var(--tt-text-secondary)]">
                    Share a join card on your feed
                  </span>
                </button>
              </>
            ) : null}

                <>
                <InfoDivider />
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm"
                onClick={onOpenNotifications}
              >
                {roomBellEnabled ? (
                  <Bell className="h-4 w-4" aria-hidden />
                ) : (
                  <BellOff className="h-4 w-4" aria-hidden />
                )}
                <span className="font-medium">Notifications</span>
              </button>
            </>

            {isOwner ? (
                <>
                <InfoDivider />
                <button
                  type="button"
                  className="w-full px-3 py-2.5 text-left text-sm font-medium"
                  onClick={onOpenManageRoom}
                >
                  Trade Room Settings
                </button>
              </>
            ) : null}

            {!isOwner && !needsJoin && user?.id ? (
                <>
                <InfoDivider />
                <button
                  type="button"
                  className="w-full px-3 py-2.5 text-left text-sm font-medium text-[color:var(--tt-danger)]"
                  onClick={onLeaveRoom}
                >
                  Leave Room
                </button>
              </>
            ) : null}
          </section>
        </div>
      </aside>
    </>
  )
}

function InfoDivider() {
  return <div className="h-px bg-[color:var(--tt-border)]" role="presentation" />
}

function InfoRowBody({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return <div className={className}>{children}</div>
}