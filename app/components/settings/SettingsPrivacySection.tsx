"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import {
  contentReportReasonLabel,
  contentReportStatusLabel,
  contentReportTargetLabel,
} from "@/lib/contentReports"
import {
  DM_PRIVACY_OPTIONS,
  fetchOwnerDmPrivacy,
  persistOwnerDmPrivacy,
  type DmPrivacy,
} from "@/lib/dmPrivacy"
import {
  fetchBlockedAccountsList,
  fetchMutedDmPeersList,
  fetchMyContentReports,
  persistProfileIsPrivate,
  unmuteDmPeerConversation,
  type BlockedAccountListRow,
  type MutedDmPeerListRow,
} from "@/lib/settingsPrivacy"
import { setUserBlocked } from "@/lib/userBlocks"
import { applySocialRelationshipCacheInvalidation } from "@/lib/backendV2/socialCacheInvalidation.ts"
import {
  noteUnblockedPeer,
  subscribeBlockedPeerList,
  USER_BLOCK_LIST_CHANGED_EVENT,
} from "@/lib/blockedPeersClient"
import { profilePath } from "@/lib/profileRoutes"
import type { ContentReportRow } from "@/lib/contentReports"
import SettingsV2Toggle from "@/app/components/settings/SettingsV2Toggle"
import SettingsV2SettingRow from "@/app/components/settings/SettingsV2SettingRow"
import {
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD_COMPACT,
  SETTINGS_V2_EMPTY,
  SETTINGS_V2_ERROR,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LIST_ROW,
  SETTINGS_V2_PROFILE_CARD,
  SETTINGS_V2_PROFILE_COLUMNS,
  SETTINGS_V2_PROFILE_COLUMNS_FLUSH,
  SETTINGS_V2_PROFILE_FORM,
  SETTINGS_V2_PROFILE_INPUT,
  SETTINGS_V2_PROFILE_PANEL_SECTION,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
  SETTINGS_V2_PRIVACY_MINI_LIST,
} from "@/app/components/settings/settingsV2Chrome"

