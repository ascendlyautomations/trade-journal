import {
  canDeleteRoomMessage,
  canEditRoomMessage,
  isOwnRoomMessage,
} from "@/lib/roomModeration"

type RoomMessageMenuMessage = {
  id: string
  user_id: string
  type?: string | null
  pinned?: boolean | null
}

type Options = {
  viewerUserId: string | null | undefined
  isRoomOwner: boolean
  isRoomModerator?: boolean
  roomOwnerUserId?: string | null
  senderTagIds?: string[]
  roomMemberTags?: { id: string; name: string }[]
}

/** Room owner may pin/unpin any message in the room (web parity with existing handleTogglePin). */
export function canPinRoomMessage(
  viewerUserId: string | null | undefined,
  isRoomOwner: boolean
): boolean {
  return Boolean(viewerUserId) && isRoomOwner
}

export type RoomMessageMenuActionId =
  | "pin"
  | "unpin"
  | "edit"
  | "delete-everyone"

export function listRoomMessageMenuActions(
  message: RoomMessageMenuMessage,
  options: Options
): RoomMessageMenuActionId[] {
  const { viewerUserId, isRoomOwner, isRoomModerator, roomOwnerUserId, senderTagIds, roomMemberTags } =
    options
  if (!viewerUserId) return []

  const actions: RoomMessageMenuActionId[] = []

  if (canPinRoomMessage(viewerUserId, isRoomOwner)) {
    actions.push(message.pinned ? "unpin" : "pin")
  }

  if (canEditRoomMessage(viewerUserId, message)) {
    actions.push("edit")
  }

  if (
    canDeleteRoomMessage(viewerUserId, message, {
      isRoomOwner,
      isRoomModerator,
      roomOwnerUserId,
      senderTagIds,
      tags: roomMemberTags,
    })
  ) {
    actions.push("delete-everyone")
  }

  return actions
}

export function roomMessageDeleteNeedsConfirm(
  viewerUserId: string | null | undefined,
  message: { user_id: string }
): boolean {
  return Boolean(viewerUserId) && !isOwnRoomMessage(viewerUserId, message)
}

/** Delete for Me is not implemented for room_messages (native passes canDeleteForMe: false). */
export const ROOM_MESSAGE_DELETE_FOR_ME_SUPPORTED = false