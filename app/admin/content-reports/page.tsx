"use client"

import { useEffect, useMemo, useState } from "react"
import CustomSelect from "@/app/components/CustomSelect"
import { ContentReportDetailPanel } from "@/app/components/admin/content-reports/ContentReportDetailPanel"
import { contentReportStatusTone } from "@/app/components/admin/content-reports/ContentReportCards"
import { AdminDataTable } from "@/app/components/admin/queue/AdminDataTable"
import { AdminPagination } from "@/app/components/admin/queue/AdminPagination"
import {
  AdminEmptyState,
  AdminErrorState,
  AdminFilterBar,
  AdminFilterChip,
  AdminPageHeader,
  AdminQueueLayout,
  AdminQueueMeta,
  AdminSearchField,
  AdminStatusBadge,
} from "@/app/components/admin/queue/AdminQueuePrimitives"
import { ConfirmModal, usePromptConfirm, useToast } from "@/app/components/ui"
import {
  type AdminContentReportEnrichment,
  type AdminReportProfileSummary,
  getProfileSummary,
  getTargetPreview,
  hydrateAdminContentReports,
  listReportedSubjectLabel,
  listReporterLabel,
  logSupabaseError,
  resolveReportedUserId,
  suggestedBanReasonFromReport,
} from "@/lib/adminContentReports"
import { banUser, unbanUser } from "@/lib/adminModeration"
import { ADMIN_QUEUE_SELECT_TRIGGER, adminQueueFormatDateTime } from "@/lib/adminQueueUi"
import {
  CONTENT_REPORT_STATUSES,
  contentReportReasonLabel,
  contentReportStatusLabel,
  contentReportTargetLabel,
  type ContentReportRow,
  type ContentReportStatus,
} from "@/lib/contentReports"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import { useRefreshAdminNavCounts } from "@/lib/useRefreshAdminNavCounts"
import { supabase } from "@/lib/supabaseClient"
import type { TableUpdate } from "@/lib/supabaseTypes"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"

type StatusFilter = "all" | ContentReportStatus

const PAGE_SIZE = 25

