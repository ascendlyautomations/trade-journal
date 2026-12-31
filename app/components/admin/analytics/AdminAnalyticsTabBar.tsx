"use client"

import {
  ADMIN_ANALYTICS_TABS,
  ADMIN_ANALYTICS_TAB_LABELS,
  type AdminAnalyticsTabId,
} from "@/lib/adminAnalyticsTabs"
import { AdminFilterBar, AdminFilterChip } from "@/app/components/admin/queue/AdminQueuePrimitives"

export function AdminAnalyticsTabBar({
  active,
  onChange,
}: {
  active: AdminAnalyticsTabId
  onChange: (tab: AdminAnalyticsTabId) => void
}) {
  return (
    <AdminFilterBar label="Section">
      {ADMIN_ANALYTICS_TABS.map((tab) => (
        <AdminFilterChip key={tab} active={active === tab} onClick={() => onChange(tab)}>
          {ADMIN_ANALYTICS_TAB_LABELS[tab]}
        </AdminFilterChip>
      ))}
    </AdminFilterBar>
  )
}

export function AdminAnalyticsRangeToggle({
  seriesDays,
  onChange,
}: {
  seriesDays: 7 | 30 | 90
  onChange: (days: 7 | 30 | 90) => void
}) {
  return (
    <div className="tt-admin-analytics-range" role="group" aria-label="Series range">
      {([7, 30, 90] as const).map((d) => (
        <button
          key={d}
          type="button"
          onClick={() => onChange(d)}
          className={`tt-admin-queue-chip min-w-[2.5rem] tabular-nums${
            seriesDays === d ? " tt-admin-queue-chip--active" : ""
          }`}
        >
          {d}D
        </button>
      ))}
    </div>
  )
}