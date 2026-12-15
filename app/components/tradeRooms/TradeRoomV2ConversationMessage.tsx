"use client"

import RoomMessageOverflowMenu from "@/app/components/tradeRooms/RoomMessageOverflowMenu"
import { listRoomMessageMenuActions } from "@/lib/roomMessageMenuPermissions"
import RoomMessageContent from "@/app/components/messages/RoomMessageContent"
import RoomMessageFooter from "@/app/components/RoomMessageFooter"
import { TradeRoomMessageGestureSurface } from "@/app/components/mobile/tradeRooms/roomMessageMobileActions"
import {
  ProfileAvatarLink,
  ProfileUsernameLink,
} from "@/app/components/ProfileLink"
import ReplyReferenceBlock from "@/app/components/replies/ReplyReferenceBlock"
import { formatRelativeTime } from "@/lib/formatRelativeTime"
import { handleMessageReactionDoubleClick } from "@/lib/messageReactionDoubleTap"
import { MICRO } from "@/lib/microInteractions"
import { dmMessageBubbleShellClass } from "@/lib/messagesV2Ui"
import {
  aggregateRoomMessageReactions,
  MESSAGE_REACTION_BUBBLE_RESERVE_CLASS,
  MESSAGE_REACTION_DOUBLE_TAP_EMOJI,
  shouldReserveMessageReactionBubbleSpace,
  type RoomMessageReactionRow,
} from "@/lib/roomMessageReactions"
import { roomMessageElementId } from "@/lib/replyReference"
import type { RoomMemberTag } from "@/lib/tradeRoomClient"

export type TradeRoomV2ConversationMessageModel = {
  id: string
  user_id: string
  created_at: string
  parent_message_id?: string | null
  pinned?: boolean | null
  send_status?: "sending" | "sent" | "failed" | null
  room_message_reactions?: RoomMessageReactionRow[] | null
  profiles?: {
    username?: string | null
    avatar_url?: string | null
  } | null
  type?: string | null
  content: string
  image_url?: string | null
  audio_url?: string | null
  audio_duration_ms?: number | null
  private_media_bucket?: string | null
  private_media_path?: string | null
  trade_id?: string | null
  trades?: { id?: string } | null
}

type Props = {
  roomId?: string | null
  msg: TradeRoomV2ConversationMessageModel
  viewerUserId?: string | null
  needsJoin: boolean
  isOwner: boolean
  isRoomModerator: boolean
  roomOwnerUserId?: string | null
  showPinnedBadge?: boolean
  parentMessage: TradeRoomV2ConversationMessageModel | null | undefined
  parentTargetId: string
  tagIdsForMember: (userId: string) => string[]
  roomMemberTags: RoomMemberTag[]
  activeMessageMenuId: string | null
  setActiveMessageMenuId: (id: string | null) => void
  editingMessageId: string | null
  editingMessageContent: string
  setEditingMessageContent: (value: string) => void
  onSaveEdit: (messageId: string) => void
  onCancelEdit: () => void
  onViewTrade: (trade: { id?: string | null }) => void
  onViewStory: (storyId: string) => void
  onNavigate: (href: string) => void
  setLightboxImageUrl: (url: string | null) => void
  onRetryFailed?: () => void
  onTogglePin?: (messageId: string, pinned: boolean | null | undefined) => void
  onStartEdit: () => void
  onDelete: () => void
  deletingMessageId: string | null
  onReply: () => void
  onToggleReaction: (messageId: string, reaction: string) => void
  scrollToRoomMessage: (targetId: string) => boolean
  onReplyUnavailable: () => void
  nativeIos: boolean
}

