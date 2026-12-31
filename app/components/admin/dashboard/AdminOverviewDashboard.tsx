"use client"

import { useEffect, useState } from "react"
import {
  DAU_DEFINITION,
  type AdminAnalyticsBundle,
  type AdminAuditFeedItem,
  fetchAdminAnalyticsBundle,
  fetchAdminRecentAudit,
} from "@/lib/adminAnalytics"
import { AdminAuditPreview } from "@/app/components/admin/dashboard/AdminAuditPreview"
import { AdminDashboardMetric } from "@/app/components/admin/dashboard/AdminDashboardMetric"
import { AdminNeedsAttention } from "@/app/components/admin/dashboard/AdminNeedsAttention"
import { AdminOverviewActivityChart } from "@/app/components/admin/dashboard/AdminOverviewActivityChart"
import { supabase } from "@/lib/supabaseClient"
import "@/app/components/admin/dashboard/adminDashboard.css"

const OVERVIEW_SERIES_DAYS = 14
const AUDIT_PREVIEW_LIMIT = 8

export function AdminOverviewDashboard() {
  const [bundle, setBundle] = useState<AdminAnalyticsBundle | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(true)
  const [analyticsError, setAnalyticsError] = useState<string | null>(null)
  const [auditRows, setAuditRows] = useState<AdminAuditFeedItem[]>([])
  const [auditLoading, setAuditLoading] = useState(true)
  const [auditError, setAuditError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setAnalyticsLoading(true)
      setAnalyticsError(null)
      const { data, error } = await fetchAdminAnalyticsBundle(supabase, OVERVIEW_SERIES_DAYS)
      if (cancelled) return
      if (error) {
        setAnalyticsError(error.message)
        setBundle(null)
      } else {
        setBundle(data)
      }
      setAnalyticsLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setAuditLoading(true)
      setAuditError(null)
      const { data, error } = await fetchAdminRecentAudit(supabase, AUDIT_PREVIEW_LIMIT)
      if (cancelled) return
      if (error) setAuditError(error.message)
      else setAuditError(null)
      setAuditRows(data)
      setAuditLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const metricsReady = !analyticsLoading && !analyticsError && bundle != null

  return (
    <div className="tt-admin-dash">
      <header className="tt-admin-dash__header">
        <h1 className="tt-admin-dash__title">Operational overview</h1>
        <p className="tt-admin-dash__subtitle">
          Platform health and queues requiring action. Use the sidebar for full admin modules.
        </p>
      </header>

      <div className="tt-admin-dash-kpi-grid">
        <AdminDashboardMetric
          label="Total users"
          value={metricsReady ? bundle!.totalUsers : null}
          hint="Registered profiles (all time)."
          loading={analyticsLoading}
        />
        <AdminDashboardMetric
          label="New today"
          value={metricsReady ? bundle!.newUsersToday : null}
          hint="UTC calendar day signups."
          loading={analyticsLoading}
        />
        <AdminDashboardMetric
          label="New this week"
          value={metricsReady ? bundle!.newUsersWeek : null}
          hint="Rolling 7 UTC days."
          loading={analyticsLoading}
        />
        <AdminDashboardMetric
          label="Daily active users"
          value={metricsReady ? bundle!.dailyActiveUsers : null}
          hint="Distinct users in last UTC day."
          loading={analyticsLoading}
        />
        <AdminDashboardMetric
          label="Weekly active users"
          value={metricsReady ? bundle!.weeklyActiveUsers : null}
          hint="Distinct users in last 7 UTC days."
          loading={analyticsLoading}
        />
        <AdminDashboardMetric
          label="Trades today"
          value={metricsReady ? bundle!.tradesToday : null}
          hint="Trades logged (UTC day)."
          loading={analyticsLoading}
        />
        <AdminDashboardMetric
          label="Trades this week"
          value={metricsReady ? bundle!.tradesWeek : null}
          hint="Rolling 7 UTC days."
          loading={analyticsLoading}
        />
        <AdminDashboardMetric
          label="Posts this week"
          value={metricsReady ? bundle!.postsWeek : null}
          hint="Feed posts created (7 UTC days)."
          loading={analyticsLoading}
        />
      </div>

      {analyticsError ? (
        <p className="tt-admin-dash-message tt-admin-dash-message--error mb-4">
          Platform metrics unavailable: {analyticsError}
        </p>
      ) : null}

      {!analyticsLoading && metricsReady ? (
        <p className="tt-admin-dash-message mb-4" title={DAU_DEFINITION}>
          DAU/WAU use bundled cross-surface activity (trades, posts, stories, feedback, support) —
          see Platform Analytics for full definitions.
        </p>
      ) : null}

      <div className="tt-admin-dash-main-grid">
        <AdminNeedsAttention />
        <AdminOverviewActivityChart
          bundle={bundle}
          loading={analyticsLoading}
          error={analyticsError}
        />
      </div>

      <AdminAuditPreview rows={auditRows} loading={auditLoading} error={auditError} />
    </div>
  )
}