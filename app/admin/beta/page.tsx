"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AdminBetaQueueLinks } from "@/app/components/admin/beta/AdminBetaQueueLinks"
import { AdminMetricCard } from "@/app/components/admin/AdminMetricCard"
import { AdminDataTable } from "@/app/components/admin/queue/AdminDataTable"
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminSearchField,
} from "@/app/components/admin/queue/AdminQueuePrimitives"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import {
  activityRowKey,
  betaActivityKindLabel,
  BETA_ACTIVITY_PAGE_SIZE,
  fetchAdminBetaActivity,
  fetchAdminBetaDashboardBundle,
  mergeActivityRows,
  type AdminBetaDashboardBundle,
  type BetaDashboardActivityItem,
} from "@/lib/adminBetaDashboard"
import { supabase } from "@/lib/supabaseClient"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"

function formatWhen(iso: string) {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString()
}

export default function AdminBetaDashboardPage() {
  const { checking, allowed } = useAdminPageAccess("beta")
  const [bundle, setBundle] = useState<AdminBetaDashboardBundle | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const [activityRows, setActivityRows] = useState<BetaDashboardActivityItem[]>([])
  const [activityLoading, setActivityLoading] = useState(false)
  const [activityLoadingMore, setActivityLoadingMore] = useState(false)
  const [activityError, setActivityError] = useState<string | null>(null)
  const [hasMoreActivity, setHasMoreActivity] = useState(false)
  const [activitySearch, setActivitySearch] = useState("")
  const [debouncedActivitySearch, setDebouncedActivitySearch] = useState("")
  const activityGenerationRef = useRef(0)

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedActivitySearch(activitySearch), 300)
    return () => window.clearTimeout(t)
  }, [activitySearch])

  useEffect(() => {
    if (!allowed) return
    let cancelled = false
    void (async () => {
      setLoading(true)
      const { data, error } = await fetchAdminBetaDashboardBundle(supabase)
      if (cancelled) return
      setLoading(false)
      if (error) {
        setLoadError(toUserFacingErrorMessage(error))
        setBundle(null)
        return
      }
      setLoadError(null)
      setBundle(data)
    })()
    return () => {
      cancelled = true
    }
  }, [allowed])

  const loadActivity = useCallback(
    async (opts: { offset: number; search: string; append: boolean }) => {
      if (!allowed) return

      if (!opts.append) {
        activityGenerationRef.current += 1
      }
      const generation = activityGenerationRef.current

      if (opts.append) {
        setActivityLoadingMore(true)
      } else {
        setActivityLoading(true)
      }

      const { data, error } = await fetchAdminBetaActivity(supabase, {
        limit: BETA_ACTIVITY_PAGE_SIZE,
        offset: opts.offset,
        search: opts.search.trim() || null,
      })

      if (generation !== activityGenerationRef.current) {
        if (opts.append) setActivityLoadingMore(false)
        else setActivityLoading(false)
        return
      }

      if (opts.append) {
        setActivityLoadingMore(false)
      } else {
        setActivityLoading(false)
      }

      if (error) {
        setActivityError(toUserFacingErrorMessage(error))
        if (!opts.append) setActivityRows([])
        setHasMoreActivity(false)
        return
      }

      setActivityError(null)
      setActivityRows((prev) => mergeActivityRows(prev, data, opts.append))
      setHasMoreActivity(data.length === BETA_ACTIVITY_PAGE_SIZE)
    },
    [allowed]
  )

  useEffect(() => {
    if (!allowed) return
    void loadActivity({ offset: 0, search: debouncedActivitySearch, append: false })
  }, [allowed, debouncedActivitySearch, loadActivity])

  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  const m = bundle

  return (
    <div className="tt-admin-page tt-admin-queue-page space-y-4">
      <AdminPageHeader
        title="Beta program"
        subtitle="Beta tester participation and activity — distinct from platform-wide analytics."
      />
      {loading ? <p className="tt-admin-queue-meta">Refreshing metrics…</p> : null}

      {loadError ? (
        <AdminErrorState
          message={`Could not load beta dashboard metrics. Apply admin_beta_dashboard_bundle migration. ${loadError}`}
        />
      ) : null}

      <div className="tt-admin-queue-panel space-y-6 p-3 md:p-4">
        <AdminBetaQueueLinks />

          <section className="space-y-3">
            <h2 className="tt-admin-queue-field-label">Beta testers</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminMetricCard label="Total beta testers" value={m?.totalBetaTesters ?? "—"} />
              <AdminMetricCard
                label="Active beta testers (7d)"
                value={m?.activeBetaTesters7d ?? "—"}
                hint="Distinct users with trades, profile posts, or room messages in the last 7 days"
              />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="tt-admin-queue-field-label">Trades logged</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminMetricCard label="Total (beta testers)" value={m?.tradesTotal ?? "—"} />
              <AdminMetricCard label="Last 7 days" value={m?.trades7d ?? "—"} />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="tt-admin-queue-field-label">Posts created</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminMetricCard
                label="Total (beta testers)"
                value={m?.postsTotal ?? "—"}
                hint="Profile wall posts"
              />
              <AdminMetricCard label="Last 7 days" value={m?.posts7d ?? "—"} />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="tt-admin-queue-field-label">
              Beta room participation
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminMetricCard label="Room members" value={m?.betaRoomMembers ?? "—"} hint="tradetraxs-beta" />
              <AdminMetricCard label="Room messages" value={m?.betaRoomMessages ?? "—"} hint="tradetraxs-beta" />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="tt-admin-queue-field-label">Bug reports</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <AdminMetricCard label="Total" value={m?.bugReportsTotal ?? "—"} />
              <AdminMetricCard label="Open" value={m?.bugReportsOpen ?? "—"} />
              <AdminMetricCard label="Resolved" value={m?.bugReportsResolved ?? "—"} />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="tt-admin-queue-field-label">Feature requests</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <AdminMetricCard label="Total" value={m?.featureRequestsTotal ?? "—"} />
              <AdminMetricCard label="Open" value={m?.featureRequestsOpen ?? "—"} />
              <AdminMetricCard label="Planned" value={m?.featureRequestsPlanned ?? "—"} />
              <AdminMetricCard label="Completed" value={m?.featureRequestsCompleted ?? "—"} />
            </div>
          </section>

          <section className="tt-admin-queue-field-block">
            <h2 className="tt-admin-queue-field-label">Recent beta activity</h2>
            <p className="text-xs text-[var(--tt-text-muted)]">
              Bug reports, feature requests, beta room messages, and beta tester trades (newest first).
            </p>
            <div className="mt-3 max-w-md">
              <AdminSearchField
                value={activitySearch}
                onChange={setActivitySearch}
                placeholder="Search username or user ID…"
              />
            </div>
            {activityError ? (
              <AdminErrorState
                message={`Could not load activity. Apply admin_beta_activity migration. ${activityError}`}
              />
            ) : null}
            {activityLoading && activityRows.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--tt-text-muted)]">Loading activity…</p>
            ) : !activityRows.length ? (
              <AdminEmptyState
                title={
                  debouncedActivitySearch.trim() ? "No matching activity" : "No recent beta activity"
                }
              />
            ) : (
              <AdminDataTable>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Type</th>
                    <th>User</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {activityRows.map((row) => (
                    <tr key={activityRowKey(row)}>
                      <td className="whitespace-nowrap tabular-nums text-[var(--tt-text-muted)]">
                        {formatWhen(row.createdAt)}
                      </td>
                      <td className="whitespace-nowrap">{betaActivityKindLabel(row.kind)}</td>
                      <td className="whitespace-nowrap">
                        {row.username || row.userId.slice(0, 8) || "—"}
                      </td>
                      <td>{row.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </AdminDataTable>
            )}
            {hasMoreActivity && !activityLoading ? (
              <button
                type="button"
                disabled={activityLoadingMore}
                onClick={() =>
                  void loadActivity({
                    offset: activityRows.length,
                    search: debouncedActivitySearch,
                    append: true,
                  })
                }
                className="tt-admin-queue-btn mt-3"
              >
                {activityLoadingMore ? "Loading…" : "Load more"}
              </button>
            ) : null}
          </section>
      </div>
    </div>
  )
}