function formatReportDate(iso: string): string {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return iso
  return new Date(ms).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

type SettingsPrivacySectionProps = {
  userId: string
  isPrivate: boolean
  onIsPrivateChange: (next: boolean) => void
  onProfilePatch: (patch: { is_private: boolean }) => void
  showError: (message: string) => void
}

export default function SettingsPrivacySection({
  userId,
  isPrivate,
  onIsPrivateChange,
  onProfilePatch,
  showError,
}: SettingsPrivacySectionProps) {
  const [privateBusy, setPrivateBusy] = useState(false)
  const [dmPrivacy, setDmPrivacy] = useState<DmPrivacy>("everyone")
  const [dmPrivacyBusy, setDmPrivacyBusy] = useState(false)
  const [blocked, setBlocked] = useState<BlockedAccountListRow[]>([])
  const [muted, setMuted] = useState<MutedDmPeerListRow[]>([])
  const [reports, setReports] = useState<ContentReportRow[]>([])
  const [listsLoading, setListsLoading] = useState(true)
  const [listsError, setListsError] = useState<string | null>(null)
  const [unblockBusyId, setUnblockBusyId] = useState<string | null>(null)
  const [unmuteBusyId, setUnmuteBusyId] = useState<string | null>(null)

  const refreshLists = useCallback(async () => {
    setListsLoading(true)
    setListsError(null)
    const [blockedResult, mutedResult, reportsResult, dmResult] =
      await Promise.all([
        fetchBlockedAccountsList(),
        fetchMutedDmPeersList(),
        fetchMyContentReports(userId),
        fetchOwnerDmPrivacy(userId),
      ])
    if (!blockedResult.ok) {
      setListsError(blockedResult.message)
    } else {
      setBlocked(blockedResult.rows)
    }
    if (!mutedResult.ok) {
      setListsError((prev) => prev ?? mutedResult.message)
    } else {
      setMuted(mutedResult.rows)
    }
    if (dmResult.ok) {
      setDmPrivacy(dmResult.value)
    } else {
      setListsError((prev) => prev ?? dmResult.message)
    }
    if (!reportsResult.ok) {
      setListsError((prev) => prev ?? reportsResult.message)
    } else {
      setReports(reportsResult.rows)
    }
    setListsLoading(false)
  }, [userId])

  useEffect(() => {
    void refreshLists()
  }, [refreshLists])

  useEffect(() => {
    return subscribeBlockedPeerList(() => {
      void refreshLists()
    })
  }, [refreshLists])

  async function handleTogglePrivate() {
    const next = !isPrivate
    setPrivateBusy(true)
    onIsPrivateChange(next)
    const result = await persistProfileIsPrivate(userId, next)
    setPrivateBusy(false)
    if (!result.ok) {
      onIsPrivateChange(isPrivate)
      showError(result.message)
      return
    }
    onProfilePatch({ is_private: next })
  }

  async function handleDmPrivacyChange(next: DmPrivacy) {
    if (next === dmPrivacy) return
    const previous = dmPrivacy
    setDmPrivacy(next)
    setDmPrivacyBusy(true)
    const result = await persistOwnerDmPrivacy(userId, next)
    setDmPrivacyBusy(false)
    if (!result.ok) {
      setDmPrivacy(previous)
      showError(result.message)
      return
    }
    setDmPrivacy(result.value)
  }

  async function handleUnmute(row: MutedDmPeerListRow) {
    setUnmuteBusyId(row.peer_id)
    const result = await unmuteDmPeerConversation(userId, row.conversation_id)
    setUnmuteBusyId(null)
    if (!result.ok) {
      showError(result.message)
      return
    }
    setMuted((prev) => prev.filter((item) => item.peer_id !== row.peer_id))
  }

  async function handleUnblock(blockedId: string) {
    setUnblockBusyId(blockedId)
    const result = await setUserBlocked(blockedId, false)
    setUnblockBusyId(null)
    if (!result.ok) {
      showError(result.message)
      return
    }
    noteUnblockedPeer(blockedId)
    applySocialRelationshipCacheInvalidation(userId)
    setBlocked((prev) => prev.filter((row) => row.blocked_id !== blockedId))
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(USER_BLOCK_LIST_CHANGED_EVENT))
    }
  }

  const dmSelectClass = `${SETTINGS_V2_INPUT} ${SETTINGS_V2_PROFILE_INPUT} max-w-[11.5rem]`

  return (
    <article
      className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_CARD} ${SETTINGS_V2_PROFILE_FORM}`}
      data-testid="settings.privacy"
    >
      <div
        className={`${SETTINGS_V2_PROFILE_COLUMNS} ${SETTINGS_V2_PROFILE_COLUMNS_FLUSH}`}
      >
        <div className="min-w-0">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Profile visibility</h3>
          <SettingsV2Toggle
            label="Private profile"
            description="Only approved followers can see your full profile. Others must request to follow you."
            checked={isPrivate}
            disabled={privateBusy}
            onChange={() => void handleTogglePrivate()}
          />
        </div>

        <div className="min-w-0">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Messaging</h3>
          <SettingsV2SettingRow
            title="Who can message me"
            description="Applies to new direct messages. Existing chats are unchanged."
          >
            <select
              id="settings-dm-privacy"
              className={dmSelectClass}
              disabled={dmPrivacyBusy}
              value={dmPrivacy}
              onChange={(event) =>
                void handleDmPrivacyChange(event.target.value as DmPrivacy)
              }
              data-testid="settings.privacy.dm.select"
              aria-label="Who can message me"
            >
              {DM_PRIVACY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.title}
                </option>
              ))}
            </select>
          </SettingsV2SettingRow>
          <p className="tt-settings-v2-toggle-desc mt-1">
            {
              DM_PRIVACY_OPTIONS.find((option) => option.value === dmPrivacy)
                ?.subtitle
            }
          </p>
        </div>
      </div>

      <div className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Blocked accounts</h3>
          <span className="tt-settings-v2-list-count">
            {listsLoading ? "…" : blocked.length === 0 ? "None" : blocked.length}
          </span>
        </div>
        {listsError ? (
          <p className={SETTINGS_V2_ERROR}>
            {listsError}{" "}
            <button type="button" className="underline" onClick={() => void refreshLists()}>
              Retry
            </button>
          </p>
        ) : null}
        {listsLoading && blocked.length === 0 ? (
          <p className={SETTINGS_V2_EMPTY}>Loading…</p>
        ) : blocked.length === 0 ? (
          <p className={SETTINGS_V2_EMPTY}>You haven&apos;t blocked anyone.</p>
        ) : (
          <ul className={SETTINGS_V2_PRIVACY_MINI_LIST}>
            {blocked.map((row) => {
              const label =
                row.username?.trim() || row.name?.trim() || "Blocked user"
              return (
                <li key={row.blocked_id} className={SETTINGS_V2_LIST_ROW}>
                  <Link
                    href={profilePath({
                      id: row.blocked_id,
                      username: row.username ?? undefined,
                    })}
                    className="flex min-w-0 flex-1 items-center gap-3"
                  >
                    <ProfileAvatarImg
                      src={row.avatar_url}
                      className="h-9 w-9 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="tt-settings-v2-list-row-title truncate">{label}</p>
                      {row.name && row.username ? (
                        <p className="tt-settings-v2-list-row-sub truncate">
                          @{row.username.replace(/^@/, "")}
                        </p>
                      ) : null}
                    </div>
                  </Link>
                  <button
                    type="button"
                    disabled={unblockBusyId === row.blocked_id}
                    onClick={() => void handleUnblock(row.blocked_id)}
                    className={`${SETTINGS_V2_BTN_SECONDARY} shrink-0 px-3 py-1.5 text-xs`}
                  >
                    Unblock
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        <div className={`${SETTINGS_V2_PROFILE_PANEL_SECTION} border-t-0 pt-5`}>
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Muted accounts</h3>
            <span className="tt-settings-v2-list-count">
              {listsLoading ? "…" : muted.length === 0 ? "None" : muted.length}
            </span>
          </div>
          {listsLoading && muted.length === 0 ? (
            <p className={SETTINGS_V2_EMPTY}>Loading…</p>
          ) : muted.length === 0 ? (
            <p className={SETTINGS_V2_EMPTY}>Muted conversations will appear here.</p>
          ) : (
            <ul
              className={SETTINGS_V2_PRIVACY_MINI_LIST}
              data-testid="settings.privacy.muted"
            >
              {muted.map((row) => {
                const label =
                  row.username?.trim() || row.name?.trim() || "Muted account"
                return (
                  <li key={row.peer_id} className={SETTINGS_V2_LIST_ROW}>
                    <Link
                      href={profilePath({
                        id: row.peer_id,
                        username: row.username ?? undefined,
                      })}
                      className="flex min-w-0 flex-1 items-center gap-3"
                    >
                      <ProfileAvatarImg
                        src={row.avatar_url}
                        className="h-9 w-9 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="tt-settings-v2-list-row-title truncate">{label}</p>
                        {row.name && row.username ? (
                          <p className="tt-settings-v2-list-row-sub truncate">
                            @{row.username.replace(/^@/, "")}
                          </p>
                        ) : null}
                      </div>
                    </Link>
                    <button
                      type="button"
                      disabled={unmuteBusyId === row.peer_id}
                      onClick={() => void handleUnmute(row)}
                      className={`${SETTINGS_V2_BTN_SECONDARY} shrink-0 px-3 py-1.5 text-xs`}
                    >
                      Unmute
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className={`${SETTINGS_V2_PROFILE_PANEL_SECTION} border-t-0 pt-5`}>
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Your reports</h3>
            <span className="tt-settings-v2-list-count">
              {listsLoading ? "…" : reports.length === 0 ? "None" : reports.length}
            </span>
          </div>
          {listsLoading && reports.length === 0 ? (
            <p className={SETTINGS_V2_EMPTY}>Loading…</p>
          ) : reports.length === 0 ? (
            <p className={SETTINGS_V2_EMPTY}>You haven&apos;t submitted any reports yet.</p>
          ) : (
            <ul
              className={`${SETTINGS_V2_PRIVACY_MINI_LIST} tt-settings-v2-privacy-mini-list--reports`}
            >
              {reports.map((row) => (
                <li key={row.id} className={SETTINGS_V2_LIST_ROW}>
                  <p className="tt-settings-v2-list-row-title">
                    {contentReportTargetLabel(row.target_type)}
                    <span className="tt-settings-v2-list-row-sub font-normal">
                      {" · "}
                      {contentReportReasonLabel(row.reason)}
                    </span>
                  </p>
                  <p className="tt-settings-v2-list-row-sub">
                    {formatReportDate(row.created_at)}
                    {" · "}
                    {contentReportStatusLabel(row.status)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </article>
  )
}