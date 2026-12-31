# TradeTraxs Web Admin System — Modernization Audit & Plan

**Phase:** Audit approved; **Phases 1–6** implemented (shell through final validation). **Release readiness:** **READY FOR MANUAL QA** (see §20).  
**Scope:** Web admin in the local working tree (`app/admin/**`, supporting `lib/admin*`, `app/api/admin/**`, admin-adjacent UX). iOS native admin is out of scope except where noted for parity reference.  
**Date:** 2025-12-25 (audit); **Phase 1:** 2025-12-25; **Phase 2:** 2025-12-27; **Phase 3:** 2025-12-27  

This document separates **confirmed findings** (from source inspection) from **recommendations**, **speculative** improvements, and **implemented** work (§15–§20).

---

## Executive summary

The web admin surface is **functionally rich** but **structurally flat**: fifteen substantive routes under `/admin`, almost no shared layout, and each page reimplements access checks, page chrome, and queue UI. Admins currently use the **same global app chrome** as traders (desktop trading sidebar, mobile tab bar, Create/quick-trade hosts, onboarding gates) because `/admin` does not opt out of `shouldRenderGlobalAppNavbar` or `useDesktopAppShell`.

Visual treatment is dominated by a **hardcoded blue/green gradient** and **Tailwind palette tokens** (`text-gray-300`, `border-white/10`, `text-blue-300`) that **ignore** TradeTraxs appearance tokens (`--tt-*`). Security is **materially enforced** on sensitive paths (Postgres RPC gates, RLS `admin_users` policies, `requireAdminApiUser` on admin APIs, profile trigger bypass for admins), but **client-only** route guards are inconsistent (redirect vs inline “Admin access required”).

Incremental modernization should introduce a **dedicated admin shell** (navigation + theme-scoped chrome), convert `/admin` from a **card grid** into an **operational overview**, and normalize **queue/list/detail** patterns—without changing route URLs or API contracts in early phases.

---

## 1. Complete admin inventory

### 1.1 Route map (confirmed)

| Route | Page file | On `/admin` hub? | Purpose (confirmed) |
|-------|-----------|------------------|---------------------|
| `/admin` | `app/admin/page.tsx` | — | Hub: module cards, queue badge counts, audit preview |
| `/admin/activity` | `app/admin/activity/page.tsx` | Yes | Full admin audit log (`admin_recent_audit`) |
| `/admin/analytics` | `app/admin/analytics/page.tsx` | Yes | Platform analytics: legacy bundle, product analytics, historical engagement, lifecycle funnels |
| `/admin/users` | `app/admin/users/page.tsx` | Yes | User directory, detail, ban/unban, community hide, **permanent delete** (API), bulk delete (beta) |
| `/admin/content-reports` | `app/admin/content-reports/page.tsx` | Yes | UGC moderation queue, status workflow, ban from report |
| `/admin/support` | `app/admin/support/page.tsx` | Yes | Support tickets: viewed/unviewed + status tabs, detail pane |
| `/admin/feedback` | `app/admin/feedback/page.tsx` | Yes | Product feedback submissions |
| `/admin/bug-reports` | `app/admin/bug-reports/page.tsx` | Yes | Beta bug reports |
| `/admin/feature-requests` | `app/admin/feature-requests/page.tsx` | Yes | Beta feature requests |
| `/admin/csv-support` | `app/admin/csv-support/page.tsx` | Yes | Failed CSV import sample review + download |
| `/admin/reviews` | `app/admin/reviews/page.tsx` | Yes | Homepage user reviews: approve/reject/feature |
| `/admin/beta` | `app/admin/beta/page.tsx` | Yes | Beta program metrics + activity feed |
| `/admin/beta-testimonials` | `app/admin/beta-testimonials/page.tsx` | **No** | **Redirect only** → `/admin/reviews` |
| `/admin/affiliates` | `app/admin/affiliates/page.tsx` | Yes | Affiliate applications, Stripe promo provisioning, Apple redemption sync |
| `/admin/payout-requests` | `app/admin/payout-requests/page.tsx` | Yes | Affiliate payout request queue + Stripe transfer execution |
| `/admin/demo` | `app/admin/demo/page.tsx` + `editor.tsx` | Yes | Demo dataset editor + publish (`/api/admin/demo`, `rpc_v1_admin_demo`) |
| `/admin/updates` | `app/admin/updates/page.tsx` | Yes | Platform “What’s New” drafts/publish + optional push |

**Layout:** `app/admin/layout.tsx` exports metadata (`ADMIN_PAGE_METADATA`) and wraps pages in `AdminClientShell` (Phase 1).

**Shared UI (confirmed, minimal):**

- `components/admin/HistoricalEngagementFiltersBar.tsx`
- `components/admin/LifecycleAnalyticsFiltersBar.tsx`
- `components/admin/FunnelStagesTable.tsx`
- `app/admin/demo/editor.tsx`, `app/admin/demo/media-field.tsx`

Most admin UI lives **inline** in page files (several 700–1,270 lines).

### 1.2 Administrative API routes (confirmed)

| API route | Methods | Auth pattern | Role |
|-----------|---------|--------------|------|
| `/api/admin/users/[userId]/delete` | POST | `requireAdminApiUser` | Permanent user deletion (service role pipeline) |
| `/api/admin/users/[userId]/delete-preview` | GET | `requireAdminApiUser` | Deletion impact preview |
| `/api/admin/demo` | POST | `requireAdminApiUser` | Demo draft/publish operations |
| `/api/admin/demo/media` | POST, DELETE | `requireAdminApiUser` | Demo media upload/release |
| `/api/admin/platform-updates` | GET, POST | `requireAdminApiUser` | CRUD drafts |
| `/api/admin/platform-updates/[id]` | GET, PATCH, DELETE | `requireAdminApiUser` | Draft edit/delete |
| `/api/admin/platform-updates/[id]/publish` | POST | `requireAdminApiUser` | Publish + optional broadcast |
| `/api/admin/affiliates/applications` | GET | Manual `admin_users` via service role | List applications |
| `/api/admin/affiliates/approve` | POST | Manual `admin_users` + Stripe guards | Approve + promo provisioning |
| `/api/admin/affiliates/provision-connect` | POST | Admin check | Stripe Connect provisioning |
| `/api/admin/affiliates/apple-redemptions/sync` | POST | Admin check | Apple offer code sync job |
| `/api/admin/affiliate-payout-requests/execute` | POST | Admin check + audit | Approve/reject payout + transfer |

**Related (not under `/api/admin/*`):**

| Route | Purpose |
|-------|---------|
| `/api/admin-notify/submission` | Authenticated **submitter** notifies admins by email (ownership checked per record type) |
| `/api/admin-notify/beta-signup` | Beta signup notification pipeline |

### 1.3 Supabase RPCs & integrations used by web admin (confirmed)

| RPC | Used from |
|-----|-----------|
| `admin_analytics_bundle` | `lib/adminAnalytics.ts` → `/admin/analytics`, hub audit |
| `admin_product_analytics_bundle` | `lib/adminProductAnalytics.ts` → `/admin/analytics` |
| `admin_historical_engagement_bundle` | `lib/adminHistoricalEngagement.ts` → `/admin/analytics` |
| `admin_lifecycle_analytics_bundle` | `lib/adminLifecycleAnalytics.ts` → `/admin/analytics` |
| `admin_recent_audit` | `lib/adminAnalytics.ts` → `/admin`, `/admin/activity` |
| `admin_list_users` | `lib/adminUsersDirectory.ts` → `/admin/users` |
| `admin_user_activity_counts` | `lib/adminUsersDirectory.ts` → user detail |
| `admin_list_admin_user_ids` | `/admin/users` (protect other admins from delete) |
| `admin_beta_dashboard_bundle` | `lib/adminBetaDashboard.ts` → `/admin/beta` |
| `admin_beta_activity` | `lib/adminBetaDashboard.ts` → `/admin/beta` |
| `admin_affiliate_application_counts` | `lib/affiliateAdmin.ts` → hub, affiliates |
| `admin_affiliate_approve` / `admin_affiliate_reject` | `lib/affiliateAdmin.ts` (client RPC) + API paths |
| `admin_affiliate_redemption_stats` | `lib/affiliateRedemptionStats.ts` (affiliates tooling) |
| `rpc_v1_admin_demo` / `rpc_v1_admin_demo_media_refs` | Demo admin via API layer |

**Direct PostgREST tables (client `supabase` JS, admin RLS):**  
`content_reports`, `support_tickets`, `feedback_submissions`, `bug_reports`, `feature_requests`, `csv_support_requests`, `user_reviews`, `profiles` (ban/unban/hide), `admin_audit_log` insert, queue count head requests on hub.

**Ops outside web UI (documented, confirmed):**  
`docs/development/admin-manual-traxpro-grant.md`, `scripts/admin-grant-manual-traxpro.mjs` — manual TraxPro via service role (not a `/admin` page).

### 1.4 Authentication & authorization (confirmed)

**Admin identity source:** `public.admin_users` (`lib/adminUsers.ts`).

- `getCurrentAdminCheckResult()` / `isUserAdmin()` — browser client; uses session bootstrap cache when `backendV2.session` flag enabled, else queries `admin_users`.
- Demo users are **never** admins (`isDemoUserId` guard).

