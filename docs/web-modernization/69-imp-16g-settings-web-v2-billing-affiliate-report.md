# IMP-16G — Settings Web V2 Billing, Membership & Affiliate

**Status:** Implemented — **awaiting product owner visual and functional review** before IMP-16H  
**Date:** 2025-12-01  
**Scope:** Plan & Billing (`/settings#subscription`) and Affiliate Program (`/settings#affiliate`, legacy `#referrals`) presentation under `[data-tt-settings-v2]`. **No** Stripe/Apple/Connect contracts, entitlement resolution, commission math, or checkout/portal API changes.

**Prerequisites:** IMP-16A–16F · [IMP-13A](./59-imp-13a-sidebar-navigation-audit-report.md) · [IMP-13B](./64-imp-13b-sidebar-navigation-reorganization-report.md)

---

## 1. Executive summary

- **`SettingsMembershipWorkspace`** — compact V2 cards for plan, membership status (trial / renews / scheduled cancel), features, upgrade (Stripe checkout), Apple copy, granted access, Stripe portal.
- **`SettingsAffiliateWorkspace`** — application status, Connect setup, referral code/link with **Copy code** + **Copy link**, recorded earnings, clear **Affiliate payouts** → `/payouts` (not `/withdrawals`).
- **`membershipBillingPresentation.ts`** — plan headline (`unknown` ≠ Free), management visibility (Apple vs Stripe vs granted), `shouldShowRenewsOn` (preserved page logic).
- **`affiliateSettingsPresentation.ts`** — referral URL builder, earnings display, route constants for journal vs affiliate payouts.
- **`AffiliatePayoutSetupCard`** — optional `presentation="settings-v2"`.

**Unchanged:** `useProGate`, `GET /api/billing/entitlement`, `startTraxProCheckout`, `POST /api/create-portal-session`, `POST /api/affiliates/connect/account-link`, affiliate application modals, commission RPCs, price catalog client.

---

## 2. Navigation

| Hash | Tab | Notes |
|------|-----|--------|
| `#subscription` | Plan & Billing | Canonical |
| `#affiliate` | Affiliate Program | Canonical |
| `#referrals` | Affiliate | Legacy alias (IMP-16B) |

Desktop sidebar **Payouts** journal route (`/withdrawals`) unchanged per IMP-13B.

---

## 3. Native / web parity matrix (supported today)

| Capability | Web post-16G | Native (indicative) | Notes |
|------------|--------------|---------------------|--------|
| Entitlement source of truth | `useProGate` + billing snapshot | StoreKit + server entitlement | No second resolver on web |
| Free plan display | Yes | Yes | Catalog copy from `tradeTraxsPlans` |
| Stripe upgrade | Settings checkout CTA | StoreKit purchase | Web Stripe only when `access === "free"` |
| Apple manage copy | Shown when Apple provider / live Apple sub | App Store subscriptions UI | No web StoreKit restore |
| Granted / manual / early access | “Included” copy, no portal | Release-included paths in VM | `billingProvider === "granted"` |
| Stripe customer portal | Explicit button | N/A on iOS for same sub | Not auto-opened on mount |
| Trial / renews / cancel scheduled | Profile date fields | VM status labels | Cancelled-at-period-end keeps access until date |
| Affiliate apply | Modal (unchanged) | `SettingsAffiliateView` | |
| Referral `?ref=` link | `{origin}?ref={code}` | RTV native format | Unchanged |
| Recorded earnings | `referral_earnings` | RTV | Not pending balance |
| Stripe Connect onboarding | Existing API link | RTV | No create on mount |
| Affiliate payout page | `/payouts` | RTV | ≠ journal `/withdrawals` |

---

## 4. Subscription state presentation

| State | Access headline | Membership row | Dates shown | Actions |
|-------|-----------------|----------------|-------------|---------|
| Entitlement loading | Checking plan… | — | — | `EntitlementStatusNotice` retry |
| Free | Free | Inactive (typical) | — | Upgrade + optional Stripe portal if `stripe_customer_id` |
| Trialing | Pro | Trialing | Trial ends | Per provider |
| Active paid | Pro | Active | Renews on (if active + period end) | Apple or Stripe management |
| Cancel at period end | Pro | Canceling | Cancellation scheduled + helper copy | Same; access until date |
| Granted Pro | Pro | Varies | No false “renews” for lifetime/grant | No store manage |
| Apple Pro | Pro | — | Snapshot-driven | App Store instructions only |
| Stripe Pro | Pro | — | Profile interval display | Customer portal |

**Not invented:** past_due, unpaid, incomplete — only shown if present in profile/snapshot fields today.

---

## 5. Billing provider protection

`membershipManagementVisibility` documents existing rules (unit-tested):

- Apple: show App Store copy; **hide** Stripe portal when Apple live.
- Stripe: portal when `billingProvider === "stripe"` **or** free user with `stripe_customer_id`.
- Granted: informational only; no portal.

Page still derives `billingProvider` from `useProGate` when `access === "pro"`, else `"unknown"` for free users (does not imply “no paid history”).

---

## 6. Affiliate financial presentation

| UI label | Source | Not shown as |
|----------|--------|--------------|
| Total referrals | `profiles.referral_count` | Paying referrals |
| Recorded earnings | `recordedAffiliateEarnings(referral_earnings)` | Available payout balance |
| Payout actions | Link to `/payouts` | Journal withdrawals |

Commission rate / pending commission — **dashboard/payouts pages**; not recomputed in Settings.

---

## 7. Verification

| Check | Result |
|-------|--------|
| `npm run test:settings-nav` | **30 pass** (+ membership + affiliate presentation tests) |
| ESLint (touched workspace/card files) | Clean |
| Authenticated browser / purchase / portal E2E | **Not run** |
| Production build | **Not run** |

---

## 8. Protected dependencies

**Confirmed unchanged:** Stripe products/prices, checkout, portal, webhooks, Connect; Apple validation; `billingEntitlement` parsers; affiliate attribution; payout RPCs; `useProGate`; settings nav map; IMP-13B sidebar.

---

## 9. Pass 2 / PO

- Browser RTV: unknown entitlement, cancel-at-period-end, Apple-only, Connect pending, clipboard on mobile.
- Optional dedupe of upgrade feature list (Pro features shown once on free path).
- Native affiliate metric parity RTV.

---

**Stop for product owner review** before IMP-16H.