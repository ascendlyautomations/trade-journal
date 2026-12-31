"use client"

import { useState } from "react"
import type { AdminAuditFeedItem } from "@/lib/adminAnalytics"
import {
  formatAdminAuditAction,
  formatAdminAuditTimestamp,
} from "@/lib/adminAuditDisplay"
import {
  AdminEmptyState,
  AdminErrorState,
} from "@/app/components/admin/queue/AdminQueuePrimitives"

function auditDetailsJson(details: Record<string, unknown> | null | undefined): string | null {
  if (!details || Object.keys(details).length === 0) return null
  try {
    return JSON.stringify(details, null, 2)
  } catch {
    return String(details)
  }
}

export function AdminAuditLogList({
  rows,
  loading,
  error,
  limit,
}: {
  rows: AdminAuditFeedItem[]
  loading: boolean
  error: string | null
  limit: number
}) {
  if (loading) {
    return <p className="tt-admin-queue-meta">Loading audit log…</p>
  }

  if (error) {
    return (
      <AdminErrorState
        message={`${error}. Apply migrations for admin_recent_audit if this is unexpected.`}
      />
    )
  }

  if (rows.length === 0) {
    return (
      <AdminEmptyState
        title="No audit events yet"
        description="Administrative actions will appear here when recorded."
      />
    )
  }

  return (
    <>
      <ul className="tt-admin-audit-log-list">
        {rows.map((row) => (
          <AuditLogItem key={row.id} row={row} />
        ))}
      </ul>
      <p className="tt-admin-queue-meta mt-3">
        Showing the most recent {rows.length} events (server limit {limit}). This is not a complete
        searchable history.
      </p>
    </>
  )
}

function AuditLogItem({ row }: { row: AdminAuditFeedItem }) {
  const [expanded, setExpanded] = useState(false)
  const detailsText = auditDetailsJson(row.details as Record<string, unknown> | null | undefined)
  const actor = row.admin_email || row.admin_user_id || "—"
  const target =
    row.target_user_id || row.target_email
      ? row.target_email || row.target_user_id
      : row.target_type || null

  return (
    <li className="tt-admin-audit-log-item">
      <div className="tt-admin-audit-log-item__top">
        <span className="tt-admin-audit-log-item__action">
          {formatAdminAuditAction(row.action)}
        </span>
        <time
          className="tt-admin-audit-log-item__time"
          dateTime={row.created_at || undefined}
        >
          {formatAdminAuditTimestamp(row.created_at)}
        </time>
      </div>
      <p className="tt-admin-audit-log-item__meta">
        Actor {actor}
        {target ? <> → {target}</> : null}
      </p>
      {detailsText ? (
        <>
          <button
            type="button"
            className="mt-2 text-xs font-medium text-[var(--tt-text-accent,var(--tt-accent))]"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? "Hide metadata" : "Show metadata"}
          </button>
          {expanded ? <pre className="tt-admin-audit-log-item__details">{detailsText}</pre> : null}
        </>
      ) : (
        <p className="mt-1 text-xs text-[var(--tt-text-muted)] italic">No additional metadata</p>
      )}
    </li>
  )
}