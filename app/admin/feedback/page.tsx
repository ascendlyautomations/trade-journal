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
} from "@/app/components/admin/queue/AdminQueuePrimitives"
import {
  ADMIN_QUEUE_SELECT_TRIGGER,
  ADMIN_QUEUE_TEXTAREA_CLASS,
  adminQueueFormatDateTime,
  adminQueuePreviewText,
} from "@/lib/adminQueueUi"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import { useRefreshAdminNavCounts } from "@/lib/useRefreshAdminNavCounts"
import { supabase } from "@/lib/supabaseClient"
import type { TableUpdate } from "@/lib/supabaseTypes"

type FeedbackTab = "unviewed" | "viewed"

type FeedbackRow = {
  id: string
  user_id: string | null
  email: string | null
  subject: string | null
  message: string | null
  screenshot_url: string | null
  status: string | null
  admin_notes: string | null
  created_at: string | null
  updated_at: string | null
  viewed: boolean | null
  viewed_at: string | null
  viewed_by: string | null
}

export default function AdminFeedbackPage() {
  const toast = useToast()
  const refreshNavCounts = useRefreshAdminNavCounts()
  const { checking, allowed, adminUserId } = useAdminPageAccess("/admin/feedback")
  const [rows, setRows] = useState<FeedbackRow[]>([])
  const [listLoading, setListLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<FeedbackTab>("unviewed")
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<FeedbackRow | null>(null)
  const [detailViewed, setDetailViewed] = useState(false)
  const [detailStatus, setDetailStatus] = useState("open")
  const [detailAdminNotes, setDetailAdminNotes] = useState("")
  const [savingDetail, setSavingDetail] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  async function fetchRows(tab: FeedbackTab) {
    if (!allowed) return
    setListLoading(true)
    let query = supabase
      .from("feedback_submissions")
      .select(
        "id, user_id, email, subject, message, screenshot_url, status, admin_notes, created_at, updated_at, viewed, viewed_at, viewed_by"
      )
      .order("created_at", { ascending: false })

    if (tab === "unviewed") query = query.eq("viewed", false)
    if (tab === "viewed") query = query.eq("viewed", true)

    const { data, error } = await query
    if (error) {
      console.error("[admin-feedback] fetch failed", error)
      setRows([])
    } else {
      setRows((data as FeedbackRow[]) || [])
    }
    setListLoading(false)
  }

  useEffect(() => {
    if (!allowed) return
    void fetchRows(activeTab)
  }, [allowed, activeTab])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((row) => {
      const hay = [row.subject, row.message, row.email, row.user_id].filter(Boolean).join(" ").toLowerCase()
      return hay.includes(q)
    })
  }, [rows, search])

  function openDetail(row: FeedbackRow) {
    setSelected(row)
    setDetailViewed(Boolean(row.viewed))
    setDetailStatus(String(row.status || "open"))
    setDetailAdminNotes(String(row.admin_notes || ""))
  }

  async function handleSaveDetail() {
    if (!selected?.id) return
    setSavingDetail(true)

    const updatePayload = {
      viewed: detailViewed,
      status: detailStatus.trim() || "open",
      admin_notes: detailAdminNotes.trim() || null,
      updated_at: new Date().toISOString(),
      viewed_at: detailViewed ? new Date().toISOString() : null,
      viewed_by: detailViewed ? adminUserId : null,
    } satisfies TableUpdate<"feedback_submissions">

    const { error } = await supabase
      .from("feedback_submissions")
      .update(updatePayload)
      .eq("id", selected.id)

    if (error) {
      console.error("[admin-feedback] save failed", error)
      toast.error({ message: "Failed to save feedback review state." })
      setSavingDetail(false)
      return
    }

    setSelected(null)
    setSavingDetail(false)
    await fetchRows(activeTab)
    await refreshNavCounts()
  }

  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  return (
    <div className="tt-admin-page">
      <div className="tt-admin-queue-page">
        <AdminPageHeader
          title="Product feedback"
          subtitle="Review viewed state and internal triage status."
          countKey="feedbackUnviewed"
          countLabel="Unviewed"
        />

        <AdminQueueLayout
          toolbar={
            <>
              <AdminSearchField
                value={search}
                onChange={setSearch}
                placeholder="Search subject, message, or sender…"
              />
              <AdminFilterBar label="Queue">
                <AdminFilterChip active={activeTab === "unviewed"} onClick={() => setActiveTab("unviewed")}>
                  Unviewed
                </AdminFilterChip>
                <AdminFilterChip active={activeTab === "viewed"} onClick={() => setActiveTab("viewed")}>
                  Viewed
                </AdminFilterChip>
              </AdminFilterBar>
            </>
          }
          meta={
            <AdminQueueMeta>
              {listLoading
                ? "Loading…"
                : `${filteredRows.length} submission${filteredRows.length === 1 ? "" : "s"} · ${activeTab}`}
            </AdminQueueMeta>
          }
          detailOpen={Boolean(selected)}
          onCloseDetail={() => setSelected(null)}
          list={
            listLoading ? (
              <p className="tt-admin-queue-empty">Loading feedback…</p>
            ) : !filteredRows.length ? (
              <AdminEmptyState title="No feedback in this queue" />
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
                        <p className="tt-admin-queue-list__title flex-1">{row.subject || "No subject"}</p>
                        <div className="tt-admin-queue-badge-row">
                          {!row.viewed ? (
                            <AdminStatusBadge tone="warning">Unviewed</AdminStatusBadge>
                          ) : (
                            <AdminStatusBadge tone="neutral">Viewed</AdminStatusBadge>
                          )}
                          <AdminStatusBadge tone="accent">{row.status || "open"}</AdminStatusBadge>
                        </div>
                      </div>
                      <p className="tt-admin-queue-list__preview">{adminQueuePreviewText(row.message)}</p>
                      <div className="tt-admin-queue-list__meta">
                        <span>{row.email || row.user_id || "Unknown"}</span>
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
                title={selected.subject || "No subject"}
                meta={`${adminQueueFormatDateTime(selected.created_at)} · ${selected.email || selected.user_id || "Unknown"}`}
                onClose={() => setSelected(null)}
                actions={
                  <button
                    type="button"
                    className="tt-admin-queue-btn tt-admin-queue-btn--primary"
                    disabled={savingDetail}
                    onClick={() => void handleSaveDetail()}
                  >
                    {savingDetail ? "Saving…" : "Save"}
                  </button>
                }
              >
                <AdminFieldBlock label="Message">{selected.message || "—"}</AdminFieldBlock>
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
                <label className="flex items-center gap-2 text-sm text-[var(--tt-text-secondary)]">
                  <input
                    type="checkbox"
                    checked={detailViewed}
                    onChange={(e) => setDetailViewed(e.target.checked)}
                  />
                  Mark as viewed
                </label>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <p className="tt-admin-queue-field-label">Status</p>
                    <CustomSelect
                      value={detailStatus}
                      onChange={setDetailStatus}
                      className="mt-1"
                      triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
                      options={[
                        { label: "open", value: "open" },
                        { label: "planned", value: "planned" },
                        { label: "in_progress", value: "in_progress" },
                        { label: "resolved", value: "resolved" },
                      ]}
                    />
                  </div>
                  <div>
                    <p className="tt-admin-queue-field-label">Admin notes</p>
                    <textarea
                      value={detailAdminNotes}
                      onChange={(e) => setDetailAdminNotes(e.target.value)}
                      rows={4}
                      className={ADMIN_QUEUE_TEXTAREA_CLASS}
                      placeholder="Internal notes…"
                    />
                  </div>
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