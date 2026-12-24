import type { RoomMemberTag } from "@/lib/tradeRoomClient"

export type TradeRoomMemberManageRow = {
  user_id: string
  profiles?: {
    id?: string
    username?: string | null
    name?: string | null
    avatar_url?: string | null
  } | null
}

export type TradeRoomBanManageRow = {
  id: string
  user_id: string
  profiles?: {
    id?: string
    username?: string | null
    name?: string | null
    avatar_url?: string | null
  } | null
}

export type TradeRoomMemberActionConfirm =
  | { kind: "remove"; userId: string }
  | { kind: "ban"; userId: string }
  | { kind: "unban"; banId: string }
  | { kind: "promoteModerator"; userId: string }
  | { kind: "demoteModerator"; userId: string }

export type TradeRoomManageMembersPanelProps = {
  variant?: "embedded" | "modal"
  memberSearchQuery: string
  onMemberSearchQueryChange: (query: string) => void
  loadingManageMembers: boolean
  filteredManageMembers: TradeRoomMemberManageRow[]
  manageMembers: TradeRoomMemberManageRow[]
  filteredBannedUsers: TradeRoomBanManageRow[]
  bannedUsers: TradeRoomBanManageRow[]
  currentUserId: string | undefined
  roomOwnerUserId: string | undefined
  canManageRoom: boolean
  canModerateRoom: boolean
  canActOnMember: (userId: string) => boolean
  tagIdsForMember: (userId: string) => string[]
  roomMemberTags: RoomMemberTag[]
  roomModeratorPresetTag: RoomMemberTag | null
  memberActionBusy: boolean
  memberActionConfirm: TradeRoomMemberActionConfirm | null
  onMemberActionConfirmChange: (next: TradeRoomMemberActionConfirm | null) => void
  onConfirmMemberAction: () => void
  memberActionConfirmCopy: (confirm: TradeRoomMemberActionConfirm) => string
  removingMemberId: string | null
  banningMemberId: string | null
  unbanningBanId: string | null
  settingModeratorUserId: string | null
  onToggleMemberTag: (userId: string, tag: RoomMemberTag) => void
  onClose?: () => void
}