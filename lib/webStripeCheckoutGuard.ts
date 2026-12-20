import { USER_FACING_ERROR_MESSAGES } from "./userFacingError.ts"
import type { MonetizationConfigSnapshot } from "./server/monetizationConfig.ts"

export type WebStripeCheckoutGuardResult =
  | { allowed: true }
  | {
      allowed: false
      status: 503
      error: string
      code: "BILLING_UNAVAILABLE" | "WEB_CHECKOUT_DISABLED"
    }

/**
 * Server gate for starting a new Stripe Checkout session on web.
 *
 * Semantics (aligned with `canPresentProPaywall` on the client):
 * - `webPaywallEnabled` must be true (global or per-account override).
 * - Missing/unreadable monetization settings → fail closed (no checkout).
 * - Does not block Stripe Customer Portal (existing subscribers may still manage).
 */
export function resolveWebCheckoutAllowedFromSnapshot(
  snapshot: MonetizationConfigSnapshot
): WebStripeCheckoutGuardResult {
  if (!snapshot.settingsPresent) {
    return {
      allowed: false,
      status: 503,
      error: USER_FACING_ERROR_MESSAGES.BILLING_UNAVAILABLE,
      code: "BILLING_UNAVAILABLE",
    }
  }
  if (!snapshot.flags.webPaywallEnabled) {
    return {
      allowed: false,
      status: 503,
      error: USER_FACING_ERROR_MESSAGES.WEB_CHECKOUT_DISABLED,
      code: "WEB_CHECKOUT_DISABLED",
    }
  }
  return { allowed: true }
}