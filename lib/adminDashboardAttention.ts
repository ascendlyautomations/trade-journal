import type { AdminNavCountKey, AdminNavCountState } from "./adminNavCounts.ts"
import { adminNavCountNumeric } from "./adminNavCounts.ts"

export type AdminAttentionItem = {
  id: string
  href: string
  title: string
  /** Status semantics shown beside the count (not interchangeable across queues). */
  statusLabel: string
  statusHint: string
  countKey: AdminNavCountKey
}

/** Operational queues on `/admin` overview (counts from `AdminNavCountsProvider` only). */
export const ADMIN_ATTENTION_ITEMS: AdminAttentionItem[] = [
  {
    id: "support",
    href: "/admin/support",
    title: "Support tickets",
    statusLabel: "Unviewed",
    statusHint: "Tickets not yet marked viewed by an admin.",
    countKey: "supportUnviewed",
  },
  {
    id: "csv-support",
    href: "/admin/csv-support",
    title: "CSV import support",
    statusLabel: "New",
    statusHint: "CSV help requests with status new.",
    countKey: "csvSupportNew",
  },
  {
    id: "content-reports",
    href: "/admin/content-reports",
    title: "Content reports",
    statusLabel: "Open / reviewing",
    statusHint: "UGC reports in open or reviewing status.",
    countKey: "contentReportsOpen",
  },
  {
    id: "affiliates",
    href: "/admin/affiliates",
    title: "Affiliate applications",
    statusLabel: "Pending review",
    statusHint: "Affiliate program applications awaiting approval.",
    countKey: "affiliateApplicationsPending",
  },
  {
    id: "bug-reports",
    href: "/admin/bug-reports",
    title: "Bug reports",
    statusLabel: "Open",
    statusHint: "Beta bug submissions with status open.",
    countKey: "bugReportsOpen",
  },
  {
    id: "feature-requests",
    href: "/admin/feature-requests",
    title: "Feature requests",
    statusLabel: "Open",
    statusHint: "Feature ideas with status open.",
    countKey: "featureRequestsOpen",
  },
  {
    id: "feedback",
    href: "/admin/feedback",
    title: "Feedback",
    statusLabel: "Unviewed",
    statusHint: "Feedback submissions not yet marked viewed.",
    countKey: "feedbackUnviewed",
  },
  {
    id: "reviews",
    href: "/admin/reviews",
    title: "User reviews",
    statusLabel: "Pending moderation",
    statusHint: "Homepage reviews awaiting approve/reject.",
    countKey: "reviewsPending",
  },
]

export type AdminAttentionRowModel = {
  item: AdminAttentionItem
  state: AdminNavCountState
  numeric: number | null
  /** Lower sorts earlier: actionable first. */
  sortTier: number
}

function attentionSortTier(state: AdminNavCountState, numeric: number | null): number {
  if (state.kind === "ready" && numeric != null && numeric > 0) return 0
  if (state.kind === "loading") return 1
  if (state.kind === "ready" && numeric === 0) return 2
  return 3
}

export function buildAdminAttentionRows(
  getCount: (key: AdminNavCountKey) => AdminNavCountState
): AdminAttentionRowModel[] {
  const rows = ADMIN_ATTENTION_ITEMS.map((item) => {
    const state = getCount(item.countKey)
    const numeric = adminNavCountNumeric(state)
    return {
      item,
      state,
      numeric,
      sortTier: attentionSortTier(state, numeric),
    }
  })

  return rows.sort((a, b) => {
    if (a.sortTier !== b.sortTier) return a.sortTier - b.sortTier
    const av = a.numeric ?? 0
    const bv = b.numeric ?? 0
    return bv - av
  })
}

export function adminAttentionNeedsAction(row: AdminAttentionRowModel): boolean {
  return row.state.kind === "ready" && row.numeric != null && row.numeric > 0
}