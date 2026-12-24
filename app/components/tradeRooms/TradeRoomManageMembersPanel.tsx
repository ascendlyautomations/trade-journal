"use client"

import EmptyState from "@/app/components/ui/EmptyState"
import { ProfileAvatarLink, ProfileUsernameLink } from "@/app/components/ProfileLink"
import TradeRoomMemberRowMenu from "@/app/components/tradeRooms/TradeRoomMemberRowMenu"
import { SkeletonLeaderboardRow } from "@/app/components/ui/skeletons"
import type { RoomMemberTag } from "@/lib/tradeRoomClient"
import {
  canAssignRoomMemberTag,
  memberHasModeratorTag,
} from "@/lib/tradeRoomModerationPermission"
import {
  TRADE_ROOM_V2_MEMBER_ROW_CLASS,
  TRADE_ROOM_V2_TAG_CHIP_ACTIVE_CLASS,
  TRADE_ROOM_V2_TAG_CHIP_INACTIVE_CLASS,
} from "@/lib/tradeRoomsV2MemberChrome"
import type { TradeRoomManageMembersPanelProps } from "@/app/components/tradeRooms/tradeRoomManageMembersTypes"

function ActionSpinner({ className = "border-current" }: { className?: string }) {
  return (
    <span
      className={`inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-t-transparent ${className}`}
      aria-hidden
    />
  )
}

