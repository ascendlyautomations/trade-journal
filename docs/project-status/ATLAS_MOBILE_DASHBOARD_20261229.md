# Atlas mobile dashboard fix — investigation (Stage A)

**Archive:** `/Users/TradeTraxs/Downloads/TradeTraxs-Mobile-Dashboard-Fix-20261229.zip`  
**Extracted for review:** `/tmp/tradetraxs-atlas-20261229` (not committed)  
**Stated baseline:** `d40b07ee` (matches production / `main`)  
**Integration status:** **`mobile-equity.patch` adapted** in `88b5e52f` (fixed-height frame + regression tests). **`dashboard-mobile-layout.patch` selectively adapted** in Stage C (viewport-owned dashboard surface + contract tests)—not blind-applied.

## Contents

| File | Purpose |
|------|---------|
| `README.md` | Apply/rollback instructions, validation claims |
| `mobile-equity.patch` | Mobile equity chart frame + single-point dots |
| `dashboard-mobile-layout.patch` | Viewport-owned single dashboard surface (1023/1024) |
| `independent-validation.txt` | Atlas offline test log (17 tests) |

SHA-256 per Atlas README: equity `ac4ea382…`, layout `cc8e1b23…`.

## Apply-check against `work/web-modernization-reconciliation` (2026-12-31)

```text
git apply --check mobile-equity.patch          → OK
git apply --check dashboard-mobile-layout.patch → OK
```

Patches apply cleanly to current preserved branch **without** integrating Atlas changes.

## Equity curve fix — underlying issue (static analysis)

**Claim:** Dec 23 appearance work reintroduced `ChartWhenSized` on mobile equity; zero measured box → blank chart; fix uses fixed `MOBILE_WEB_CHART.equityHeight` frame (Dec 18 behavior).

**Current `main` / preserved branch:** `DashboardEquityCurve` mobile variant still uses `ChartWhenSized` with `MOBILE_WEB_CHART.equityHeight` (matches audit finding).

**Recommendation:** **Retain/adapt** `mobile-equity.patch` in Stage B after signed-in RTV confirms blank chart on production. Low risk, targeted; adds `lib/mobileWebDashboardEquityCurve.test.ts` source-contract tests.

## Layout patch — overlap with local work

**Adds:** `useMobileWebShellViewport()` on dashboard, consolidates scorecard/rules/psychology portal ownership, avoids duplicate hidden desktop mounts — **ported in Stage C** (see `MOBILE_WEB_ARCHITECTURE.md`).

**Overlap with local branch:** Dashboard `page.tsx` already removes `TradingPreferenceDiscovery` locally; layout patch refactors larger viewport split — **expect merge conflict** on `page.tsx` if applied naïvely.

**Recommendation:** **Adapt** layout ideas in Stage B/C; do not blind-apply over preserved dashboard commits. Re-run `git apply --check` after rebasing integration branch onto post-merge `main`.

## Reject / defer

- Blind overwrite of entire `dashboard/page.tsx` — conflicts with preserved modernization.
- Atlas claim of “no TypeScript/build” — must run `tsc` + `npm run build` in our workspace before production.

## Next integration decision (awaiting PO)

1. Apply `mobile-equity.patch` alone on integration branch → manual mobile RTV.
2. Port layout patch in smaller PRs aligned with `work/web-modernization-reconciliation` dashboard commits.
3. Archive zip under `docs/external-patches/` (optional copy; not done in Stage A).