"use client"

import type { ReactNode } from "react"
import {
  Heart,
  MessageCircle,
  UserPlus,
  DoorOpen,
  Megaphone,
  BadgeDollarSign,
  FileText,
} from "lucide-react"
import {
  ProfileAvatarLink,
  ProfileUsernameLink,
} from "@/app/components/ProfileLink"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import MobileWebActivityRow from "@/app/components/mobile/activity/MobileWebActivityRow"
import { activityV2IconKind } from "@/lib/activityV2Presentation"
import { formatSocialTimestamp } from "@/lib/formatRelativeTime"
import {
  affiliateNotificationBody,
  affiliateNotificationTitle,
  commentPreview,
  formatCommentGroupTitle,
  formatFollowGroupMessage,
  formatFollowRequestAcceptedMessage,
  formatFollowRequestGroupMessage,
  formatLikeGroupMessage,
  formatRoomJoinMessage,
  formatRoomMessageGroupSubtitle,
  formatRoomMessageGroupTitle,
  formatTradeRoomJoinAcceptedMessage,
  formatTradeRoomJoinDeclinedMessage,
  formatTradeRoomJoinRequestMessage,
  parseRoomJoinContent,
  senderDisplayName,
  tradingReportNotificationBody,
  tradingReportNotificationTitle,
  type GroupedNotificationCard,
  type SenderProfile,
} from "@/lib/notificationsDisplay"
import { parseTradeRoomJoinRequestContent } from "@/lib/tradeRoomJoinRequestContent"

function KindIcon({ kind }: { kind: ReturnType<typeof activityV2IconKind> }) {
  const props = { size: 11, strokeWidth: 2, "aria-hidden": true as const }
  switch (kind) {
    case "like":
      return <Heart {...props} />
    case "comment":
      return <MessageCircle {...props} />
    case "follow":
      return <UserPlus {...props} />
    case "room":
      return <DoorOpen {...props} />
    case "affiliate":
      return <BadgeDollarSign {...props} />
    case "system":
      return <FileText {...props} />
    default:
      return <Megaphone {...props} />
  }
}

function primarySenderId(card: GroupedNotificationCard): string | null {
  if (card.kind === "comment_group") {
    return card.comments[0]?.senderId ?? null
  }
  if ("senderIds" in card && card.senderIds.length > 0) {
    return card.senderIds[0] ?? null
  }
  if ("notification" in card && card.notification.sender_id) {
    return card.notification.sender_id
  }
  return null
}

