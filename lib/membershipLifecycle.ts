import type { ClientProAccess } from "./billingEntitlement.ts"

/** Presentation-only membership states for Plan & Billing (not entitlement resolution). */
export type MembershipLifecycleState =
  | "free"
  | "trialing"
  | "active"
  | "cancel_scheduled"
  | "payment_problem"
  | "expired"
  | "unknown"

export const STRIPE_PAYMENT_PROBLEM_STATUSES = [
  "past_due",
  "unpaid",
] as const

function normalizeStatus(profile: Record<string, unknown> | null): string {
  if (!profile) return ""
  return String(profile.subscription_status ?? "").toLowerCase().trim()
}

function profileDateExists(raw: unknown): boolean {
  if (raw == null || raw === "") return false
  return !Number.isNaN(new Date(String(raw)).getTime())
}

function isCancelScheduled(profile: Record<string, unknown> | null): boolean {
  if (!profile) return false
  if (profile.cancel_at_period_end === true) return true
  const cancelAt = profile.cancel_at
  if (cancelAt != null && cancelAt !== "") {
    const t = new Date(String(cancelAt)).getTime()
    return !Number.isNaN(t) && t > Date.now()
  }
  return false
}

function trialEndInFuture(profile: Record<string, unknown> | null): boolean {
  if (!profile) return false
  const raw = profile.trial_end
  if (raw == null || raw === "") return false
  const t = new Date(String(raw)).getTime()
  return !Number.isNaN(t) && t > Date.now()
}

export function isStripePaymentProblemStatus(status: string): boolean {
  return (STRIPE_PAYMENT_PROBLEM_STATUSES as readonly string[]).includes(
    status
  )
}

/**
 * Maps profile + plan gate to a user-facing lifecycle label.
 * `planAccess` comes from the entitlement snapshot; profile rows carry Stripe dates.
 */
export function resolveMembershipLifecycleState(input: {
  planAccess: ClientProAccess
  profile: Record<string, unknown> | null
}): MembershipLifecycleState {
  if (input.planAccess === "unknown") return "unknown"

  const status = normalizeStatus(input.profile)
  if (isStripePaymentProblemStatus(status)) {
    return "payment_problem"
  }

  if (input.planAccess === "free") {
    if (
      status === "canceled" ||
      status === "inactive" ||
      status === "incomplete_expired"
    ) {
      if (
        profileDateExists(input.profile?.trial_end) ||
        profileDateExists(input.profile?.current_period_end) ||
        input.profile?.stripe_customer_id
      ) {
        return "expired"
      }
    }
    return "free"
  }

  if (isCancelScheduled(input.profile)) return "cancel_scheduled"
  if (status === "trialing" || trialEndInFuture(input.profile)) {
    return "trialing"
  }
  if (status === "active" || input.planAccess === "pro") {
    return "active"
  }
  return input.planAccess === "pro" ? "active" : "free"
}

export function membershipLifecycleLabel(state: MembershipLifecycleState): string {
  switch (state) {
    case "free":
      return "Free"
    case "trialing":
      return "TraxPro trial"
    case "active":
      return "TraxPro active"
    case "cancel_scheduled":
      return "TraxPro — cancellation scheduled"
    case "payment_problem":
      return "Payment issue"
    case "expired":
      return "TraxPro expired"
    case "unknown":
      return "Checking membership…"
  }
}

export function membershipLifecycleDetail(state: MembershipLifecycleState): string | null {
  switch (state) {
    case "payment_problem":
      return "Your last TraxPro payment did not succeed. Update your payment method in the Stripe billing portal to restore access."
    case "expired":
      return "Your TraxPro subscription is no longer active. You can resubscribe anytime."
    case "cancel_scheduled":
      return "You keep TraxPro access until the end of the current billing period."
    default:
      return null
  }
}