"use client"

import { useEffect, useMemo, useState } from "react"
import StarRatingDisplay from "@/app/components/beta/StarRatingDisplay"
import { ConfirmModal, usePromptConfirm, useToast } from "@/app/components/ui"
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
import { adminQueueFormatDate, adminQueueFormatDateTime, adminQueuePreviewText } from "@/lib/adminQueueUi"
import type { UserReviewRow, UserReviewStatus } from "@/lib/userReviews"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import { useRefreshAdminNavCounts } from "@/lib/useRefreshAdminNavCounts"
import { supabase } from "@/lib/supabaseClient"

type StatusFilter = "all" | UserReviewStatus | "featured"
type SortFilter = "newest" | "rating"

type AdminUserReviewRow = UserReviewRow

const USER_REVIEW_ADMIN_SELECT =
  "id, user_id, rating, title, review, would_recommend, status, featured, display_name, username_snapshot, avatar_snapshot, version, created_at, updated_at" as const

function reviewBadgeTone(row: AdminUserReviewRow): AdminStatusBadgeTone {
  if (row.featured && row.status === "approved") return "warning"
  if (row.status === "approved") return "success"
  if (row.status === "rejected") return "danger"
  return "neutral"
}

function statusLabel(row: AdminUserReviewRow) {
  if (row.featured && row.status === "approved") return "Featured"
  if (row.status === "approved") return "Approved"
  if (row.status === "rejected") return "Rejected"
  return "Pending"
}

function displayUser(row: AdminUserReviewRow) {
  if (row.username_snapshot?.trim()) {
    const u = row.username_snapshot.trim()
    return u.startsWith("@") ? u : `@${u}`
  }
  return row.display_name?.trim() || "Unknown user"
}

