# Stripe `past_due` / `unpaid` — current behavior and policy options

**Status:** Investigation note for product approval (no grace policy change in web billing work).

## Current web behavior (production code)

| Layer | Behavior |
|-------|----------|
| **Stripe webhook** (`buildSubscriptionProfileUpdatePayload`) | Sets `is_pro: true` only when subscription status is `active` or `trialing`. `past_due` and `unpaid` set `is_pro: false` immediately while persisting `subscription_status` on `profiles`. |
| **`isProActive` / entitlement snapshot** | Pro access ends when `is_pro` is false and status is not active/trialing (future `trial_end` can still grant Pro until webhook sync). |
| **Settings UI (after this work)** | Shows **Payment issue** when `subscription_status` is `past_due` or `unpaid`, with portal guidance. |
| **iOS** | Maps `past_due` to a distinct `SubscriptionLifecycle.pastDue` in `DefaultBillingRepository` (native UI can differ from web revocation timing). |

## Recommendation (requires explicit product sign-off)

1. **Option A — Immediate revoke (status quo):** Keep webhook mapping; align all clients on “payment problem = no Pro” and surface portal CTA. Simplest; matches current webhook.  
2. **Option B — Grace period:** Keep Pro until Stripe `current_period_end` or a fixed N-day grace while `past_due`; requires webhook + entitlement changes and iOS parity review.  
3. **Option C — Soft gate:** Revoke Pro server-side but show read-only / limited mode until paid (not implemented).

**This implementation branch:** presentation + webhook retry reliability only; **no change** to grace or revocation rules.