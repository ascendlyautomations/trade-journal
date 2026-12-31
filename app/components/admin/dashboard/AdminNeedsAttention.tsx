"use client"

import Link from "next/link"
import {
  adminAttentionNeedsAction,
  buildAdminAttentionRows,
} from "@/lib/adminDashboardAttention"
import { useAdminNavCounts } from "@/app/components/admin/AdminNavCountsProvider"
import { AdminDashboardSection } from "@/app/components/admin/dashboard/AdminDashboardSection"

function AttentionCount({
  state,
  numeric,
}: {
  state: { kind: string }
  numeric: number | null
}) {
  if (state.kind === "loading") {
    return <span className="tt-admin-dash-attention-row__count tt-admin-dash-attention-row__count--muted">…</span>
  }
  if (state.kind === "unavailable") {
    return (
      <span
        className="tt-admin-dash-attention-row__count tt-admin-dash-attention-row__count--unavailable"
        title="Count unavailable"
      >
        —
      </span>
    )
  }
  if (numeric == null || numeric <= 0) {
    return (
      <span className="tt-admin-dash-attention-row__count tt-admin-dash-attention-row__count--muted">0</span>
    )
  }
  return (
    <span className="tt-admin-dash-attention-row__count tt-admin-dash-attention-row__count--warn">
      {numeric}
    </span>
  )
}

export function AdminNeedsAttention() {
  const { getCount } = useAdminNavCounts()
  const rows = buildAdminAttentionRows(getCount)
  const actionable = rows.filter(adminAttentionNeedsAction).length

  return (
    <AdminDashboardSection
      title="Needs attention"
      meta={
        actionable > 0
          ? `${actionable} queue${actionable === 1 ? "" : "s"} with open work`
          : "Counts reflect current queue definitions (shared with sidebar)."
      }
    >
      <ul className="tt-admin-dash-attention-list">
        {rows.map((row) => (
          <li key={row.item.id}>
            <Link
              href={row.item.href}
              className={`tt-admin-dash-attention-row${
                adminAttentionNeedsAction(row) ? " tt-admin-dash-attention-row--action" : ""
              }`}
              title={row.item.statusHint}
            >
              <span className="min-w-0">
                <span className="tt-admin-dash-attention-row__title">{row.item.title}</span>
                <span className="tt-admin-dash-attention-row__status">{row.item.statusLabel}</span>
              </span>
              <AttentionCount state={row.state} numeric={row.numeric} />
            </Link>
          </li>
        ))}
      </ul>
    </AdminDashboardSection>
  )
}