export default function AdminReviewsPage() {
  const toast = useToast()
  const refreshNavCounts = useRefreshAdminNavCounts()
  const { ask, confirmModalProps } = usePromptConfirm()
  const { checking, allowed } = useAdminPageAccess("/admin/reviews")
  const [rows, setRows] = useState<AdminUserReviewRow[]>([])
  const [listLoading, setListLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending")
  const [sortFilter, setSortFilter] = useState<SortFilter>("newest")
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [selected, setSelected] = useState<AdminUserReviewRow | null>(null)
  const [savingDetail, setSavingDetail] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search), 300)
    return () => window.clearTimeout(t)
  }, [search])

  async function fetchRows() {
    if (!allowed) return
    setListLoading(true)

    let query = supabase.from("user_reviews").select(USER_REVIEW_ADMIN_SELECT)

    if (statusFilter === "pending") query = query.eq("status", "pending")
    else if (statusFilter === "approved") query = query.eq("status", "approved").eq("featured", false)
    else if (statusFilter === "rejected") query = query.eq("status", "rejected")
    else if (statusFilter === "featured") query = query.eq("status", "approved").eq("featured", true)

    if (sortFilter === "rating") {
      query = query.order("rating", { ascending: false }).order("created_at", { ascending: false })
    } else {
      query = query.order("created_at", { ascending: false })
    }

    const q = debouncedSearch.trim()
    if (q) query = query.or(`title.ilike.%${q}%,review.ilike.%${q}%,username_snapshot.ilike.%${q}%`)

    const { data, error } = await query
    if (error) {
      console.error("[admin-reviews] fetch failed", error)
      setRows([])
    } else {
      setRows((data as AdminUserReviewRow[]) || [])
    }
    setListLoading(false)
  }

  useEffect(() => {
    if (!allowed) return
    void fetchRows()
  }, [allowed, statusFilter, sortFilter, debouncedSearch])

  const filterLabel = useMemo(() => {
    const parts: string[] = []
    if (statusFilter !== "all") parts.push(statusFilter)
    if (sortFilter !== "newest") parts.push(`sort: ${sortFilter}`)
    if (debouncedSearch.trim()) parts.push(`search: “${debouncedSearch.trim()}”`)
    return parts.length ? parts.join(" · ") : "all reviews"
  }, [statusFilter, sortFilter, debouncedSearch])

  async function patchRow(id: string, patch: Partial<Pick<UserReviewRow, "status" | "featured">>) {
    setSavingDetail(true)
    const { error } = await supabase.from("user_reviews").update(patch).eq("id", id)

    if (error) {
      console.error("[admin-reviews] update failed", error)
      toast.error({ message: "Failed to update review." })
      setSavingDetail(false)
      return false
    }

    setSavingDetail(false)
    await fetchRows()
    await refreshNavCounts()
    return true
  }

  async function handleApprove(row: AdminUserReviewRow) {
    const ok = await patchRow(row.id, { status: "approved" })
    if (ok) setSelected(null)
  }

  async function handleReject(row: AdminUserReviewRow) {
    const ok = await patchRow(row.id, { status: "rejected", featured: false })
    if (ok) setSelected(null)
  }

  async function handleToggleFeatured(row: AdminUserReviewRow) {
    if (row.status !== "approved") {
      toast.error({ message: "Approve the review before featuring it." })
      return
    }
    const ok = await patchRow(row.id, { featured: !row.featured })
    if (ok && selected?.id === row.id) {
      setSelected({ ...row, featured: !row.featured })
    }
  }

  function handleDelete(row: AdminUserReviewRow) {
    ask({
      title: "Delete this review?",
      description: "This permanently removes the review.",
      confirmLabel: "Delete review",
      destructive: true,
      onConfirm: async () => {
        setSavingDetail(true)
        const { error } = await supabase.from("user_reviews").delete().eq("id", row.id)
        if (error) {
          console.error("[admin-reviews] delete failed", error)
          toast.error({ message: "Failed to delete review." })
          setSavingDetail(false)
          throw error
        }
        setSavingDetail(false)
        setSelected(null)
        await fetchRows()
        await refreshNavCounts()
      },
    })
  }

  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  return (
    <div className="tt-admin-page">
      <div className="tt-admin-queue-page">
        <AdminPageHeader
          title="User reviews"
          subtitle="Approve, reject, and feature homepage testimonials."
          countKey="reviewsPending"
          countLabel="Pending"
        />

        <AdminQueueLayout
          toolbar={
            <>
              <AdminSearchField
                value={search}
                onChange={setSearch}
                placeholder="Search title, review, or username…"
              />
              <AdminFilterBar label="Status">
                {(
                  [
                    ["all", "All"],
                    ["pending", "Pending"],
                    ["approved", "Approved"],
                    ["rejected", "Rejected"],
                    ["featured", "Featured"],
                  ] as const
                ).map(([id, label]) => (
                  <AdminFilterChip
                    key={id}
                    active={statusFilter === id}
                    onClick={() => setStatusFilter(id)}
                  >
                    {label}
                  </AdminFilterChip>
                ))}
              </AdminFilterBar>
              <AdminFilterBar label="Sort">
                <AdminFilterChip active={sortFilter === "newest"} onClick={() => setSortFilter("newest")}>
                  Newest
                </AdminFilterChip>
                <AdminFilterChip active={sortFilter === "rating"} onClick={() => setSortFilter("rating")}>
                  Highest rating
                </AdminFilterChip>
              </AdminFilterBar>
            </>
          }
          meta={
            <AdminQueueMeta>
              {listLoading ? "Loading…" : `${rows.length} reviews · ${filterLabel}`}
            </AdminQueueMeta>
          }
          detailOpen={Boolean(selected)}
          onCloseDetail={() => setSelected(null)}
          list={
            listLoading ? (
              <p className="tt-admin-queue-empty">Loading reviews…</p>
            ) : !rows.length ? (
              <AdminEmptyState title="No reviews match this filter" />
            ) : (
              <ul className="tt-admin-queue-list">
                {rows.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      className={`tt-admin-queue-list__row${
                        selected?.id === row.id ? " tt-admin-queue-list__row--active" : ""
                      }`}
                      onClick={() => setSelected(row)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="tt-admin-queue-list__title flex-1">
                          {row.title?.trim() || "Untitled review"}
                        </p>
                        <AdminStatusBadge tone={reviewBadgeTone(row)}>{statusLabel(row)}</AdminStatusBadge>
                      </div>
                      <p className="tt-admin-queue-list__preview">{adminQueuePreviewText(row.review)}</p>
                      <div className="tt-admin-queue-list__meta">
                        <span>
                          {displayUser(row)} · {adminQueueFormatDate(row.created_at)}
                        </span>
                        <StarRatingDisplay rating={row.rating} className="text-xs" />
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
                title={selected.title?.trim() || "Untitled review"}
                meta={`${displayUser(selected)} · ${adminQueueFormatDateTime(selected.created_at)} · v${selected.version}`}
                onClose={() => setSelected(null)}
              >
                <StarRatingDisplay rating={selected.rating} />
                <AdminFieldBlock label="Review">{selected.review}</AdminFieldBlock>
                <p className="text-sm text-[var(--tt-text-secondary)]">
                  Recommend:{" "}
                  <span className="text-[var(--tt-text)]">{selected.would_recommend ? "Yes" : "No"}</span>
                </p>
                <AdminStatusBadge tone={reviewBadgeTone(selected)}>{statusLabel(selected)}</AdminStatusBadge>

                <div className="flex flex-col gap-2 pt-2">
                  {selected.status !== "approved" ? (
                    <button
                      type="button"
                      disabled={savingDetail}
                      onClick={() => void handleApprove(selected)}
                      className="tt-admin-queue-btn tt-admin-queue-btn--primary"
                    >
                      Approve
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={savingDetail}
                      onClick={() => void handleReject(selected)}
                      className="tt-admin-queue-btn"
                    >
                      Reject
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={savingDetail || selected.status !== "approved"}
                    onClick={() => void handleToggleFeatured(selected)}
                    className="tt-admin-queue-btn"
                  >
                    {selected.featured ? "Unfeature" : "Feature on Homepage"}
                  </button>

                  <button
                    type="button"
                    disabled={savingDetail}
                    onClick={() => handleDelete(selected)}
                    className="tt-admin-queue-btn tt-admin-queue-btn--danger"
                  >
                    Delete
                  </button>
                </div>
              </AdminDetailPanel>
            ) : (
              <p className="tt-admin-queue-empty hidden lg:block">Select a review to manage.</p>
            )
          }
        />
      </div>
      <ConfirmModal {...confirmModalProps} loading={savingDetail} />
    </div>
  )
}