**Per-page pattern (almost universal):**

1. `getCurrentAdminCheckResult()` in `useEffect`
2. No user → `router.replace("/login")`
3. Not admin → `router.replace("/dashboard")` **or** render “Admin access required” (inconsistent)

**Exceptions (confirmed):**

- `/admin/demo`, `/admin/updates`: non-admin sees message, **no redirect** to dashboard.
- `/admin/activity`: redirect pattern matches majority.

**API layer:** `lib/requireAdminApi.ts` checks session user + `admin_users` via **service role** lookup.

**Database layer (confirmed examples):**

- RPCs such as `admin_list_users` / `admin_analytics_bundle` use **security definer** with `admin_users` gate (migrations under `supabase/migrations/*admin*`).
- RLS policies on queues (e.g. `support_tickets_admin_select/update`, `csv_support_requests_*_admin`) require `exists (select 1 from admin_users ...)`.
- `profiles_reject_privileged_self_update` **allows** updates when `auth.uid()` is in `admin_users` (ban and other privileged fields).
- Phase 2 migration (`20261214120000_admin_security_phase2.sql`) revokes broad `rpc_v1_admin%` execute except demo RPCs; revokes `admin_users` DML from authenticated (listed in `lib/adminPhase2Migration.contract.test.ts`).

**Frontend visibility (not security):** Admin link in `Navbar`, `DesktopAppSidebar` (`adminOnly` item), mobile hamburger, settings nav — all gated on `isAdmin`.

### 1.5 Admin capabilities outside `/admin` (confirmed)

| Location | Behavior |
|----------|----------|
| `app/community/page.tsx` | `isUserAdmin` → platform admin powers in Trade Rooms (e.g. beta announcement lock bypass, moderation flags) |
| Global nav | Link to `/admin` only; no sub-pages |
| Product analytics | `lib/productAnalytics/screenFromPathname.ts` maps `/admin` → `admin` screen |

No other standalone “hidden” admin **routes** were found in `app/` beyond the table above.

### 1.6 Hub queue metrics & badges (confirmed)

`/admin` loads counts client-side:

- `content_reports` — `status in ('open','reviewing')`
- `feedback_submissions` — `viewed = false`
- `support_tickets` — `viewed = false`
- `bug_reports` — `status = 'open'`
- `feature_requests` — `status = 'open'`
- `user_reviews` — `status = 'pending'`
- `csv_support_requests` — `status = 'new'`
- `admin_affiliate_application_counts` RPC
- `admin_recent_audit` preview (8 rows)

These can feed a future overview **without new backend work** (except error handling when RLS/RPC missing).

### 1.7 Orphaned, duplicate, or hard-to-discover items (confirmed)

| Issue | Detail |
|-------|--------|
| **Orphan route** | `/admin/beta-testimonials` redirects to reviews; not linked on hub (legacy URL only). |
| **Naming drift** | Hub card “Reviews” vs beta testimonial wording; iOS uses separate “product feedback” naming. |
| **Beta overlap** | `/admin/beta` aggregates beta activity; bug/feature also have dedicated queues (intentional but easy to confuse). |
| **Payout hub copy** | Hub still says “Placeholder” while `payout-requests` implements review + execute (~538 lines). **Copy is stale.** |
| **No cross-links** | Subpages mostly link “Back to Admin” only; little cross-navigation between related queues (e.g. support ↔ csv-support). |
| **Analytics depth** | Single “Analytics” card; four major analytic systems on one page (~1010 lines) — discoverability inside page is weak. |

### 1.8 Per-page inventory (route, deps, problems, improvements)

Problems are **confirmed** from repeated patterns unless marked *recommendation*.

#### `/admin` — Overview hub

- **Deps:** `getCurrentAdminCheckResult`, direct Supabase counts, `fetchAdminRecentAudit`, `fetchAdminAffiliateApplicationCounts`
- **Problems:** Navigation-primary UX; gradient chrome; duplicate badges already on child cards; audit preview easy to miss
- **Improvements (rec):** Operational dashboard (Section 4); keep deep links; reduce card grid to exceptions

#### `/admin/activity`

- **Deps:** `admin_recent_audit`
- **Problems:** Plain list, no filters/pagination; same gradient shell
- **Improvements (rec):** Filter by action/admin/target; pagination; reuse overview “audit” widget

#### `/admin/analytics`

- **Deps:** Four RPC bundles + Recharts + filter bars in `components/admin/*`
- **Problems:** Very long single page; multiple metric definitions (DAU vs product DAU); chart chrome not theme-aware
- **Improvements (rec):** Sub-nav tabs inside analytics; collapsible sections; link definitions in UI

#### `/admin/users`

- **Deps:** `admin_list_users`, `admin_user_activity_counts`, `admin_list_admin_user_ids`, `adminModeration`, delete APIs, `ConfirmModal`
- **Problems:** Largest page; mixes directory, detail, moderation, destructive delete, bulk beta tool; horizontal layout stress
- **Improvements (rec):** Split presentation components; standard admin table; isolate bulk delete behind feature flag section

#### `/admin/content-reports`

- **Deps:** `lib/adminContentReports`, moderation, `content_reports` RLS
- **Problems:** Complex enrichment UI; heavy inline styling
- **Improvements (rec):** Canonical moderation queue template; profile/target preview component

#### `/admin/support` & `/admin/feedback`

- **Deps:** Direct table select/update; `ImageLightbox` (support); viewed flags
- **Problems:** Nearly parallel implementations; tab models differ slightly; `any[]` row typing (support)
- **Improvements (rec):** Shared `AdminSubmissionQueue` shell with typed columns

#### `/admin/bug-reports` & `/admin/feature-requests`

- **Deps:** Direct reads/updates on submission tables
- **Problems:** Duplicate list/detail/layout code vs support/feedback
- **Improvements (rec):** Same queue shell; link from `/admin/beta` activity rows

#### `/admin/csv-support`

- **Deps:** `lib/adminCsvSupport`, storage policies
- **Problems:** Separate workflow from support tickets despite related domain
- **Improvements (rec):** Group under Support in nav; cross-link ticket types

#### `/admin/reviews`

- **Deps:** `user_reviews` table; confirm modals
- **Problems:** Filter/sort UI bespoke; name “Reviews” vs marketing testimonials
- **Improvements (rec):** Align terminology; queue shell

#### `/admin/beta`

- **Deps:** `admin_beta_dashboard_bundle`, `admin_beta_activity`
- **Problems:** Second dashboard inside admin; metric cards reuse ad-hoc styling
- **Improvements (rec):** Either nest under Product Development or fold key metrics into overview

#### `/admin/affiliates` & `/admin/payout-requests`

- **Deps:** Affiliate RPCs + multiple admin APIs, Stripe, audit logging
- **Problems:** Long forms; mixed client RPC + API; hub understatement for payouts
- **Improvements (rec):** Business & Revenue grouping; stepwise approve wizard component

#### `/admin/demo`

- **Deps:** `demoAdminApi`, demo editor, confirm flows
- **Problems:** No redirect for non-admin; entirely separate visual language; uses trading-unrelated data model
- **Improvements (rec):** Align access guard; admin shell with “danger zone” publish styling; keep editor logic intact

#### `/admin/updates`

- **Deps:** `lib/platformUpdatesClient` → admin APIs
- **Problems:** Same access guard inconsistency; publish/delete confirmations local
- **Improvements (rec):** Communications grouping; preview link to `/whats-new` (already present)

---

## 2. Current architectural overview (confirmed)

```mermaid
flowchart TB
  subgraph chrome [Global app chrome - all routes including /admin]
    PN[PlatformNavbar]
    DS[DesktopAuthenticatedShell + trading sidebar]
    MTB[MobileWebTabBar + QuickTrade]
    Gates[Onboarding / Subscription / Demo shells]
  end

  subgraph adminPages [app/admin/* pages]
    Guard[getCurrentAdminCheckResult client guard]
    UI[Per-page gradient UI + inline data fetching]
  end

  subgraph data [Data layer]
    SB[(Supabase PostgREST client)]
    RPC[Admin RPCs security definer]
    API[/api/admin/* requireAdminApiUser]
    RLS[RLS admin_users policies]
  end

  chrome --> adminPages
  Guard --> UI
  UI --> SB
  UI --> API
  SB --> RPC
  SB --> RLS
  API --> RPC
```

**Key observation:** Admin pages are **children of the same chrome stack** as `/dashboard` (`app/AppRootLayout.tsx` → `PlatformChrome` → `WebAppChrome`). There is **no** `pathname.startsWith('/admin')` branch in `useDesktopAppShell` or `shouldRenderGlobalAppNavbar`.

---

## 3. Organizational issues (confirmed + recommendations)

### Confirmed

- Flat hub with **equal-weight cards** (15 modules) plus audit footer.
- **No persistent admin navigation**; wayfinding is “back to hub”.
- **Visual system** isolated from TradeTraxs theme (`--tt-page`, `--tt-surface`, settings V2 patterns).
- **Copy inconsistencies** (payout placeholder; reviews vs testimonials).
- **Access guard inconsistencies** across pages.

