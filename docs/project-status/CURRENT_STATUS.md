# TradeTraxs — current status (living document)

**Last updated:** 2026-12-31 (production deployment — web modernization reconciliation)  
**Maintainer:** Update this file after every meaningful development session.

---

## Production (live)

| Field | Value |
|-------|--------|
| **Site** | https://www.tradetraxs.com (apex redirects to www) |
| **Git commit** | **`64ef3c5e`** — `feat(admin): enrich user directory subscription and referral display` |
| **`origin/main`** | `64ef3c5e9bea74cf151d7a9adc0c65f26a0a5271` (fast-forward from `d40b07ee`, 2026-12-31) |
| **Vercel** | [Deployment `4qJV8sRS4KNeBoyLMdidevhPaDuJ`](https://vercel.com/ascendlyautomations-projects/tradetraxs/4qJV8sRS4KNeBoyLMdidevhPaDuJ) — GitHub status **success** |
| **GitHub deployment** | `8991690384` (environment **Production**, SHA `64ef3c5e`) |
| **Scope** | Web admin modernization (Phases 1–6), mobile dashboard viewport consolidation (Stage C), appearance boot script, user management enrichment |

### Rollback baseline (unchanged)

| Reference | SHA | Notes |
|-----------|-----|--------|
| **Previous production** | **`d40b07ee`** | `Production web: unified feedback, social trade parity, and live room polish.` |
| **Tag `prod-baseline-2026-12-24`** | `842d77d0` | Tag not moved; **`d40b07ee`** is the immediate pre-release `main` tip for git revert / compare |
| **Prior GitHub Production deploy** | `8827721206` @ `d40b07ee` (2026-12-24) | |

No database migrations, native iOS changes, or `.env` / credential files were included in this release.

---

## Pre-deploy validation (@ `64ef3c5e`)

| Check | Result |
|-------|--------|
| Working tree | **Clean** |
| `npm run test:admin-shell` | **30/30 pass** |
| `npm run test:mobile-dashboard-viewport` | **9/9 pass** |
| `npm run test:backend-v2` | **382/382 pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| Admin ESLint subset | **12** `react-hooks/set-state-in-effect` on queue data-fetch patterns — **not release-blocking** (no security/runtime regression identified) |

---

## Release contents (high level)

- **`/admin/**`** — dedicated shell, six-category nav, queue UI, analytics, business pages, audit log, user management with subscription/referral detail enrichment.
- **Dashboard** — mobile viewport ownership, unified chart surfaces (see `MOBILE_WEB_ARCHITECTURE.md`).
- **Root layout** — `WebAppearanceBootScript` (`beforeInteractive`) for theme flash prevention (React 19–compatible).
- **Docs** — `ADMIN_SYSTEM_MODERNIZATION_AUDIT.md`, reconciliation + mobile architecture notes.

Development branch `work/web-modernization-reconciliation` is aligned with `main` at `64ef3c5e`.

---

## Manual verification recommended post-deploy

- Admin: navigation hydration, sidebar/drawer, `/admin/users` subscription labels and detail entitlement load (read-only).
- Mobile dashboard: 390px / 1023px / 1024px equity and single-surface ownership.
- Themes: light / dark / custom appearance on dashboard and admin.
- **Avoid** destructive admin actions, payout execution, and bulk deletes until spot-check complete.
- **Known gap:** `admin_list_users` subscription sub-filters refine the current page only; `last_sign_in_at` only via delete-preview API.

---

## Outstanding follow-ups (non-blocking)

- Mobile parity backlog (768px stragglers outside dashboard) — `MOBILE_WEB_ARCHITECTURE.md`.
- Optional RPC extension for server-side subscription class filtering on user directory.
- Whole-repo `npm run lint` debt remains pre-existing; not used as deploy gate.

Refs: [`TRADETRAXS_PROJECT_RECONCILIATION.md`](./TRADETRAXS_PROJECT_RECONCILIATION.md), [`MOBILE_WEB_ARCHITECTURE.md`](./MOBILE_WEB_ARCHITECTURE.md), [`../web-modernization/ADMIN_SYSTEM_MODERNIZATION_AUDIT.md`](../web-modernization/ADMIN_SYSTEM_MODERNIZATION_AUDIT.md).