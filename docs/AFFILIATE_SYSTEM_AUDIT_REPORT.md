# TradeTraxs Affiliate System — Audit Report

**Date:** 2025-12-22  
**Scope:** Web affiliate program, Stripe commissions/payouts, admin approval, iOS referral surface (no native changes).  
**Method:** Static code and migration review; no production data changes, no live Stripe/Apple writes.

---

## Executive summary

TradeTraxs runs **two overlapping models**:

1. **Per-user referral codes** on `profiles` (auto-generated at profile bootstrap) — used for `?ref=` attribution, commission ledger lookups, and most **affiliate UI gates**.
2. **Approved affiliate program** — `affiliate_applications` → admin approve → `affiliates` row (+ Stripe promotion code, optional Connect) — intended for branded codes and payouts.

The largest confirmed regression: **any user with a non-empty `profiles.referral_code` is treated as an approved affiliate in the dashboard and navigation**, because `ensureProfileForUser` backfills a personal code for every account. Commissions on Stripe are credited to whoever owns the matching `profiles.referral_code`, **without requiring an `affiliates` row** — so unapproved users can earn **if** they referred paying subscribers.

**Apple:** No affiliate commission path in server code; iOS shows `profiles.referral_code` only. No Apple offer-code ↔ affiliate wiring in-repo.

**Navigation fix (implemented locally):** “Affiliate Dashboard” added under Progress (below Streaks) in desktop sidebar and mobile hamburger; global header title set to “Affiliate Dashboard”; Settings entry preserved via `resolveAffiliateMenuItem` → `/affiliate/dashboard`.

---

## 1. Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│ Signup / profile                                                │
│  handle_new_user (auth) → profiles shell, referred_by metadata │
│  ensureProfileForUser → referral_code ALWAYS backfilled         │
│  POST /api/referral-attribution → referred_by set-once         │
└────────────────────────────┬────────────────────────────────────┘
                             │
         ┌───────────────────┴───────────────────┐
         ▼                                       ▼
┌─────────────────────┐              ┌──────────────────────────┐
│ Application path      │              │ Stripe checkout / billing │
│ affiliate_applications│              │ metadata + promo codes    │
│ admin_affiliate_approve│             │ invoice.paid webhook      │
│ → affiliates row      │              │ → referrals ledger       │
│ → profiles.referral_  │              │ → profiles.referral_     │
│   code = approved code│              │   earnings bump           │
└─────────────────────┘              └──────────────────────────┘
                             │
                             ▼
                  ┌──────────────────────────┐
                  │ Payouts                   │
                  │ affiliate_payout_requests  │
                  │ Stripe Connect transfer    │
                  │ (requires affiliates row)  │
                  └──────────────────────────┘
