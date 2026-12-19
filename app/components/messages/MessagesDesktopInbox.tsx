"use client"

import Link from "next/link"
import { useMemo, useState, type ReactNode } from "react"
import { Users } from "lucide-react"
import MessagesConversationRow, {
  type MessagesConversationRowProps,
} from "@/app/components/messages/MessagesConversationRow"
import type { MessagesConversationListItem } from "@/app/components/messages/MessagesConversationList"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import { sanitizeConversationListPreview } from "@/lib/storyShareMessage"
import { isDemoUserId } from "@/lib/demo/constants"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { fetchDemoMemberRooms } from "@/lib/demo/demoRooms"
import {
  mobileWebInboxHasVisibleRows,
  mobileWebInboxTradeRoomHref,
  MOBILE_WEB_MESSAGES_INBOX_PREVIEW_LIMIT,
  normalizeMobileWebInboxTradeRoom,
  sliceMobileWebInboxPreview,
  splitMobileWebMessagesInbox,
  type MobileWebInboxTradeRoom,
} from "@/lib/mobileWebMessagesInbox"
import { readRoomSession } from "@/lib/roomSessionCache"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { cn } from "@/app/components/ui/cn"

function listInboxTradeRooms(userId: string | null | undefined): MobileWebInboxTradeRoom[] {
  if (!userId) return []
  const raw =
    isDemoUserId(userId) || isDemoModeActive()
      ? fetchDemoMemberRooms(userId)
      : (readRoomSession(userId)?.rooms ?? [])
  return raw
    .map(normalizeMobileWebInboxTradeRoom)
    .filter((room): room is MobileWebInboxTradeRoom => room != null)
}

const TRADE_ROOMS_ICON = (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="tt-messages-v2-group-icon h-3.5 w-3.5"
    aria-hidden
  >
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
)

type Props = {
  conversations: MessagesConversationListItem[]
  search: string
  selectedConversationId?: string | null
  openConvoMenuId: string | null
  onOpen: MessagesConversationRowProps["onOpen"]
  onToggleMenu: MessagesConversationRowProps["onToggleMenu"]
  onPin: MessagesConversationRowProps["onPin"]
  onMarkUnread: MessagesConversationRowProps["onMarkUnread"]
  onDelete: MessagesConversationRowProps["onDelete"]
}

function SectionLabel({
  children,
  tight,
  action,
}: {
  children: ReactNode
  tight?: boolean
  action?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "tt-messages-v2-inbox-section-label flex items-center justify-between gap-2",
        tight && "tt-messages-v2-inbox-section-label--tight"
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5">{children}</span>
      {action}
    </div>
  )
}

function TradeRoomRow({ room }: { room: MobileWebInboxTradeRoom }) {
  const href = mobileWebInboxTradeRoomHref(room)
  return (
    <Link
      href={href}
      prefetch={false}
      className="tt-messages-v2-row tt-messages-v2-trade-room-row"
    >
      <ProfileAvatarImg
        src={room.image_url}
        className="h-10 w-10 shrink-0 rounded-full object-cover max-lg:h-[52px] max-lg:w-[52px]"
      />
      <div className="min-w-0 flex-1">
        <p className="tt-messages-v2-row-name truncate">{room.name}</p>
        <p className="tt-messages-v2-row-preview truncate">
          {room.is_private ? "Private" : "Public"}
          {room.description ? ` · ${room.description}` : ""}
        </p>
      </div>
    </Link>
  )
}

function SectionToggle({
  expanded,
  onToggle,
}: {
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="w-full py-1.5 text-center text-xs font-semibold text-[color:var(--tt-text-link,var(--tt-accent))]"
      aria-expanded={expanded}
    >
      {expanded ? "Show Less" : "Show More"}
    </button>
  )
}

