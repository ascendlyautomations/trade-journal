import type { AdminStatusBadgeTone } from "@/app/components/admin/queue/AdminQueuePrimitives"
import type { AdminUserListRow } from "@/lib/adminUsersDirectory"
import { isProActive } from "@/lib/subscription"
import type { TraxProEntitlementSnapshot } from "@/lib/traxProEntitlement"

export type AdminUserSubscriptionFilter =
  | "all"
  | "free"
  | "pro_access"
  | "trialing"
  | "paid_stripe"
  | "complimentary"
  | "canceled_or_expired"

export type AdminUserSubscriptionClassId =
  | "free"
  | "free_trial"
  | "paid_pro"
  | "lifetime_pro"
  | "complimentary_pro"
  | "expired_with_access"
  | "expired"
  | "unknown"

export type AdminUserSubscriptionDisplay = {
  id: AdminUserSubscriptionClassId
  label: string
  shortLabel: string
  tone: AdminStatusBadgeTone
  /** Shown in detail when directory data is incomplete. */
  directoryLimitation?: string
}

const STRIPE_PAID_STATUSES = new Set(["active"])
const STRIPE_TRIAL_STATUSES = new Set(["trialing"])
const STRIPE_INACTIVE_STATUSES = new Set([
  "canceled",
  "cancelled",
  "unpaid",
  "past_due",
  "incomplete",
  "incomplete_expired",
  "paused",
])

function normalizeStatus(raw: string | null | undefined): string {
  return String(raw ?? "")
    .toLowerCase()
    .trim()
}

/** Directory row only — cannot distinguish Apple billing or manual grants without detail fetch. */
export function classifyAdminUserSubscriptionFromDirectory(
  row: Pick<AdminUserListRow, "is_pro" | "subscription_status">
): AdminUserSubscriptionDisplay {
  const status = normalizeStatus(row.subscription_status)
  const proActive = isProActive({
    is_pro: row.is_pro,
    subscription_status: row.subscription_status,
  })

  if (STRIPE_TRIAL_STATUSES.has(status)) {
    return {
      id: "free_trial",
      label: "Free trial",
      shortLabel: "Trial",
      tone: "info",
    }
  }

  if (STRIPE_PAID_STATUSES.has(status)) {
    return {
      id: "paid_pro",
      label: "Paid Pro (Stripe active)",
      shortLabel: "Paid",
      tone: "success",
      directoryLimitation:
        "Directory shows Stripe subscription_status only. Apple IAP and manual grants require the detail panel.",
    }
  }

  if (row.is_pro === true && !STRIPE_PAID_STATUSES.has(status) && !STRIPE_TRIAL_STATUSES.has(status)) {
    return {
      id: "complimentary_pro",
      label: "Pro (manual / complimentary)",
      shortLabel: "Comp Pro",
      tone: "accent",
      directoryLimitation:
        "is_pro is true without an active Stripe status — not verified paid billing.",
    }
  }

  if (STRIPE_INACTIVE_STATUSES.has(status)) {
    if (proActive || row.is_pro === true) {
      return {
        id: "expired_with_access",
        label: "Canceled — access may remain",
        shortLabel: "Cancel+",
        tone: "warning",
        directoryLimitation:
          "Stripe status is inactive but profile may still grant access (manual Pro or unsynced fields).",
      }
    }
    return {
      id: "expired",
      label: "Expired / canceled",
      shortLabel: "Expired",
      tone: "neutral",
    }
  }

  if (proActive) {
    return {
      id: "unknown",
      label: "Pro access (source unclear)",
      shortLabel: "Pro?",
      tone: "warning",
      directoryLimitation:
        "Profile looks Pro-capable but directory fields do not identify billing source.",
    }
  }

  if (status !== "") {
    return {
      id: "unknown",
      label: `Unknown (${row.subscription_status})`,
      shortLabel: "Unknown",
      tone: "neutral",
    }
  }

  return {
    id: "free",
    label: "Free",
    shortLabel: "Free",
    tone: "neutral",
  }
}

