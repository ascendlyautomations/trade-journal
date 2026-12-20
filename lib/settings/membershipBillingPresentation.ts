import type { BillingProvider, ClientProAccess } from "../billingEntitlement.ts"

function profileDateExists(raw: unknown): boolean {
  if (raw == null || raw === "") return false
  return !Number.isNaN(new Date(String(raw)).getTime())
}

/** Mirrors `shouldShowScheduledCancellation` without pulling `@/` deps (node doc tests). */
function profileHasFutureScheduledCancellation(
  profile: Record<string, unknown>,
  now = Date.now()
): boolean {
  const cancelAt = profile.cancel_at
  if (cancelAt != null && cancelAt !== "") {
    const t = new Date(String(cancelAt)).getTime()
    if (!Number.isNaN(t) && t > now) return true
  }
  if (profile.cancel_at_period_end === true) {
    const periodEnd = profile.current_period_end
    if (periodEnd != null && periodEnd !== "") {
      const t = new Date(String(periodEnd)).getTime()
      if (!Number.isNaN(t) && t > now) return true
    }
  }
  return false
}

/** Settings “Renews on” row — preserves historical page logic. */
export function shouldShowRenewsOn(profile: Record<string, unknown> | null): boolean {
  if (!profile) return false
  if (profileHasFutureScheduledCancellation(profile)) return false
  const status = String(profile.subscription_status ?? "").toLowerCase().trim()
  if (status !== "active") return false
  if (profile.cancel_at_period_end === true) return false
  return profileDateExists(profile.current_period_end)
}

/**
 * Authoritative Settings membership management visibility (matches settings/page.tsx).
 * Presentation-only — do not use for entitlement resolution.
 */
export type MembershipManagementVisibility = {
  showAppleBilling: boolean
  showStripePortal: boolean
  showGrantedMessaging: boolean
}

export function membershipManagementVisibility(input: {
  recognizedPro: boolean
  billingProvider: BillingProvider
  planAccess: ClientProAccess
  hasStripeCustomerId: boolean
  appleSubscriptionLive: boolean
}): MembershipManagementVisibility {
  const showAppleBilling =
    input.recognizedPro &&
    (input.billingProvider === "apple" || input.appleSubscriptionLive)
  const showStripePortal =
    input.billingProvider === "stripe" ||
    (input.planAccess === "free" && input.hasStripeCustomerId)
  const showGrantedMessaging = input.billingProvider === "granted"
  return { showAppleBilling, showStripePortal, showGrantedMessaging }
}

/** Pro headline from plan gate only — never treat unknown as Free in membership copy. */
export function membershipPlanHeadline(planAccess: ClientProAccess): string {
  if (planAccess === "unknown") return "Checking plan…"
  return planAccess === "pro" ? "TraxPro" : "Free"
}