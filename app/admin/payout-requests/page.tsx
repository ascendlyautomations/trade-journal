"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AdminDetailPanel,
  AdminEmptyState,
  AdminErrorState,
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
  fetchAdminPayoutRequests,
  fetchAdminPayoutStatusCounts,
  type AdminPayoutRequestRow,
  type AdminPayoutStatusCounts,
  type AffiliatePayoutStatusFilter,
} from "@/lib/adminAffiliatePayoutRequests"
import { ADMIN_QUEUE_TEXTAREA_CLASS, adminQueueFormatDateTime } from "@/lib/adminQueueUi"
import { logPostgrestErrorDev } from "@/lib/postgrestError"
import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"
import { supabase } from "@/lib/supabaseClient"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import { useRefreshAdminNavCounts } from "@/lib/useRefreshAdminNavCounts"

type TabId = AffiliatePayoutStatusFilter

const TABS: { id: TabId; label: string }[] = [
  ["pending", "Pending"],
  ["approved", "Approved"],
  ["paid", "Paid"],
  ["rejected", "Rejected"],
  ["all", "All"],
].map(([id, label]) => ({ id: id as TabId, label }))

function formatMoney(n: number): string {
  return n.toFixed(2)
}

function userLabel(row: AdminPayoutRequestRow): string {
  const bits = [row.username?.trim() || null, row.name?.trim() || null].filter(Boolean)
  if (bits.length) return bits.join(" · ")
  return row.user_id.slice(0, 8) + "…"
}

function payoutStatusTone(status: string): AdminStatusBadgeTone {
  switch (status) {
    case "pending":
      return "warning"
    case "approved":
      return "info"
    case "paid":
      return "success"
    case "rejected":
      return "danger"
    default:
      return "neutral"
  }
}

