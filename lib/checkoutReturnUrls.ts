import { resolveAppUrl } from "@/lib/stripeServer"

/** Stripe Checkout success redirect — `{CHECKOUT_SESSION_ID}` is expanded by Stripe. */
export function stripeCheckoutSuccessUrl(req: Request): string {
  const base = resolveAppUrl(req)
  return `${base}/checkout/success?session_id={CHECKOUT_SESSION_ID}`
}

export function stripeCheckoutCancelUrl(req: Request): string {
  const base = resolveAppUrl(req)
  return `${base}/checkout/canceled`
}