# TradeTraxs — current status (living document)

**Last updated:** 2026-12-31 (Stage A reconciliation complete)  
**Maintainer:** Update this file after every meaningful development session.

---

## Baselines (source of truth)

| Layer | SHA / reference | As of |
|-------|-----------------|-------|
| **Production web** | `d40b07ee` — *Production web: unified feedback, social trade parity, and live room polish.* | Deploy 2026-12-24; **unchanged** |
| **Git tag `prod-baseline-2026-12-24`** | `d40b07ee` | Created 2026-12-31 (Stage A) |
| **GitHub `main`** | `d40b07ee` | In sync with local `main` (not pushed in Stage A) |
| **Local `main` HEAD** | `d40b07ee` — **clean working tree** | Verified 2026-12-31 |
| **Active development branch** | `work/web-modernization-reconciliation` @ **`efc00d6e`** | 4 commits above `main` |

---

## Stage A commits (local only — not pushed)

| Commit | Summary |
|--------|---------|
| `459c2b9c` | Admin system modernization (shell, nav, queues, pages, `lib/admin*`) |
| `3046736b` | Dashboard / appearance / settings chrome polish |
| `1befdf09` | Project reconciliation docs + Atlas investigation doc |
| `efc00d6e` | Validation screenshots, benchmark JSON fixture, `package.json` test scripts |

**Preserved on branch:** All prior uncommitted work from the 2026-12-30 audit is committed; `main` was not modified.

---

## What is deployed vs not

| Work | Production | GitHub `main` | `work/web-modernization-reconciliation` |
|------|------------|---------------|----------------------------------------|
| `d40b07ee` stack | Yes | Yes | Base |
| Admin modernization | No | No | **`459c2b9c`** |
| Dashboard/appearance polish | No | No | **`3046736b`** |
| Reconciliation / Atlas docs | No | No | **`1befdf09`** |
| Validation screenshots + fixtures | No | No | **`efc00d6e`** |
| Atlas patches (zip) | No | No | **Not applied** — see below |

---

## Atlas investigation (Dec 29 zip)

**Location:** `~/Downloads/TradeTraxs-Mobile-Dashboard-Fix-20261229.zip`  
**Detail:** [`ATLAS_MOBILE_DASHBOARD_20261229.md`](./ATLAS_MOBILE_DASHBOARD_20261229.md)

| Patch | `git apply --check` on preserved branch | Recommendation |
|-------|----------------------------------------|----------------|
| `mobile-equity.patch` | Pass | **Adapt in Stage B** — fixes `ChartWhenSized` blank mobile frame; credible root cause |
| `dashboard-mobile-layout.patch` | Pass | **Adapt carefully** — conflicts likely with `3046736b` dashboard `page.tsx` changes |

**Not integrated** in Stage A.

---

## Unique branch review (no merge/cherry-pick in Stage A)

| Branch | Unique commits | Assessment |
|--------|----------------|------------|
| `hotfix/browser-broadcast-source-switch` | `70adea02` | **Likely superseded** — `main` already has `6cf23ee7` (*preserve active screen share during source selection*). Hotfix tip not contained in `main`; diff shows divergent store imports. **Defer** unless broadcast swap bug reproduces on production. |
| `preserve/rc-001-phase3` | 3 | Superseded by `main` |
| `preserve/rc-001-web-primary` | 1 | Superseded |
| `release/finalization-rc1` | 1 doc | Superseded |

---

## Test and build results (`work/web-modernization-reconciliation` @ `efc00d6e`)

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | **Pass** |
| `npm run test:admin-shell` | **19/19 pass** |
| `npm run build` | **Pass** |
| `npm run test:backend-v2` | **375/376 pass** — see outstanding |

### Outstanding: `roomMessageSelect.test.ts` (not fixed in Stage A)

- **Symptom:** `ERR_MODULE_NOT_FOUND` when run via `npm run test:backend-v2` (pre-existing on `main` baseline).
- **Action:** Track in Stage B; do not block admin preservation.

---

## Workflow (going forward)

1. **Production** = tagged `prod-baseline-2026-12-24` until next deploy; then tag new prod SHA.
2. **`main`** = GitHub/production integration target only; merge via PR after RTV.
3. **Day-to-day dev** = `work/web-modernization-reconciliation` (or new `work/*` from updated `main`).
4. **External AI deliverables** = patches in repo or `docs/external-patches/` + apply-check; never overwrite uncommitted work.
5. **Update this file** when committing, merging, or deploying.

---

## Next highest-priority task (Stage B)

1. **Manual RTV:** Mobile dashboard equity on production `d40b07ee` (confirm blank chart).
2. **Integrate Atlas `mobile-equity.patch`** on development branch if RTV confirms; then viewport layout patch in smaller steps.
3. **RTV admin** on `work/web-modernization-reconciliation`; then open PR to `main` (when push approved).
4. Fix `roomMessageSelect.test.ts` module resolution.

Full audit: [`TRADETRAXS_PROJECT_RECONCILIATION.md`](./TRADETRAXS_PROJECT_RECONCILIATION.md).