### Approved navigation (six categories) — **implemented in Phase 1**

URLs unchanged; no category landing pages. Legacy redirect preserved: `/admin/beta-testimonials` → `/admin/reviews`.

| Category | Nav label | Route |
|----------|-----------|-------|
| **Overview** | Dashboard | `/admin` |
| | Platform Analytics | `/admin/analytics` |
| | Audit Log | `/admin/activity` |
| **Users & Community** | User Management | `/admin/users` |
| | Content Reports | `/admin/content-reports` |
| | User Reviews | `/admin/reviews` (+ redirect from `/admin/beta-testimonials`) |
| **Support** | Support Tickets | `/admin/support` |
| | CSV Import Support | `/admin/csv-support` |
| **Product Development** | Bug Reports | `/admin/bug-reports` |
| | Feature Requests | `/admin/feature-requests` |
| | Feedback | `/admin/feedback` |
| | Beta Program | `/admin/beta` |
| **Business** | Affiliates | `/admin/affiliates` |
| | Payout Requests | `/admin/payout-requests` |
| **Platform Management** | Platform Updates | `/admin/updates` |
| | Demo Mode | `/admin/demo` |

*Deferred:* subscription revenue / MRR overview — no aggregate RPC today; per Phase 1 scope.

**Queue badges (sidebar):** `contentReportsOpen`, `supportUnviewed`, `feedbackUnviewed`, `bugReportsOpen`, `featureRequestsOpen`, `reviewsPending`, `csvSupportNew`, `affiliateApplicationsPending`, `payoutRequestsPending` — fetched once via `fetchAdminNavCounts` (`lib/adminNavCounts.ts`). Unavailable counts show **—**, distinct from zero.

---

## 4. Route → navigation mapping (approved)

See §3 table. Config source: `lib/adminNavConfig.ts` (`ADMIN_NAV_CATEGORIES`).

---

## 5. Dedicated admin layout & navigation (recommendation)

### Goals

- Replace trading sidebar/nav with **admin-only** navigation on `/admin/**`.
- Expandable categories, nested items, active states, badges.
- Breadcrumbs on deep pages (e.g. Users → @handle detail).
- **Exit admin** control → `/dashboard` (or last non-admin path).
- Mobile: drawer nav; **hide** `MobileWebTabBar` and quick-trade on admin routes.

### Safest architecture (recommendation)

1. **`app/admin/layout.tsx`** becomes a client boundary wrapper:
   - `AdminAccessGate` — single shared guard (replace 15 copies).
   - `AdminShell` — sidebar + header + `data-tt-admin` root using **`--tt-*` tokens** (same as settings V2 / dashboard V2 patterns).
2. **Chrome opt-out** in `lib/layoutChrome.ts` or `lib/useDesktopAppShell.ts`:
   - `isAdminPath(pathname)` → `useDesktopAppShell` false, optional compact top bar only inside `AdminShell`.
   - Do **not** disable auth gates (`BannedAccountShell`, etc.) — admins are real users.
3. **No permission weakening:** shell is presentational; keep RPC/API/RLS as source of truth.
4. **Incremental rollout:** shell + nav first with existing page bodies; restyle pages in place.

```mermaid
flowchart LR
  subgraph phase1 [Phase 1 shell]
    AL[admin/layout.tsx AdminShell]
    OptOut[Chrome opt-out for /admin/*]
  end
  subgraph pages [Existing page.tsx bodies]
    P1[support]
    P2[users]
    PN[...]
  end
  AL --> P1
  AL --> P2
  AL --> PN
  OptOut --> AL
```

---

## 6. Proposed admin overview dashboard (recommendation)

Replace card grid with **action-first** layout:

### Tier A — Available now (confirmed data sources)

| Widget | Source |
|--------|--------|
| Open content reports | Hub query |
| Unviewed support / feedback | Hub query |
| Open bugs / features | Hub query |
| Pending reviews | Hub query |
| New CSV support | Hub query |
| Pending affiliate applications | RPC counts |
| Latest audit events | `admin_recent_audit` |
| Headline growth / activity | `admin_analytics_bundle` (total users, new today/week, DAU/WAU, trades/posts) |

### Tier B — Partial / indirect (recommendation)

| Widget | Gap |
|--------|-----|
| Active subscriptions / MRR | **Not** in `admin_analytics_bundle`; only per-user `subscription_status` in `admin_list_users` — needs new RPC or cached rollup (*backend work*) |
| Failed CSV imports count | Only “new” requests table, not import job failures elsewhere — clarify metric |
| “Failed” payouts | Use payout request status filters — page already exists; add count query |

### Tier C — Speculative

- Revenue charts, churn, funnel to paid — would duplicate `/admin/analytics` lifecycle sections or need billing warehouse.

**UX pattern (rec):** KPI row + “Needs attention” queue list (sorted by severity/age) + compact audit tail; link each row to existing routes.

---

## 7. Theme & visual consistency audit (confirmed)

| Finding | Evidence |
|---------|----------|
| Hardcoded gradient background | `bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#065f46]` on **all** major admin pages |
| Non-theme text/border colors | `text-gray-*`, `text-blue-300`, `border-white/10`, `bg-white/5` throughout |
| Card variants | `AdminModuleCard` emerald/blue borders on hub — unrelated to user theme |
| Mixed components | Some pages use `CustomSelect`, `ConfirmModal`, `EmptyState`; others raw HTML |
| Tables | No shared admin table density; overflow scrolling varies |
| Charts | Recharts on analytics uses `chartTheme` but surrounding panels use admin gradient stack |

**Target state (recommendation):** Admin shell scoped under `[data-tt-admin]` using `authenticatedAppearance.css` / `web-v2-appearance.css` tokens; optional always-dark **admin chrome** variant independent of user custom palette (settings-style readable chrome) while preview panes respect theme.

---

## 8. Security & functionality preservation (confirmed review)

### Strengths

- Admin APIs consistently use `requireAdminApiUser` or equivalent service-role `admin_users` check.
- Destructive user delete requires `confirmation: "DELETE"` body + server-side pipeline.
- Queue tables use RLS tied to `admin_users`.
- Profile moderation relies on DB trigger admin bypass — not UI-only.
- Demo RPC execute narrowly granted; other `rpc_v1_admin%` denied (phase 2 migration).

### Risks / inconsistencies (confirmed)

| Item | Severity | Notes |
|------|----------|-------|
| Client-only guards | Medium | Non-admin can load `/admin/demo` shell text; APIs still 403. Prefer uniform redirect. |
| Direct client updates | Low–Med | Acceptable **if** RLS holds; audit logging depends on client calling `logAdminAction` after updates — verify per feature (ban uses helper; some ticket updates may not audit). |
| Affiliate approve dual path | Low | RPC from client + API route — both should remain gated (API uses service role checks). |
| Bulk user delete (beta) | High impact | Exists on users page — preserve confirm flows in any redesign. |
| `admin_users` role column | Low | Fetched but no fine-grained RBAC on web — all admins equal |

**Audit recommendation:** Add a matrix test doc mapping each admin **mutation** → {RLS, RPC gate, API route, audit log} — no DB changes in audit phase.

**Out of scope preserved:** No iOS changes; no migration edits; manual TraxPro script remains ops path.

---

## 9. Reusable admin UI components (recommendation)

| Component | Replaces |
|-----------|----------|
| `AdminAccessGate` | 15× duplicate `useEffect` guards |
| `AdminShell` / `AdminSidebar` / `AdminMobileDrawer` | Per-page back links + trading chrome |
| `AdminPageHeader` | Inconsistent title/back/actions |
| `AdminMetricCard` | Hub, beta, analytics metric tiles |
| `AdminQueueLayout` | List + detail split (support, feedback, bugs, features, reviews) |
| `AdminDataTable` | Users, affiliates, activity, CSV |
| `AdminStatusBadge` | Per-page badge class functions |
| `AdminFilterBar` | Search + tabs + `CustomSelect` patterns |
| `AdminEmptyState` / `AdminErrorState` | Ad-hoc messages |
| `AdminConfirmDanger` | Delete user, publish demo, payout execute |

Leverage existing app primitives where possible: `ConfirmModal`, `usePromptConfirm`, `CustomSelect`, `ImageLightbox`, settings V2 typography classes.

---

## 10. Per-page modernization notes (condensed recommendations)

| Page | Priority | Focus |
|------|----------|-------|
| Shell + `/admin` overview | P0 | Navigation, theme, metrics |
| Support, Feedback, Bugs, Features | P1 | Unified queue UX |
| CSV support | P1 | Support grouping + table density |
| Reviews | P1 | Queue shell + terminology |
| Activity | P2 | Filters + pagination |
| Content reports | P2 | Complex detail — componentize |
| Users | P2 | Highest risk — staged refactor |
| Affiliates + Payouts | P2 | Wizard + update hub copy |
| Analytics | P3 | Tabbed sections, don’t split routes |
| Demo + Updates | P3 | Shell only first |
| Beta | P3 | Clarify vs other beta queues |

---

## 11. Phased implementation roadmap (recommendation)

### Phase 0 — Prep (1–2 days)

- Freeze route list; add `isAdminPath` helper; document badge queries central module `lib/adminNavCounts.ts`.
- Align access gate behavior (redirect vs message).

