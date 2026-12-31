"use client"

import { useEffect, useMemo, useState } from "react"
import CustomSelect from "@/app/components/CustomSelect"
import ImageLightbox from "@/app/components/ui/ImageLightbox"
import { useToast } from "@/app/components/ui"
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
  BUG_REPORT_SEVERITY_OPTIONS,
  BUG_REPORT_STATUS_OPTIONS,
  type BugReportRow,
  type BugReportSeverity,
  type BugReportStatus,
} from "@/lib/bugReports"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import { useRefreshAdminNavCounts } from "@/lib/useRefreshAdminNavCounts"
import { supabase } from "@/lib/supabaseClient"
import type { TableUpdate } from "@/lib/supabaseTypes"

type StatusFilter = "all" | BugReportStatus
type SeverityFilter = "all" | BugReportSeverity

function severityTone(severity: BugReportSeverity): AdminStatusBadgeTone {
  switch (severity) {
    case "critical":
      return "danger"
    case "high":
      return "warning"
    case "medium":
      return "accent"
    default:
      return "neutral"
  }
}

export default function AdminBugReportsPage() {
  const toast = useToast()
  const refreshNavCounts = useRefreshAdminNavCounts()
  const { checking, allowed } = useAdminPageAccess("/admin/bug-reports")
  const [rows, setRows] = useState<BugReportRow[]>([])
  const [listLoading, setListLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open")
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all")
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<BugReportRow | null>(null)
  const [detailStatus, setDetailStatus] = useState<BugReportStatus>("open")
  const [savingDetail, setSavingDetail] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  async function fetchRows() {
    if (!allowed) return
    setListLoading(true)

    let query = supabase
      .from("bug_reports")
      .select(
        "id, user_id, title, description, screenshot_url, page_url, browser_info, severity, status, created_at, resolved_at"
      )
      .order("created_at", { ascending: false })

    if (statusFilter !== "all") query = query.eq("status", statusFilter)
    if (severityFilter !== "all") query = query.eq("severity", severityFilter)

    const { data, error } = await query
    if (error) {
      console.error("[admin-bug-reports] fetch failed", error)
      setRows([])
    } else {
      setRows((data as BugReportRow[]) || [])
    }
    setListLoading(false)
  }

  useEffect(() => {
    if (!allowed) return
    void fetchRows()
  }, [allowed, statusFilter, severityFilter])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((row) => {
      const hay = [row.title, row.description, row.user_id, row.page_url].filter(Boolean).join(" ").toLowerCase()
      return hay.includes(q)
    })
  }, [rows, search])

  const filterLabel = useMemo(() => {
    const parts: string[] = []
    if (statusFilter !== "all") parts.push(statusFilter.replace("_", " "))
    if (severityFilter !== "all") parts.push(severityFilter)
    if (search.trim()) parts.push(`search: “${search.trim()}”`)
    return parts.length ? parts.join(" · ") : "all open reports"
  }, [statusFilter, severityFilter, search])

  function openDetail(row: BugReportRow) {
    setSelected(row)
    setDetailStatus(row.status)
  }

  async function saveStatus(nextStatus: BugReportStatus, row: BugReportRow) {
    const resolved = nextStatus === "resolved"
    const updatePayload = {
      status: nextStatus,
      resolved_at: resolved
        ? row.status === "resolved" && row.resolved_at
          ? row.resolved_at
          : new Date().toISOString()
        : null,
    } satisfies TableUpdate<"bug_reports">

    const { error } = await supabase.from("bug_reports").update(updatePayload).eq("id", row.id)
    if (error) {
      console.error("[admin-bug-reports] save failed", error)
      toast.error({ message: "Failed to update bug report." })
      return false
    }
    await fetchRows()
    await refreshNavCounts()
    return true
  }

  async function handleSaveDetail() {
    if (!selected?.id) return
    setSavingDetail(true)
    const ok = await saveStatus(detailStatus, selected)
    setSavingDetail(false)
    if (ok) setSelected(null)
  }

  async function handleMarkResolved() {
    if (!selected?.id) return
    setSavingDetail(true)
    setDetailStatus("resolved")
    const ok = await saveStatus("resolved", selected)
    setSavingDetail(false)
    if (ok) setSelected(null)
  }

  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  return (
    <div className="tt-admin-page">
      <div className="tt-admin-queue-page">
        <AdminPageHeader
          title="Bug reports"
          subtitle="Beta bug submissions with severity and status triage."
          countKey="bugReportsOpen"
          countLabel="Open"
        />

        <AdminQueueLayout
          toolbar={
            <>
              <AdminSearchField
                value={search}
                onChange={setSearch}
                placeholder="Search title, description, or page URL…"
              />
              <AdminFilterBar label="Status">
                <AdminFilterChip active={statusFilter === "all"} onClick={() => setStatusFilter("all")}>
                  All
                </AdminFilterChip>
                {BUG_REPORT_STATUS_OPTIONS.map((opt) => (
                  <AdminFilterChip
                    key={opt.value}
                    active={statusFilter === opt.value}
                    onClick={() => setStatusFilter(opt.value)}
                  >
                    {opt.label}
                  </AdminFilterChip>
                ))}
              </AdminFilterBar>
              <AdminFilterBar label="Severity">
                <AdminFilterChip active={severityFilter === "all"} onClick={() => setSeverityFilter("all")}>
                  All
                </AdminFilterChip>
                {BUG_REPORT_SEVERITY_OPTIONS.map((opt) => (
                  <AdminFilterChip
                    key={opt.value}
                    active={severityFilter === opt.value}
                    onClick={() => setSeverityFilter(opt.value)}
                  >
                    {opt.value.charAt(0).toUpperCase() + opt.value.slice(1)}
                  </AdminFilterChip>
                ))}
              </AdminFilterBar>
            </>
          }
          meta={
            <AdminQueueMeta>
              {listLoading ? "Loading…" : `${filteredRows.length} reports · ${filterLabel}`}
            </AdminQueueMeta>
          }
          detailOpen={Boolean(selected)}
          onCloseDetail={() => setSelected(null)}
          list={
            listLoading ? (
              <p className="tt-admin-queue-empty">Loading reports…</p>
            ) : !filteredRows.length ? (
              <AdminEmptyState title="No bug reports match filters" />
            ) : (
              <ul className="tt-admin-queue-list">
                {filteredRows.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      className={`tt-admin-queue-list__row${
                        selected?.id === row.id ? " tt-admin-queue-list__row--active" : ""
                      }`}
                      onClick={() => openDetail(row)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="tt-admin-queue-list__title flex-1">{row.title}</p>
                        <div className="tt-admin-queue-badge-row">
                          <AdminStatusBadge tone={severityTone(row.severity)}>{row.severity}</AdminStatusBadge>
                          <AdminStatusBadge tone={row.status === "resolved" ? "success" : "accent"}>
                            {row.status.replace("_", " ")}
                          </AdminStatusBadge>
                          {row.screenshot_url ? (
                            <AdminStatusBadge tone="info">Screenshot</AdminStatusBadge>
                          ) : null}
                        </div>
                      </div>
                      <p className="tt-admin-queue-list__preview">{adminQueuePreviewText(row.description)}</p>
                      <div className="tt-admin-queue-list__meta">
                        <span className="truncate">{row.user_id}</span>
                        <span className="tabular-nums">{adminQueueFormatDateTime(row.created_at)}</span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )
          }
          detail={
            selected ? (
              <AdminDetailPanel
                title={selected.title}
                meta={`${selected.severity} · ${selected.status.replace("_", " ")} · ${adminQueueFormatDateTime(selected.created_at)} · ${selected.user_id}`}
                onClose={() => setSelected(null)}
                actions={
                  <>
                    {selected.status !== "resolved" ? (
                      <button
                        type="button"
                        className="tt-admin-queue-btn tt-admin-queue-btn--primary"
                        disabled={savingDetail}
                        onClick={() => void handleMarkResolved()}
                      >
                        Mark resolved
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="tt-admin-queue-btn tt-admin-queue-btn--primary"
                      disabled={savingDetail}
                      onClick={() => void handleSaveDetail()}
                    >
                      {savingDetail ? "Saving…" : "Save status"}
                    </button>
                  </>
                }
              >
                <AdminFieldBlock label="Description">{selected.description || "—"}</AdminFieldBlock>
                <AdminFieldBlock label="Page URL">
                  <span className="break-all">{selected.page_url || "—"}</span>
                </AdminFieldBlock>
                <AdminFieldBlock label="Browser">{selected.browser_info || "—"}</AdminFieldBlock>
                {selected.screenshot_url ? (
                  <AdminFieldBlock label="Screenshot">
                    <img
                      src={selected.screenshot_url}
                      alt=""
                      className="tt-admin-queue-screenshot"
                      onClick={() => setLightboxUrl(selected.screenshot_url)}
                    />
                  </AdminFieldBlock>
                ) : null}
                <div>
                  <p className="tt-admin-queue-field-label">Status</p>
                  <CustomSelect
                    value={detailStatus}
                    onChange={(val) => setDetailStatus(val as BugReportStatus)}
                    className="mt-1"
                    triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
                    options={BUG_REPORT_STATUS_OPTIONS.map((opt) => ({
                      label: opt.label,
                      value: opt.value,
                    }))}
                  />
                  {selected.resolved_at ? (
                    <p className="mt-2 text-xs text-[var(--tt-text-muted)]">
                      Resolved {adminQueueFormatDateTime(selected.resolved_at)}
                    </p>
                  ) : null}
                </div>
              </AdminDetailPanel>
            ) : null
          }
        />
      </div>
      <ImageLightbox imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  )
}