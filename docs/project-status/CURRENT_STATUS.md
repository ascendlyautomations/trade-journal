# TradeTraxs — current status (living document)

**Last updated:** 2026-12-31 (Admin post-QA correction + Stage C)  
**Maintainer:** Update this file after every meaningful development session.

---

## Baselines

| Layer | SHA / reference |
|-------|-----------------|
| **Production web** | `d40b07ee` (tag `prod-baseline-2026-12-24`) — unchanged |
| **GitHub `main`** | `d40b07ee` — unchanged, not pushed |
| **Active development** | Branch `work/web-modernization-reconciliation` (see `git log main..HEAD`) |

---

## Admin correction phase (2026-12-31) — ready for separate commit

**Trigger:** Manual admin RTV — nav category hydration mismatch, React 19 root layout script error, sidebar/content visual issues.

| Fix | Detail |
|-----|--------|
| Nav expansion | `useSyncExternalStore` + **cached** snapshots in `lib/adminNavCategoryExpansion.ts` (fixes hydration + infinite loop) |
| Appearance boot | `app/components/WebAppearanceBootScript.tsx` (`next/script` `beforeInteractive`) |
| Shell/UI | Sidebar layout, surface tokens, full-width admin main, users table + beta cleanup mode |

**Docs:** `docs/web-modernization/ADMIN_SYSTEM_MODERNIZATION_AUDIT.md` §21.

| Check | Result |
|-------|--------|
| `npm run test:admin-shell` | **26/26 pass** (snapshot referential stability) |
| `npm run test:backend-v2` | **382/382 pass** |
| `npx tsc` / `npm run build` | **Pass** |

**Manual RTV:** Hydration overlay cleared, theme flash, sidebar/drawer, users width/bulk UI, light/dark/custom.

---

## Stage C (2026-12-31) — completed on development branch

**Scope:** Mobile dashboard viewport ownership, Atlas layout ideas (selective), architecture audit doc, regression suite.

| Commit | Work |
|--------|------|
| `f71e70a1` | Dashboard viewport ownership: `useMobileWebShellViewport`, single `DashboardCharts` + `mobileOnly`, unified scorecard/rules, psychology portal at 1024px shell, `test:mobile-dashboard-viewport` |
| `3d38cd57` | [`MOBILE_WEB_ARCHITECTURE.md`](./MOBILE_WEB_ARCHITECTURE.md), Atlas doc + this file |

**Atlas layout patch:** Retained adapted pieces (see architecture doc); rejected blind `git apply` and any equity regression vs Stage B.

### Validation (development branch, post–Stage C)

| Check | Result |
|-------|--------|
| `npm run test:mobile-dashboard-viewport` | **9/9 pass** (viewport + equity contracts) |
| `npm run test:mobile-equity-curve` | **9/9 pass** |
| `npm run test:admin-shell` | **22/22 pass** (includes nav expansion tests) |
| `npm run test:backend-v2` | **382/382 pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |

### Outstanding — manual verification required

- Mobile dashboard RTV per checklist in [`MOBILE_WEB_ARCHITECTURE.md`](./MOBILE_WEB_ARCHITECTURE.md).
- Page-level mobile parity (trades search scope, 768px stragglers outside dashboard) — prioritized in architecture doc.
- Admin correction RTV (see admin correction section) + PR to `main` when push is approved.

### `.next` cleanup (recommendation only)

Workspace `.next` regrows on `npm run build`. **Safe cleanup when not building:** stop dev server, `rm -rf .next` from repo root.

---

## Prior stages (still on branch)

| Stage | Highlights |
|-------|------------|
| **A** | Admin modernization, dashboard polish, reconciliation docs, `prod-baseline-2026-12-24` |
| **B** | `88b5e52f` mobile equity curve; `83ce4683` `roomMessageSelect` import paths |

---

## Next steps (release readiness)

1. Manual mobile + desktop dashboard RTV (390 / 1023 / 1024px).
2. Commit admin correction phase separately from Stage C mobile commits.
3. P1: Align remaining 768px breakpoints with `MOBILE_WEB_SHELL_MEDIA` on high-traffic routes.
4. PR `work/web-modernization-reconciliation` → `main` when approved (no push until then).

Refs: [`TRADETRAXS_PROJECT_RECONCILIATION.md`](./TRADETRAXS_PROJECT_RECONCILIATION.md), [`MOBILE_WEB_ARCHITECTURE.md`](./MOBILE_WEB_ARCHITECTURE.md), [`ATLAS_MOBILE_DASHBOARD_20261229.md`](./ATLAS_MOBILE_DASHBOARD_20261229.md), [`../web-modernization/ADMIN_SYSTEM_MODERNIZATION_AUDIT.md`](../web-modernization/ADMIN_SYSTEM_MODERNIZATION_AUDIT.md).