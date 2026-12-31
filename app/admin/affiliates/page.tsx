"use client"

import { AdminDataTable } from "@/app/components/admin/queue/AdminDataTable"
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
import { adminRejectAffiliateApplication } from "@/lib/affiliateAdmin"
import { type AffiliateApplicationRow } from "@/lib/affiliateApplication"
import {
  appleOfferCodeSetupStatusLabel,
  resolveAppleOfferCodeSetupStatus,
} from "@/lib/affiliateAppleOfferSetupStatus"
import {
  fetchAdminAffiliateRedemptionStats,
  type AffiliateRedemptionStatsRow,
} from "@/lib/affiliateRedemptionStats"
import { ADMIN_QUEUE_TEXTAREA_CLASS, adminQueueFormatDateTime } from "@/lib/adminQueueUi"
import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"
import { supabase } from "@/lib/supabaseClient"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import { useRefreshAdminNavCounts } from "@/lib/useRefreshAdminNavCounts"
import { useCallback, useEffect, useMemo, useState } from "react"

type TabId = "pending" | "approved" | "rejected"

type ProfileBrief = {
  id: string
  username?: string | null
  name?: string | null
}

const ADMIN_QUEUE_FIELD_INPUT =
  "mt-1 w-full rounded-md border border-[color:var(--tt-border-subtle,var(--tt-border))] bg-[var(--tt-surface-nested)] px-3 py-2 text-sm text-[var(--tt-text)] placeholder:text-[var(--tt-text-muted)] disabled:opacity-50"

function formatFollowers(v: number | null | undefined): string {
  if (v == null || typeof v !== "number" || Number.isNaN(v)) return "—"
  return v.toLocaleString()
}

function applicantProfile(row: AffiliateApplicationRow): ProfileBrief | null {
  const p = (row as AffiliateApplicationRow & { profiles?: ProfileBrief | ProfileBrief[] | null }).profiles
  if (Array.isArray(p)) return p[0] ?? null
  return p ?? null
}

function applicantLabel(row: AffiliateApplicationRow): string {
  const p = applicantProfile(row)
  const bits = [p?.username?.trim() || null, p?.name?.trim() || null].filter(Boolean)
  if (bits.length) return bits.join(" · ")
  return row.user_id.slice(0, 8) + "…"
}

function applicationStatusTone(status: string): AdminStatusBadgeTone {
  switch (status) {
    case "pending":
      return "warning"
    case "approved":
      return "success"
    case "rejected":
      return "danger"
    default:
      return "neutral"
  }
}

function InlineSpinner({ className }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className ?? "h-4 w-4 text-current"}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  )
}