### Phase 1 — Admin shell (3–5 days)

- Implement `app/admin/layout.tsx` shell + chrome opt-out.
- Central nav config mirroring Section 4.
- Theme-scoped `adminCanvas.css` (`[data-tt-admin]`).

### Phase 2 — Overview (2–3 days)

- Redesign `/admin` only; keep all routes.
- Wire Tier A metrics; deep links.

### Phase 3 — Queue pattern (5–8 days)

- Migrate support, feedback, bug, feature, reviews to `AdminQueueLayout`.
- No business logic changes.

### Phase 4 — Tables & moderation (5–10 days)

- Users + content reports component extraction.
- Preserve delete/preview API flows.

### Phase 5 — Analytics & specialty (ongoing)

- Analytics internal tabs; affiliate/payout polish; demo/updates shell consistency.

### Phase 6 — Hardening

- Visual regression checklist per theme preset + custom appearance.
- Expand contract tests for nav counts RPC errors.

---

## 12. Files likely to change (recommendation)

| Area | Files |
|------|--------|
| Shell | `app/admin/layout.tsx` (new shell), `app/components/admin/*` (new), `app/components/admin/adminCanvas.css` |
| Chrome opt-out | `lib/useDesktopAppShell.ts`, `lib/layoutChrome.ts` or `lib/appNavbarShell.ts`, `app/components/platform/web/WebAppChrome.tsx` |
| Nav config | `lib/adminNavConfig.ts` (new), `lib/adminNavCounts.ts` (new) |
| Overview | `app/admin/page.tsx` |
| Pages | Each `app/admin/**/page.tsx` (incremental className/import swaps) |
| Shared libs | Minimal changes to `lib/adminUsers.ts` (optional shared gate hook) |
| Tests | New `lib/adminNavConfig.test.ts`, extend migration contract tests only if RPC wrappers added |
| Docs | This file; update `docs/web-modernization/01-application-inventory.md` when phases ship |

**Avoid in early phases:** `supabase/migrations/*`, `app/api/admin/**` contracts, iOS, `deleteUserAdmin` logic.

---

## 13. Regressions, dependencies & testing (recommendation)

### Regression risks

- Accidentally showing trading sidebar on admin after shell merge.
- Mobile tab bar overlapping admin drawers.
- Appearance regressions on **non-admin** routes when editing global chrome.
- Double-fetching queue counts (hub + nav badges) — mitigate with shared SWR/query module.
- Demo publish / user delete / payout execute — highest severity flows.

### Dependencies

- Supabase migrations applied (`admin_recent_audit`, CSV support, content report admin update, phase 2 security).
- Stripe env for affiliate/payout admin APIs (`readStagingSafeIntegrationEnv`).
- Session bootstrap `is_admin` flag accuracy when `backendV2.session` enabled.

### Testing (no browser automation required)

- **Static:** TypeScript + existing `lib/admin*.test.ts` / migration contract tests.
- **Manual checklist:** Login as non-admin → `/admin` redirects; each API 403; admin nav badges match hub; ban user + audit entry; theme light/dark/custom on admin shell.
- **Future:** Focused Playwright only after Phase 1 (out of scope for audit).

---

## 14. Deliverable checklist

| # | Deliverable | Section |
|---|-------------|---------|
| 1 | Route & feature inventory | §1 |
| 2 | Architecture overview | §2 |
| 3 | Issues (org, visual, functional, security) | §3, §7, §8 |
| 4 | Proposed categories | §3 |
| 5 | Route → nav mapping | §4 |
| 6 | Admin layout architecture | §5 |
| 7 | Overview proposal | §6 |
| 8 | Per-page recommendations | §1.8, §10 |
| 9 | Reusable components | §9 |
| 10 | Phased roadmap | §11 |
| 11 | Files to touch | §12 |
| 12 | Regressions & testing | §13 |

---

## Appendix A — Library modules reference (confirmed)

| Module | Responsibility |
|--------|----------------|
| `lib/adminUsers.ts` | Admin identity checks |
| `lib/requireAdminApi.ts` | API guard |
| `lib/adminAnalytics.ts` | Core analytics + audit feed RPCs |
| `lib/adminProductAnalytics.ts` | Product-tracked metrics bundle |
| `lib/adminHistoricalEngagement.ts` | Historical engagement bundle |
| `lib/adminLifecycleAnalytics.ts` | Lifecycle/funnel bundle |
| `lib/adminUsersDirectory.ts` | User list + activity RPCs |
| `lib/adminModeration.ts` | Ban/unban/hide + audit |
| `lib/adminContentReports.ts` | Report enrichment + helpers |
| `lib/adminCsvSupport.ts` | CSV support workflow |
| `lib/adminBetaDashboard.ts` | Beta RPCs |
| `lib/affiliateAdmin.ts` | Affiliate RPC wrappers |
| `lib/adminAffiliatePayoutRequests.ts` | Payout request client ops |
| `lib/adminAudit.ts` / `lib/adminAuditService.ts` | Audit insert (client vs service) |
| `lib/adminSubmissionTypes.ts` | Email notify path mapping |
| `lib/demo/demoAdminClient.ts` | Demo API client |

---

## Appendix B — iOS parity note (informational)

Native admin lives under `native-ios/.../Features/Admin/**` with dedicated `AdminPortalView`, separate chrome (`AdminExperienceChrome.swift`), and view models per queue. Web modernization can **mirror the information architecture** without sharing code.

---

---

## 15. Phase 1 implementation results (2025-12-25)

**Status:** **Complete** — dedicated admin shell, six-category navigation, centralized queue counts, theme foundation, global chrome opt-out, gate bypass for admin operators. Page-level `getCurrentAdminCheckResult` guards **unchanged**. No route URL, API, RPC, RLS, or schema changes. iOS admin unchanged.

### Approved six-category navigation (supersedes §3 nine-category draft)

| Category | Destinations |
|----------|----------------|
| **Overview** | `/admin`, `/admin/analytics`, `/admin/activity` |
| **Users & Community** | `/admin/users`, `/admin/content-reports`, `/admin/reviews` (+ legacy `/admin/beta-testimonials` → reviews) |
| **Support** | `/admin/support`, `/admin/csv-support` |
| **Product Development** | `/admin/bug-reports`, `/admin/feature-requests`, `/admin/feedback`, `/admin/beta` |
| **Business** | `/admin/affiliates`, `/admin/payout-requests` |
| **Platform Management** | `/admin/updates`, `/admin/demo` |

**16 functional nav destinations**; no category landing pages. Icons per item; Lucide map in `app/components/admin/adminNavIcons.ts`. Typed config: `lib/adminNavConfig.ts` (`ADMIN_NAV_CATEGORIES`, active-route helpers, `listAdminNavDestinations()`).

### Architectural decisions

1. **Server layout + client shell** — `app/admin/layout.tsx` keeps `ADMIN_PAGE_METADATA`; interactive chrome lives in `AdminClientShell` so child pages can export metadata without nesting server components inside client trees.
2. **Scoped path matching** — `lib/adminPath.ts` (`isAdminAppPath`) limits shell/chrome changes to `/admin` and `/admin/*` only (not `/api/admin*`, `/admin-notify`, etc.).
3. **Trading chrome opt-out** — `lib/appNavbarShell.ts` and `lib/useDesktopAppShell.ts` skip navbar, trading sidebar, create/onboarding/quick-trade affordances on admin paths only.
4. **Category expansion** — `useAdminNavCategoryExpansion` persists open categories in `sessionStorage`, auto-expands the category containing the active route on navigation, and preserves manual toggles otherwise.
5. **Desktop sidebar collapse** — `lib/adminSidebarPreference.ts` + `useAdminSidebarCollapsed`; collapsed mode shows icon-only links with `title` tooltips and compact queue badges; preference in `localStorage`.
6. **Queue counts** — Single `fetchAdminNavCounts()` (existing table/RPC semantics) shared by sidebar badges and `/admin` hub via `AdminNavCountsProvider`. Fetches run only after `getCurrentAdminCheckResult()` confirms admin; silent refresh on route change and `visibilitychange`; non-admins receive `unavailableAdminNavCounts()` without querying queues.
7. **Operator access vs product gates** — `isAdminAppPath` allowed through onboarding (`profileOnboardingGate`) and subscription (`subscriptionAccess`) gates so admin work does not require completed trading onboarding or active subscription (authorization still enforced per page/API/RPC).
8. **Security** — Navigation visibility is not authorization; every sensitive page/API path retains existing guards. Count provider is an optimization only.

### Deviations from original audit

- **Nine → six categories** (user-approved); overview does not add subscription/MRR widgets (no backend aggregates).
- **Per-page `refresh()` after queue mutations** not wired on every admin page in Phase 1; counts refresh on navigation, tab focus, and hub mount via shared provider (pages may call `useAdminNavCounts().refresh()` in later phases).
- **Inner page UI** — gradients removed at shell level; legacy gray/blue card copy and hub card grid **not** redesigned (Phase 2+).

### Files created

