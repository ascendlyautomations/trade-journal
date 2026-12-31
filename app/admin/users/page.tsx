"use client"

import { useCallback, useEffect, useState } from "react"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import { AdminUserDetailPanel } from "@/app/components/admin/users/AdminUserDetailPanel"
import {
  AdminUsersBulkDeleteModal,
  type BulkDeleteOutcome,
} from "@/app/components/admin/users/AdminUsersBulkDeleteModal"
import { AdminDataTable } from "@/app/components/admin/queue/AdminDataTable"
import { AdminPagination } from "@/app/components/admin/queue/AdminPagination"
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminQueueLayout,
  AdminSearchField,
  AdminStatusBadge,
} from "@/app/components/admin/queue/AdminQueuePrimitives"
import { postAdminUserDelete } from "@/lib/adminUserDeleteClient"
import {
  adminUserBanBadgeTone,
  adminUserBetaBadgeTone,
  adminUserCommunityBadgeTone,
  adminUserPrivacyBadgeTone,
  adminUserProBadgeTone,
} from "@/lib/adminUserUi"
import { banUser, setUserHiddenFromCommunity, unbanUser } from "@/lib/adminModeration"
import {
  type AdminUserActivityCounts,
  type AdminUserListRow,
  fetchAdminUserDirectory,
  fetchUserActivityCounts,
} from "@/lib/adminUsersDirectory"
import { ADMIN_QUEUE_SELECT_TRIGGER, adminQueueFormatDate } from "@/lib/adminQueueUi"
import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"
import { supabase } from "@/lib/supabaseClient"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import CustomSelect from "@/app/components/CustomSelect"
import { ConfirmModal, usePromptConfirm, useToast } from "@/app/components/ui"

const PAGE_SIZE = 20

function bulkUserLabel(row: Pick<AdminUserListRow, "id" | "username">) {
  return row.username ? `@${row.username}` : row.id
}