function useCardPresentation(
  card: GroupedNotificationCard,
  sendersById: Record<string, SenderProfile>
): {
  title: string
  subtitle: string | null
  expandable: boolean
  expandedContent: ReactNode
  avatarUrl: string | null | undefined
  actorId: string | null
  usesBrand: boolean
} {
  let title = "New activity"
  let expandable = false
  let expandedContent: ReactNode = null
  let avatarUrl: string | null | undefined
  let usesBrand = false

  if (card.kind === "like_group") {
    const names = card.senderIds
      .slice(0, 2)
      .map((id) => senderDisplayName(sendersById[id]))
    title = formatLikeGroupMessage(
      names,
      card.totalLikes,
      card.post_id,
      card.trade_id,
      card.profile_post_id,
      card.achievement_post_id,
      card.reel_id,
      card.comment_id,
      card.story_id
    )
    const first = card.senderIds[0]
    if (first) avatarUrl = sendersById[first]?.avatar_url
  } else if (card.kind === "comment_group") {
    expandable = true
    title = formatCommentGroupTitle(
      card.totalComments,
      card.post_id,
      card.trade_id,
      card.profile_post_id,
      card.achievement_post_id,
      card.reel_id
    )
    const firstSender = card.comments[0]?.senderId
    if (firstSender) avatarUrl = sendersById[firstSender]?.avatar_url
    expandedContent = (
      <ul className="tt-activity-v2-row-expand list-none space-y-0 p-0">
        {card.comments.map((entry) => {
          const sender = entry.senderId
            ? sendersById[entry.senderId]
            : undefined
          const name = senderDisplayName(sender)
          const preview = commentPreview(
            entry.content,
            card.post_id,
            card.trade_id
          )
          return (
            <li key={entry.id}>
              {entry.senderId ? (
                <ProfileUsernameLink
                  userId={entry.senderId}
                  username={sender?.username}
                  className="font-medium text-[var(--tt-text)]"
                >
                  {name}
                </ProfileUsernameLink>
              ) : (
                <span className="font-medium text-[var(--tt-text)]">{name}</span>
              )}
              <span className="text-[var(--tt-text-tertiary)]">: </span>
              {preview}
            </li>
          )
        })}
      </ul>
    )
  } else if (card.kind === "follow_group") {
    expandable = true
    const names = card.senderIds
      .slice(0, 2)
      .map((id) => senderDisplayName(sendersById[id]))
    title = formatFollowGroupMessage(names, card.totalFollows)
    const first = card.senderIds[0]
    if (first) avatarUrl = sendersById[first]?.avatar_url
    expandedContent = (
      <ul className="tt-activity-v2-row-expand list-none space-y-0 p-0">
        {card.senderIds.map((id) => {
          const sender = sendersById[id]
          return (
            <li key={id} className="flex items-center gap-2">
              <ProfileAvatarLink
                userId={id}
                username={sender?.username}
                src={sender?.avatar_url}
                stopPropagation
                imgClassName="h-6 w-6 rounded-full object-cover ring-1 ring-[var(--tt-border)]"
              />
              <ProfileUsernameLink
                userId={id}
                username={sender?.username}
                className="text-xs text-[var(--tt-text)]"
              >
                {senderDisplayName(sender)}
              </ProfileUsernameLink>
            </li>
          )
        })}
      </ul>
    )
  } else if (card.kind === "follow_request_group") {
    expandable = true
    const names = card.senderIds
      .slice(0, 2)
      .map((id) => senderDisplayName(sendersById[id]))
    title = formatFollowRequestGroupMessage(names, card.totalRequests)
    const first = card.senderIds[0]
    if (first) avatarUrl = sendersById[first]?.avatar_url
    expandedContent = (
      <ul className="tt-activity-v2-row-expand list-none space-y-0 p-0">
        {card.senderIds.map((id) => {
          const sender = sendersById[id]
          return (
            <li key={id} className="flex items-center gap-2">
              <ProfileAvatarLink
                userId={id}
                username={sender?.username}
                src={sender?.avatar_url}
                stopPropagation
                imgClassName="h-6 w-6 rounded-full object-cover ring-1 ring-[var(--tt-border)]"
              />
              <ProfileUsernameLink
                userId={id}
                username={sender?.username}
                className="text-xs text-[var(--tt-text)]"
              >
                {senderDisplayName(sender)}
              </ProfileUsernameLink>
            </li>
          )
        })}
      </ul>
    )
  } else if (card.kind === "follow_request_accepted") {
    const sender = card.notification.sender_id
      ? sendersById[card.notification.sender_id]
      : undefined
    title = formatFollowRequestAcceptedMessage(senderDisplayName(sender))
    avatarUrl = sender?.avatar_url
  } else if (card.kind === "room_join") {
    const sender = card.notification.sender_id
      ? sendersById[card.notification.sender_id]
      : undefined
    const joinMeta = parseRoomJoinContent(card.notification.content)
    title = formatRoomJoinMessage(
      senderDisplayName(sender),
      joinMeta.room_name
    )
    avatarUrl = sender?.avatar_url
  } else if (card.kind === "trade_room_join_request") {
    const sender = card.notification.sender_id
      ? sendersById[card.notification.sender_id]
      : undefined
    const meta = parseTradeRoomJoinRequestContent(card.notification.content)
    title = formatTradeRoomJoinRequestMessage(
      senderDisplayName(sender),
      meta?.room_name
    )
    avatarUrl = sender?.avatar_url
  } else if (card.kind === "trade_room_join_accepted") {
    const meta = parseTradeRoomJoinRequestContent(card.notification.content)
    title = formatTradeRoomJoinAcceptedMessage(meta?.room_name)
    usesBrand = true
  } else if (card.kind === "trade_room_join_declined") {
    const meta = parseTradeRoomJoinRequestContent(card.notification.content)
    title = formatTradeRoomJoinDeclinedMessage(meta?.room_name)
    usesBrand = true
  } else if (card.kind === "room_message_group") {
    expandable = card.messages.length > 0
    title = formatRoomMessageGroupTitle(card)
    const first = card.messages[0]?.senderId
    if (first) avatarUrl = sendersById[first]?.avatar_url
    expandedContent = (
      <ul className="tt-activity-v2-row-expand list-none space-y-0 p-0">
        {card.messages.map((entry) => {
          const sender = entry.senderId ? sendersById[entry.senderId] : undefined
          const name = senderDisplayName(sender)
          return (
            <li key={entry.id}>
              {entry.senderId ? (
                <ProfileUsernameLink
                  userId={entry.senderId}
                  username={sender?.username}
                  className="font-medium text-[var(--tt-text)]"
                >
                  {name}
                </ProfileUsernameLink>
              ) : (
                <span className="font-medium text-[var(--tt-text)]">{name}</span>
              )}
              <span className="text-[var(--tt-text-tertiary)]">: </span>
              {entry.preview ?? "New message"}
            </li>
          )
        })}
      </ul>
    )
  } else if (card.kind === "affiliate_notification") {
    title = affiliateNotificationTitle(card.notification)
    usesBrand = true
    const sender = card.notification.sender_id
      ? sendersById[card.notification.sender_id]
      : undefined
    avatarUrl = sender?.avatar_url
  } else if (card.kind === "trading_report_notification") {
    title = tradingReportNotificationTitle(card.notification)
    usesBrand = true
  }

  const subtitle =
    card.kind === "affiliate_notification"
      ? affiliateNotificationBody(card.notification)
      : card.kind === "trading_report_notification"
        ? tradingReportNotificationBody(card.notification)
        : card.kind === "room_message_group"
          ? formatRoomMessageGroupSubtitle(card.totalMessages, {
              isMention: card.isMention,
            })
          : null

  const actorId = primarySenderId(card)

  return {
    title,
    subtitle,
    expandable,
    expandedContent,
    avatarUrl,
    actorId,
    usesBrand,
  }
}