export default function TradeRoomV2ConversationMessage({
  roomId,
  msg,
  viewerUserId,
  needsJoin,
  isOwner,
  isRoomModerator,
  roomOwnerUserId,
  showPinnedBadge = false,
  parentMessage,
  parentTargetId,
  tagIdsForMember,
  roomMemberTags,
  activeMessageMenuId,
  setActiveMessageMenuId,
  editingMessageId,
  editingMessageContent,
  setEditingMessageContent,
  onSaveEdit,
  onCancelEdit,
  onViewTrade,
  onViewStory,
  onNavigate,
  setLightboxImageUrl,
  onRetryFailed,
  onTogglePin,
  onStartEdit,
  onDelete,
  deletingMessageId,
  onReply,
  onToggleReaction,
  scrollToRoomMessage,
  onReplyUnavailable,
  nativeIos,
}: Props) {
  const isOutgoing = Boolean(viewerUserId) && msg.user_id === viewerUserId
  const messageCanReact =
    Boolean(viewerUserId) &&
    !needsJoin &&
    msg.send_status !== "sending" &&
    msg.send_status !== "failed"
  const reserveReactionSpace = shouldReserveMessageReactionBubbleSpace(
    msg.room_message_reactions,
    viewerUserId
  )
  const webV2 = !nativeIos
  const hasOverflowMenu =
    Boolean(viewerUserId) &&
    listRoomMessageMenuActions(msg, {
      viewerUserId,
      isRoomOwner: isOwner,
      isRoomModerator,
      roomOwnerUserId,
      senderTagIds: tagIdsForMember(msg.user_id),
      roomMemberTags,
    }).length > 0

  const gestureDisabled =
    needsJoin ||
    !viewerUserId ||
    msg.send_status === "sending" ||
    msg.send_status === "failed"

  const showFooter =
    !needsJoin ||
    aggregateRoomMessageReactions(msg.room_message_reactions, viewerUserId)
      .length > 0
  const footer = showFooter ? (
      <RoomMessageFooter
        messageId={msg.id}
        reactions={msg.room_message_reactions}
        viewerUserId={viewerUserId}
        readOnly={needsJoin}
        isOutgoing={isOutgoing}
        messagesV2={webV2}
        attachToBubble={messageCanReact}
        onReply={needsJoin ? undefined : onReply}
        onToggle={(id, reaction) => onToggleReaction(id, reaction)}
        disabled={
          msg.send_status === "sending" || msg.send_status === "failed"
        }
      />
    ) : null

  if (!webV2) {
    return (
      <TradeRoomMessageGestureSurface
        messageId={msg.id}
        domId={roomMessageElementId(msg.id)}
        setActiveMenuId={setActiveMessageMenuId}
        disabled={gestureDisabled}
        className={`group relative rounded-xl border border-white/10 bg-white/5 p-3 max-md:rounded-[18px] max-md:border-0 max-md:px-3 max-md:py-2 ${
          isOutgoing
            ? "max-md:ml-10 max-md:bg-blue-500/25"
            : "max-md:mr-8 max-md:bg-white/10"
        } ${
          msg.send_status === "sending" || msg.send_status === "failed"
            ? MICRO.softEnter
            : ""
        }`.trim()}
        onDoubleClick={(e) =>
          handleMessageReactionDoubleClick(e, messageCanReact, () =>
            onToggleReaction(msg.id, MESSAGE_REACTION_DOUBLE_TAP_EMOJI)
          )
        }
      >
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <ProfileAvatarLink
            userId={msg.user_id}
            username={msg.profiles?.username}
            src={msg.profiles?.avatar_url}
            imgClassName="h-6 w-6 shrink-0 rounded-full"
          />
          <ProfileUsernameLink
            userId={msg.user_id}
            username={msg.profiles?.username}
            className="text-sm font-semibold"
          />
          <span className="text-xs text-gray-400">
            {formatRelativeTime(msg.created_at)}
          </span>
          {showPinnedBadge || msg.pinned ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-sky-300">
              📌 Pinned
            </span>
          ) : null}
          <div className="ml-auto">
            <RoomMessageOverflowMenu
              message={msg}
              viewerUserId={viewerUserId}
              isRoomOwner={isOwner}
              isRoomModerator={isRoomModerator}
              roomOwnerUserId={roomOwnerUserId}
              senderTagIds={tagIdsForMember(msg.user_id)}
              roomMemberTags={roomMemberTags}
              activeMenuId={activeMessageMenuId}
              setActiveMenuId={setActiveMessageMenuId}
              onEdit={onStartEdit}
              onDelete={onDelete}
              onTogglePin={onTogglePin}
              deleting={deletingMessageId === msg.id}
              edge="trailing"
            />
          </div>
        </div>
        {msg.parent_message_id ? (
          <ReplyReferenceBlock
            parentMessageId={msg.parent_message_id}
            parentMessage={parentMessage}
            targetElementId={roomMessageElementId(parentTargetId)}
            onJumpToParent={() => scrollToRoomMessage(parentTargetId)}
            onUnavailable={onReplyUnavailable}
          />
        ) : null}
        <RoomMessageContent
          roomId={roomId}
          msg={msg}
          viewerUserId={viewerUserId}
          nativeIos={nativeIos}
          editingMessageId={editingMessageId}
          editingMessageContent={editingMessageContent}
          setEditingMessageContent={setEditingMessageContent}
          onSaveEdit={onSaveEdit}
          onCancelEdit={onCancelEdit}
          onViewTrade={onViewTrade}
          onViewStory={onViewStory}
          onNavigate={onNavigate}
          setLightboxImageUrl={setLightboxImageUrl}
          onRetryFailed={onRetryFailed}
        />
        {footer}
      </TradeRoomMessageGestureSurface>
    )
  }

  const bubbleExtra = `${
    reserveReactionSpace && messageCanReact
      ? MESSAGE_REACTION_BUBBLE_RESERVE_CLASS
      : ""
  } ${
    msg.send_status === "sending" || msg.send_status === "failed"
      ? MICRO.softEnter
      : ""
  }`.trim()

  return (
    <div
      className={`tt-trade-rooms-v2-message-row group/room-msg flex w-full flex-col ${
        isOutgoing ? "items-end" : "items-start"
      }`}
    >
      {!isOutgoing ? (
        <div className="mb-1 flex max-w-[85%] flex-wrap items-center gap-2 px-0.5">
          <ProfileAvatarLink
            userId={msg.user_id}
            username={msg.profiles?.username}
            src={msg.profiles?.avatar_url}
            imgClassName="h-6 w-6 shrink-0 rounded-full"
          />
          <ProfileUsernameLink
            userId={msg.user_id}
            username={msg.profiles?.username}
            className="text-sm font-semibold text-[color:var(--tt-text)]"
          />
          <span className="tt-trade-rooms-v2-message-meta text-xs">
            {formatRelativeTime(msg.created_at)}
          </span>
          {showPinnedBadge || msg.pinned ? (
            <span
              className="tt-trade-rooms-v2-pinned-badge inline-flex items-center gap-1 rounded-full border border-[color:color-mix(in_srgb,var(--tt-accent)_35%,var(--tt-border))] bg-[color:color-mix(in_srgb,var(--tt-accent)_12%,var(--tt-surface))] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[color:var(--tt-accent)]"
              aria-label="Pinned message"
            >
              <span aria-hidden>📌</span> Pinned
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        className={`flex w-full max-w-full items-start gap-1 overflow-visible ${
          isOutgoing ? "justify-end" : "justify-start"
        }`}
      >
        {isOutgoing && hasOverflowMenu ? (
          <RoomMessageOverflowMenu
            message={msg}
            viewerUserId={viewerUserId}
            isRoomOwner={isOwner}
            isRoomModerator={isRoomModerator}
            roomOwnerUserId={roomOwnerUserId}
            senderTagIds={tagIdsForMember(msg.user_id)}
            roomMemberTags={roomMemberTags}
            activeMenuId={activeMessageMenuId}
            setActiveMenuId={setActiveMessageMenuId}
            onEdit={onStartEdit}
            onDelete={onDelete}
            onTogglePin={onTogglePin}
            deleting={deletingMessageId === msg.id}
            edge="leading"
          />
        ) : null}

        <TradeRoomMessageGestureSurface
          messageId={msg.id}
          domId={roomMessageElementId(msg.id)}
          setActiveMenuId={setActiveMessageMenuId}
          disabled={gestureDisabled}
          className="flex min-w-0 overflow-visible"
          onDoubleClick={(e) =>
            handleMessageReactionDoubleClick(e, messageCanReact, () =>
              onToggleReaction(msg.id, MESSAGE_REACTION_DOUBLE_TAP_EMOJI)
            )
          }
        >
          <div className="relative inline-flex max-w-[85%] flex-col overflow-visible sm:max-w-[80%] xl:max-w-[32rem]">
            <div
              className={`relative overflow-visible ${dmMessageBubbleShellClass(
                isOutgoing,
                { nativeIos: false, extra: bubbleExtra }
              )}`}
            >
            {msg.parent_message_id ? (
              <ReplyReferenceBlock
                parentMessageId={msg.parent_message_id}
                parentMessage={parentMessage}
                targetElementId={roomMessageElementId(parentTargetId)}
                onJumpToParent={() => scrollToRoomMessage(parentTargetId)}
                onUnavailable={onReplyUnavailable}
              />
            ) : null}

            <RoomMessageContent
              roomId={roomId}
              msg={msg}
              viewerUserId={viewerUserId}
              nativeIos={false}
              editingMessageId={editingMessageId}
              editingMessageContent={editingMessageContent}
              setEditingMessageContent={setEditingMessageContent}
              onSaveEdit={onSaveEdit}
              onCancelEdit={onCancelEdit}
              onViewTrade={onViewTrade}
              onViewStory={onViewStory}
              onNavigate={onNavigate}
              setLightboxImageUrl={setLightboxImageUrl}
              onRetryFailed={onRetryFailed}
            />
            </div>
            {footer}
          </div>
        </TradeRoomMessageGestureSurface>

        {!isOutgoing && hasOverflowMenu ? (
          <RoomMessageOverflowMenu
            message={msg}
            viewerUserId={viewerUserId}
            isRoomOwner={isOwner}
            isRoomModerator={isRoomModerator}
            roomOwnerUserId={roomOwnerUserId}
            senderTagIds={tagIdsForMember(msg.user_id)}
            roomMemberTags={roomMemberTags}
            activeMenuId={activeMessageMenuId}
            setActiveMenuId={setActiveMessageMenuId}
            onEdit={onStartEdit}
            onDelete={onDelete}
            onTogglePin={onTogglePin}
            deleting={deletingMessageId === msg.id}
            edge="trailing"
          />
        ) : null}
      </div>

      {isOutgoing ? (
        <span className="tt-trade-rooms-v2-message-meta mt-1 px-0.5 text-xs">
          {formatRelativeTime(msg.created_at)}
          {showPinnedBadge || msg.pinned ? (
            <span className="ml-2 text-[color:var(--tt-accent)]">Pinned</span>
          ) : null}
        </span>
      ) : null}
    </div>
  )
}