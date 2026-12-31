# TradeTraxs — current status (living document)

**Last updated:** 2026-12-31 (Stage B targeted fixes)  
**Maintainer:** Update this file after every meaningful development session.

---

## Baselines

| Layer | SHA / reference |
|-------|-----------------|
| **Production web** | `d40b07ee` (tag `prod-baseline-2026-12-24`) — unchanged |
| **GitHub `main`** | `d40b07ee` — unchanged, not pushed |
| **Active development** | Branch `work/web-modernization-reconciliation` (see `git log main..HEAD`) |

---

## Stage B (2026-12-31) — completed on development branch

| Commit | Work |
|--------|------|
| `88b5e52f` | Mobile web equity curve: fixed-height frame (adapted from Atlas `mobile-equity.patch`), single-point dots, `test:mobile-equity-curve` |
| `bb71bb1b` | `roomMessageSelect` Node test import paths (`@/lib` → relative); Backend V2 suite green |

Prior Stage A commits remain: `459c2b9c` admin, `3046736b` dashboard polish, docs/screenshots through `9d25f953`.

### Validation (development branch, post–Stage B)

| Check | Result |
|-------|--------|
| `npm run test:mobile-equity-curve` | **9/9 pass** |
| `npm run test:admin-shell` | **19/19 pass** |
| `npm run test:backend-v2` | **382/382 pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |

### Outstanding — manual verification required

- **Mobile equity on real devices/browsers** — source fix addresses `ChartWhenSized` zero-box gating; production bug not visually confirmed in this session.
- **Atlas `dashboard-mobile-layout.patch`** — deferred; not integrated.
- **Admin RTV + PR to `main`** — when push is approved.

### `.next` cleanup (recommendation only)

Workspace `.next` was **~19 GiB** after repeated production builds (likely large cache + multiple compile artifacts). **Safe cleanup when not actively building:** stop dev server, then `rm -rf .next` from repo root (regenerated on next `npm run build`). Do not delete while a build or `next dev` is running. Does not affect app source or git history.

---

## Next steps

1. Manual mobile dashboard RTV (390px / 768px / rotate) with signed-in account and equity enabled in gear settings.
2. Admin operational RTV on preserved modernization.
3. Optional: integrate Atlas layout patch in a follow-up after equity RTV passes.
4. PR `work/web-modernization-reconciliation` → `main` when approved (no push until then).

Refs: [`TRADETRAXS_PROJECT_RECONCILIATION.md`](./TRADETRAXS_PROJECT_RECONCILIATION.md), [`ATLAS_MOBILE_DASHBOARD_20261229.md`](./ATLAS_MOBILE_DASHBOARD_20261229.md).