| Path | Role |
|------|------|
| `lib/adminPath.ts` | Admin app route matcher |
| `lib/adminNavConfig.ts` | Navigation hierarchy + active helpers |
| `lib/adminNavCounts.ts` | Queue count fetch + badge helpers |
| `lib/adminSidebarPreference.ts` | Collapsed sidebar persistence |
| `lib/useAdminSidebarCollapsed.ts` | Collapse hook |
| `lib/useAdminNavCategoryExpansion.ts` | Category open state |
| `lib/adminPath.test.ts`, `lib/adminNavConfig.test.ts`, `lib/adminNavCounts.test.ts` | Phase 1 unit tests |
| `app/components/admin/AdminClientShell.tsx` | Shell, headers, breadcrumbs, drawer |
| `app/components/admin/AdminSidebarNav.tsx` | Nav UI |
| `app/components/admin/AdminNavCountsProvider.tsx` | Shared count context |
| `app/components/admin/adminCanvas.css` | Theme tokens + layout |
| `app/components/admin/adminNavIcons.ts` | Nav item icons |
| `app/components/admin/adminHubBadges.tsx` | Hub badges from shared counts |

### Files modified (representative)

- `app/admin/layout.tsx` — metadata + `AdminClientShell`
- All `app/admin/**/page.tsx` — `tt-admin-page` wrappers; full-screen gradients removed
- `app/admin/page.tsx` — hub uses shared counts (no duplicate count queries)
- `lib/appNavbarShell.ts`, `lib/useDesktopAppShell.ts` — admin chrome opt-out
- `lib/profileOnboardingGate.ts`, `lib/subscriptionAccess.ts` — allow admin paths for operators
- `lib/profileOnboardingGate.test.ts`, `package.json` (`test:admin-shell`)

### Functionality preserved (verified by static inspection)

- All existing `/admin/*` routes and `/admin/beta-testimonials` redirect
- Page-level `getCurrentAdminCheckResult` redirects for non-admins
- `/api/admin/*` + `requireAdminApiUser`, admin RPCs, RLS unchanged
- Destructive flows (user delete, bans, payouts, demo publish, platform updates, push) — same call sites; not exercised during validation

### Validation and test results

| Command | Result |
|---------|--------|
| `npm run test:admin-shell` | **11/11 pass** (path, nav, counts, dashboard attention/chart helpers) |
| `npm run test:admin-phase2-units` | **1/1 pass** (pre-existing contract) |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** (Next.js 16.2.3 production build) |
| Browser / Playwright | **Not run** (per Phase 1 requirements) |

### Known limitations (manual verification recommended)

- Light/dark/custom theme contrast on admin shell and legacy inner pages
- No trading tab bar / global navbar on `/admin` (confirm on device widths)
- Collapsed sidebar badge density on very small desktop widths
- Queue count accuracy after in-page mutations until navigation or tab refocus (unless page calls `refresh()`)

### Phase 2+ (outstanding)

- Shared queue/list templates; per-page admin refactors
- Migrate inner page typography/cards to admin tokens; optional `AdminAccessGate` after guard parity proof
- Wire `refresh()` after high-traffic queue actions; subscription/revenue analytics (backend required)

*Audit originally ended at Phase 0 approval; Phase 1 completed per approved six-category refinements (2025-12-25).*

---

## 16. Phase 2 implementation results (2025-12-27)

**Status:** **Complete** — `/admin` is an operational dashboard (KPIs, needs-attention queues, activity chart, audit preview). Phase 1 shell, nav, counts, theme, and page-level guards **unchanged**. No new RPCs, APIs, schema, or billing/MRR work.

### Overview layout (replaces module card grid)

| Section | Source | Notes |
|---------|--------|-------|
| **KPI strip** | `admin_analytics_bundle` via `fetchAdminAnalyticsBundle(supabase, 14)` | `totalUsers`, `newUsersToday`, `newUsersWeek`, `dailyActiveUsers`, `weeklyActiveUsers`, `tradesToday`, `tradesWeek`, `postsWeek`. Hints document UTC windows. No trend percentages or fabricated deltas. |
| **Needs attention** | `AdminNavCountsProvider` / `fetchAdminNavCounts` (same as sidebar) | Eight queues via `lib/adminDashboardAttention.ts`; status labels differ per queue (unviewed / new / open / pending). Sorted actionable-first. Payout requests omitted from overview list (still in sidebar). |
| **Platform activity** | Bundle series `usersPerDay`, `tradesPerDay`, `postsPerDay` | 14-day Recharts lines; `lib/chartTheme` tokens. Link to `/admin/analytics`. |
| **Recent admin activity** | `admin_recent_audit` via `fetchAdminRecentAudit(..., 8)` | Actor/target/timestamp; link to `/admin/activity`. |

### Metric definitions (unchanged backend)

- DAU/WAU: see `DAU_DEFINITION` in `lib/adminAnalytics.ts` (bundled cross-surface activity).
- Queue counts: same filters as Phase 1 `lib/adminNavCounts.ts` (e.g. support `viewed = false`, content reports `open`/`reviewing`).

### New / modified files

- **New:** `app/components/admin/dashboard/*` (`AdminOverviewDashboard`, `AdminNeedsAttention`, `AdminOverviewActivityChart`, `AdminAuditPreview`, metrics/section primitives, `adminDashboard.css`)
- **New:** `lib/adminDashboardAttention.ts`, `lib/adminDashboardChart.ts`, `lib/adminAuditDisplay.ts`, `*.test.ts`
- **Updated:** `app/admin/page.tsx` (guard + overview only), `package.json` (`test:admin-shell` includes dashboard tests)
- **Legacy:** `app/components/admin/adminHubBadges.tsx` retained but no longer used on `/admin` (sidebar/overview attention rows use shared provider directly)

### Validation (Phase 2)

| Command | Result |
|---------|--------|
| `npm run test:admin-shell` | **11/11 pass** |
| `npm run test:admin-phase2-units` | **1/1 pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| Browser automation | **Not run** |

### Known limitations

- Overview fetches analytics + audit once on mount (not tied to nav count refresh); counts still follow Phase 1 provider rules.
- Activity chart is a summary; product/lifecycle/historical bundles on `/admin/analytics` are not duplicated.
- MRR, subscription conversions, churn — **not implemented** (future backend).

### Phase 5+ (recommended next)

- Platform Analytics, Affiliates, Payout Requests, Beta Program, Demo Mode, Platform Updates (§1.8 / §10)

---

## 17. Phase 3 implementation results (2025-12-27)

**Status:** **Complete** — six submission/support queue pages modernized with shared admin queue UI, theme tokens, list/detail layout, and post-mutation nav count refresh. No API/RPC/schema changes.

### Pages in scope

| Route | Queue count key refreshed on save |
|-------|-----------------------------------|
| `/admin/support` | `supportUnviewed` |
| `/admin/csv-support` | `csvSupportNew` |
| `/admin/bug-reports` | `bugReportsOpen` |
| `/admin/feature-requests` | `featureRequestsOpen` |
| `/admin/feedback` | `feedbackUnviewed` |
| `/admin/reviews` | `reviewsPending` |

### Shared components (`app/components/admin/queue/`)

| Component | Role |
|-----------|------|
| `AdminPageHeader` | Title, subtitle, optional `AdminQueueCountChip` from `AdminNavCountsProvider` |
| `AdminQueueLayout` | Toolbar + list; detail side panel (desktop) / fullscreen overlay (mobile) |
| `AdminFilterBar` / `AdminFilterChip` | Status and queue filters |
| `AdminSearchField` | Themed search input |
| `AdminStatusBadge` | Semantic badge tones (neutral/accent/success/warning/danger/info) |
| `AdminDetailPanel` / `AdminFieldBlock` | Detail chrome and labeled sections |
| `AdminEmptyState` / `AdminErrorState` | Empty and error messaging |
| `AdminDataTable` | CSV support tabular queue |
| `adminQueue.css` | `--tt-*` token styling (imported via `AdminClientShell`) |

### Supporting libs

- `lib/useAdminPageAccess.ts` — shared client admin guard (pages retain redirects; logic unchanged)
- `lib/useRefreshAdminNavCounts.ts` — `refresh({ silent: true })` after successful mutations
- `lib/adminQueueUi.ts` — preview text, datetimes, themed select/textarea classes

### Functionality preserved (per page)

- **Support / feedback:** Supabase selects/updates, viewed + status + admin notes, `ImageLightbox`, status option sets unchanged
- **Bug reports:** Severity/status filters, `resolved_at` rules, mark resolved + save status
- **Feature requests:** Debounced server search (`ilike`), status updates
- **CSV support:** Profile enrichment, signed download via `createCsvSupportSignedDownloadUrl`, status updates, table actions
- **Reviews:** Filters (pending/approved/rejected/featured), sort, search, approve/reject/feature/delete + `ConfirmModal`; `/admin/beta-testimonials` redirect untouched

### Validation

| Command | Result |
|---------|--------|
| `npm run test:admin-shell` | **11/11 pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| Browser automation | **Not run** |

### Known limitations

- CSV support keeps table-in-list layout (not card list) for scanability; horizontal scroll contained via `AdminDataTable`
- Client-side search on support/feedback/bug/csv augments server filters where added; feature/reviews search remains server `ilike` as before
- Desktop detail panel hidden until a row is selected (except reviews list highlights selection)