export default function MessagesDesktopInbox({
  conversations,
  search,
  selectedConversationId = null,
  openConvoMenuId,
  onOpen,
  onToggleMenu,
  onPin,
  onMarkUnread,
  onDelete,
}: Props) {
  const { user } = useUserProfile()
  const [directMessagesExpanded, setDirectMessagesExpanded] = useState(false)
  const [tradeRoomsExpanded, setTradeRoomsExpanded] = useState(false)

  const rooms = useMemo(() => listInboxTradeRooms(user?.id), [user?.id])

  const sections = useMemo(
    () =>
      splitMobileWebMessagesInbox({
        conversations,
        rooms,
        viewerId: user?.id,
        search,
      }),
    [conversations, rooms, search, user?.id]
  )

  const searchActive = search.trim().length > 0
  const showDirectMessagesToggle =
    sections.directMessages.length > MOBILE_WEB_MESSAGES_INBOX_PREVIEW_LIMIT
  const showTradeRoomsToggle =
    sections.joinedRooms.length > MOBILE_WEB_MESSAGES_INBOX_PREVIEW_LIMIT
  const visibleDirectMessages = sliceMobileWebInboxPreview(
    sections.directMessages,
    searchActive || directMessagesExpanded
  )
  const visibleJoinedRooms = sliceMobileWebInboxPreview(
    sections.joinedRooms,
    searchActive || tradeRoomsExpanded
  )
  const hasRows = mobileWebInboxHasVisibleRows(sections)

  if (!hasRows) return null

  const rowProps = {
    selectedConversationId,
    openConvoMenuId,
    onOpen,
    onToggleMenu,
    onPin,
    onMarkUnread,
    onDelete,
    presentation: "v2" as const,
  }

  return (
    <div className="tt-messages-v2-inbox flex flex-col gap-1">
      {sections.ownedRoom ? (
        <section className="mb-0.5">
          <TradeRoomRow room={sections.ownedRoom} />
        </section>
      ) : null}

      {sections.pinned.length > 0 ? (
        <section>
          <SectionLabel>Pinned</SectionLabel>
          <div className="space-y-0.5">
            {sections.pinned.map((c) => (
              <MessagesConversationRow
                key={c.id}
                conversationId={c.id}
                isGroup={c.is_group === true}
                isPinned
                groupName={c.name}
                displayName={c.displayName}
                username={c.username}
                profileUserId={c.profileUserId}
                lastMessage={sanitizeConversationListPreview(c.lastMessage)}
                lastMessageAt={c.lastMessageAt}
                avatarUrl={c.avatar_url}
                unreadCount={c.unreadCount ?? 0}
                selected={selectedConversationId === c.id}
                isMenuOpen={openConvoMenuId === c.id}
                {...rowProps}
              />
            ))}
          </div>
        </section>
      ) : null}

      {sections.directMessages.length > 0 ? (
        <section>
          <SectionLabel tight={sections.ownedRoom != null}>
            <Users className="tt-messages-v2-group-icon hidden" aria-hidden />
            Direct Messages
          </SectionLabel>
          <div className="space-y-0.5">
            {visibleDirectMessages.map((c) => (
              <MessagesConversationRow
                key={c.id}
                conversationId={c.id}
                isGroup={c.is_group === true}
                isPinned={false}
                groupName={c.name}
                displayName={c.displayName}
                username={c.username}
                profileUserId={c.profileUserId}
                lastMessage={sanitizeConversationListPreview(c.lastMessage)}
                lastMessageAt={c.lastMessageAt}
                avatarUrl={c.avatar_url}
                unreadCount={c.unreadCount ?? 0}
                selected={selectedConversationId === c.id}
                isMenuOpen={openConvoMenuId === c.id}
                {...rowProps}
              />
            ))}
          </div>
          {showDirectMessagesToggle && !searchActive ? (
            <SectionToggle
              expanded={directMessagesExpanded}
              onToggle={() => setDirectMessagesExpanded((v) => !v)}
            />
          ) : null}
        </section>
      ) : null}

      <section>
        <SectionLabel
          action={
            <Link
              href="/community"
              prefetch={false}
              className="shrink-0 text-[10px] font-semibold normal-case tracking-normal text-[color:var(--tt-text-link,var(--tt-accent))]"
            >
              See all
            </Link>
          }
        >
          {TRADE_ROOMS_ICON}
          Trade Rooms
        </SectionLabel>
        {sections.joinedRooms.length > 0 ? (
          <div className="space-y-1">
            {visibleJoinedRooms.map((room) => (
              <TradeRoomRow key={room.id} room={room} />
            ))}
            {showTradeRoomsToggle && !searchActive ? (
              <SectionToggle
                expanded={tradeRoomsExpanded}
                onToggle={() => setTradeRoomsExpanded((v) => !v)}
              />
            ) : null}
          </div>
        ) : !searchActive ? (
          <Link
            href="/community"
            prefetch={false}
            className="mx-1.5 flex min-h-10 items-center justify-center rounded-[var(--tt-radius-md)] border border-dashed border-[color:var(--tt-border)] px-3 text-xs font-semibold text-[color:var(--tt-text-link,var(--tt-accent))]"
          >
            Browse Trade Rooms
          </Link>
        ) : null}
      </section>
    </div>
  )
}