export default function TradeRoomManageMembersPanel({
  variant = "embedded",
  memberSearchQuery,
  onMemberSearchQueryChange,
  loadingManageMembers,
  filteredManageMembers,
  manageMembers,
  filteredBannedUsers,
  bannedUsers,
  currentUserId,
  roomOwnerUserId,
  canManageRoom,
  canModerateRoom,
  canActOnMember,
  tagIdsForMember,
  roomMemberTags,
  roomModeratorPresetTag,
  memberActionBusy,
  memberActionConfirm,
  onMemberActionConfirmChange,
  onConfirmMemberAction,
  memberActionConfirmCopy,
  removingMemberId,
  banningMemberId,
  unbanningBanId,
  settingModeratorUserId,
  onToggleMemberTag,
  onClose,
}: TradeRoomManageMembersPanelProps) {
  return (
    <div
      className={
        variant === "embedded"
          ? "relative flex min-h-[min(50dvh,420px)] flex-col"
          : "relative flex min-h-0 flex-1 flex-col"
      }
    >
      {variant === "modal" ? (
        <h2 className="tt-trade-rooms-v2-modal-title mb-3 shrink-0">
          Manage Members
        </h2>
      ) : null}

      <input
        type="search"
        value={memberSearchQuery}
        onChange={(e) => onMemberSearchQueryChange(e.target.value)}
        className="tt-trade-rooms-v2-modal-field mb-3 shrink-0"
        placeholder="Search members"
        autoComplete="off"
      />

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loadingManageMembers ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonLeaderboardRow
                key={i}
                className="rounded-lg bg-[color:var(--tt-surface-nested)] px-2"
              />
            ))}
          </div>
        ) : (
          <>
            {filteredManageMembers.length === 0 ? (
              manageMembers.length === 0 ? (
                <EmptyState title="No Members Yet" className="py-6" />
              ) : (
                <EmptyState
                  title="No Members Found"
                  description="Try adjusting your search."
                  className="py-6"
                />
              )
            ) : (
              <div className="space-y-2">
                {filteredManageMembers.map((member) => {
                  const isSelf = member.user_id === currentUserId
                  const displayName = member.profiles?.name?.trim()
                  const username = member.profiles?.username?.trim()
                  const avatarSrc = member.profiles?.avatar_url
                  const isRemoving = removingMemberId === member.user_id
                  const isBanning = banningMemberId === member.user_id
                  const memberTagIds = tagIdsForMember(member.user_id)
                  const targetIsModerator = memberHasModeratorTag({
                    tagIds: memberTagIds,
                    tags: roomMemberTags,
                  })
                  const showsModerationActions =
                    !isSelf && canActOnMember(member.user_id)
                  const canManageModeratorStatus =
                    canManageRoom &&
                    !isSelf &&
                    member.user_id !== roomOwnerUserId
                  const isSettingModerator =
                    settingModeratorUserId === member.user_id
                  const assignableTags = roomMemberTags.filter((tag) =>
                    canAssignRoomMemberTag({
                      tagName: tag.name,
                      canManageRoom,
                      canModerateRoom,
                    })
                  )

                  return (
                    <div
                      key={member.user_id}
                      className="tt-trade-rooms-v2-room-info-member-row rounded-xl border border-[color:var(--tt-border)] p-2"
                    >
                      <div className="flex items-center gap-3">
                        <ProfileAvatarLink
                          userId={member.user_id}
                          username={username}
                          src={avatarSrc}
                          imgClassName="h-9 w-9 shrink-0 rounded-full object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <ProfileUsernameLink
                            userId={member.user_id}
                            username={username}
                            className="block truncate text-sm font-medium"
                          />
                          {displayName ? (
                            <p className="truncate text-xs text-[color:var(--tt-text-secondary)]">
                              {displayName}
                            </p>
                          ) : null}
                          {targetIsModerator ? (
                            <span
                              className={`mt-0.5 inline-flex text-[10px] ${TRADE_ROOM_V2_TAG_CHIP_ACTIVE_CLASS}`}
                            >
                              Moderator
                            </span>
                          ) : null}
                        </div>
                        {isSelf ? (
                          <span className="shrink-0 text-xs text-[color:var(--tt-text-muted)]">
                            You
                          </span>
                        ) : showsModerationActions || canManageModeratorStatus ? (
                          <TradeRoomMemberRowMenu
                            disabled={memberActionBusy}
                            ariaLabel={`Member actions for ${username ?? "member"}`}
                            items={[
                              ...(canManageModeratorStatus && roomModeratorPresetTag
                                ? [
                                    {
                                      id: "moderator",
                                      label: targetIsModerator
                                        ? "Remove Moderator"
                                        : "Make Moderator",
                                      disabled: isSettingModerator,
                                      onSelect: () =>
                                        onMemberActionConfirmChange({
                                          kind: targetIsModerator
                                            ? "demoteModerator"
                                            : "promoteModerator",
                                          userId: member.user_id,
                                        }),
                                    },
                                  ]
                                : []),
                              ...(showsModerationActions
                                ? [
                                    {
                                      id: "ban",
                                      label: "Ban Member",
                                      variant: "danger" as const,
                                      disabled: isBanning,
                                      onSelect: () =>
                                        onMemberActionConfirmChange({
                                          kind: "ban",
                                          userId: member.user_id,
                                        }),
                                    },
                                    {
                                      id: "remove",
                                      label: "Remove Member",
                                      variant: "danger" as const,
                                      disabled: isRemoving,
                                      onSelect: () =>
                                        onMemberActionConfirmChange({
                                          kind: "remove",
                                          userId: member.user_id,
                                        }),
                                    },
                                  ]
                                : []),
                            ]}
                          />
                        ) : null}
                      </div>
                      {canModerateRoom && assignableTags.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5 pl-12">
                          {assignableTags.map((tag) => {
                            const active = memberTagIds.includes(tag.id)
                            return (
                              <button
                                key={tag.id}
                                type="button"
                                disabled={memberActionBusy || isSelf}
                                onClick={() =>
                                  onToggleMemberTag(member.user_id, tag)
                                }
                                className={
                                  active
                                    ? TRADE_ROOM_V2_TAG_CHIP_ACTIVE_CLASS
                                    : TRADE_ROOM_V2_TAG_CHIP_INACTIVE_CLASS
                                }
                              >
                                {tag.name}
                              </button>
                            )
                          })}
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )}

            <div className="mt-4 border-t border-[color:var(--tt-border)] pt-4">
              <p className="mb-2 text-sm font-medium text-[color:var(--tt-text)]">
                Banned Users
              </p>
              {filteredBannedUsers.length === 0 ? (
                <p className="py-2 text-sm text-[color:var(--tt-text-muted)]">
                  {bannedUsers.length === 0
                    ? "No banned users."
                    : "No banned users match your search."}
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredBannedUsers.map((ban) => {
                    const displayName = ban.profiles?.name?.trim()
                    const username = ban.profiles?.username?.trim()
                    const avatarSrc = ban.profiles?.avatar_url
                    const isUnbanning = unbanningBanId === ban.id
                    const canUnban = canActOnMember(ban.user_id)

                    return (
                      <div
                        key={ban.id}
                        className={TRADE_ROOM_V2_MEMBER_ROW_CLASS}
                      >
                        <ProfileAvatarLink
                          userId={ban.user_id}
                          username={username}
                          src={avatarSrc}
                          imgClassName="h-9 w-9 shrink-0 rounded-full object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <ProfileUsernameLink
                            userId={ban.user_id}
                            username={username}
                            className="block truncate text-sm font-medium text-[color:var(--tt-text)]"
                          />
                          {displayName ? (
                            <p className="truncate text-xs text-[color:var(--tt-text-muted)]">
                              {displayName}
                            </p>
                          ) : null}
                        </div>
                        {canUnban ? (
                          <button
                            type="button"
                            disabled={memberActionBusy}
                            onClick={() =>
                              onMemberActionConfirmChange({
                                kind: "unban",
                                banId: ban.id,
                              })
                            }
                            className="tt-v2-btn-secondary inline-flex shrink-0 items-center gap-1 px-2 py-1 text-xs disabled:opacity-50"
                          >
                            {isUnbanning ? (
                              <>
                                <ActionSpinner className="border-green-400" />
                                Unbanning...
                              </>
                            ) : (
                              "Unban"
                            )}
                          </button>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {variant === "modal" && onClose ? (
        <div className="mt-4 flex shrink-0 justify-end">
          <button
            type="button"
            disabled={memberActionBusy || memberActionConfirm != null}
            onClick={() => {
              onMemberActionConfirmChange(null)
              onClose()
            }}
            className="text-sm text-[color:var(--tt-text-secondary)] disabled:opacity-50"
          >
            Close
          </button>
        </div>
      ) : null}

      {memberActionConfirm ? (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-[color:var(--tt-overlay,rgb(0_0_0/0.55))] p-4 backdrop-blur-[2px]"
          onClick={(e) => e.stopPropagation()}
          role="presentation"
        >
          <div className="tt-trade-rooms-v2-modal-panel w-full max-w-[320px] p-5 shadow-xl">
            <p className="mb-4 text-sm text-[color:var(--tt-text-secondary)]">
              {memberActionConfirmCopy(memberActionConfirm)}
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={memberActionBusy}
                onClick={() => onMemberActionConfirmChange(null)}
                className="text-sm text-[color:var(--tt-text-muted)] hover:text-[color:var(--tt-text)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={memberActionBusy}
                onClick={() => void onConfirmMemberAction()}
                className={
                  memberActionConfirm.kind === "unban" ||
                  memberActionConfirm.kind === "promoteModerator"
                    ? "tt-v2-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-sm disabled:opacity-50"
                    : memberActionConfirm.kind === "demoteModerator"
                      ? "tt-v2-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-sm disabled:opacity-50"
                      : memberActionConfirm.kind === "ban"
                        ? "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-[color:var(--tt-warning)] hover:bg-[color:color-mix(in_srgb,var(--tt-warning)_12%,transparent)] disabled:opacity-50"
                        : "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-[color:var(--tt-negative)] hover:bg-[color:color-mix(in_srgb,var(--tt-negative)_12%,transparent)] disabled:opacity-50"
                }
              >
                {memberActionBusy ? (
                  <>
                    <ActionSpinner />
                    Confirming...
                  </>
                ) : memberActionConfirm.kind === "unban" ? (
                  "Unban"
                ) : memberActionConfirm.kind === "ban" ? (
                  "Ban"
                ) : memberActionConfirm.kind === "promoteModerator" ? (
                  "Make Moderator"
                ) : memberActionConfirm.kind === "demoteModerator" ? (
                  "Remove Moderator"
                ) : (
                  "Remove"
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}