---

## 18. Phase 4 implementation results (2025-12-27)

**Status:** **Complete** — User Management (`/admin/users`), Content Reports (`/admin/content-reports`), and Audit Log (`/admin/activity`) modernized with Phase 3 queue patterns, themed tokens, extracted components, and preserved moderation/deletion/auth contracts. No API/RPC/schema/route URL changes.

### Pages in scope

| Route | Focus |
|-------|--------|
| `/admin/users` | Directory (RPC `admin_list_users`), side detail panel, ban/unban, community hide, delete preview + `DELETE` confirmation, bulk beta delete |
| `/admin/content-reports` | Moderation queue + enrichment, status save, ban/unban, client search + pagination on loaded rows |
| `/admin/activity` | Full audit feed (`admin_recent_audit`, limit 80), aligned labels with dashboard preview |

### New / updated shared components

| Path | Role |
|------|------|
| `app/components/admin/queue/AdminPagination.tsx` | Reusable range + page controls (users, content reports) |
| `app/components/admin/queue/AdminQueuePrimitives.tsx` | `detailWide` split variant for wide user/report detail |
| `app/components/admin/queue/adminQueue.css` | Danger zone, beta cleanup bar, DL/metric tiles, audit log list, toggle switch |
| `app/components/admin/users/AdminUserDetailPanel.tsx` | Account, activity, moderation, danger zone UI |
| `app/components/admin/users/AdminUsersBulkDeleteModal.tsx` | Bulk `DELETE` confirm + outcome summary |
| `app/components/admin/content-reports/ContentReportCards.tsx` | Profile + target preview cards, status tone helper |
| `app/components/admin/content-reports/ContentReportDetailPanel.tsx` | Report summary, moderation, status update |
| `app/components/admin/activity/AdminAuditLogList.tsx` | Expandable metadata, recent-N disclaimer |
| `lib/adminUserUi.ts` | Semantic badge tones for directory columns |
| `lib/adminUserDeleteClient.ts` | Shared `postAdminUserDelete` client (unchanged API contract) |

### Page-by-page improvements

- **Users:** `AdminQueueLayout` replaces full-screen-only modal; compact table (admin/ban/privacy/community/beta badges); filters + server pagination unchanged; detail sections match prior capabilities; bulk cleanup bar retained.
- **Content reports:** Queue layout, themed table, status chips/filters, search over loaded rows, `useRefreshAdminNavCounts()` after status save (`contentReportsOpen`).
- **Activity:** `formatAdminAuditAction` / `formatAdminAuditTimestamp` (same as dashboard preview); explicit note that only the latest 80 RPC rows are shown — no new pagination API.

### Functionality & security preserved

- Client guard via `useAdminPageAccess` (same redirect behavior as prior `getCurrentAdminCheckResult` checks).
- User directory RPC parameters and pagination; `admin_list_admin_user_ids` for admin/self bulk-delete skips.
- Delete: `delete-preview` GET + `POST /api/admin/users/[id]/delete` with `confirmation: "DELETE"`; `ConfirmModal` on single delete; self-delete block on UI + API codes `SELF_DELETE` / `ADMIN_TARGET`.
- Moderation: `banUser` / `unbanUser` / `setUserHiddenFromCommunity` RPC paths unchanged; ban reason required.
- Content reports: Supabase `content_reports` select/update, hydration helpers, ban flows, technical IDs collapsible.
- Audit: `fetchAdminRecentAudit(supabase, 80)` only; dashboard widget still links to `/admin/activity`.

### Validation

| Command | Result |
|---------|--------|
| `npm run test:admin-shell` | **12/12 pass** (includes `lib/adminUserUi.test.ts`) |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| Live mutations (ban/delete/moderate) | **Not run** (per phase constraints) |
| Browser automation | **Not run** |

### Known limitations

- User table omits standalone email/referral columns to reduce horizontal scroll; email appears under username in directory; referral remains in detail panel.
- Content report pagination is **client-side** over the current filter’s fetched rows (same Supabase query as before — no new server paging).
- Audit log is not a full historical search; limited to RPC window (80) with on-page disclaimer.
- Temporary beta bulk-delete UI remains until post-launch cleanup (unchanged product intent).

---

## 19. Phase 5 implementation results (2025-12-27)

**Status:** **Complete** — Platform analytics, affiliate management, payout queue, beta program, demo editor, and platform updates brought into the shared admin design system. No new routes, RPCs, schemas, or financial API contracts.

### Pages in scope

| Route | Focus |
|-------|--------|
| `/admin/analytics` | Tabbed workspace (overview, user growth, engagement, product usage, lifecycle); lazy RPC loads per tab |
| `/admin/affiliates` | Application queues, redemption stats, approve/reject, Stripe promo + Connect + Apple sync |
| `/admin/payout-requests` | Status queue, review vs Stripe transfer execution |
| `/admin/beta` | Beta metrics bundle + activity feed; links to submission queues |
| `/admin/demo` | Demo dataset editor shell, draft/publish UX, `adminDemo.css` tokens |
| `/admin/updates` | Draft/publish “What’s New” + optional push |

### New / updated shared components

| Path | Role |
|------|------|
| `lib/adminAnalyticsTabs.ts` | Tab ids + lazy-fetch flags (`adminAnalyticsTabFetchFlags`) |
| `app/components/admin/AdminMetricCard.tsx` | Themed KPI tile (analytics, beta) |
| `app/components/admin/analytics/AdminAnalyticsCharts.tsx` | Line charts with `chartTheme` strokes |
| `app/components/admin/analytics/AdminAnalyticsTabBar.tsx` | Section tabs + 7D/30D/90D range toggle |
| `app/components/admin/beta/AdminBetaQueueLinks.tsx` | Links to bug reports / feature requests / feedback |
| `app/components/admin/queue/adminQueue.css` | Metric cards, chart cards, callouts, analytics section typography |
| `app/admin/demo/adminDemo.css` | Demo editor surfaces/inputs (imported via `AdminClientShell`) |

### Page-by-page improvements

- **Analytics:** Replaced single scroll with five internal sections; `fetchAdminAnalyticsBundle` / product / historical / lifecycle bundles load only when their tab is active (filters still persisted). Metric/chart cards use `--tt-*` tokens; definitions (legacy DAU vs product DAU vs historical engagement) remain in UI copy.
- **Affiliates:** `AdminQueueLayout` list + detail; status chips; search; themed approve/reject with existing API/RPC + busy guards.
- **Payout requests:** Queue layout; status counts on filters; admin notes; **Execute Stripe transfer** isolated as danger action; `/api/admin/affiliate-payout-requests/execute` unchanged.
- **Beta:** `AdminMetricCard` grid from `admin_beta_dashboard_bundle`; paginated `admin_beta_activity` table; queue deep links.
- **Demo:** Admin shell header, draft/published badge, primary publish + queue buttons; editor logic/`demoAdminApi` unchanged.
- **Updates:** Themed composer; drafts vs published lists; separate save / publish / push flows; non-admin still sees inline message (no redirect).

### Functionality & security preserved

- All admin API routes (`/api/admin/*`) and client RPC usage unchanged.
- Affiliate approval, Stripe promo provisioning, Connect provisioning, Apple redemption sync, payout execute, demo publish, platform update publish/delete — same endpoints, confirmations, and server checks.
- No financial transactions, publishes, or notification broadcasts executed during validation.

### Validation

| Command | Result |
|---------|--------|
| `npm run test:admin-shell` | **17/17 pass** (adds `lib/adminAnalyticsTabs.test.ts`) |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| Live Stripe/publish/push mutations | **Not run** |
| Browser automation | **Not run** |

### Known limitations

- Analytics historical/lifecycle filters still apply when their tab is first opened; switching tabs does not unload in-memory bundles (only skips initial fetch).
- Demo/editor and large analytics sections retain some legacy inline markup outside the touched header/toolbars; behavior unchanged.
- Affiliate/payout tables may still scroll horizontally on small viewports when many columns are visible.

### Future business analytics (not implemented — separate phase)

Requires verified billing/warehouse data and new backend work. Candidates documented for a later **business analytics** phase:

- Monthly recurring revenue (MRR) and revenue growth trends
- Active paid subscriptions, trial conversions, churn/cancellations
- Web vs iOS revenue split
- Affiliate-attributed revenue
- Subscription funnel tied to Stripe/Apple billing records (not inferred from product events alone)

---

## 20. Phase 6 — final validation & release readiness (2025-12-27)

**Status:** **Complete (code-level)** — full administrative route audit, navigation consistency review, targeted visual cleanup, security/functionality matrices, automated regression, and compatibility review. **No browser automation, live mutations, or deploy.**

### Release readiness

| Status | **READY FOR MANUAL QA** |
|--------|-------------------------|
| Rationale | All scoped routes modernized; automated admin regression **19/19** + migration contract **1/1**; `tsc` and production **build** pass. Visual/interactive behavior, themes, and sensitive workflows require human QA in a browser. |
| Not claimed | Manual rendered verification, Stripe/payout execution, demo publish, or push notification broadcast. |

---

### 20.1 Six-phase summary

