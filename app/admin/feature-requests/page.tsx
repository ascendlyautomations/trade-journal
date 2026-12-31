"use client"

import { useEffect, useMemo, useState } from "react"
import CustomSelect from "@/app/components/CustomSelect"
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
import { ADMIN_QUEUE_SELECT_TRIGGER, adminQueueFormatDateTime, adminQueuePreviewText } from "@/lib/adminQueueUi"
import {
  FEATURE_REQUEST_STATUS_OPTIONS,
  type FeatureRequestRow,
  type FeatureRequestStatus,
} from "@/lib/featureRequests"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import { useRefreshAdminNavCounts } from "@/lib/useRefreshAdminNavCounts"
import { supabase } from "@/lib/supabaseClient"

type StatusFilter = "all" | FeatureRequestStatus

function featureStatusTone(status: FeatureRequestStatus): AdminStatusBadgeTone {
  switch (status) {
    case "planned":
      return "accent"
    case "completed":
      return "success"
    default:
      return "warning"
  }
}

export default function AdminFeatureRequestsPage() {
  const toast = useToast()
  const refreshNavCounts = useRefreshAdminNavCounts()
  const { checking, allowed } = useAdminPageAccess("/admin/feature-requests")
  const [rows, setRows] = useState<FeatureRequestRow[]>([])
  const [listLoading, setListLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open")
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [selected, setSelected] = useState<FeatureRequestRow | null>(null)
  const [detailStatus, setDetailStatus] = useState<FeatureRequestStatus>("open")
  const [savingDetail, setSavingDetail] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search), 300)
    return () => window.clearTimeout(t)
  }, [search])

  async function fetchRows() {
    if (!allowed) return
    setListLoading(true)

    let query = supabase
      .from("feature_requests")
      .select("id, user_id, title, description, status, created_at")
      .order("created_at", { ascending: false })

    if (statusFilter !== "all") query = query.eq("status", statusFilter)

    const q = debouncedSearch.trim()
    if (q) query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`)

    const { data, error } = await query
    if (error) {
      console.error("[admin-feature-requests] fetch failed", error)
      setRows([])
    } else {
      setRows((data as FeatureRequestRow[]) || [])
    }
    setListLoading(false)
  }

  useEffect(() => {
    if (!allowed) return
    void fetchRows()
  }, [allowed, statusFilter, debouncedSearch])

  const filterLabel = useMemo(() => {
    const parts: string[] = []
    if (statusFilter !== "all") parts.push(statusFilter)
    if (debouncedSearch.trim()) parts.push(`search: “${debouncedSearch.trim()}”`)
    return parts.length ? parts.join(" · ") : "all requests"
  }, [statusFilter, debouncedSearch])

  async function handleSaveDetail() {
    if (!selected?.id) return
    setSavingDetail(true)

    const { error } = await supabase
      .from("feature_requests")
      .update({ status: detailStatus })
      .eq("id", selected.id)

    if (error) {
      console.error("[admin-feature-requests] save failed", error)
      toast.error({ message: "Failed to update feature request." })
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
          title="Feature requests"
          subtitle="Beta feature ideas — search and update triage status."
          countKey="featureRequestsOpen"
          countLabel="Open"
        />

        <AdminQueueLayout
          toolbar={
            <>
              <AdminSearchField
                value={search}
                onChange={setSearch}
                placeholder="Search title or description…"
              />
              <AdminFilterBar label="Status">
                <AdminFilterChip active={statusFilter === "all"} onClick={() => setStatusFilter("all")}>
                  All
                </AdminFilterChip>
                {FEATURE_REQUEST_STATUS_OPTIONS.map((opt) => (
                  <AdminFilterChip
                    key={opt.value}
                    active={statusFilter === opt.value}
                    onClick={() => setStatusFilter(opt.value)}
                  >
                    {opt.label}
                  </AdminFilterChip>
                ))}
              </AdminFilterBar>
            </>
          }
          meta={
            <AdminQueueMeta>
              {listLoading ? "Loading…" : `${rows.length} requests · ${filterLabel}`}
            </AdminQueueMeta>
          }
          detailOpen={Boolean(selected)}
          onCloseDetail={() => setSelected(null)}
          list={
            listLoading ? (
              <p className="tt-admin-queue-empty">Loading requests…</p>
            ) : !rows.length ? (
              <AdminEmptyState
                title={statusFilter === "all" && !debouncedSearch.trim() ? "No feature requests yet" : "No matching requests"}
                description={statusFilter === "all" && !debouncedSearch.trim() ? "Beta testers have not submitted any ideas." : "Try adjusting filters."}
              />
            ) : (
              <ul className="tt-admin-queue-list">
                {rows.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      className={`tt-admin-queue-list__row${
                        selected?.id === row.id ? " tt-admin-queue-list__row--active" : ""
                      }`}
                      onClick={() => {
                        setSelected(row)
                        setDetailStatus(row.status)
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="tt-admin-queue-list__title flex-1">{row.title}</p>
                        <AdminStatusBadge tone={featureStatusTone(row.status)}>{row.status}</AdminStatusBadge>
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
                meta={`${selected.status} · ${adminQueueFormatDateTime(selected.created_at)} · ${selected.user_id}`}
                onClose={() => setSelected(null)}
                actions={
                  <button
                    type="button"
                    className="tt-admin-queue-btn tt-admin-queue-btn--primary"
                    disabled={savingDetail}
                    onClick={() => void handleSaveDetail()}
                  >
                    {savingDetail ? "Saving…" : "Save status"}
                  </button>
                }
              >
                <AdminFieldBlock label="Description">{selected.description}</AdminFieldBlock>
                <div>
                  <p className="tt-admin-queue-field-label">Status</p>
                  <CustomSelect
                    value={detailStatus}
                    onChange={(val) => setDetailStatus(val as FeatureRequestStatus)}
                    className="mt-1"
                    triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
                    options={FEATURE_REQUEST_STATUS_OPTIONS.map((opt) => ({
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