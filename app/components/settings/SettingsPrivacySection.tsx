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
import {
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_EMPTY,
  SETTINGS_V2_ERROR,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_LIST,
  SETTINGS_V2_LIST_ROW,
  SETTINGS_V2_PAGE_GRID,
  SETTINGS_V2_PAGE_GRID_2,
  SETTINGS_V2_PAGE_STACK,
  SETTINGS_V2_SUBDIVIDER,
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

  return (
    <div className={SETTINGS_V2_PAGE_STACK} data-testid="settings.privacy">
      <div className={`${SETTINGS_V2_PAGE_GRID} ${SETTINGS_V2_PAGE_GRID_2}`}>
      <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-4`}>
        <div>
          <h3 className={SETTINGS_V2_GROUP_TITLE}>Profile visibility</h3>
          <SettingsV2Toggle
            variant="button"
            label="Private profile"
            description="Only approved followers can see your full profile. Others must request to follow you."
            checked={isPrivate}
            disabled={privateBusy}
            buttonBusyLabel="Saving…"
            onChange={() => void handleTogglePrivate()}
          />
        </div>
        <div className={SETTINGS_V2_SUBDIVIDER}>
          <h3 className={SETTINGS_V2_GROUP_TITLE}>Who can message me</h3>
          <p className={SETTINGS_V2_GROUP_DESC}>
            This applies to new direct messages. Existing conversations are not
            affected.
          </p>
          <ul className={SETTINGS_V2_LIST}>
            {DM_PRIVACY_OPTIONS.map((option) => {
              const selected = dmPrivacy === option.value
              return (
                <li key={option.value}>
                  <button
                    type="button"
                    disabled={dmPrivacyBusy}
                    onClick={() => void handleDmPrivacyChange(option.value)}
                    className="tt-settings-v2-list-button"
                    data-testid={`settings.privacy.dm.${option.value}`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="tt-settings-v2-list-row-title">
                        {option.title}
                      </p>
                      <p className="tt-settings-v2-list-row-sub">
                        {option.subtitle}
                      </p>
                    </div>
                    {selected ? (
                      <span className="tt-settings-v2-list-check" aria-hidden>
                        ✓
                      </span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-6`}>
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className={SETTINGS_V2_GROUP_TITLE}>Blocked accounts</h3>
            <span className="tt-settings-v2-list-count">
              {listsLoading ? "…" : blocked.length === 0 ? "None" : blocked.length}
            </span>
          </div>
          <p className={SETTINGS_V2_GROUP_DESC}>
            Blocked users cannot message you and their content is hidden where
            applicable.
          </p>
          {listsError ? (
            <p className={SETTINGS_V2_ERROR}>
              {listsError}{" "}
              <button
                type="button"
                className="underline"
                onClick={() => void refreshLists()}
              >
                Retry
              </button>
            </p>
          ) : null}
          {listsLoading && blocked.length === 0 ? (
            <p className={SETTINGS_V2_EMPTY}>Loading…</p>
          ) : blocked.length === 0 ? (
            <p className={SETTINGS_V2_EMPTY}>You haven&apos;t blocked anyone.</p>
          ) : (
            <ul className={SETTINGS_V2_LIST}>
              {blocked.map((row) => {
                const label =
                  row.username?.trim() ||
                  row.name?.trim() ||
                  "Blocked user"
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
                        className="h-10 w-10 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="tt-settings-v2-list-row-title truncate">
                          {label}
                        </p>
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
                      className="tt-settings-v2-link-action shrink-0 disabled:opacity-50"
                    >
                      Unblock
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className={SETTINGS_V2_SUBDIVIDER}>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className={SETTINGS_V2_GROUP_TITLE}>Muted accounts</h3>
            <span className="tt-settings-v2-list-count">
              {listsLoading ? "…" : muted.length === 0 ? "None" : muted.length}
            </span>
          </div>
          <p className={SETTINGS_V2_GROUP_DESC}>
            Muting turns off notifications for a direct message conversation. You
            can still read messages when you open the chat. This is separate from
            muting notifications inside a community room.
          </p>
          {listsLoading && muted.length === 0 ? (
            <p className={SETTINGS_V2_EMPTY}>Loading…</p>
          ) : muted.length === 0 ? (
            <p className={SETTINGS_V2_EMPTY}>
              Muted conversations will appear here.
            </p>
          ) : (
            <ul className={SETTINGS_V2_LIST} data-testid="settings.privacy.muted">
              {muted.map((row) => {
                const label =
                  row.username?.trim() ||
                  row.name?.trim() ||
                  "Muted account"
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
                        className="h-10 w-10 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="tt-settings-v2-list-row-title truncate">
                          {label}
                        </p>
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
                      className="tt-settings-v2-link-action shrink-0 disabled:opacity-50"
                    >
                      Unmute
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className={SETTINGS_V2_SUBDIVIDER}>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className={SETTINGS_V2_GROUP_TITLE}>Your reports</h3>
            <span className="tt-settings-v2-list-count">
              {listsLoading ? "…" : reports.length === 0 ? "None" : reports.length}
            </span>
          </div>
          <p className={SETTINGS_V2_GROUP_DESC}>
            Content you reported for review under the Community Guidelines.
          </p>
          {listsLoading && reports.length === 0 ? (
            <p className={SETTINGS_V2_EMPTY}>Loading…</p>
          ) : reports.length === 0 ? (
            <p className={SETTINGS_V2_EMPTY}>
              You haven&apos;t submitted any reports yet.
            </p>
          ) : (
            <ul className={SETTINGS_V2_LIST}>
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
      </section>
      </div>
    </div>
  )
}