export function classifyAdminUserSubscriptionFromEntitlement(
  snapshot: TraxProEntitlementSnapshot
): AdminUserSubscriptionDisplay {
  const status = normalizeStatus(snapshot.subscriptionStatus)

  if (!snapshot.traxProActive) {
    if (STRIPE_INACTIVE_STATUSES.has(status)) {
      return {
        id: "expired",
        label: "Expired / canceled",
        shortLabel: "Expired",
        tone: "neutral",
      }
    }
    return {
      id: "free",
      label: "Free",
      shortLabel: "Free",
      tone: "neutral",
    }
  }

  switch (snapshot.source) {
    case "stripe":
      if (STRIPE_TRIAL_STATUSES.has(status)) {
        return {
          id: "free_trial",
          label: "Free trial (Stripe)",
          shortLabel: "Trial",
          tone: "info",
        }
      }
      return {
        id: "paid_pro",
        label: snapshot.cancelAtPeriodEnd
          ? "Paid Pro (Stripe, canceling)"
          : "Paid Pro (Stripe)",
        shortLabel: "Paid",
        tone: "success",
      }
    case "apple":
      return {
        id: "paid_pro",
        label: "Paid Pro (Apple)",
        shortLabel: "Apple",
        tone: "success",
      }
    case "early_access":
      return {
        id: "lifetime_pro",
        label: "Lifetime Pro (early access)",
        shortLabel: "Lifetime",
        tone: "success",
      }
    case "creator":
      return {
        id: "complimentary_pro",
        label: "Complimentary Pro (creator)",
        shortLabel: "Creator",
        tone: "accent",
      }
    case "manual":
      return {
        id: "complimentary_pro",
        label: "Complimentary / manual Pro",
        shortLabel: "Manual",
        tone: "accent",
      }
    case "launch_access":
      return {
        id: "complimentary_pro",
        label: "Complimentary (launch access)",
        shortLabel: "Launch",
        tone: "accent",
      }
    default:
      return {
        id: "unknown",
        label: "Pro access (unclassified)",
        shortLabel: "Pro?",
        tone: "warning",
      }
  }
}

export function adminUserSubscriptionMatchesFilter(
  row: Pick<AdminUserListRow, "is_pro" | "subscription_status">,
  filter: AdminUserSubscriptionFilter
): boolean {
  if (filter === "all") return true
  const display = classifyAdminUserSubscriptionFromDirectory(row)
  switch (filter) {
    case "free":
      return display.id === "free" || display.id === "expired"
    case "pro_access":
      return isProActive({
        is_pro: row.is_pro,
        subscription_status: row.subscription_status,
      })
    case "trialing":
      return display.id === "free_trial"
    case "paid_stripe":
      return display.id === "paid_pro" && STRIPE_PAID_STATUSES.has(normalizeStatus(row.subscription_status))
    case "complimentary":
      return display.id === "complimentary_pro" || display.id === "lifetime_pro"
    case "canceled_or_expired":
      return display.id === "expired" || display.id === "expired_with_access"
    default:
      return true
  }
}

export function adminUserSubscriptionFilterNeedsClientRefine(
  filter: AdminUserSubscriptionFilter
): boolean {
  return (
    filter === "trialing" ||
    filter === "paid_stripe" ||
    filter === "complimentary" ||
    filter === "canceled_or_expired"
  )
}

export function adminUserSubscriptionFilterToRpcPro(
  filter: AdminUserSubscriptionFilter
): "all" | "pro" | "non_pro" {
  if (filter === "free") return "non_pro"
  if (filter === "pro_access") return "pro"
  return "all"
}

export function adminUserDisplayName(row: Pick<AdminUserListRow, "name" | "username">): string {
  const name = row.name?.trim()
  if (name) return name
  if (row.username?.trim()) return `@${row.username.trim()}`
  return "—"
}

export function adminUserShortId(id: string): string {
  const t = id.trim()
  if (t.length <= 13) return t
  return `${t.slice(0, 8)}…${t.slice(-4)}`
}