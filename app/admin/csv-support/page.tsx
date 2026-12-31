"use client"

import { useEffect, useMemo, useState } from "react"
import CustomSelect from "@/app/components/CustomSelect"
import { useToast } from "@/app/components/ui"
import { AdminDataTable } from "@/app/components/admin/queue/AdminDataTable"
import {
  AdminDetailPanel,
  AdminEmptyState,
  AdminFieldBlock,
  AdminFilterBar,
  AdminFilterChip,
  AdminPageHeader,
  AdminQueueLayout,
  AdminQueueMeta,
  AdminSearchField,
  AdminStatusBadge,
  type AdminStatusBadgeTone,
} from "@/app/components/admin/queue/AdminQueuePrimitives"
import {
  ADMIN_QUEUE_SELECT_TRIGGER,
  adminQueueFormatDateTime,
  adminQueuePreviewText,
} from "@/lib/adminQueueUi"
import {
  CSV_SUPPORT_STATUS_OPTIONS,
  createCsvSupportSignedDownloadUrl,
  csvStorageFilename,
  csvSupportStatusLabel,
  formatCsvSupportUserLabel,
  type CsvSupportProfileHint,
  type CsvSupportRequestRow,
  type CsvSupportRequestStatus,
} from "@/lib/adminCsvSupport"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import { useRefreshAdminNavCounts } from "@/lib/useRefreshAdminNavCounts"
import { supabase } from "@/lib/supabaseClient"

type StatusFilter = "all" | CsvSupportRequestStatus

function csvStatusTone(status: string): AdminStatusBadgeTone {
  switch (status) {
    case "new":
      return "accent"
    case "in_progress":
      return "warning"
    case "resolved":
      return "success"
    case "closed":
      return "danger"
    default:
      return "neutral"
  }
}

