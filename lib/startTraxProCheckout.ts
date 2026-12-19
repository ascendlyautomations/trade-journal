import { supabase } from "./supabaseClient"
import { readStoredReferralCode } from "./referralPersistence"
import { markStripeReconciliationPending } from "./stripeReconciliation"
import type { TraxProBillingIntervalId } from "./traxProBillingPlans"
import { TRAXPRO_DEFAULT_BILLING_INTERVAL } from "./traxProBillingPlans"
import { toUserFacingErrorMessage, USER_FACING_ERROR_MESSAGES } from "./userFacingError"

const inflightCheckoutByUser = new Map<string, Promise<string>>()

export type StartTraxProCheckoutOptions = {
  billingInterval?: TraxProBillingIntervalId
  referralCode?: string | null
}

export async function startTraxProCheckout(
  options: StartTraxProCheckoutOptions = {}
): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession()
  const accessToken = session?.access_token

  if (!accessToken) {
    throw new Error(USER_FACING_ERROR_MESSAGES.SESSION_EXPIRED)
  }

  const userId = session?.user?.id
  if (userId) {
    const inflight = inflightCheckoutByUser.get(userId)
    if (inflight) return inflight
  }

  const billingInterval =
    options.billingInterval ?? TRAXPRO_DEFAULT_BILLING_INTERVAL

  const run = (async () => {
  const res = await fetch("/api/create-checkout-session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      billingInterval,
      referralCode: options.referralCode ?? readStoredReferralCode(),
    }),
  })

  const data = (await res.json()) as { url?: string; error?: string }

  if (!res.ok) {
    throw new Error(
      toUserFacingErrorMessage(data?.error, "Checkout failed. Please try again.")
    )
  }

  if (!data.url) {
    throw new Error("Checkout is temporarily unavailable. Please try again.")
  }

  if (userId) {
    markStripeReconciliationPending(userId)
  }

  return data.url
  })()

  if (userId) {
    inflightCheckoutByUser.set(userId, run)
    void run.finally(() => {
      if (inflightCheckoutByUser.get(userId) === run) {
        inflightCheckoutByUser.delete(userId)
      }
    })
  }

  return run
}