export default function AdminAffiliateApplicationsPage() {
  const refreshNavCounts = useRefreshAdminNavCounts()
  const { checking, allowed, adminUserId } = useAdminPageAccess("affiliates")
  const [tab, setTab] = useState<TabId>("pending")
  const [search, setSearch] = useState("")
  const [rows, setRows] = useState<AffiliateApplicationRow[]>([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<AffiliateApplicationRow | null>(null)
  const [pendingAction, setPendingAction] = useState<null | "approve" | "reject">(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [successBanner, setSuccessBanner] = useState<
    null | { message: string; variant: "success" | "neutral" }
  >(null)
  const [finalCodeOverride, setFinalCodeOverride] = useState("")
  const [stripePromoId, setStripePromoId] = useState("")
  const [rejectNotes, setRejectNotes] = useState("")
  const [affStripe, setAffStripe] = useState<{
    stripe_connected_account_id: string | null
    stripe_onboarding_complete: boolean
    stripe_payouts_enabled: boolean
  } | null>(null)
  const [redemptionRows, setRedemptionRows] = useState<AffiliateRedemptionStatsRow[]>([])
  const [appleLastSyncedAt, setAppleLastSyncedAt] = useState<string | null>(null)
  const [redemptionLoading, setRedemptionLoading] = useState(false)
  const [appleSyncBusy, setAppleSyncBusy] = useState(false)
  const [redemptionError, setRedemptionError] = useState<string | null>(null)

  const actionBusy = pendingAction !== null

  const loadRedemptionStats = useCallback(async () => {
    if (!allowed) return
    setRedemptionLoading(true)
    setRedemptionError(null)
    const res = await fetchAdminAffiliateRedemptionStats(supabase)
    setRedemptionLoading(false)
    if (res.error) {
      setRedemptionError(res.error.message)
      setRedemptionRows([])
      setAppleLastSyncedAt(null)
      return
    }
    setRedemptionRows(res.rows)
    setAppleLastSyncedAt(res.appleLastSyncedAt)
  }, [allowed])

  const fetchApplications = useCallback(async () => {
    if (!allowed) return
    setLoading(true)
    try {
      const params = new URLSearchParams({ status: tab })
      const res = await fetch(`/api/admin/affiliates/applications?${params}`, {
        credentials: "include",
        headers: {
          ...(await supabaseBearerHeaders()),
        },
      })
      const json = (await res.json()) as {
        applications?: unknown[]
        error?: string
      }
      if (!res.ok) {
        console.error("❌ Affiliate fetch error:", json?.error ?? res.statusText)
        setRows([])
        return
      }
      const list = (json.applications || []) as unknown as AffiliateApplicationRow[]
      setRows(list)
    } catch (e) {
      console.error("❌ Affiliate fetch error:", e)
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [allowed, tab])

  useEffect(() => {
    void fetchApplications()
  }, [fetchApplications])

  useEffect(() => {
    void loadRedemptionStats()
  }, [loadRedemptionStats])

  useEffect(() => {
    setSelected(null)
    setActionError(null)
  }, [tab])

  async function handleAppleRedemptionSync() {
    setAppleSyncBusy(true)
    setRedemptionError(null)
    try {
      const res = await fetch("/api/admin/affiliates/apple-redemptions/sync", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(await supabaseBearerHeaders()),
        },
        body: JSON.stringify({}),
      })
      const json = (await res.json()) as { error?: string; status?: string }
      if (!res.ok) {
        setRedemptionError(json.error ?? "Apple sync failed")
        return
      }
      await loadRedemptionStats()
    } catch (e) {
      setRedemptionError(toUserFacingErrorMessage(e, "Apple sync failed"))
    } finally {
      setAppleSyncBusy(false)
    }
  }

  useEffect(() => {
    if (!selected?.user_id || selected.status !== "approved") {
      setAffStripe(null)
      return
    }
    let cancelled = false
    void supabase
      .from("affiliates")
      .select("stripe_connected_account_id, stripe_onboarding_complete, stripe_payouts_enabled")
      .eq("user_id", selected.user_id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error || !data) {
          setAffStripe(null)
          return
        }
        setAffStripe({
          stripe_connected_account_id:
            data.stripe_connected_account_id != null
              ? String(data.stripe_connected_account_id)
              : null,
          stripe_onboarding_complete: Boolean(data.stripe_onboarding_complete),
          stripe_payouts_enabled: Boolean(data.stripe_payouts_enabled),
        })
      })
    return () => {
      cancelled = true
    }
  }, [selected])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((row) => {
      const p = applicantProfile(row)
      const hay = [
        applicantLabel(row),
        p?.username,
        p?.name,
        row.social_handle,
        row.requested_code,
        row.user_id,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      return hay.includes(q)
    })
  }, [rows, search])

  const filterLabel = useMemo(() => {
    const parts: string[] = [tab]
    if (search.trim()) parts.push(`search: “${search.trim()}”`)
    return parts.join(" · ")
  }, [tab, search])

  function openDetail(row: AffiliateApplicationRow) {
    setSelected(row)
    setActionError(null)
    setSuccessBanner(null)
    setFinalCodeOverride("")
    setStripePromoId("")
    setRejectNotes("")
    setPendingAction(null)
  }

  function closeDetail() {
    setSelected(null)
    setActionError(null)
    setFinalCodeOverride("")
    setStripePromoId("")
    setRejectNotes("")
    setPendingAction(null)
  }

  const finalCodePreview = useMemo(() => {
    const o = finalCodeOverride.trim()
    if (o) return o.toUpperCase()
    const req = selected?.requested_code?.trim()
    if (req) return req.toUpperCase()
    return "Will be auto-generated from username + 3 digits"
  }, [finalCodeOverride, selected?.requested_code])

  async function handleApprove() {
    if (!selected?.id) return
    setPendingAction("approve")
    setActionError(null)
    const override = finalCodeOverride.trim()
    const promo = stripePromoId.trim()
    const approvedUserId = selected.user_id
    try {
      const res = await fetch("/api/admin/affiliates/approve", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(await supabaseBearerHeaders()),
        },
        body: JSON.stringify({
          applicationId: selected.id,
          adminCode: override ? override : null,
          stripePromo: promo ? promo : null,
        }),
      })
      const json = (await res.json()) as {
        error?: string
        code?: string
        stripe_promo_code_id?: string
      }
      if (!res.ok) {
        setActionError(
          toUserFacingErrorMessage(json.error, "Could not approve this application.")
        )
        return
      }

      void (async () => {
        try {
          const connectRes = await fetch("/api/admin/affiliates/provision-connect", {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
              ...(await supabaseBearerHeaders()),
            },
            body: JSON.stringify({ affiliateUserId: approvedUserId }),
          })
          if (!connectRes.ok && process.env.NODE_ENV === "development") {
            const j = await connectRes.json().catch(() => ({}))
            console.warn("[admin] provision-connect failed", connectRes.status, j)
          }
        } catch (e) {
          if (process.env.NODE_ENV === "development") {
            console.warn("[admin] provision-connect", e)
          }
        }
      })()

      setSelected(null)
      setActionError(null)
      setFinalCodeOverride("")
      setStripePromoId("")
      setRejectNotes("")
      setTab("approved")
      setSuccessBanner({
        message: `Affiliate approved successfully${
          json.code ? `, code ${json.code}` : ""
        }. New codes use a 10% first-invoice discount (duration once).`,
        variant: "success",
      })
      void fetchApplications()
      void refreshNavCounts()
    } catch (e) {
      setActionError(toUserFacingErrorMessage(e, "Could not approve this application."))
    } finally {
      setPendingAction(null)
    }
  }

  async function handleReject() {
    if (!selected?.id) return
    setPendingAction("reject")
    setActionError(null)
    const notes = rejectNotes.trim()
    const applicantId = typeof selected.user_id === "string" ? selected.user_id : null
    const { error } = await adminRejectAffiliateApplication(supabase, {
      applicationId: selected.id,
      adminNotes: notes ? notes : null,
      adminUserId,
      targetUserId: applicantId,
    })
    setPendingAction(null)
    if (error) {
      setActionError(toUserFacingErrorMessage(error))
      return
    }
    setSelected(null)
    setActionError(null)
    setFinalCodeOverride("")
    setStripePromoId("")
    setRejectNotes("")
    setTab("rejected")
    setSuccessBanner({ message: "Application rejected", variant: "neutral" })
    void fetchApplications()
    void refreshNavCounts()
  }

  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  return (
    <div className="tt-admin-page">
      <div className="tt-admin-queue-page space-y-6">
        <AdminPageHeader
          title="Affiliate applications"
          subtitle="Approve or reject applications. Approval auto-creates a Stripe promotion code (10% off, duration once) unless you paste an existing promo ID. You can optionally override the final affiliate code."
        />

        <section className="tt-admin-queue-panel p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--tt-text)]">Redemption statistics</h2>
              <p className="mt-1 text-xs text-[var(--tt-text-muted)]">
                Stripe = paid invoice attributions. Apple = App Store custom offer code redemptions (not
                commissions). Match Apple codes to{" "}
                <code className="font-mono text-[var(--tt-text)]">affiliates.code</code> in App Store
                Connect.
              </p>
              <p className="mt-2 text-xs text-[var(--tt-text-muted)]">
                Last Apple sync:{" "}
                <span className="tabular-nums text-[var(--tt-text)]">
                  {appleLastSyncedAt ? adminQueueFormatDateTime(appleLastSyncedAt) : "—"}
                </span>
              </p>
            </div>
            <button
              type="button"
              disabled={appleSyncBusy}
              onClick={() => void handleAppleRedemptionSync()}
              className="tt-admin-queue-btn tt-admin-queue-btn--primary shrink-0"
            >
              {appleSyncBusy ? "Syncing Apple…" : "Sync Apple redemptions"}
            </button>
          </div>
          {redemptionError ? <AdminErrorState message={redemptionError} /> : null}
          {redemptionLoading ? (
            <p className="mt-4 text-sm text-[var(--tt-text-muted)]">Loading redemption stats…</p>
          ) : redemptionRows.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--tt-text-muted)]">No affiliate redemption data yet.</p>
          ) : (
            <AdminDataTable>
              <thead>
                <tr>
                  <th>Code</th>
                  <th className="text-right">Stripe</th>
                  <th className="text-right">Apple</th>
                  <th>Apple ASC</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {redemptionRows.map((r) => (
                  <tr key={r.affiliateId}>
                    <td className="font-mono text-xs">
                      {r.affiliateCode ?? "—"}
                      {!r.isActive ? (
                        <span className="ml-2 inline">
                          <AdminStatusBadge tone="warning">inactive</AdminStatusBadge>
                        </span>
                      ) : null}
                    </td>
                    <td className="text-right tabular-nums">{r.stripeRedemptions}</td>
                    <td className="text-right tabular-nums">{r.appleRedemptions}</td>
                    <td className="text-xs">
                      {appleOfferCodeSetupStatusLabel(
                        resolveAppleOfferCodeSetupStatus({
                          isApprovedAffiliate: r.isActive,
                          affiliateCode: r.affiliateCode,
                          appleRedemptions: r.appleRedemptions,
                        })
                      )}
                    </td>
                    <td className="text-right tabular-nums font-semibold">{r.totalRedemptions}</td>
                  </tr>
                ))}
              </tbody>
            </AdminDataTable>
          )}
        </section>

        {successBanner ? (
          <div
            className={`tt-admin-queue-panel flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm ${
              successBanner.variant === "success"
                ? "border-[color:var(--tt-status-success-border,var(--tt-border))]"
                : ""
            }`}
            role="status"
          >
            <span>{successBanner.message}</span>
            <button
              type="button"
              className="tt-admin-queue-btn shrink-0"
              onClick={() => setSuccessBanner(null)}
            >
              Dismiss
            </button>
          </div>
        ) : null}

        <AdminQueueLayout
          toolbar={
            <>
              <AdminSearchField
                value={search}
                onChange={setSearch}
                placeholder="Search applicant, handle, or code…"
              />
              <AdminFilterBar label="Status">
                {(
                  [
                    ["pending", "Pending"],
                    ["approved", "Approved"],
                    ["rejected", "Rejected"],
                  ] as const
                ).map(([id, label]) => (
                  <AdminFilterChip key={id} active={tab === id} onClick={() => setTab(id)}>
                    {label}
                  </AdminFilterChip>
                ))}
              </AdminFilterBar>
            </>
          }
          meta={
            <AdminQueueMeta>
              {loading ? "Loading…" : `${filteredRows.length} applications · ${filterLabel}`}
            </AdminQueueMeta>
          }
          detailOpen={Boolean(selected)}
          onCloseDetail={closeDetail}
          list={
            loading ? (
              <p className="tt-admin-queue-empty">Loading applications…</p>
            ) : !filteredRows.length ? (
              <AdminEmptyState
                title={`No ${tab} applications`}
                description={search.trim() ? "Try adjusting your search." : undefined}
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
                        <p className="tt-admin-queue-list__title flex-1">{applicantLabel(row)}</p>
                        <AdminStatusBadge tone={applicationStatusTone(row.status)}>
                          {row.status}
                        </AdminStatusBadge>
                      </div>
                      <p className="tt-admin-queue-list__preview">
                        {(applicantProfile(row)?.username && `@${applicantProfile(row)!.username}`) || "—"} ·{" "}
                        {row.social_handle?.trim() || "—"} · {formatFollowers(row.followers)} followers
                      </p>
                      <div className="tt-admin-queue-list__meta">
                        <span className="font-mono text-xs">
                          req: {row.requested_code?.trim() || "—"}
                        </span>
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
                title="Application"
                meta={applicantLabel(selected)}
                onClose={closeDetail}
              >
                <AdminFieldBlock label="Social presence">
                  <span className="break-all font-mono text-base font-semibold">
                    {selected.social_handle?.trim() || "—"}
                  </span>
                  <p className="mt-1 text-sm text-[var(--tt-text-muted)]">
                    Followers:{" "}
                    <span className="font-semibold text-[var(--tt-text)]">
                      {formatFollowers(selected.followers)}
                    </span>
                  </p>
                </AdminFieldBlock>

                <AdminFieldBlock label="Username">
                  {applicantProfile(selected)?.username || "—"}
                </AdminFieldBlock>
                <AdminFieldBlock label="Name">{applicantProfile(selected)?.name || "—"}</AdminFieldBlock>
                <AdminFieldBlock label="Requested affiliate code">
                  <span className="font-mono">
                    {selected.requested_code?.trim() || "(none, auto on approve if no override)"}
                  </span>
                </AdminFieldBlock>
                <AdminFieldBlock label="Created">
                  {adminQueueFormatDateTime(selected.created_at)}
                </AdminFieldBlock>
                {selected.status !== "pending" ? (
                  <AdminFieldBlock label="Reviewed">
                    {adminQueueFormatDateTime(selected.reviewed_at)}
                  </AdminFieldBlock>
                ) : null}

                {selected.status === "approved" ? (
                  <AdminFieldBlock label="Stripe payout setup">
                    {affStripe == null ? (
                      <span className="text-[var(--tt-text-muted)]">Loading…</span>
                    ) : (
                      <dl className="space-y-1.5 text-sm">
                        <div>
                          <span className="text-[var(--tt-text-muted)]">Connected account ID </span>
                          <span className="break-all font-mono">
                            {affStripe.stripe_connected_account_id || "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--tt-text-muted)]">Onboarding complete </span>
                          <AdminStatusBadge
                            tone={affStripe.stripe_onboarding_complete ? "success" : "warning"}
                          >
                            {affStripe.stripe_onboarding_complete ? "Yes" : "No"}
                          </AdminStatusBadge>
                        </div>
                        <div>
                          <span className="text-[var(--tt-text-muted)]">Payouts enabled </span>
                          <AdminStatusBadge tone={affStripe.stripe_payouts_enabled ? "success" : "warning"}>
                            {affStripe.stripe_payouts_enabled ? "Yes" : "No"}
                          </AdminStatusBadge>
                        </div>
                      </dl>
                    )}
                  </AdminFieldBlock>
                ) : null}

                {selected.status === "pending" ? (
                  <div className="space-y-4 border-t border-[color:var(--tt-border-subtle,var(--tt-border))] pt-3">
                    <div className="rounded-md border border-[color:var(--tt-border-subtle,var(--tt-border))] bg-[var(--tt-surface-nested)] px-3 py-2">
                      <p className="text-xs text-[var(--tt-text-muted)]">Final code preview</p>
                      <p className="mt-1 font-mono text-sm font-medium">{finalCodePreview}</p>
                    </div>

                    {actionError ? <AdminErrorState message={actionError} /> : null}

                    <div className="space-y-3">
                      <label className="block">
                        <span className="tt-admin-queue-field-label">
                          Final affiliate code (optional override)
                        </span>
                        <input
                          type="text"
                          value={finalCodeOverride}
                          onChange={(e) => setFinalCodeOverride(e.target.value)}
                          disabled={actionBusy}
                          className={`${ADMIN_QUEUE_FIELD_INPUT} font-mono`}
                          placeholder="Leave blank to use requested code or auto-generate"
                          autoComplete="off"
                        />
                      </label>
                      <label className="block">
                        <span className="tt-admin-queue-field-label">
                          Stripe promo code ID (optional, leave blank to auto-create a 10% once promo)
                        </span>
                        <input
                          type="text"
                          value={stripePromoId}
                          onChange={(e) => setStripePromoId(e.target.value)}
                          disabled={actionBusy}
                          className={`${ADMIN_QUEUE_FIELD_INPUT} font-mono`}
                          placeholder="promo_…"
                          autoComplete="off"
                        />
                      </label>
                      <label className="block">
                        <span className="tt-admin-queue-field-label">
                          Admin notes (optional, stored if you reject)
                        </span>
                        <textarea
                          value={rejectNotes}
                          onChange={(e) => setRejectNotes(e.target.value)}
                          disabled={actionBusy}
                          rows={2}
                          className={ADMIN_QUEUE_TEXTAREA_CLASS}
                          placeholder="Visible on the application when rejected"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleApprove()}
                        className="tt-admin-queue-btn tt-admin-queue-btn--primary inline-flex items-center justify-center gap-2"
                      >
                        {pendingAction === "approve" ? (
                          <InlineSpinner className="h-4 w-4" />
                        ) : null}
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleReject()}
                        className="tt-admin-queue-btn tt-admin-queue-btn--danger inline-flex items-center justify-center gap-2"
                      >
                        {pendingAction === "reject" ? (
                          <InlineSpinner className="h-4 w-4" />
                        ) : null}
                        Reject
                      </button>
                    </div>
                  </div>
                ) : null}
              </AdminDetailPanel>
            ) : null
          }
        />
      </div>
    </div>
  )
}