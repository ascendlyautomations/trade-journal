# Web billing improvements — implementation report

**Branch:** `work/web-billing-improvements-20261217`  
**Base:** `origin/main` @ `038e5cc7` (includes merged onboarding `e92f98ac`)

## Summary

| Phase | Delivered |
|-------|-----------|
| **A — Reliability** | Server `webPaywallEnabled` checkout guard; webhook `500` on retryable profile/sync failures; entitlement `source: stripe` when subscription is live; past_due policy doc (no grace change). |
| **B — Checkout UX** | `/checkout/success` (verify-before-confirm), `/checkout/canceled`; Stripe redirect URLs updated; duplicate in-flight checkout dedupe; legacy `?checkout=success` → success page. |
| **C — Settings / copy** | Lifecycle states (payment problem, expired, cancel scheduled, unknown); TraxPro plan headline; improved portal CTA for payment issues. |
| **D — Validation** | Unit tests; screenshot script for pricing + canceled (local dev). |

## Product decisions honored

- No mandatory subscription wall; free signup + post-onboarding access unchanged.
- 14-day trial rules unchanged (`lib/checkoutTrial.ts`).
- No Stripe price/product/interval changes.
- Entitlement API JSON shape unchanged (field values more accurate for `source`).
- No iOS native edits, DB migrations, prod deploy, or live Stripe config changes.

## Unresolved / blockers

1. **Past_due grace policy** — See `docs/billing/STRIPE_PAST_DUE_POLICY.md` (product approval required for any revocation change).
2. **Durable webhook idempotency** — See `docs/billing/WEBHOOK_IDEMPOTENCY_NOTE.md` (needs migration).
3. **Full authenticated Settings / upgrade-modal screenshots** — Require signed-in staging/prod or approved Stripe test checkout (not run in this pass).
4. **Production `webPaywallEnabled`** — Checkout guard will return `503 WEB_CHECKOUT_DISABLED` when flag is off (intended); confirm ops flag state before enabling customer purchases.

## Tests (2026-12-17)

| Command | Result |
|---------|--------|
| Billing unit bundle (`webStripeCheckoutGuard`, `membershipLifecycle`, `traxProEntitlement`, `billingEntitlement`, `membershipBillingPresentation`) | **32/32 pass** |
| `npm run test:settings-nav` | **36/36 pass** |
| `npx tsc --noEmit` | **pass** |
| `npm run build` | **pass** |

Re-run:

```bash
node --experimental-strip-types --test \
  lib/server/webStripeCheckoutGuard.test.ts \
  lib/membershipLifecycle.test.ts \
  lib/traxProEntitlement.test.ts \
  lib/billingEntitlement.test.ts \
  lib/settings/membershipBillingPresentation.test.ts
npm run test:settings-nav
npx tsc --noEmit
npm run build
```

### Not run in CI here

- Live Stripe test-mode checkout E2E (requires approved staging integration + test card).
- Authenticated Settings → Plan & Billing and upgrade-modal captures (require signed-in session).

## Screenshots

Captured locally against `npm run dev` @ `localhost:3000`:

| File | Surface |
|------|---------|
| `docs/validation-screenshots/billing-20261217/pricing-desktop.png` | `/pricing` (1280×800) |
| `docs/validation-screenshots/billing-20261217/pricing-mobile.png` | `/pricing` (390×844) |
| `docs/validation-screenshots/billing-20261217/checkout-canceled-desktop.png` | `/checkout/canceled` |

Regenerate: `node scripts/billing-ux-screenshots.mjs` (optional `BILLING_SCREENSHOT_BASE_URL`).

## Commits

| SHA | Message |
|-----|---------|
| `27ef1676` | fix(billing): checkout guard, webhook retries, and entitlement source |
| `b85509a9` | feat(billing): dedicated checkout success and cancel return flows |
| `9c9422cd` | feat(billing): TraxPro membership lifecycle in settings |
| `c5c28ffc` | chore(billing): validation artifacts and implementation report |

**Coordination:** Onboarding remains on `main` @ `038e5cc7` (deploy worktree `trade-journal-main-deploy`). Billing work is isolated on `work/web-billing-improvements-20261217` (not pushed per assignment).