export type ActivityV2NotificationRowProps = {
  card: GroupedNotificationCard
  sendersById: Record<string, SenderProfile>
  expanded: boolean
  onToggleExpand: () => void
  unread: boolean
  timestamp: string
  dismissing: boolean
  onNavigate: () => void
  onDismiss: () => void
}

export default function ActivityV2NotificationRow(props: ActivityV2NotificationRowProps) {
  const {
    card,
    sendersById,
    expanded,
    onToggleExpand,
    unread,
    timestamp,
    dismissing,
    onNavigate,
    onDismiss,
  } = props

  const {
    title,
    subtitle,
    expandable,
    expandedContent,
    avatarUrl,
    actorId,
    usesBrand,
  } = useCardPresentation(card, sendersById)

  const iconKind = activityV2IconKind(card)
  const formattedTime = formatSocialTimestamp(timestamp)

  return (
    <>
      <div
        className="tt-activity-v2-mobile-row md:hidden"
        data-unread={unread ? "true" : "false"}
      >
        <MobileWebActivityRow
          title={title}
          subtitle={subtitle}
          timestamp={formattedTime}
          unread={unread}
          avatarUrl={avatarUrl}
          onNavigate={onNavigate}
          onDismiss={onDismiss}
          dismissing={dismissing}
          expandedContent={
            expandable && expanded ? expandedContent : null
          }
        />
      </div>

      <article
        className="tt-activity-v2-row hidden md:block"
        data-unread={unread ? "true" : "false"}
      >
        <div className="tt-activity-v2-row-inner">
          <div className="tt-activity-v2-row-avatar">
            {usesBrand ? (
              <div className="tt-avatar-fallback" aria-hidden>
                TT
              </div>
            ) : actorId ? (
              <ProfileAvatarLink
                userId={actorId}
                username={sendersById[actorId]?.username}
                src={avatarUrl ?? sendersById[actorId]?.avatar_url}
                stopPropagation
                imgClassName="h-10 w-10 rounded-full object-cover ring-1 ring-[var(--tt-border)]"
              />
            ) : avatarUrl ? (
              <ProfileAvatarImg
                src={avatarUrl}
                className="ring-1 ring-[var(--tt-border)]"
              />
            ) : (
              <div className="tt-avatar-fallback" aria-hidden>
                TT
              </div>
            )}
            <span className="tt-activity-v2-type-badge">
              <KindIcon kind={iconKind} />
            </span>
            {unread ? (
              <span className="tt-activity-v2-unread-dot" aria-hidden />
            ) : null}
          </div>

          <div className="min-w-0 flex-1">
            <ActivityV2RowBody
              title={title}
              subtitle={subtitle}
              formattedTime={formattedTime}
              unread={unread}
              expandable={expandable}
              expanded={expanded}
              expandedContent={expandedContent}
              onNavigate={onNavigate}
              onToggleExpand={onToggleExpand}
              cardKind={card.kind}
            />
          </div>

          <button
            type="button"
            disabled={dismissing}
            onClick={(e) => {
              e.stopPropagation()
              onDismiss()
            }}
            className="tt-activity-v2-dismiss"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      </article>
    </>
  )
}

function ActivityV2RowBody({
  title,
  subtitle,
  formattedTime,
  unread,
  expandable,
  expanded,
  expandedContent,
  onNavigate,
  onToggleExpand,
  cardKind,
}: {
  title: string
  subtitle: string | null
  formattedTime: string
  unread: boolean
  expandable: boolean
  expanded: boolean
  expandedContent: ReactNode
  onNavigate: () => void
  onToggleExpand: () => void
  cardKind: GroupedNotificationCard["kind"]
}) {
  return (
    <>
      <div className="flex items-start gap-1">
        <button
          type="button"
          onClick={onNavigate}
          className="min-w-0 flex-1 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--tt-accent)]"
        >
          <p
            className={`tt-activity-v2-row-title ${unread ? "" : "font-normal"}`}
          >
            {title}
          </p>
          {subtitle ? (
            <p className="tt-activity-v2-row-subtitle">{subtitle}</p>
          ) : null}
          <p className="tt-activity-v2-row-time">{formattedTime}</p>
        </button>
        {expandable ? (
          <button
            type="button"
            onClick={onToggleExpand}
            className="tt-activity-v2-dismiss shrink-0"
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse" : "Expand"}
          >
            <span
              className={`inline-block text-xs transition-transform ${
                expanded ? "rotate-180" : ""
              }`}
            >
              ▼
            </span>
          </button>
        ) : null}
      </div>

      {expandable && expanded ? expandedContent : null}

      {expandable ? (
        <button
          type="button"
          onClick={onNavigate}
          className="tt-activity-v2-link mt-2"
        >
          View
          {cardKind === "follow_group"
            ? " followers"
            : cardKind === "follow_request_group"
              ? " profile"
              : ""}{" "}
          →
        </button>
      ) : null}
    </>
  )
}