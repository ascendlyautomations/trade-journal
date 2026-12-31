"use client"

import type { AdminAuditFeedItem } from "@/lib/adminAnalytics"
import {
  formatAdminAuditAction,
  formatAdminAuditTimestamp,
} from "@/lib/adminAuditDisplay"
import { AdminDashboardSection } from "@/app/components/admin/dashboard/AdminDashboardSection"

export function AdminAuditPreview({
  rows,
  loading,
  error,
}: {
  rows: AdminAuditFeedItem[]
  loading: boolean
  error: string | null
}) {
  return (
    <AdminDashboardSection
      title="Recent administrative activity"
      meta="From admin_recent_audit · moderation and privileged actions"
      href="/admin/activity"
      linkLabel="Audit log"
    >
      {loading ? (
        <p className="tt-admin-dash-message">Loading audit preview…</p>
      ) : error ? (
        <p className="tt-admin-dash-message tt-admin-dash-message--error">
          Audit preview unavailable: {error}
        </p>
      ) : rows.length === 0 ? (
        <p className="tt-admin-dash-message">No audit events recorded yet.</p>
      ) : (
        <ul className="tt-admin-dash-audit-list">
          {rows.map((row) => (
            <li key={row.id} className="tt-admin-dash-audit-item">
              <div className="tt-admin-dash-audit-item__top">
                <span className="tt-admin-dash-audit-item__action">
                  {formatAdminAuditAction(row.action)}
                </span>
                <time
                  className="tt-admin-dash-audit-item__time"
                  dateTime={row.created_at || undefined}
                >
                  {formatAdminAuditTimestamp(row.created_at)}
                </time>
              </div>
              <p className="tt-admin-dash-audit-item__meta">
                Actor {row.admin_email || row.admin_user_id || "—"}
                {row.target_user_id || row.target_email ? (
                  <>
                    {" "}
                    → {row.target_email || row.target_user_id}
                  </>
                ) : row.target_type ? (
                  <> · {row.target_type}</>
                ) : null}
              </p>
            </li>
          ))}
        </ul>
      )}
    </AdminDashboardSection>
  )
}