export default function AdminContentReportsPage() {
  const toast = useToast()
  const { ask, confirmModalProps } = usePromptConfirm()
  const refreshNavCounts = useRefreshAdminNavCounts()
  const { checking, allowed, adminUserId } = useAdminPageAccess("content-reports")
  const [rows, setRows] = useState<ContentReportRow[]>([])
  const [enrichment, setEnrichment] = useState<AdminContentReportEnrichment>({
    profiles: {},
    targets: {},
  })
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<ContentReportRow | null>(null)
  const [detailStatus, setDetailStatus] = useState<ContentReportStatus>("open")
  const [savingDetail, setSavingDetail] = useState(false)
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false)
  const [banReason, setBanReason] = useState("")
  const [moderationBusy, setModerationBusy] = useState(false)

  async function fetchRows() {
    if (!allowed) return
    setListLoading(true)
    setListError(null)

    let query = supabase
      .from("content_reports")
      .select(
        "id, reporter_user_id, target_type, target_id, reported_user_id, reason, details, status, created_at, reviewed_at, reviewed_by"
      )
      .order("created_at", { ascending: false })

    if (statusFilter !== "all") {
      query = query.eq("status", statusFilter)
    }

    const { data, error } = await query
    if (error) {
      logSupabaseError("[admin-content-reports] fetch failed", error)
      setListError(toUserFacingErrorMessage(error))
      setRows([])
      setEnrichment({ profiles: {}, targets: {} })
      setListLoading(false)
      return
    }

    const reportRows = (data ?? []) as ContentReportRow[]
    setRows(reportRows)

    try {
      const nextEnrichment = await hydrateAdminContentReports(supabase, reportRows)
      setEnrichment(nextEnrichment)
    } catch (err) {
      console.error("[admin-content-reports] enrichment failed", err)
      setEnrichment({ profiles: {}, targets: {} })
    }

    setListLoading(false)
  }

  useEffect(() => {
    if (!allowed) return
    void fetchRows()
  }, [allowed, statusFilter])

  useEffect(() => {
    setPage(1)
  }, [statusFilter, search])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((row) => {
      const haystack = [
        row.id,
        row.target_type,
        row.target_id,
        row.reason,
        row.details,
        listReportedSubjectLabel(row, enrichment),
        listReporterLabel(row, enrichment),
        contentReportReasonLabel(row.reason),
        contentReportStatusLabel(row.status),
      ]
        .join(" ")
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [rows, search, enrichment])

  const total = filteredRows.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage = Math.min(totalPages, page)
  const offset = (currentPage - 1) * PAGE_SIZE
  const pageRows = filteredRows.slice(offset, offset + PAGE_SIZE)
  const rangeStart = total === 0 ? 0 : offset + 1
  const rangeEnd = total === 0 ? 0 : Math.min(offset + pageRows.length, total)

  const selectedReportedUserId = selected ? resolveReportedUserId(selected) : null
  const selectedReportedProfile = selectedReportedUserId
    ? getProfileSummary(enrichment, selectedReportedUserId)
    : null
  const selectedTargetPreview = selected ? getTargetPreview(enrichment, selected) : null

  function openDetail(row: ContentReportRow) {
    setSelected(row)
    setDetailStatus(row.status)
    setShowTechnicalDetails(false)
    setBanReason(suggestedBanReasonFromReport(row))
  }

  async function saveDetailStatus() {
    if (!selected || !allowed) return
    setSavingDetail(true)
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user?.id) {
      setSavingDetail(false)
      return
    }

    const patch: TableUpdate<"content_reports"> = {
      status: detailStatus,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
    }

    const { error } = await supabase.from("content_reports").update(patch).eq("id", selected.id)

    if (error) {
      console.error("[admin-content-reports] update failed", error)
      toast.error({ message: toUserFacingErrorMessage(error) })
      setSavingDetail(false)
      return
    }

    setSelected(null)
    setSavingDetail(false)
    await fetchRows()
    void refreshNavCounts()
  }

  function handleBanReportedUser() {
    if (!selected || !adminUserId || !selectedReportedUserId) return
    if (!banReason.trim()) {
      toast.error({
        title: "Ban reason required",
        message: "Please enter a ban reason.",
      })
      return
    }
    const handle = selectedReportedProfile?.username
      ? `@${selectedReportedProfile.username}`
      : selectedReportedUserId
    const targetUserId = selectedReportedUserId
    ask({
      title: `Ban ${handle}?`,
      description: "This uses the platform ban system.",
      confirmLabel: "Ban user",
      destructive: true,
      onConfirm: async () => {
        setModerationBusy(true)
        const { error } = await banUser(supabase, {
          adminUserId,
          targetUserId,
          reason: banReason,
        })
        setModerationBusy(false)

        if (error) {
          toast.error({ message: toUserFacingErrorMessage(error) })
          throw error
        }

        await fetchRows()
        const updatedProfile: AdminReportProfileSummary = selectedReportedProfile
          ? {
              ...selectedReportedProfile,
              is_banned: true,
              banned_reason: banReason.trim(),
              banned_at: new Date().toISOString(),
            }
          : {
              id: selectedReportedUserId,
              username: null,
              name: null,
              avatar_url: null,
              is_banned: true,
              banned_reason: banReason.trim(),
              banned_at: new Date().toISOString(),
            }
        setEnrichment((prev) => ({
          ...prev,
          profiles: { ...prev.profiles, [targetUserId]: updatedProfile },
        }))
      },
    })
  }

  function handleUnbanReportedUser() {
    if (!selected || !adminUserId || !selectedReportedUserId) return
    const handle = selectedReportedProfile?.username
      ? `@${selectedReportedProfile.username}`
      : selectedReportedUserId
    const targetUserId = selectedReportedUserId
    ask({
      title: `Unban ${handle}?`,
      description: "They will be able to use the platform again.",
      confirmLabel: "Unban",
      onConfirm: async () => {
        setModerationBusy(true)
        const { error } = await unbanUser(supabase, {
          adminUserId,
          targetUserId,
        })
        setModerationBusy(false)

        if (error) {
          toast.error({ message: toUserFacingErrorMessage(error) })
          throw error
        }

        setBanReason("")
        await fetchRows()
        const updatedProfile: AdminReportProfileSummary = selectedReportedProfile
          ? {
              ...selectedReportedProfile,
              is_banned: false,
              banned_reason: null,
              banned_at: null,
            }
          : {
              id: selectedReportedUserId,
              username: null,
              name: null,
              avatar_url: null,
              is_banned: false,
              banned_reason: null,
              banned_at: null,
            }
        setEnrichment((prev) => ({
          ...prev,
          profiles: { ...prev.profiles, [selectedReportedUserId]: updatedProfile },
        }))
      },
    })
  }

  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  return (
    <div className="tt-admin-page tt-admin-queue-page">
      <AdminPageHeader
        title="Content reports"
        subtitle="UGC moderation queue from in-app reports."
        countKey="contentReportsOpen"
        countLabel="Open reports"
      />

      <AdminQueueLayout
        detailOpen={Boolean(selected && selectedTargetPreview)}
        detailWide
        onCloseDetail={() => setSelected(null)}
        toolbar={
          <div className="flex flex-col gap-3">
            <AdminFilterBar label="Status">
              <AdminFilterChip active={statusFilter === "open"} onClick={() => setStatusFilter("open")}>
                Open
              </AdminFilterChip>
              <AdminFilterChip
                active={statusFilter === "reviewing"}
                onClick={() => setStatusFilter("reviewing")}
              >
                Reviewing
              </AdminFilterChip>
              <AdminFilterChip active={statusFilter === "all"} onClick={() => setStatusFilter("all")}>
                All
              </AdminFilterChip>
              {CONTENT_REPORT_STATUSES.filter((s) => s !== "open" && s !== "reviewing").map((s) => (
                <AdminFilterChip
                  key={s}
                  active={statusFilter === s}
                  onClick={() => setStatusFilter(s)}
                >
                  {contentReportStatusLabel(s)}
                </AdminFilterChip>
              ))}
            </AdminFilterBar>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <AdminSearchField
                value={search}
                onChange={setSearch}
                placeholder="Search reports…"
              />
              <CustomSelect
                value={statusFilter}
                onChange={(v) => setStatusFilter(v as StatusFilter)}
                options={[
                  { value: "all", label: "All statuses" },
                  ...CONTENT_REPORT_STATUSES.map((s) => ({
                    value: s,
                    label: contentReportStatusLabel(s),
                  })),
                ]}
                triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
              />
              <button type="button" onClick={() => void fetchRows()} className="tt-admin-queue-btn">
                Refresh
              </button>
            </div>
          </div>
        }
        meta={
          <>
            {listError ? (
              <AdminErrorState message={listError} />
            ) : (
              <AdminQueueMeta>
                {listLoading
                  ? "Loading reports…"
                  : `${total} report${total === 1 ? "" : "s"} · status filter “${
                      statusFilter === "all" ? "all" : contentReportStatusLabel(statusFilter)
                    }”`}
              </AdminQueueMeta>
            )}
            <AdminPagination
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
              total={total}
              currentPage={currentPage}
              totalPages={totalPages}
              listLoading={listLoading}
              canPrev={currentPage > 1}
              canNext={currentPage < totalPages}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
              onGoToPage={setPage}
            />
          </>
        }
        list={
          !listLoading && pageRows.length === 0 ? (
            <AdminEmptyState
              title="No reports in this view"
              description="Try another status filter or refresh the queue."
            />
          ) : (
            <AdminDataTable>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Subject</th>
                    <th>Reporter</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => (
                    <tr
                      key={row.id}
                      className={
                        selected?.id === row.id
                          ? "bg-[color-mix(in_srgb,var(--tt-accent)_8%,transparent)]"
                          : undefined
                      }
                      onClick={() => openDetail(row)}
                    >
                      <td className="whitespace-nowrap">
                        {contentReportTargetLabel(row.target_type)}
                      </td>
                      <td className="max-w-[14rem]">
                        <p className="truncate font-medium">
                          {listReportedSubjectLabel(row, enrichment)}
                        </p>
                        <p className="truncate text-xs text-[var(--tt-text-muted)]">
                          {getTargetPreview(enrichment, row).headline}
                        </p>
                      </td>
                      <td className="whitespace-nowrap">{listReporterLabel(row, enrichment)}</td>
                      <td>{contentReportReasonLabel(row.reason)}</td>
                      <td>
                        <AdminStatusBadge tone={contentReportStatusTone(row.status)}>
                          {contentReportStatusLabel(row.status)}
                        </AdminStatusBadge>
                      </td>
                      <td className="whitespace-nowrap tabular-nums text-[var(--tt-text-muted)]">
                        {adminQueueFormatDateTime(row.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
            </AdminDataTable>
          )
        }
        detail={
          selected && selectedTargetPreview ? (
            <ContentReportDetailPanel
              report={selected}
              enrichment={enrichment}
              reportedUserId={selectedReportedUserId}
              reportedProfile={selectedReportedProfile}
              targetPreview={selectedTargetPreview}
              detailStatus={detailStatus}
              onDetailStatusChange={setDetailStatus}
              banReason={banReason}
              onBanReasonChange={setBanReason}
              moderationBusy={moderationBusy}
              savingDetail={savingDetail}
              showTechnicalDetails={showTechnicalDetails}
              onToggleTechnicalDetails={() => setShowTechnicalDetails((v) => !v)}
              onClose={() => setSelected(null)}
              onSaveStatus={() => void saveDetailStatus()}
              onBan={() => void handleBanReportedUser()}
              onUnban={() => void handleUnbanReportedUser()}
            />
          ) : null
        }
      />

      <ConfirmModal {...confirmModalProps} loading={moderationBusy} />
    </div>
  )
}