export default function AdminUsersPage() {
  const toast = useToast()
  const { ask, confirmModalProps } = usePromptConfirm()
  const { checking, allowed, adminUserId } = useAdminPageAccess("users")

  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [bannedFilter, setBannedFilter] = useState<"all" | "banned" | "active">("all")
  const [proFilter, setProFilter] = useState<"all" | "pro" | "non_pro">("all")
  const [privacyFilter, setPrivacyFilter] = useState<"all" | "private" | "public">("all")
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<AdminUserListRow[]>([])
  const [total, setTotal] = useState(0)
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState<string | null>(null)

  const [selected, setSelected] = useState<AdminUserListRow | null>(null)
  const [counts, setCounts] = useState<AdminUserActivityCounts | null>(null)
  const [countsError, setCountsError] = useState<string | null>(null)
  const [countsLoading, setCountsLoading] = useState(false)
  const [banReason, setBanReason] = useState("")
  const [moderationBusy, setModerationBusy] = useState(false)
  const [deleteView, setDeleteView] = useState(false)
  const [deletePreview, setDeletePreview] = useState<Record<string, unknown> | null>(null)
  const [deletePreviewLoading, setDeletePreviewLoading] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState("")
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<{
    step?: string | null
    table?: string | null
    message: string
  } | null>(null)

  /** TEMPORARY BETA CLEANUP TOOL */
  const [adminUserIds, setAdminUserIds] = useState<Set<string>>(new Set())
  const [bulkSelectedIds, setBulkSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false)
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState("")
  const [bulkDeleteBusy, setBulkDeleteBusy] = useState(false)
  const [bulkDeleteOutcome, setBulkDeleteOutcome] = useState<BulkDeleteOutcome | null>(null)
  const [bulkCleanupMode, setBulkCleanupMode] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search), 300)
    return () => window.clearTimeout(t)
  }, [search])

  useEffect(() => {
    setOffset(0)
  }, [debouncedSearch, bannedFilter, proFilter, privacyFilter])

  useEffect(() => {
    if (!allowed) return
    let cancelled = false
    void (async () => {
      const { data, error } = await supabase.rpc("admin_list_admin_user_ids")
      if (cancelled) return
      if (error) {
        console.error("[admin/users] admin_list_admin_user_ids", error.message)
        setAdminUserIds(new Set())
        return
      }
      setAdminUserIds(new Set((data ?? []).map((id) => String(id))))
    })()
    return () => {
      cancelled = true
    }
  }, [allowed])

  const isBulkDeletable = useCallback(
    (row: AdminUserListRow) => {
      if (!adminUserId) return false
      if (row.id === adminUserId) return false
      if (adminUserIds.has(row.id)) return false
      return true
    },
    [adminUserId, adminUserIds]
  )

  const deletableRowsOnPage = rows.filter(isBulkDeletable)
  const bulkSelectedCount = bulkSelectedIds.size
  const showBulkSelection = bulkCleanupMode || bulkSelectedCount > 0

  function exitBulkCleanupMode() {
    setBulkCleanupMode(false)
    setBulkSelectedIds(new Set())
  }
  const allDeletableOnPageSelected =
    deletableRowsOnPage.length > 0 &&
    deletableRowsOnPage.every((row) => bulkSelectedIds.has(row.id))
  const someDeletableOnPageSelected =
    deletableRowsOnPage.some((row) => bulkSelectedIds.has(row.id)) &&
    !allDeletableOnPageSelected

  function toggleBulkSelectRow(row: AdminUserListRow) {
    if (!isBulkDeletable(row)) return
    setBulkSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(row.id)) next.delete(row.id)
      else next.add(row.id)
      return next
    })
  }

  function toggleBulkSelectAllOnPage() {
    if (allDeletableOnPageSelected) {
      setBulkSelectedIds((prev) => {
        const next = new Set(prev)
        for (const row of deletableRowsOnPage) next.delete(row.id)
        return next
      })
      return
    }
    setBulkSelectedIds((prev) => {
      const next = new Set(prev)
      for (const row of deletableRowsOnPage) next.add(row.id)
      return next
    })
  }

  function openBulkDeleteModal() {
    if (bulkSelectedCount === 0) return
    setBulkDeleteConfirm("")
    setBulkDeleteOutcome(null)
    setBulkDeleteModalOpen(true)
  }

  function closeBulkDeleteModal() {
    if (bulkDeleteBusy) return
    setBulkDeleteModalOpen(false)
    setBulkDeleteConfirm("")
  }

  function resolveBulkSelectedRows(): AdminUserListRow[] {
    const byId = new Map(rows.map((r) => [r.id, r]))
    return [...bulkSelectedIds].map(
      (id) =>
        byId.get(id) ?? {
          id,
          username: "",
          name: "",
          email: "",
          avatar_url: null,
          created_at: "",
          is_private: false,
          is_pro: false,
          subscription_status: "",
          referral_code: "",
          is_banned: false,
          banned_reason: null,
          banned_at: null,
          is_beta_tester: false,
          is_hidden_from_community: false,
          full_count: 0,
        }
    )
  }

  const bulkModalRows = bulkDeleteModalOpen ? resolveBulkSelectedRows() : []

  const loadDirectory = useCallback(async () => {
    if (!allowed) return
    setListLoading(true)
    setListError(null)
    const { rows: r, total: t, error } = await fetchAdminUserDirectory(supabase, {
      search: debouncedSearch,
      banned: bannedFilter,
      pro: proFilter,
      privacy: privacyFilter,
      limit: PAGE_SIZE,
      offset,
    })
    if (error) {
      setListError(toUserFacingErrorMessage(error))
      setRows([])
      setTotal(0)
    } else {
      setRows(r)
      setTotal(t)
    }
    setListLoading(false)
  }, [allowed, debouncedSearch, bannedFilter, proFilter, privacyFilter, offset])

  useEffect(() => {
    void loadDirectory()
  }, [loadDirectory])

  async function handleBulkDeleteSelected() {
    if (bulkDeleteConfirm !== "DELETE" || bulkSelectedCount === 0) return

    const selectedRows = resolveBulkSelectedRows()
    const outcome: BulkDeleteOutcome = { deleted: [], skipped: [], failed: [] }

    setBulkDeleteBusy(true)
    setBulkDeleteOutcome(null)

    for (const row of selectedRows) {
      const label = bulkUserLabel(row)
      if (!isBulkDeletable(row)) {
        const reason =
          row.id === adminUserId
            ? "You cannot delete your own account."
            : adminUserIds.has(row.id)
              ? "Admin accounts cannot be deleted."
              : "Not eligible for deletion."
        outcome.skipped.push({ id: row.id, username: label, reason })
        continue
      }

      const result = await postAdminUserDelete(row.id)
      if (result.ok) {
        outcome.deleted.push({ id: row.id, username: label })
        setBulkSelectedIds((prev) => {
          const next = new Set(prev)
          next.delete(row.id)
          return next
        })
      } else if (
        result.error.code === "SELF_DELETE" ||
        result.error.code === "ADMIN_TARGET"
      ) {
        outcome.skipped.push({
          id: row.id,
          username: label,
          reason: toUserFacingErrorMessage(result.error),
        })
      } else {
        outcome.failed.push({
          id: row.id,
          username: label,
          message: toUserFacingErrorMessage(result.error),
          step: result.error.step,
          table: result.error.table,
        })
      }
    }

    setBulkDeleteOutcome(outcome)
    setBulkDeleteBusy(false)
    await loadDirectory()
  }

  useEffect(() => {
    if (!selected?.id) {
      setCounts(null)
      setCountsError(null)
      return
    }
    let cancelled = false
    setCountsLoading(true)
    setCountsError(null)
    void (async () => {
      const { data, error } = await fetchUserActivityCounts(supabase, selected.id)
      if (cancelled) return
      if (error) {
        setCountsError(toUserFacingErrorMessage(error))
        setCounts(data)
      } else {
        setCounts(data)
        setCountsError(null)
      }
      setCountsLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [selected?.id])

  function openRow(row: AdminUserListRow) {
    setSelected(row)
    setBanReason(row.banned_reason || "")
    setDeleteView(false)
    setDeletePreview(null)
    setDeleteConfirm("")
    setDeleteError(null)
  }

  async function openDeleteView() {
    if (!selected) return
    setDeleteView(true)
    setDeleteConfirm("")
    setDeleteError(null)
    setDeletePreviewLoading(true)
    try {
      const res = await fetch(`/api/admin/users/${selected.id}/delete-preview`, {
        credentials: "include",
        headers: {
          ...(await supabaseBearerHeaders()),
        },
      })
      const data = (await res.json()) as { preview?: Record<string, unknown>; error?: string }
      if (!res.ok) {
        throw new Error(data.error || "Failed to load deletion preview")
      }
      setDeletePreview(data.preview ?? null)
    } catch (err) {
      setDeleteError({
        message: toUserFacingErrorMessage(
          err,
          "Failed to load deletion preview"
        ),
      })
      setDeletePreview(null)
    } finally {
      setDeletePreviewLoading(false)
    }
  }

  function handleDeleteUser() {
    if (!selected || deleteConfirm !== "DELETE") return
    const target = selected
    ask({
      title: `Delete @${target.username || target.id}?`,
      description: "This is permanent and cannot be undone.",
      confirmLabel: "Delete user",
      destructive: true,
      onConfirm: async () => {
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      const result = await postAdminUserDelete(target.id)
      if (!result.ok) {
        console.error("[admin-users] delete failed", result.error)
        setDeleteError({
          message: toUserFacingErrorMessage(result.error),
        })
        throw new Error(result.error.message)
      }
      setSelected(null)
      setDeleteView(false)
      setDeletePreview(null)
      setDeleteConfirm("")
      await loadDirectory()
    } catch (err) {
      setDeleteError({
        message: toUserFacingErrorMessage(err, "Delete failed"),
      })
      throw err
    } finally {
      setDeleteBusy(false)
    }
      },
    })
  }

  const deleteBlockedReason =
    selected && adminUserId && selected.id === adminUserId
      ? "You cannot delete your own account."
      : null

  async function handleBan() {
    if (!selected || !adminUserId) return
    if (!banReason.trim()) {
      toast.error({
        title: "Ban reason required",
        message: "Please enter a ban reason.",
      })
      return
    }
    const target = selected
    ask({
      title: `Ban @${target.username || target.id}?`,
      description: "They will lose access per the platform ban system.",
      confirmLabel: "Ban user",
      destructive: true,
      onConfirm: async () => {
        setModerationBusy(true)
        const { error } = await banUser(supabase, {
          adminUserId,
          targetUserId: target.id,
          reason: banReason,
        })
        setModerationBusy(false)
        if (error) {
          toast.error({ message: toUserFacingErrorMessage(error) })
          throw error
        }
        setSelected({
          ...target,
          is_banned: true,
          banned_reason: banReason.trim(),
          banned_at: new Date().toISOString(),
        })
        await loadDirectory()
      },
    })
  }

  async function handleCommunityVisibility(hidden: boolean) {
    if (!selected || !adminUserId) return
    setModerationBusy(true)
    const { error } = await setUserHiddenFromCommunity(supabase, {
      adminUserId,
      targetUserId: selected.id,
      hidden,
    })
    setModerationBusy(false)
    if (error) {
      toast.error({ message: toUserFacingErrorMessage(error) })
      return
    }
    setSelected({ ...selected, is_hidden_from_community: hidden })
    await loadDirectory()
  }

  function handleUnban() {
    if (!selected || !adminUserId) return
    const target = selected
    ask({
      title: `Unban @${target.username || target.id}?`,
      description: "They will be able to use the platform again.",
      confirmLabel: "Unban",
      onConfirm: async () => {
        setModerationBusy(true)
        const { error } = await unbanUser(supabase, {
          adminUserId,
          targetUserId: target.id,
        })
        setModerationBusy(false)
        if (error) {
          toast.error({ message: toUserFacingErrorMessage(error) })
          throw error
        }
        setBanReason("")
        setSelected({
          ...target,
          is_banned: false,
          banned_reason: null,
          banned_at: null,
        })
        await loadDirectory()
      },
    })
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage = Math.min(totalPages, Math.floor(offset / PAGE_SIZE) + 1)
  const rangeStart = total === 0 ? 0 : offset + 1
  const rangeEnd = total === 0 ? 0 : Math.min(offset + rows.length, total)
  const canPrev = offset > 0
  const canNext = offset + PAGE_SIZE < total

  function goToPage(page1: number) {
    const p = Math.max(1, Math.min(totalPages, page1))
    setOffset((p - 1) * PAGE_SIZE)
  }
  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  const closeDeleteSubflow = () => {
    setDeleteView(false)
    setDeleteConfirm("")
    setDeleteError(null)
  }

  return (
    <div className="tt-admin-page tt-admin-queue-page">
      <AdminPageHeader
        title="User management"
        subtitle="Search, filter, moderate accounts, and run controlled cleanup workflows."
      />

      <AdminQueueLayout
        detailWide
        detailOpen={Boolean(selected)}
        onCloseDetail={() => setSelected(null)}
        toolbar={
          <>
            <div className="tt-admin-queue-toolbar-row">
              <div className="tt-admin-queue-toolbar-row__search">
                <label className="tt-admin-queue-field-label">Search</label>
                <AdminSearchField
                  value={search}
                  onChange={setSearch}
                  placeholder="Username, name, or email"
                />
              </div>
              <div className="tt-admin-queue-toolbar-row__filter">
                <label className="tt-admin-queue-field-label">Ban status</label>
                <CustomSelect
                  value={bannedFilter}
                  onChange={(val) => setBannedFilter(val as typeof bannedFilter)}
                  triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
                  options={[
                    { label: "All", value: "all" },
                    { label: "Banned", value: "banned" },
                    { label: "Active", value: "active" },
                  ]}
                />
              </div>
              <div className="tt-admin-queue-toolbar-row__filter">
                <label className="tt-admin-queue-field-label">Pro</label>
                <CustomSelect
                  value={proFilter}
                  onChange={(val) => setProFilter(val as typeof proFilter)}
                  triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
                  options={[
                    { label: "All", value: "all" },
                    { label: "Pro", value: "pro" },
                    { label: "Non‑Pro", value: "non_pro" },
                  ]}
                />
              </div>
              <div className="tt-admin-queue-toolbar-row__filter">
                <label className="tt-admin-queue-field-label">Privacy</label>
                <CustomSelect
                  value={privacyFilter}
                  onChange={(val) => setPrivacyFilter(val as typeof privacyFilter)}
                  triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
                  options={[
                    { label: "All", value: "all" },
                    { label: "Private", value: "private" },
                    { label: "Public", value: "public" },
                  ]}
                />
              </div>
              <div className="tt-admin-queue-toolbar-row__actions">
                {!showBulkSelection ? (
                  <button
                    type="button"
                    className="tt-admin-queue-btn"
                    onClick={() => setBulkCleanupMode(true)}
                  >
                    Beta cleanup…
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tt-admin-queue-btn"
                    onClick={exitBulkCleanupMode}
                    disabled={bulkDeleteBusy}
                  >
                    Exit cleanup
                  </button>
                )}
              </div>
            </div>
            {showBulkSelection ? (
              <div className="tt-admin-queue-bulk-bar">
                <p className="text-[var(--tt-text)]">
                  <span className="font-semibold">Beta cleanup</span>
                  <span className="text-[var(--tt-text-muted)]"> · </span>
                  <span className="tabular-nums">{bulkSelectedCount}</span> selected
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={bulkSelectedCount === 0 || bulkDeleteBusy}
                    onClick={() => setBulkSelectedIds(new Set())}
                    className="tt-admin-queue-btn"
                  >
                    Clear selection
                  </button>
                  <button
                    type="button"
                    disabled={bulkSelectedCount === 0 || bulkDeleteBusy}
                    onClick={openBulkDeleteModal}
                    className="tt-admin-queue-btn tt-admin-queue-btn--danger"
                  >
                    Delete selected…
                  </button>
                </div>
              </div>
            ) : null}
          </>
        }
        meta={
          <>
            {listError ? (
              <AdminErrorState
                message={`${listError}. Ensure migrations for admin_list_users are applied.`}
              />
            ) : null}
            <p className="tt-admin-queue-meta">
              {listLoading
                ? "Loading users…"
                : total === 0
                  ? "No users match these filters."
                  : `Showing ${rangeStart}–${rangeEnd} of ${total.toLocaleString()} users`}
            </p>
            <div className="tt-admin-queue-meta-bar">
              <span />
              <AdminPagination
                rangeStart={rangeStart}
                rangeEnd={rangeEnd}
                total={total}
                currentPage={currentPage}
                totalPages={totalPages}
                listLoading={listLoading}
                canPrev={canPrev}
                canNext={canNext}
                onPrev={() => setOffset((o) => Math.max(0, o - PAGE_SIZE))}
                onNext={() => setOffset((o) => o + PAGE_SIZE)}
                onGoToPage={goToPage}
              />
            </div>
          </>
        }
        list={
          !listLoading && rows.length === 0 ? (
            <AdminEmptyState title="No users match these filters." />
          ) : (
            <AdminDataTable>
              <thead>
                <tr>
                  {showBulkSelection ? (
                    <th className="w-10">
                      <input
                        type="checkbox"
                        aria-label="Select all users on this page"
                        checked={allDeletableOnPageSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someDeletableOnPageSelected
                        }}
                        disabled={deletableRowsOnPage.length === 0 || bulkDeleteBusy}
                        onChange={toggleBulkSelectAllOnPage}
                      />
                    </th>
                  ) : null}
                  <th>User</th>
                  <th>Joined</th>
                  <th>Pro</th>
                  <th>Account</th>
                  <th>Community</th>
                  <th>Beta</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const rowDeletable = isBulkDeletable(row)
                  const rowSelected = bulkSelectedIds.has(row.id)
                  const isAdminAccount = adminUserIds.has(row.id)
                  return (
                    <tr
                      key={row.id}
                      className={`cursor-pointer${
                        selected?.id === row.id ? " tt-admin-data-table__row--active" : ""
                      }${rowSelected ? " tt-admin-data-table__row--selected" : ""}`}
                      onClick={() => openRow(row)}
                    >
                      {showBulkSelection ? (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${bulkUserLabel(row)}`}
                            checked={rowSelected}
                            disabled={!rowDeletable || bulkDeleteBusy}
                            title={
                              !rowDeletable
                                ? row.id === adminUserId
                                  ? "Cannot delete your own account"
                                  : isAdminAccount
                                    ? "Cannot delete admin accounts"
                                    : "Cannot select"
                                : undefined
                            }
                            onChange={() => toggleBulkSelectRow(row)}
                          />
                        </td>
                      ) : null}
                      <td className="min-w-[12rem] max-w-[18rem]">
                        <div className="flex items-center gap-2.5">
                          <ProfileAvatarImg src={row.avatar_url} className="h-9 w-9 shrink-0" />
                          <div className="min-w-0">
                            <p className="tt-admin-data-table__user-primary truncate">
                              @{row.username || "—"}
                            </p>
                            <p className="tt-admin-data-table__user-secondary truncate">
                              {row.email || row.name || "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap tabular-nums text-[var(--tt-text-muted)]">
                        {adminQueueFormatDate(row.created_at)}
                      </td>
                      <td>
                        <AdminStatusBadge tone={adminUserProBadgeTone(row)}>
                          {adminUserProBadgeTone(row) === "success" ? "Pro" : "Free"}
                        </AdminStatusBadge>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {isAdminAccount ? (
                            <AdminStatusBadge tone="accent">Admin</AdminStatusBadge>
                          ) : null}
                          <AdminStatusBadge tone={adminUserBanBadgeTone(row)}>
                            {row.is_banned ? "Banned" : "Active"}
                          </AdminStatusBadge>
                          <AdminStatusBadge tone={adminUserPrivacyBadgeTone(row)}>
                            {row.is_private ? "Private" : "Public"}
                          </AdminStatusBadge>
                        </div>
                      </td>
                      <td>
                        <AdminStatusBadge tone={adminUserCommunityBadgeTone(row)}>
                          {row.is_hidden_from_community ? "Hidden" : "Visible"}
                        </AdminStatusBadge>
                      </td>
                      <td>
                        <AdminStatusBadge tone={adminUserBetaBadgeTone(row)}>
                          {row.is_beta_tester ? "Beta" : "—"}
                        </AdminStatusBadge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </AdminDataTable>
          )
        }
        detail={
          selected ? (
            <AdminUserDetailPanel
              user={selected}
              counts={counts}
              countsLoading={countsLoading}
              countsError={countsError}
              banReason={banReason}
              onBanReasonChange={setBanReason}
              moderationBusy={moderationBusy}
              deleteView={deleteView}
              deleteBlockedReason={deleteBlockedReason}
              deletePreview={deletePreview}
              deletePreviewLoading={deletePreviewLoading}
              deleteConfirm={deleteConfirm}
              onDeleteConfirmChange={setDeleteConfirm}
              deleteBusy={deleteBusy}
              deleteError={deleteError}
              onClose={() => setSelected(null)}
              onCommunityVisibility={(hidden) => void handleCommunityVisibility(hidden)}
              onBan={() => void handleBan()}
              onUnban={() => void handleUnban()}
              onOpenDeleteView={() => void openDeleteView()}
              onCloseDeleteView={closeDeleteSubflow}
              onPermanentlyDelete={() => void handleDeleteUser()}
            />
          ) : null
        }
      />

      <AdminUsersBulkDeleteModal
        open={bulkDeleteModalOpen}
        busy={bulkDeleteBusy}
        selectedCount={bulkSelectedCount}
        rows={bulkModalRows}
        isRowDeletable={isBulkDeletable}
        rowLabel={bulkUserLabel}
        confirmText={bulkDeleteConfirm}
        onConfirmTextChange={setBulkDeleteConfirm}
        outcome={bulkDeleteOutcome}
        onClose={closeBulkDeleteModal}
        onConfirmDelete={() => void handleBulkDeleteSelected()}
      />

      <ConfirmModal {...confirmModalProps} loading={moderationBusy || deleteBusy} />
    </div>
  )
}