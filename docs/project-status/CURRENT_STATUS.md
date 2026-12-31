# TradeTraxs — current status (living document)

**Last updated:** 2026-12-31 (preview deployment — product QA)  
**Maintainer:** Update this file after every meaningful development session.

---

## Baselines

| Layer | SHA / reference |
|-------|-----------------|
| **Production web** | `d40b07ee` (tag `prod-baseline-2026-12-24`) — unchanged on `main` |
| **GitHub `origin/main`** | `d40b07ee` (verified before push) |
| **Development branch** | `work/web-modernization-reconciliation` @ **`77c81064`** (pushed) |

---

## Vercel preview (manual product review)

| Field | Value |
|-------|--------|
| **Deployment** | [Vercel `dpl_GtR9ctQAqU9coNUPLRBw7dmddEwu`](https://vercel.com/ascendlyautomations-projects/tradetraxs/GtR9ctQAqU9coNUPLRBw7dmddEwu) |
| **Preview URL** | **https://tradetraxs-q8d0cbh2e-ascendlyautomations-projects.vercel.app** |
| **Branch alias** | https://tradetraxs-git-work-web-mod-c9ac93-ascendlyautomations-projects.vercel.app *(Vercel-truncated branch slug; always confirm commit in Vercel/GitHub)* |
| **GitHub commit** | `77c81064ff325e30b2a6244b023270b4827749e8` — Vercel status **success** (app bytecode unchanged since `3562cacd`; doc-only delta) |
| **Environment** | **Preview** (not production deploy) |
| **Draft PR** | Create/open: https://github.com/ascendlyautomations/trade-journal/compare/main...work/web-modernization-reconciliation?expand=1 *(draft — do not merge)* |

### Preview access & backend caution

- **Deployment protection** appears active (unauthenticated fetch returns **403** — use normal Vercel login / preview credentials).
- **Staging isolation scripts** (`apply-web-modernization-vercel-env.sh`) are scoped to branch name **`web-modernization`**, not `work/web-modernization-reconciliation`. Unless Preview-wide env vars already lock Supabase to staging (`NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF` → `vasclfbyzwlhngbiwiaq`), this preview may use **production Supabase and integrations**.
- **QA rule:** Avoid admin bulk actions, billing, grant/revoke, or destructive moderation until runtime is confirmed (Settings → network tab: Supabase host ref, or server-only staging guard behavior). Prefer read-only exploration first.

---

## Branch contents (Stages A–C + admin correction)

| Commit | Summary |
|--------|---------|
| `459c2b9c` … `fd3f559c` | Stage A–C: admin modernization, dashboard/mobile consolidation, docs |
| `aa49c119` | Admin nav `useSyncExternalStore` snapshot cache (hydration + infinite loop) |
| `7ce3718f` | `WebAppearanceBootScript` (`beforeInteractive`) — React 19 root layout |
| `3562cacd` | Admin shell/users/queue post-RTV + `test:admin-shell` includes nav expansion tests |
| *(pending)* | **User management:** subscription classification, detail enrichment, referrals; beta column removed from table (cleanup unchanged) |

**Not in this branch vs `main`:** no `supabase/migrations` changes; no native iOS changes.

### User management (local commit pending push)

- `lib/adminUserSubscriptionDisplay.ts` — plan labels without equating `is_pro` with paid billing.
- Detail: entitlement snapshot, `referred_by`, affiliate code, `last_product_active_at`.
- **Gap:** `admin_list_users` cannot server-filter trial/paid/manual; sub-filters refine current page only; auth `last_sign_in_at` only via delete-preview API.
- **Tests:** `test:admin-shell` **30/30**; `tsc` + `build` pass.

---

## Pre-deployment validation (@ `3562cacd` app tip)

| Check | Result |
|-------|--------|
| `npm run test:admin-shell` | **26/26 pass** |
| `npm run test:mobile-dashboard-viewport` | **9/9 pass** |
| `npm run test:mobile-equity-curve` | *(subset of viewport script — 9/9 when run standalone)* |
| `npm run test:backend-v2` | **382/382 pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** (local + Vercel preview build **Ready** ~4m) |
| `npm run lint` (whole repo) | **1488** problems (920 errors, 568 warnings) — mostly `third_party/`, staging scripts, and legacy samples; **not a branch gate** |

---

## Manual QA workflow (current sprint)

1. Open preview URL with deployment protection auth.
2. Confirm runtime backend (staging vs production) before writes.
3. **Desktop (≥1024px):** dashboard, trades, admin shell, appearance/theme.
4. **Mobile (≤1023px):** dashboard equity + single surface per [`MOBILE_WEB_ARCHITECTURE.md`](./MOBILE_WEB_ARCHITECTURE.md) checklist.
5. Log issues as branch fixes or follow-ups — **no broad modernization** until review completes.

---

## Outstanding issues / follow-ups

- Confirm whether preview should be rewired to **staging** (would require PO-approved Vercel branch env — not changed this session).
- Mobile parity backlog (768px stragglers, trades search scope) — see `MOBILE_WEB_ARCHITECTURE.md`.
- Production merge + deploy **blocked** until PO signs off after preview QA.

Refs: [`TRADETRAXS_PROJECT_RECONCILIATION.md`](./TRADETRAXS_PROJECT_RECONCILIATION.md), [`MOBILE_WEB_ARCHITECTURE.md`](./MOBILE_WEB_ARCHITECTURE.md), [`../web-modernization/91-environment-and-integration-verification-matrix.md`](../web-modernization/91-environment-and-integration-verification-matrix.md).