| Phase | Focus | Outcome |
|-------|--------|---------|
| **1** | Dedicated admin shell | `AdminClientShell`, six-category nav, queue counts provider, trading chrome opt-out (`isAdminAppPath`), `adminCanvas.css` |
| **2** | Operational dashboard | `/admin` KPIs, needs-attention queue, chart, audit preview |
| **3** | Support & beta queues | Shared `AdminQueueLayout` / primitives; six queue pages |
| **4** | Users, moderation, audit | User directory + delete safeguards; content reports; full audit log |
| **5** | Analytics & business | Tabbed analytics; affiliates, payouts, beta, demo shell, updates |
| **6** | Consolidation | Route/security/functionality audit; nav-count refresh gaps fixed; analytics table/callout cleanup; route coverage test |

---

### 20.2 Administrative route coverage (static audit)

Every destination below was compared to §1 inventory and pre-modernization behavior via source inspection. **URLs unchanged.**

| Route | Nav category | Modernization | Functionality (code) | Notes |
|-------|--------------|---------------|----------------------|-------|
| `/admin` | Overview | Dashboard shell | KPIs, attention rows, chart, audit preview | Uses `useAdminPageAccess` (redirect non-admin) |
| `/admin/analytics` | Overview | Tabbed + themed cards/charts | Legacy, product, historical, lifecycle RPCs preserved | Top-features table uses `AdminDataTable`; legacy DAU uses `tt-admin-callout` |
| `/admin/activity` | Overview | Queue-style list | `admin_recent_audit`, 80-row cap | |
| `/admin/users` | Users & Community | Queue + detail panel | List, ban/unban, hide, delete preview/API, bulk delete confirm | `usePromptConfirm` + `ConfirmModal` |
| `/admin/content-reports` | Users & Community | Queue layout | Status workflow, ban-from-report | Refreshes nav counts on resolve |
| `/admin/reviews` | Users & Community | Queue layout | Approve/reject/feature | Legacy `/admin/beta-testimonials` → redirect |
| `/admin/support` | Support | Queue layout | Viewed + status tabs | Nav count refresh on viewed/status |
| `/admin/csv-support` | Support | Queue layout | Sample download | |
| `/admin/bug-reports` | Support | Queue layout | Beta bug queue | |
| `/admin/feature-requests` | Support | Queue layout | Beta feature queue | |
| `/admin/feedback` | Support | Queue layout | Product feedback | |
| `/admin/beta` | Beta | Metrics + activity table | `admin_beta_*` RPCs, queue deep links | No sidebar badge |
| `/admin/affiliates` | Business | Queue layout | Approve/reject API+RPC, Connect, Apple sync | **Phase 6:** nav count refresh after approve/reject |
| `/admin/payout-requests` | Business | Queue + danger execute | Approve/reject (PostgREST), Stripe via `/api/.../execute` | `actionBusy` guards; **Phase 6:** nav count refresh |
| `/admin/updates` | Platform | Themed composer | Draft/publish/push APIs | Non-admin: inline message (**intentional**, audit §1.4) |
| `/admin/demo` | Platform | Header/toolbar themed | `demoAdminApi`, editor unchanged | Editor still uses some `text-gray-*` (visual debt) |
| `/admin/beta-testimonials` | — | Server redirect | → `/admin/reviews` | Covered by `lib/adminRouteCoverage.test.ts` |

**Navigation:** Six categories in `ADMIN_NAV_CATEGORIES`; 16 functional destinations; `findAdminNavItemForPath` handles `beta-testimonials` under Reviews. Breadcrumbs via `AdminTopBreadcrumb`. No redundant page-level “Back to Admin” links. Exit → `/dashboard`.

**Layout isolation (code):** `lib/adminPath.ts` + `lib/appNavbarShell.ts` / `lib/useDesktopAppShell.ts` / `lib/profileOnboardingGate.ts` exclude trading navbar, mobile tabs, and quick-trade from `/admin/**`.

---

### 20.3 Functionality preservation matrix

| Capability | Primary surface | Data / API (unchanged) | Phase 6 check |
|------------|-----------------|------------------------|---------------|
| User discovery & detail | `/admin/users` | `admin_list_users`, activity counts | Preserved |
| Ban / unban | User detail | `adminModeration`, profiles update | Confirm modals preserved |
| Community hide | User detail | Profiles / moderation helpers | Preserved |
| Delete preview | User detail | `GET .../delete-preview` | Preserved |
| Permanent delete | User detail | `POST .../delete`, `deleteUserAdmin` | Confirm + admin-id guards |
| Bulk delete (beta) | Users modal | Typed confirm + API safeguards | Preserved |
| Content report moderation | `/admin/content-reports` | PostgREST + moderation | Preserved |
| Support tickets | `/admin/support` | `support_tickets` | Preserved |
| CSV support | `/admin/csv-support` | Downloads + status | Preserved |
| Bug / feature / feedback queues | Respective routes | Submission tables | Preserved |
| Review approve / feature | `/admin/reviews` | `user_reviews` workflow | Preserved |
| Beta analytics | `/admin/beta` | `admin_beta_dashboard_bundle`, activity RPC | Preserved |
| Platform analytics | `/admin/analytics` | Four analytics RPC families | Lazy tab fetch preserved |
| Affiliate applications | `/admin/affiliates` | API approve + client reject RPC | Preserved |
| Stripe / Apple affiliate tooling | Affiliates detail | provision-connect, apple sync APIs | Preserved |
| Payout processing | `/admin/payout-requests` | PostgREST + execute API | Execute isolated; busy flags |
| Demo dataset | `/admin/demo` | `/api/admin/demo`, media routes | Preserved |
| Platform updates & push | `/admin/updates` | platform-updates APIs | Preserved |
| Audit log | `/admin/activity`, dashboard preview | `admin_recent_audit` | Preserved |

**Documented gaps (not regressions — out of scope):** Business revenue/MRR analytics (§19 future work); manual TraxPro grant script (ops, not UI).

---

### 20.4 Security verification matrix

Admin enforcement remains **defense in depth**: client gate for UX only; **RLS / RPC grants / `requireAdminApiUser`** are authoritative.

| Mutation / sensitive read | Frontend safeguard | API / server auth | DB / RPC | Audit logging |
|---------------------------|-------------------|-------------------|----------|---------------|
| Permanent user delete | Confirm modal; blocks self/admin targets | `requireAdminApiUser` | `deleteUserAdmin` pipeline | `admin_audit_log` insert in pipeline |
| Delete preview | Gated by `useAdminPageAccess` | `requireAdminApiUser` | Service-role read | — |
| Ban / unban / hide user | Confirm prompts | Client with session; RLS | `logAdminAction` via `adminModeration` | `admin_audit_log` |
| Content report actions | Queue detail + confirms where applicable | Session + admin RLS | Moderation helpers | `logAdminAction` |
| Affiliate approve | Busy state; form validation | API manual `admin_users` + Stripe guards | RPC / tables | `logAdminActionService` on approve API |
| Affiliate reject | Busy state | Client RPC + session | `admin_affiliate_reject` | `logAdminAction` in `affiliateAdmin` |
| Payout approve / reject (no transfer) | `actionBusy` | Session + admin RLS on table | `affiliate_payout_requests` | — |
| Stripe payout execute | Dedicated danger CTA; `actionBusy` | Admin API + duplicate-transfer guards | Stripe + row status | `logAdminActionService` |
| Demo publish / media | Publish buttons; API errors surfaced | `requireAdminApiUser` | `rpc_v1_admin_demo*` | Per existing API behavior |
| Platform update publish / delete | Separate actions in UI | `requireAdminApiUser` | platform_updates | Per API |
| Analytics / directory RPCs | No render until `allowed` | RPC grants to `admin_users` only | Postgres functions | — |
| Demo user | N/A | `isDemoUserId` in `adminUsers` | Cannot appear in `admin_users` | — |

**Direct URL access:** Non-admin users hitting most routes → `useAdminPageAccess` redirects to `/dashboard` (or `/login`). **Exceptions:** `/admin/demo`, `/admin/updates` show inline “Admin access required” without redirect (pre-existing contract).

**Phase 6 security regressions fixed:** None identified. **Unrelated / pre-existing (document only):** Client-only gates on `/admin/demo` and `/admin/updates` are weaker UX-wise than redirect; server APIs remain protected.

**Sensitive operations not executed during validation:** Deletes, bans, payouts, publishes, push broadcasts.

---

### 20.5 Queue counts & data loading

| Item | Verification |
|------|----------------|
| Shared source | `AdminNavCountsProvider` + `fetchAdminNavCounts`; sidebar badges + dashboard attention use same map |
| Refresh after status change | `useRefreshAdminNavCounts` on support, csv, bugs, features, feedback, reviews, content-reports; **added** affiliates + payout-requests in Phase 6 |
| Status definitions | Unchanged in `lib/adminNavCounts.ts` (covered by unit tests) |
| Loading vs unavailable vs zero | `adminNavBadgeDisplay` / `adminNavCountNumeric` tests |
| Polling | Provider refreshes on pathname change (silent) + optional manual refresh on queues; no new interval polling |
| Non-admin | Count fetch disabled until `getCurrentAdminCheckResult().isAdmin` |
| Analytics tab loads | Lazy per `adminAnalyticsTabFetchFlags`; no extra hub analytics on every nav click beyond provider |