```

| Layer | Primary files |
|-------|----------------|
| UI | `app/(app)/affiliate/dashboard/page.tsx`, `app/components/AffiliateApplyModal.tsx`, `app/components/settings/SettingsAffiliateWorkspace.tsx`, `app/payouts/page.tsx`, `app/referrals/page.tsx`, `app/admin/affiliates/page.tsx` |
| Client lib | `lib/affiliateApplication.ts`, `lib/affiliateAdmin.ts`, `lib/affiliateCheckoutAttribution.ts`, `lib/affiliateEarnings.ts`, `lib/affiliatePayoutBalance.ts`, `lib/ensureProfileForUser.ts`, `lib/affiliateMenuItem.ts` |
| APIs | `app/api/stripe/webhook/route.ts`, `app/api/create-checkout-session/route.ts`, `app/api/referral-attribution/route.ts`, `app/api/admin/affiliates/*`, `app/api/affiliates/connect/*` |
| DB | Migrations under `supabase/migrations/20260418*` – `20260629*` (applications, affiliates, referrals, payouts, balance RPC) |
| iOS | `native-ios/.../SettingsAffiliateView.swift` (displays code; payouts deferred to web) |

### Database tables (confirmed in migrations + `database.types.ts`)

| Table | Role |
|-------|------|
| `profiles.referral_code` | Personal or admin-assigned share code |
| `profiles.referred_by` | Attributed referrer code (set-once) |
| `profiles.referral_earnings` | Running total (updated on commission insert) |
| `profiles.referral_count` | Referral count (bootstrap / triggers) |
| `affiliate_applications` | pending / approved / rejected workflow |
| `affiliates` | Approved partner: `code`, `stripe_promo_code_id`, Connect fields, `is_active` |
| `referrals` | Per-invoice commission rows; `stripe_invoice_id` unique |
| `affiliate_payout_requests` | User payout requests; admin execute → Stripe Transfer |

### Key RPCs

| RPC | Purpose |
|-----|---------|
| `admin_affiliate_approve(application_id, admin_code, stripe_promo)` | Creates/updates `affiliates`, sets `profiles.referral_code`, approves application |
| `admin_affiliate_reject` | Rejects with notes |
| `admin_affiliate_application_counts` | Admin dashboard counts |
| `affiliate_payout_balance(user_id)` | Total / pending / available balances |

**No DB trigger** auto-creates `affiliates` on signup (confirmed: only `admin_affiliate_approve` inserts).

---

## 2. Why new test accounts see the “approved” dashboard

| Step | What happens |
|------|----------------|
| Profile bootstrap | `ensureProfileForUser` (`lib/ensureProfileForUser.ts`) inserts or **backfills** `referral_code` via `generateProfileReferralCode()` for every user. |
| Dashboard gate | `hasAffiliateAccess = Boolean(referralCode)` in `app/(app)/affiliate/dashboard/page.tsx` |
| Copy shown | “You're set up as an affiliate” when `hasAffiliateAccess` is true |
| Apply CTA hidden | `showApplyCta = !referralCode && (...)` — users with auto code never see in-dashboard apply |
| Settings apply | `showAffiliateApplyCta` similarly requires empty `referral_code` |

**Distinction (intended vs actual):**

| Signal | Meaning (intended) | Actual use |
|--------|-------------------|------------|
| `profiles.referral_code` | Share link / attribution ID | Treated as **approved affiliate** in UI |
| `affiliates` row | Commission-earning **program** member | Required for Connect + promo; **not** used for dashboard gate |
| `affiliate_applications.status` | Application state | Shown partially; does not block “affiliate” chrome |
| Session `is_affiliate` | Bootstrap subquery `affiliates` + `is_active` | **Not wired** into web affiliate gates; approve RPC does not set `is_active` |

**Can unapproved users earn?** **Yes (Stripe), conditionally.** `invoice.paid` resolves referrer by `profiles.referral_code = payingUser.referred_by` — not by `affiliates`. Any profile code can receive 18% when attribution matches. **Payout withdrawal** still requires `affiliates` + Connect (`app/api/affiliates/connect/account-link/route.ts`, payout request insert).

---

## 3. Application and admin approval lifecycle

### User apply (intact)

1. `submitAffiliateApplication` → `affiliate_applications` row `status: pending` (`lib/affiliateApplication.ts`).
2. Fields: `social_handle`, `followers`, `requested_code` (availability validated client + admin approve RPC conflict check).
3. Single edit while pending (`has_edited`).

### Admin (intact in code)

- **UI:** `app/admin/affiliates/page.tsx` — pending / approved / rejected.
- **Approve:** `POST app/api/admin/affiliates/approve/route.ts` → Stripe `createAffiliatePromotionCode` → `admin_affiliate_approve` RPC (`supabase/migrations/20260423100000_admin_affiliate_approve_reject.sql`).
- **Reject:** `admin_affiliate_reject` via `lib/affiliateAdmin.ts`.
- **Connect provision:** `POST .../provision-connect/route.ts` (post-approval).
- **Payouts:** `app/admin/payout-requests/page.tsx` + execute transfer API.

### Gaps (confirmed)

| Issue | Detail |
|-------|--------|
| Apple codes | **No** migration, API, or admin field for Apple offer / referral codes in affiliate approve flow. |
| `is_active` | Bootstrap expects `affiliates.is_active = true` for `is_affiliate`; approve insert omits it → likely always false in session. |
| UI disconnect | Users never need approval to see full dashboard if they have auto `referral_code`. |
| Marketing vs app | “Become an Affiliate” linked to `/affiliate` (marketing), not in-app apply modal. |

**Status:** Admin backend **largely intact**; user-facing eligibility **misaligned** with approval.

---

## 4. Stripe referral lifecycle

| Stage | Implementation | Verified in code |
|-------|----------------|------------------|
| Link | `?ref=CODE` + `lib/referralPersistence.ts` | Yes |
| Signup attribution | Metadata / stored ref → `referred_by` set-once (`/api/referral-attribution`, `ensureProfileForUser`) | Yes |
| Checkout | `lib/affiliateCheckoutAttribution.ts`, `create-checkout-session` — metadata `affiliate_user_id`, `affiliate_code`; optional promo from `affiliates.stripe_promo_code_id` | Yes |
| Checkout completion webhook | Updates buyer `referred_by` from affiliate metadata (`applyAffiliateAttributionToBuyer`) | Yes |
| Commission trigger | `invoice.paid` in `app/api/stripe/webhook/route.ts` | Yes |
| Commission basis | `lib/affiliateEarnings.ts` — **after discounts, before tax** (`total_excluding_tax` preferred); **not** `amount_paid` | Yes |
| Rate | `COMMISSION_RATE = 0.18` (18%) | Yes |
| $0 / trial invoices | `shouldRecordAffiliateCommission` requires `commissionBaseMajor > 0` | Yes — **no commission on $0 paid invoices** (typical trial) |
| Self-referral | Blocked when `referrer.id === payingUser.id` | Yes |
| Duplicate invoice | Unique lookup on `referrals.stripe_invoice_id` before insert | Yes |
| Renewals | New invoice id → new referral row (per renewal) | By design |
| Refunds / chargebacks | **No** dedicated handler to claw back `referrals` or reduce `referral_earnings` in webhook grep | **Gap — unverified reversal** |

**Assumption (needs live webhook audit):** Recurring paid invoices after trial produce commissions; trial-only periods do not.

---

## 5. Apple referral lifecycle

| Question | Finding |
|----------|---------|
| Apple offer / referral codes in affiliate admin | **None** in repo |
| ASN / StoreKit → affiliate commission | `app/api/apple/subscription/*` — entitlement sync only; **no** `referrals` insert |
| iOS affiliate UI | `SettingsAffiliateView` reads `profiles.referral_code` |
| Apple renewal commissions | **Not implemented** in backend reviewed |
| Refund / revocation adjustments | **Not implemented** for affiliates |
| Commission basis (gross vs net) | N/A — no Apple commission path |

**Limitation:** Offer-code redemption does **not** automatically attribute affiliates in this codebase. Any Apple “referral” story would be outside verified server logic.

**iOS update required for Apple commissions?** **Yes**, if product requires native attribution + server pipeline — none exists today.

---

## 6. Unified affiliate reporting

**Dashboard** (`/affiliate/dashboard`): loads `referred_by = referralCode` profiles, `referrals` ledger sums, trial/active/cancelled heuristics via `lib/affiliateReferredUserStatus.ts`. **Stripe-only** ledger; no Apple provider dimension on `referrals`.

**Payout page** (`/payouts`): `affiliate_payout_balance` RPC; misleading `isActiveAffiliate` if only `referralCode` present.

**Duplicate provider switching:** No logic found to prevent double attribution if user pays via Stripe then Apple (or reverse).

**Self-referral / overwrite:** `referred_by` set-once; checkout may backfill from metadata once (see webhook). Commission path blocks same user id.

---

## 7. Payout system

| Control | Behavior |
|---------|----------|
| Connect onboarding | Requires row in `affiliates` |
| Minimum | $100 in `affiliate_payout_balance` RPC |
| Request | Insert `affiliate_payout_requests`; reserves balance |
| Execute | Admin → Stripe Transfer (`app/api/admin/affiliate-payout-requests/execute/route.ts`) |
| Duplicate payout | Balance RPC subtracts pending/approved/paid; transfer id stored |
| Apple earnings in unified payout | **No** Apple earnings exist in ledger — design N/A until Apple commissions exist |

**Risk:** Users with ledger earnings but **no** `affiliates` row see balances in UI but cannot complete Connect until approved.

---

## 8. Affiliate Dashboard appearance (documented)

Observed in `app/(app)/affiliate/dashboard/page.tsx`:

| Issue | Detail |
|-------|--------|
| Missing global header title | Uses `authUtilityPresentationRootProps` + local `h1` with `max-md:hidden` on title — mobile relies on shell header (fixed via `MOBILE_WEB_PAGE_HEADERS` for this pass). |
| Duplicate title | Large `h1` “Affiliate Dashboard” on desktop plus shell on mobile. |
| Hardcoded blues | `text-blue-300`, `AFFILIATE_PRIMARY_BUTTON_CLASS`, `tt-phase4-dark`. |
| Light mode cards | Referral status badges use utility colors; poor contrast in light (`referredSubscriberStatusBadgeClass`). |
| Stripe payout card | `AffiliatePayoutSetupCard` / gray nested surfaces not using semantic `--tt-*` tokens consistently. |
| Spacing | `py-8` / `mb-8` utility shell vs newer app pages. |

**Recommendation (post-approval):** Single title via platform header; `tt-surface` cards; semantic buttons; gate payout/referral stats on `affiliates.id` or `application.status === 'approved'`; apply CTA for users with only auto-generated codes.

---

## 9. Confirmed bugs and risks

### High

1. **Auto-affiliate UI** — `referral_code` backfill + `hasAffiliateAccess` gate (see §2).
2. **Commission without program approval** — ledger credits any matching `profiles.referral_code` (see §4).
3. **Apply flow hidden** — auto code suppresses apply CTAs.

### Medium

4. **`is_affiliate` bootstrap unused / `is_active` unset** on approve.
5. **No refund/chargeback commission reversal** (financial integrity).
6. **Payout UX vs eligibility** — shows setup before approval.
7. **`resolveAffiliateUserIdFromCode` profile fallback** (`lib/server/affiliateReferralNotifications.ts`) — notifications to non-affiliates.

### Low / product

8. Separate `/referrals` vs affiliate dashboard confusion.
9. Marketing `/affiliate` vs `/affiliate/dashboard` for applicants.
10. Debug logging `[AFFILIATE TEMP]` still in production webhook path.

---

## 10. Recommended fixes (priority — require approval except nav)

| Prio | Fix | Migrations | iOS |
|------|-----|------------|-----|
| P0 | Central `isApprovedAffiliate(userId)` → `affiliates` row (or approved application + active flag); replace all `referral_code.length` gates | Optional: default `is_active true` on approve | No |
| P0 | Dashboard states: **Applicant / Pending / Approved / Referral-only** (personal code without program) | No | No |
| P1 | Commission eligibility: require `affiliates` row (or explicit policy flag) before `referrals` insert | No | No |
| P1 | Refund/chargeback webhook → negative adjustment or mark referral reversed | Likely yes | No |
| P2 | Apple commission pipeline (if product requirement) | Yes | **Yes** |
| P2 | Admin Apple code field + storage | Yes | Maybe |
| P3 | Dashboard visual refresh with appearance tokens | No | No |
| P3 | Remove webhook debug logs | No | No |

---

## 11. Navigation changes (implemented locally)

- `lib/desktopAppNavConfig.ts` — `affiliate-dashboard` item after `streaks` → `/affiliate/dashboard`.
- `lib/mobileWebNavConfig.ts` — removed duplicate Account-section affiliate link; Progress section mirrors desktop.
- `lib/mobileWebTabBar.ts` — header title **Affiliate Dashboard**.
- `lib/affiliateMenuItem.ts` + `Navbar.tsx` — Settings/account links → `/affiliate/dashboard` for all signed-in users.

---

## 12. Verification status

| Area | Code review | Live E2E |
|------|-------------|----------|
| Profile auto-code | Confirmed | Not run |
| Admin approve + Stripe promo | Confirmed wired | Not run |
| invoice.paid commission math | Confirmed | Not run |
| Duplicate invoice guard | Confirmed | Not run |
| Apple affiliate commissions | **Absent** | N/A |
| Connect payout transfer | Confirmed wired | Not run |

---

*End of report. Functional/financial changes beyond navigation require explicit approval.*