export default function AdminPayoutRequestsPage() {
  const refreshNavCounts = useRefreshAdminNavCounts()
  const { checking, allowed, adminUserId } = useAdminPageAccess("payout-requests")
  const [tab, setTab] = useState<TabId>("pending")
  const [search, setSearch] = useState("")
  const [rows, setRows] = useState<AdminPayoutRequestRow[]>([])
  const [counts, setCounts] = useState<AdminPayoutStatusCounts | null>(null)
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<AdminPayoutRequestRow | null>(null)
  const [notesDraft, setNotesDraft] = useState("")
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  const loadRows = useCallback(async (): Promise<AdminPayoutRequestRow[]> => {
    if (!allowed) return []
    setLoading(true)
    setListError(null)

    const [listRes, countRes] = await Promise.all([
      fetchAdminPayoutRequests(supabase, tab),
      fetchAdminPayoutStatusCounts(supabase),
    ])

    if (listRes.error) {
      console.error("[admin payout requests list]", listRes.error)
      setListError(toUserFacingErrorMessage(listRes.error))
      setRows([])
      setLoading(false)
      return []
    }

    setRows(listRes.rows)
    if (!countRes.error && countRes.counts) setCounts(countRes.counts)
    else if (countRes.error) setCounts(null)

    setLoading(false)
    return listRes.rows
  }, [allowed, tab])

  useEffect(() => {
    void loadRows()
  }, [loadRows])

  useEffect(() => {
    setSelected(null)
    setActionError(null)
  }, [tab])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((row) => {
      const hay = [
        row.id,
        row.user_id,
        row.username,
        row.name,
        row.affiliate_code,
        row.profile_referral_code,
        row.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      return hay.includes(q)
    })
  }, [rows, search])

  const filterLabel = useMemo(() => {
    const parts: string[] = []
    if (tab !== "all") parts.push(tab)
    if (search.trim()) parts.push(`search: “${search.trim()}”`)
    return parts.length ? parts.join(" · ") : "all requests"
  }, [tab, search])

  function openDetail(row: AdminPayoutRequestRow) {
    setSelected(row)
    setNotesDraft(row.admin_notes?.trim() ?? "")
    setActionError(null)
  }

  function closeDetail() {
    setSelected(null)
    setActionError(null)
  }

  function applyReselectOrClose(requestId: string, nextRows: AdminPayoutRequestRow[]) {
    const next = nextRows.find((r) => r.id === requestId)
    if (next) {
      setSelected(next)
      setNotesDraft(next.admin_notes?.trim() ?? "")
    } else {
      closeDetail()
    }
  }

  async function toolbarRefresh() {
    const requestId = selected?.id
    const nextRows = await loadRows()
    if (requestId) applyReselectOrClose(requestId, nextRows)
  }

  async function handleApprove() {
    if (!selected?.id || !adminUserId) return
    const requestId = selected.id
    setActionBusy(true)
    setActionError(null)
    const { error } = await supabase
      .from("affiliate_payout_requests")
      .update({
        status: "approved",
        reviewed_at: new Date().toISOString(),
        reviewed_by: adminUserId,
        admin_notes: notesDraft.trim() || null,
      })
      .eq("id", requestId)

    setActionBusy(false)
    if (error) {
      logPostgrestErrorDev("admin payout approve", error)
      setActionError(toUserFacingErrorMessage(error))
      return
    }
    const nextRows = await loadRows()
    applyReselectOrClose(requestId, nextRows)
    void refreshNavCounts()
  }

  async function handleReject() {
    if (!selected?.id || !adminUserId) return
    const requestId = selected.id
    setActionBusy(true)
    setActionError(null)
    const { error } = await supabase
      .from("affiliate_payout_requests")
      .update({
        status: "rejected",
        reviewed_at: new Date().toISOString(),
        reviewed_by: adminUserId,
        admin_notes: notesDraft.trim() || null,
      })
      .eq("id", requestId)

    setActionBusy(false)
    if (error) {
      logPostgrestErrorDev("admin payout reject", error)
      setActionError(toUserFacingErrorMessage(error))
      return
    }
    const nextRows = await loadRows()
    applyReselectOrClose(requestId, nextRows)
    void refreshNavCounts()
  }

  async function handleMarkPaid() {
    if (!selected?.id || !adminUserId) return
    const requestId = selected.id
    setActionBusy(true)
    setActionError(null)
    try {
      const authHeaders = await supabaseBearerHeaders()
      const res = await fetch("/api/admin/affiliate-payout-requests/execute", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          payoutRequestId: requestId,
          adminNotes: notesDraft.trim() || null,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (!res.ok) {
        setActionError(
          toUserFacingErrorMessage(data.error, "Could not complete Stripe transfer.")
        )
        return
      }
      const nextRows = await loadRows()
      applyReselectOrClose(requestId, nextRows)
      void refreshNavCounts()
    } catch (e) {
      setActionError(toUserFacingErrorMessage(e, "Could not complete Stripe transfer."))
    } finally {
      setActionBusy(false)
    }
  }

  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  return (
    <div className="tt-admin-page">
      <div className="tt-admin-queue-page">
        <AdminPageHeader
          title="Affiliate payout requests"
          subtitle="Review payout requests, then execute approved transfers from platform balance to each affiliate's Stripe connected account. Bank payouts follow Stripe's schedule on the connected account."
        />

        <AdminQueueLayout
          detailWide
          toolbar={
            <>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  className="tt-admin-queue-btn"
                  onClick={() => void toolbarRefresh()}
                  disabled={loading}
                >
                  {loading ? "Refreshing…" : "Refresh"}
                </button>
              </div>
              <AdminSearchField
                value={search}
                onChange={setSearch}
                placeholder="Search user, code, or request ID…"
              />
              <AdminFilterBar label="Status">
                {TABS.map(({ id, label }) => (
                  <AdminFilterChip key={id} active={tab === id} onClick={() => setTab(id)}>
                    {label}
                    {counts && id !== "all" ? (
                      <span className="ml-1 tabular-nums opacity-80">({counts[id]})</span>
                    ) : null}
                  </AdminFilterChip>
                ))}
              </AdminFilterBar>
            </>
          }
          meta={
            <>
              {listError ? <AdminErrorState message={listError} /> : null}
              <AdminQueueMeta>
                {loading
                  ? "Loading…"
                  : `${filteredRows.length} shown · ${filterLabel}`}
                {counts ? (
                  <span className="ml-2 text-[var(--tt-text-muted)]">
                    ({counts.pending} pending · {counts.approved} approved · {counts.paid} paid)
                  </span>
                ) : null}
              </AdminQueueMeta>
            </>
          }
          detailOpen={Boolean(selected)}
          onCloseDetail={closeDetail}
          list={
            loading ? (
              <p className="tt-admin-queue-empty">Loading payout requests…</p>
            ) : !filteredRows.length ? (
              <AdminEmptyState
                title={
                  tab === "all" && !search.trim()
                    ? "No payout requests yet"
                    : "No matching payout requests"
                }
                description={
                  tab === "all" && !search.trim()
                    ? "Affiliate payout requests will appear here."
                    : "Try a different status tab or search."
                }
              />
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
                        <p className="tt-admin-queue-list__title flex-1">{userLabel(row)}</p>
                        <AdminStatusBadge tone={payoutStatusTone(row.status)}>{row.status}</AdminStatusBadge>
                      </div>
                      <p className="tt-admin-queue-list__preview tabular-nums">
                        ${formatMoney(row.amount)} · {row.affiliate_code || row.profile_referral_code || "no code"}
                      </p>
                      <div className="tt-admin-queue-list__meta">
                        <span className="truncate font-mono text-xs">{row.user_id}</span>
                        <span className="tabular-nums">{adminQueueFormatDateTime(row.requested_at)}</span>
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
                title={userLabel(selected)}
                meta={`${selected.status} · ${adminQueueFormatDateTime(selected.requested_at)}`}
                onClose={closeDetail}
              >
                <AdminFieldBlock label="Request ID">
                  <span className="break-all font-mono text-xs">{selected.id}</span>
                </AdminFieldBlock>
                <AdminFieldBlock label="User ID">
                  <span className="break-all font-mono text-xs">{selected.user_id}</span>
                </AdminFieldBlock>
                <AdminFieldBlock label="Affiliate code">
                  <span className="font-mono">
                    {selected.affiliate_code || selected.profile_referral_code || "—"}
                  </span>
                </AdminFieldBlock>
                <div className="grid gap-3 sm:grid-cols-2">
                  <AdminFieldBlock label="Username">{selected.username || "—"}</AdminFieldBlock>
                  <AdminFieldBlock label="Name">{selected.name || "—"}</AdminFieldBlock>
                </div>
                {selected.referral_earnings != null && Number.isFinite(selected.referral_earnings) ? (
                  <AdminFieldBlock label="Recorded referral earnings (profile)">
                    <span className="tabular-nums">${formatMoney(selected.referral_earnings)}</span>
                  </AdminFieldBlock>
                ) : null}
                <AdminFieldBlock label="Amount">
                  <span className="text-lg font-semibold tabular-nums">${formatMoney(selected.amount)}</span>
                </AdminFieldBlock>
                <AdminFieldBlock label="Status">
                  <AdminStatusBadge tone={payoutStatusTone(selected.status)}>{selected.status}</AdminStatusBadge>
                </AdminFieldBlock>
                <div className="grid gap-3 sm:grid-cols-3">
                  <AdminFieldBlock label="Requested">
                    {adminQueueFormatDateTime(selected.requested_at)}
                  </AdminFieldBlock>
                  <AdminFieldBlock label="Reviewed">
                    {adminQueueFormatDateTime(selected.reviewed_at)}
                  </AdminFieldBlock>
                  <AdminFieldBlock label="Paid">
                    {adminQueueFormatDateTime(selected.paid_at)}
                  </AdminFieldBlock>
                </div>
                <AdminFieldBlock label="Stripe transfer">
                  <span className="break-all font-mono text-xs">
                    {selected.stripe_transfer_id || selected.payout_reference || "—"}
                  </span>
                  {selected.status === "paid" && (selected.stripe_transfer_id || selected.payout_reference) ? (
                    <p className="mt-1 text-xs text-[var(--tt-text-muted)]">
                      Bank deposit runs on Stripe&apos;s payout schedule for the connected account (not instant from
                      this app).
                    </p>
                  ) : null}
                </AdminFieldBlock>

                <div className="mt-2 border-t border-[color:var(--tt-border-subtle,var(--tt-border))] pt-3">
                  <p className="tt-admin-queue-field-label">Admin notes</p>
                  <textarea
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    disabled={actionBusy}
                    rows={3}
                    className={ADMIN_QUEUE_TEXTAREA_CLASS}
                    placeholder="Internal notes for this request"
                  />
                </div>

                {actionError ? <AdminErrorState message={actionError} /> : null}

                {selected.status === "pending" ? (
                  <div className="space-y-2 border-t border-[color:var(--tt-border-subtle,var(--tt-border))] pt-3">
                    <p className="text-xs text-[var(--tt-text-muted)]">
                      Approve or reject after reviewing amount and affiliate setup. Notes save with the decision.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleApprove()}
                        className="tt-admin-queue-btn tt-admin-queue-btn--primary"
                      >
                        {actionBusy ? "Saving…" : "Approve request"}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleReject()}
                        className="tt-admin-queue-btn tt-admin-queue-btn--danger"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ) : null}

                {selected.status === "approved" ? (
                  <div className="space-y-2 border-t border-[color:var(--tt-border-subtle,var(--tt-border))] pt-3">
                    <p className="text-xs text-[var(--tt-text-muted)]">
                      Executing a transfer moves funds to the affiliate&apos;s Stripe connected account. Stripe pays out
                      to their bank on its usual schedule.
                    </p>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleMarkPaid()}
                      className="tt-admin-queue-btn tt-admin-queue-btn--danger"
                    >
                      {actionBusy ? "Executing Stripe transfer…" : "Execute Stripe transfer"}
                    </button>
                  </div>
                ) : null}

                {selected.status === "paid" || selected.status === "rejected" ? (
                  <p className="text-xs text-[var(--tt-text-muted)]">
                    This request is closed. Use Refresh after any external database changes.
                  </p>
                ) : null}
              </AdminDetailPanel>
            ) : null
          }
        />
      </div>
    </div>
  )
}