---

### 20.6 Issues discovered and resolved (Phase 6)

| Issue | Resolution |
|-------|------------|
| Affiliate / payout sidebar badges could stay stale until navigation | Call `refreshNavCounts()` after successful approve/reject/execute |
| Product “top features” table used hardcoded gray/border shell | Switched to `AdminDataTable` + queue tokens |
| Legacy DAU callout on overview tab used `border-white/10` block | `tt-admin-callout` + analytics section typography |
| Dashboard duplicated admin access effect | `/admin` now uses `useAdminPageAccess` |
| No automated check that every nav `href` has a page | `lib/adminRouteCoverage.test.ts` (+ redirect assertion) |

---

### 20.7 Remaining known limitations

- **Demo editor** (`app/admin/demo/page.tsx`, `editor.tsx`, `media-field.tsx`): substantial `text-gray-*` and legacy panels; behavior and APIs unchanged.
- **Analytics** lifecycle/historical sections: some descriptive copy still uses gray Tailwind utilities; chart series colors remain fixed hex (legibility).
- **ESLint:** `eslint` on admin paths reports **13 errors / 14 warnings** (mostly `react-hooks/set-state-in-effect` and exhaustive-deps) — **pre-existing modernization patterns**; not build-blocking.
- **Affiliate/payout tables:** horizontal scroll on narrow viewports when many columns visible.
- **Access UX inconsistency:** demo + updates inline message vs redirect elsewhere (intentional per audit).

---

### 20.8 Automated validation results

| Command | Result |
|---------|--------|
| `npm run test:admin-shell` | **19/19 pass** (includes `adminRouteCoverage.test.ts`) |
| `npm run test:admin-phase2-units` | **1/1 pass** (admin RPC migration contract) |
| `npx tsx --test lib/profileOnboardingGate.test.ts` | **4/4 pass** (`/admin` allowed during onboarding) |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| `npx eslint` (admin paths) | **13 errors, 14 warnings** (see §20.7; no Phase 6 fixes applied) |
| Browser / Playwright | **Not run** (per phase restrictions) |

---

### 20.9 Manual verification checklist

**Code verified without browser:** route files, nav config, access hooks, API `requireAdminApiUser` usage, queue refresh wiring, automated tests above.

**Requires manual QA in browser:**

| Area | Check |
|------|--------|
| **Every admin route** | Load all 16 destinations + confirm `beta-testimonials` redirects |
| **Themes** | Light, dark, and at least one custom appearance on dashboard + one queue + analytics |
| **Desktop** | Sidebar collapse persistence; active item + category expansion; breadcrumbs |
| **Mobile** | Drawer nav; no trading tab bar or quick-trade on admin |
| **Exit** | “Back to TradeTraxs” returns to normal app chrome |
| **Non-admin** | Direct `/admin/users` → dashboard; demo/updates message behavior |
| **Queues** | Open item, change status, confirm sidebar badge updates without full reload |
| **Users** | Delete preview loads; confirm dialogs block accidental ban/delete |
| **Payouts** | Execute button disabled while busy; no double-submit |
| **Affiliates** | Approve/reject flows; Stripe fields still present |
| **Demo / updates** | Draft UI; do **not** publish in production without approval |

---

### 20.10 iOS & backend compatibility

| Layer | Assessment |
|-------|------------|
| **Native iOS** | No `native-ios/**` changes in admin modernization scope |
| **Supabase RPCs / schema** | No new migrations or RPC signature changes from web admin UI work |
| **Admin APIs** | Contracts unchanged (`app/api/admin/**`) |
| **Stripe / Apple** | Integration entry points unchanged; execute/approve paths not invoked in tests |
| **Shared session** | `getCurrentAdminCheckResult` / session bootstrap unchanged |

**Intentional non-admin file touches (shell integration only):** `lib/appNavbarShell.ts`, `lib/useDesktopAppShell.ts`, `lib/profileOnboardingGate.ts` (+ tests), `app/admin/layout.tsx` metadata — required to hide trading chrome on admin paths. No trader-facing feature redesign claimed.

---

### 20.11 Outstanding future improvements

- Business analytics phase (MRR, churn, billing-attributed revenue) — §19.
- Theming pass on demo editor internals to eliminate remaining gray utilities.
- Optional: align `/admin/demo` and `/admin/updates` non-admin UX with redirect pattern (product decision; API security already independent).
- Optional: ESLint `react-hooks` refactors in queue pages (low priority; behavior correct).
- Nav count refresh on affiliate Apple sync / Connect provisioning completion (badges already refresh on pathname).

---

### 20.12 Final recommendation

Ship to **manual QA** on staging with the checklist in §20.9. After QA sign-off on moderation, payouts, and publish flows, promote to **READY FOR RELEASE**. Do not mark **READY FOR RELEASE** until interactive QA completes — automated validation alone is insufficient for financial and deletion workflows.

---

## 21. Post–QA correction phase (2025-12-31)

**Status:** **Complete (code-level)** — targeted fixes after manual review surfaced hydration/runtime issues and visual hierarchy problems. No route, API, or auth changes.

### Confirmed issues & root causes

| Issue | Root cause | Correction |
|-------|------------|------------|
| Hydration mismatch `aria-expanded` on nav categories | `useState(readStored)` read `sessionStorage` during first client render while SSR used an empty set | `useSyncExternalStore` with `getAdminNavExpansionServerSnapshot(pathname)` (pathname-only) and client snapshot that merges storage **after** hydration; persistence via `lib/adminNavCategoryExpansion.ts` |
| React 19 “script tag while rendering” in `AppRootLayout` | Inline `<script dangerouslySetInnerHTML>` inside RSC `<head>` | `WebAppearanceBootScript` using `next/script` `strategy="beforeInteractive"` in `<body>` (`AppRootLayout`, `MinimalPublicRootLayout`) — same boot logic, Next-compatible injection |
| Sidebar icon/label spacing & duplicate exit | `justify-content: space-between` on nav rows; exit link in brand + desktop topbar + mobile bar | Nav row `__main` group + badge `margin-left: auto`; single primary exit in sidebar brand (mobile topbar keeps compact exit) |
| Narrow centered admin content | `.tt-admin-queue-page { max-width: 72rem; margin: 0 auto }` | Removed centered cap; full-width page shell; optional `.tt-admin-page--readable` for narrative pages |
| Flat visual hierarchy | Surfaces all used `--tt-surface` / `--tt-surface-nested` interchangeably | Admin-scoped tokens (`--tt-admin-surface-sidebar`, `--tt-admin-surface-raised`, `--tt-admin-surface-inset`, `--tt-admin-surface-table-head`) on sidebar, panels, tables, inputs |
| User Management bulk UI noise | Checkboxes + delete bar always visible | “Beta cleanup…” mode; contextual bulk bar only when mode active or selection non-empty |
| Mobile drawer close on navigation | `useEffect` + `setDrawerOpen(false)` on pathname (lint + extra render) | Drawer open state keyed to `pathname` (`useAdminDrawerState`) — closes on route change without effect |

### Regression tests added

- `lib/adminNavCategoryExpansion.test.ts` — server snapshot vs client snapshot parity without storage; active category for legacy testimonials path.

### Validation (correction phase)

| Command | Result |
|---------|--------|
| `npm run test:admin-shell` | **22/22 pass** |
| `npm run test:backend-v2` | **382/382 pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| `eslint` (admin paths) | **12 errors, 14 warnings** remain — mostly `react-hooks/set-state-in-effect` on queue pages that load data in `useEffect` via helpers calling `setListLoading` (pre-existing pattern; not layout/runtime regressions) |

### Manual QA still required

- Confirm hydration overlay gone on admin navigation (category expand/collapse, refresh, mobile drawer).
- Confirm appearance boot (no flash, custom theme) on admin and non-admin routes.
- Visual pass: sidebar alignment, full-width tables (users), contrast in light/dark/custom themes.
- Sensitive workflows unchanged (delete confirms, payout execute, etc.).

### Release readiness (post-correction)

**READY FOR MANUAL QA** — re-verify after this correction commit before release promotion.

### User management enrichment (2025-12-31)

- Directory table: display name, username, email, copyable UUID, plan classification, account status, join date, referral code; beta column removed from standard UI (data retained for beta cleanup).
- Detail panel: `loadTraxProEntitlementSnapshot` for billing source (Stripe/Apple/manual/creator/early access), referrals (`referral_code`, `referred_by`, `affiliates.code`), `last_product_active_at`.
- **Backend gaps (not implemented):** `admin_list_users` has no `creator_access`, `trial_end`, Apple flags, or `last_sign_in_at` — subscription sub-filters refine the **current page** only; server-side pagination by subscription class needs RPC extension.

### Snapshot infinite loop fix (2025-12-31)

| Issue | Root cause | Correction |
|-------|------------|------------|
| `getServerSnapshot should be cached` / max update depth | Each snapshot call allocated a new `Set` | Per-pathname server cache; client cache keyed by pathname + persisted expansion key; `write` skips notify when unchanged |

**Tests:** `lib/adminNavCategoryExpansion.test.ts` — referential stability, route change, persisted merge, toggle.