export default function AdminCsvSupportPage() {
  const toast = useToast()
  const refreshNavCounts = useRefreshAdminNavCounts()
  const { checking, allowed } = useAdminPageAccess("/admin/csv-support")
  const [rows, setRows] = useState<CsvSupportRequestRow[]>([])
  const [profilesByUserId, setProfilesByUserId] = useState<Record<string, CsvSupportProfileHint>>({})
  const [listLoading, setListLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("new")
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<CsvSupportRequestRow | null>(null)
  const [detailStatus, setDetailStatus] = useState<CsvSupportRequestStatus>("new")
  const [savingDetail, setSavingDetail] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  async function loadProfilesForRows(requestRows: CsvSupportRequestRow[]) {
    const userIds = [...new Set(requestRows.map((r) => r.user_id).filter((id): id is string => Boolean(id)))]
    if (!userIds.length) {
      setProfilesByUserId({})
      return
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, name, is_beta_tester")
      .in("id", userIds)

    if (error) {
      console.error("[admin-csv-support] profile fetch failed", error)
      return
    }

    const map: Record<string, CsvSupportProfileHint> = {}
    for (const row of data || []) {
      if (row?.id) {
        map[String(row.id)] = {
          id: String(row.id),
          username: row.username != null ? String(row.username) : null,
          name: row.name != null ? String(row.name) : null,
          is_beta_tester: typeof row.is_beta_tester === "boolean" ? row.is_beta_tester : null,
        }
      }
    }
    setProfilesByUserId(map)
  }

  async function fetchRows() {
    if (!allowed) return
    setListLoading(true)

    let query = supabase
      .from("csv_support_requests")
      .select("id, user_id, broker_name, notes, csv_file_url, created_at, status")
      .order("created_at", { ascending: false })

    if (statusFilter !== "all") query = query.eq("status", statusFilter)

    const { data, error } = await query
    if (error) {
      console.error("[admin-csv-support] fetch failed", error)
      setRows([])
      setProfilesByUserId({})
    } else {
      const list = (data as CsvSupportRequestRow[]) || []
      setRows(list)
      await loadProfilesForRows(list)
    }
    setListLoading(false)
  }

  useEffect(() => {
    if (!allowed) return
    void fetchRows()
  }, [allowed, statusFilter])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((row) => {
      const profile = row.user_id ? profilesByUserId[row.user_id] : null
      const user = formatCsvSupportUserLabel(row.user_id, profile).toLowerCase()
      const hay = [row.broker_name, row.notes, csvStorageFilename(row.csv_file_url), user, row.user_id]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      return hay.includes(q)
    })
  }, [rows, search, profilesByUserId])

  const filterLabel = useMemo(() => {
    if (statusFilter === "all") return "all requests"
    return csvSupportStatusLabel(statusFilter).toLowerCase()
  }, [statusFilter])

  function openDetail(row: CsvSupportRequestRow) {
    setSelected(row)
    const status = String(row.status || "new") as CsvSupportRequestStatus
    setDetailStatus(CSV_SUPPORT_STATUS_OPTIONS.some((o) => o.value === status) ? status : "new")
  }

  async function handleDownload(row: CsvSupportRequestRow) {
    const path = row.csv_file_url?.trim()
    if (!path) {
      toast.error({ message: "No CSV file path on this request." })
      return
    }

    setDownloadingId(row.id)
    const result = await createCsvSupportSignedDownloadUrl(supabase, path)
    setDownloadingId(null)

    if ("error" in result) {
      toast.error({ message: result.error })
      return
    }

    window.open(result.url, "_blank", "noopener,noreferrer")
  }

  async function handleSaveDetail() {
    if (!selected?.id) return
    setSavingDetail(true)

    const { error } = await supabase
      .from("csv_support_requests")
      .update({ status: detailStatus })
      .eq("id", selected.id)

    if (error) {
      console.error("[admin-csv-support] save failed", error)
      toast.error({ message: "Failed to update CSV support request." })
      setSavingDetail(false)
      return
    }

    setSelected(null)
    setSavingDetail(false)
    await fetchRows()
    await refreshNavCounts()
  }

  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  return (
    <div className="tt-admin-page">
      <div className="tt-admin-queue-page">
        <AdminPageHeader
          title="CSV import support"
          subtitle="Review failed import samples and update request status."
          countKey="csvSupportNew"
          countLabel="New"
        />

        <AdminQueueLayout
          toolbar={
            <>
              <AdminSearchField
                value={search}
                onChange={setSearch}
                placeholder="Search user, broker, notes, or filename…"
              />
              <AdminFilterBar label="Status">
                {(["new", "in_progress", "resolved", "closed", "all"] as StatusFilter[]).map((tab) => (
                  <AdminFilterChip key={tab} active={statusFilter === tab} onClick={() => setStatusFilter(tab)}>
                    {tab === "all"
                      ? "All"
                      : tab === "in_progress"
                        ? "Reviewing"
                        : tab === "resolved"
                          ? "Supported"
                          : tab === "closed"
                            ? "Rejected"
                            : "New"}
                  </AdminFilterChip>
                ))}
              </AdminFilterBar>
            </>
          }
          meta={
            <AdminQueueMeta>
              {listLoading ? "Loading…" : `${filteredRows.length} requests · ${filterLabel}`}
            </AdminQueueMeta>
          }
          detailOpen={Boolean(selected)}
          onCloseDetail={() => setSelected(null)}
          list={
            listLoading ? (
              <p className="tt-admin-queue-empty">Loading requests…</p>
            ) : !filteredRows.length ? (
              <AdminEmptyState title={`No ${filterLabel}`} />
            ) : (
              <AdminDataTable>
                <thead>
                  <tr>
                    <th>Submitted</th>
                    <th>User</th>
                    <th>Broker</th>
                    <th>Status</th>
                    <th>File</th>
                    <th>Notes</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => {
                    const profile = row.user_id ? profilesByUserId[row.user_id] : null
                    const isSelected = selected?.id === row.id
                    return (
                      <tr
                        key={row.id}
                        className={isSelected ? "bg-[color-mix(in_srgb,var(--tt-accent)_8%,transparent)]" : undefined}
                      >
                        <td className="whitespace-nowrap tabular-nums">
                          {adminQueueFormatDateTime(row.created_at)}
                        </td>
                        <td className="max-w-[9rem] truncate">
                          {formatCsvSupportUserLabel(row.user_id, profile)}
                          {profile?.is_beta_tester ? (
                            <AdminStatusBadge tone="warning">beta</AdminStatusBadge>
                          ) : null}
                        </td>
                        <td className="max-w-[6rem] truncate">{row.broker_name || "—"}</td>
                        <td>
                          <AdminStatusBadge tone={csvStatusTone(String(row.status))}>
                            {csvSupportStatusLabel(row.status)}
                          </AdminStatusBadge>
                        </td>
                        <td className="max-w-[8rem] truncate font-mono text-[0.65rem]">
                          {csvStorageFilename(row.csv_file_url)}
                        </td>
                        <td className="max-w-[10rem] truncate">{adminQueuePreviewText(row.notes, 60)}</td>
                        <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                          <button
                            type="button"
                            className="tt-admin-queue-btn tt-admin-queue-btn--primary mr-1"
                            disabled={downloadingId === row.id || !row.csv_file_url}
                            onClick={() => void handleDownload(row)}
                          >
                            {downloadingId === row.id ? "…" : "Download"}
                          </button>
                          <button
                            type="button"
                            className="tt-admin-queue-btn"
                            onClick={() => openDetail(row)}
                          >
                            Review
                          </button>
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
              <AdminDetailPanel
                title={selected.broker_name || "Unknown broker"}
                meta={`${adminQueueFormatDateTime(selected.created_at)} · ${formatCsvSupportUserLabel(
                  selected.user_id,
                  selected.user_id ? profilesByUserId[selected.user_id] : null
                )}`}
                onClose={() => setSelected(null)}
                actions={
                  <>
                    <button
                      type="button"
                      className="tt-admin-queue-btn tt-admin-queue-btn--primary"
                      disabled={downloadingId === selected.id || !selected.csv_file_url}
                      onClick={() => void handleDownload(selected)}
                    >
                      {downloadingId === selected.id ? "Preparing…" : "Download CSV"}
                    </button>
                    <button
                      type="button"
                      className="tt-admin-queue-btn tt-admin-queue-btn--primary"
                      disabled={savingDetail}
                      onClick={() => void handleSaveDetail()}
                    >
                      {savingDetail ? "Saving…" : "Save"}
                    </button>
                  </>
                }
              >
                <AdminFieldBlock label="Storage path">
                  <span className="break-all font-mono text-xs">{selected.csv_file_url || "—"}</span>
                </AdminFieldBlock>
                <AdminFieldBlock label="Filename">{csvStorageFilename(selected.csv_file_url)}</AdminFieldBlock>
                <AdminFieldBlock label="Notes / diagnostics">{selected.notes || "—"}</AdminFieldBlock>
                <div>
                  <p className="tt-admin-queue-field-label">Status</p>
                  <CustomSelect
                    value={detailStatus}
                    onChange={(val) => setDetailStatus(val as CsvSupportRequestStatus)}
                    className="mt-1 md:max-w-xs"
                    triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
                    options={CSV_SUPPORT_STATUS_OPTIONS.map((opt) => ({
                      label: opt.label,
                      value: opt.value,
                    }))}
                  />
                </div>
              </AdminDetailPanel>
            ) : null
          }
        />
      </div>
    </div>
  )
}