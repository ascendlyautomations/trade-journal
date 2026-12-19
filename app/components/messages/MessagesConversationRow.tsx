"use client"

import { memo, useEffect, useState } from "react"
import {
  ProfileAvatarLink,
  ProfileUsernameLink,
} from "@/app/components/ProfileLink"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import { formatConversationListTime } from "@/lib/formatRelativeTime"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import { Users } from "lucide-react"
import { cn } from "@/app/components/ui/cn"

export type MessagesConversationRowProps = {
  conversationId: string
  isGroup: boolean
  isPinned: boolean
  groupName: string | null
  displayName: string
  username: string
  profileUserId?: string | null
  lastMessage: string
  lastMessageAt?: string | null
  avatarUrl: string | null
  unreadCount: number
  selected?: boolean
  isMenuOpen: boolean
  onOpen: (conversationId: string) => void
  onToggleMenu: (conversationId: string) => void
  onPin: (conversationId: string, isPinned: boolean) => void
  onMarkUnread: (conversationId: string) => void
  onDelete: (conversationId: string) => void
  presentation?: "legacy" | "v2"
}

function MessagesConversationRow({
  conversationId,
  isGroup,
  isPinned,
  groupName,
  displayName,
  username,
  profileUserId,
  lastMessage,
  lastMessageAt,
  avatarUrl,
  unreadCount,
  selected = false,
  isMenuOpen,
  onOpen,
  onToggleMenu,
  onPin,
  onMarkUnread,
  onDelete,
  presentation = "legacy",
}: MessagesConversationRowProps) {
  const isNativeIos = useIsNativeIos()
  const phoneWeb = !isNativeIos
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!lastMessageAt) return
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [lastMessageAt])

  const timeLabel = lastMessageAt
    ? formatConversationListTime(lastMessageAt, now)
    : ""

  const v2 = presentation === "v2"

  return (
    <div
      onClick={() => onOpen(conversationId)}
      className={cn(
        "relative cursor-pointer transition",
        v2
          ? cn(
              "tt-messages-v2-row",
              selected && "tt-messages-v2-row--selected"
            )
          : cn(
              "rounded-xl border p-4",
              selected
                ? "border-blue-400/40 bg-blue-500/20"
                : "border-white/10 bg-white/5 hover:bg-white/10",
              phoneWeb &&
                "tt-mobile-web-press max-lg:rounded-none max-lg:border-0 max-lg:border-b max-lg:border-white/10 max-lg:bg-transparent max-lg:px-3 max-lg:py-2 max-lg:hover:bg-white/5"
            )
      )}
    >
      <button
        type="button"
        aria-label="Conversation options"
        onClick={(e) => {
          e.stopPropagation()
          onToggleMenu(conversationId)
        }}
        className={`absolute right-3 top-3 z-10 cursor-pointer rounded-lg border border-white/10 bg-white/10 px-2 py-1 text-sm text-white hover:bg-white/20${
          phoneWeb
            ? " max-lg:right-1.5 max-lg:top-1/2 max-lg:min-h-11 max-lg:min-w-11 max-lg:-translate-y-1/2 max-lg:border-0 max-lg:bg-transparent max-lg:px-2 max-lg:py-2 max-lg:text-[color:var(--tt-text-muted,#57606a)]"
            : ""
        }`}
      >
        ⋯
      </button>
      {isMenuOpen ? (
        <div
          className="absolute right-3 top-10 z-20 w-40 rounded-lg border border-white/10 bg-card/95 py-1 shadow-lg backdrop-blur-md"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onPin(conversationId, isPinned)
            }}
            className="w-full px-3 py-2 text-left text-sm text-white hover:bg-white/10 cursor-pointer"
          >
            {isPinned ? "Unpin Chat" : "Pin Chat"}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onMarkUnread(conversationId)
            }}
            className="w-full px-3 py-2 text-left text-sm text-white hover:bg-white/10 cursor-pointer"
          >
            Mark as Unread
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onDelete(conversationId)
            }}
            className="w-full px-3 py-2 text-left text-sm text-white hover:bg-white/10 cursor-pointer"
          >
            Delete Chat
          </button>
        </div>
      ) : null}
      <div className={`flex items-center gap-3 pr-10${phoneWeb ? " max-lg:min-h-11 max-lg:pr-9" : ""}`}>
        {!isGroup && profileUserId ? (
          <ProfileAvatarLink
            userId={profileUserId}
            username={username}
            src={avatarUrl}
            stopPropagation
            imgClassName={`h-10 w-10 shrink-0 rounded-full object-cover transition hover:scale-105${
              phoneWeb ? " max-lg:h-[52px] max-lg:w-[52px]" : ""
            }`}
          />
        ) : (
          <ProfileAvatarImg
            src={avatarUrl}
            className={`h-10 w-10 shrink-0 transition hover:scale-105${
              phoneWeb ? " max-lg:h-[52px] max-lg:w-[52px]" : ""
            }`}
          />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
              <p
                className={cn(
                  "min-w-0 truncate font-semibold text-white max-lg:text-[color:var(--tt-text,#f0f3f6)]",
                  v2 && "tt-messages-v2-row-name !text-[color:var(--tt-text)]"
                )}
              >
                {v2 && isGroup ? (
                  <Users
                    className="tt-messages-v2-group-icon mr-1.5 inline-block h-3.5 w-3.5 align-[-2px]"
                    aria-hidden
                  />
                ) : null}
                {phoneWeb ? (
                  <span className="lg:hidden">
                    {isGroup ? groupName || displayName : displayName || `@${username}`}
                    {isPinned ? (
                      <span className="ml-2 text-xs text-yellow-400">📌</span>
                    ) : null}
                  </span>
                ) : null}
                <span className={phoneWeb ? "hidden lg:inline" : undefined}>
                {isGroup ? (
                  <>
                    {groupName || displayName}
                    {isPinned ? (
                      <span className="ml-2 text-xs text-yellow-400">📌</span>
                    ) : null}
                  </>
                ) : profileUserId ? (
                  <>
                    <ProfileUsernameLink
                      userId={profileUserId}
                      username={username}
                      stopPropagation
                      className="hover:underline"
                    >
                      @{username}
                    </ProfileUsernameLink>
                    {isPinned ? (
                      <span className="ml-2 text-xs text-yellow-400">📌</span>
                    ) : null}
                  </>
                ) : (
                  <>
                    @{username}
                    {isPinned ? (
                      <span className="ml-2 text-xs text-yellow-400">📌</span>
                    ) : null}
                  </>
                )}
                </span>
              </p>
              {unreadCount > 0 ? (
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-1 text-xs tabular-nums text-white",
                    v2
                      ? "tt-messages-v2-unread-pill"
                      : "bg-red-500",
                    phoneWeb &&
                      !v2 &&
                      "max-lg:bg-[#4EC4E0] max-lg:px-1.5 max-lg:py-0.5 max-lg:text-[11px] max-lg:font-semibold"
                  )}
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </div>
            {timeLabel ? (
              <time
                dateTime={lastMessageAt ?? undefined}
                className={cn(
                  "shrink-0 text-xs tabular-nums whitespace-nowrap text-gray-400",
                  v2 && "tt-messages-v2-row-time",
                  phoneWeb &&
                    !v2 &&
                    (unreadCount > 0
                      ? " max-lg:text-[color:var(--tt-text-accent,var(--tt-accent))]"
                      : " max-lg:text-[color:var(--tt-text-muted)]")
                )}
              >
                {timeLabel}
              </time>
            ) : null}
          </div>

          {!isGroup && phoneWeb && username ? (
            <p className="truncate text-[13px] text-[color:var(--tt-text-muted,#57606a)] lg:hidden">
              @{username}
            </p>
          ) : null}
          <p
            className={cn(
              "truncate text-sm text-gray-400",
              v2 &&
                (unreadCount > 0
                  ? "tt-messages-v2-row-preview tt-messages-v2-row-preview--unread"
                  : "tt-messages-v2-row-preview"),
              phoneWeb &&
                !v2 &&
                (unreadCount > 0
                  ? "max-lg:line-clamp-2 max-lg:whitespace-normal max-lg:text-[15px] max-lg:leading-snug max-lg:text-[color:var(--tt-text,#f0f3f6)]"
                  : "max-lg:line-clamp-2 max-lg:whitespace-normal max-lg:text-[15px] max-lg:leading-snug max-lg:text-[color:var(--tt-text-muted,#57606a)]")
            )}
          >
            {lastMessage}
          </p>
        </div>
      </div>
    </div>
  )
}

export default memo(MessagesConversationRow)
