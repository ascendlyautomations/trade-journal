import type { AdminNavCountKey } from "./adminNavCounts.ts"

export type AdminNavItem = {
  id: string
  label: string
  href: string
  /** Badge metric key; omit when no queue badge applies. */
  badgeKey?: AdminNavCountKey
  matchPaths?: string[]
}

export type AdminNavCategory = {
  id: string
  label: string
  items: AdminNavItem[]
}

/** Approved six-category admin IA (URLs unchanged). */
export const ADMIN_NAV_CATEGORIES: AdminNavCategory[] = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { id: "dashboard", label: "Dashboard", href: "/admin", matchPaths: ["/admin"] },
      {
        id: "analytics",
        label: "Platform Analytics",
        href: "/admin/analytics",
        matchPaths: ["/admin/analytics"],
      },
      {
        id: "activity",
        label: "Audit Log",
        href: "/admin/activity",
        matchPaths: ["/admin/activity"],
      },
    ],
  },
  {
    id: "users-community",
    label: "Users & Community",
    items: [
      {
        id: "users",
        label: "User Management",
        href: "/admin/users",
        matchPaths: ["/admin/users"],
      },
      {
        id: "content-reports",
        label: "Content Reports",
        href: "/admin/content-reports",
        badgeKey: "contentReportsOpen",
        matchPaths: ["/admin/content-reports"],
      },
      {
        id: "reviews",
        label: "User Reviews",
        href: "/admin/reviews",
        badgeKey: "reviewsPending",
        matchPaths: ["/admin/reviews", "/admin/beta-testimonials"],
      },
    ],
  },
  {
    id: "support",
    label: "Support",
    items: [
      {
        id: "support",
        label: "Support Tickets",
        href: "/admin/support",
        badgeKey: "supportUnviewed",
        matchPaths: ["/admin/support"],
      },
      {
        id: "csv-support",
        label: "CSV Import Support",
        href: "/admin/csv-support",
        badgeKey: "csvSupportNew",
        matchPaths: ["/admin/csv-support"],
      },
    ],
  },
  {
    id: "product-development",
    label: "Product Development",
    items: [
      {
        id: "bug-reports",
        label: "Bug Reports",
        href: "/admin/bug-reports",
        badgeKey: "bugReportsOpen",
        matchPaths: ["/admin/bug-reports"],
      },
      {
        id: "feature-requests",
        label: "Feature Requests",
        href: "/admin/feature-requests",
        badgeKey: "featureRequestsOpen",
        matchPaths: ["/admin/feature-requests"],
      },
      {
        id: "feedback",
        label: "Feedback",
        href: "/admin/feedback",
        badgeKey: "feedbackUnviewed",
        matchPaths: ["/admin/feedback"],
      },
      {
        id: "beta",
        label: "Beta Program",
        href: "/admin/beta",
        matchPaths: ["/admin/beta"],
      },
    ],
  },
  {
    id: "business",
    label: "Business",
    items: [
      {
        id: "affiliates",
        label: "Affiliates",
        href: "/admin/affiliates",
        badgeKey: "affiliateApplicationsPending",
        matchPaths: ["/admin/affiliates"],
      },
      {
        id: "payout-requests",
        label: "Payout Requests",
        href: "/admin/payout-requests",
        badgeKey: "payoutRequestsPending",
        matchPaths: ["/admin/payout-requests"],
      },
    ],
  },
  {
    id: "platform-management",
    label: "Platform Management",
    items: [
      {
        id: "updates",
        label: "Platform Updates",
        href: "/admin/updates",
        matchPaths: ["/admin/updates"],
      },
      {
        id: "demo",
        label: "Demo Mode",
        href: "/admin/demo",
        matchPaths: ["/admin/demo"],
      },
    ],
  },
]

export function adminNavItemIsActive(pathname: string, item: AdminNavItem): boolean {
  const paths = item.matchPaths ?? [item.href]
  if (item.href === "/admin") {
    return pathname === "/admin"
  }
  return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

export function findAdminNavItemForPath(pathname: string): AdminNavItem | null {
  for (const category of ADMIN_NAV_CATEGORIES) {
    for (const item of category.items) {
      if (adminNavItemIsActive(pathname, item)) return item
    }
  }
  return null
}

export function findAdminNavCategoryForPath(pathname: string): AdminNavCategory | null {
  for (const category of ADMIN_NAV_CATEGORIES) {
    if (category.items.some((item) => adminNavItemIsActive(pathname, item))) {
      return category
    }
  }
  return null
}

/** All functional queue / management destinations (16 routes; URLs unchanged). */
export function listAdminNavDestinations(): AdminNavItem[] {
  return ADMIN_NAV_CATEGORIES.flatMap((category) => category.items)
}