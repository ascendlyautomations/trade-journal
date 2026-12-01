# IMP-07A — Prop Firm Analytics Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual review)  
**Date:** 2025-12-01  
**Scope:** `/analytics/propfirm` desktop + mobile presenters; no native iOS, Supabase, flags, shell, or Psychology file changes.

---

## 1. Native functionality inventory (iOS V1.1 shipping)

| Area | Native | Notes |
|------|--------|-------|
| Account picker | `PropFirmDetailView` toolbar `OwnerAccountFilterDropdown` | Single-account focus; no “all accounts” hub |
| Summary | Balance, phase, status badge, glance banners | |
| Metric chips | Cycle P&L, drawdown floor, distance to floor | Web desktop metrics row approximates |
| Progress / drawdown panels | Profit target, winning days, trailing DD | `PropFirmDesktopView` + mobile surface |
| Trading rules | Consistency, daily loss, max DD usage rows | Account rules + requirements sections |
| Payout eligibility | Funded payout requirement rows | Payout status section |
| Record payout / pass eval | Achievements + continuance flows | Existing web modals preserved |
| Equity / daily P&L | Trade-driven balance curve + daily aggregation | `propfirmMetrics.ts` |
| Expense / business P&L | **Expense Tracker** (`PropFirmExpensesView`) | Separate route — not embedded in native prop detail |

---

## 2. Existing web gaps (pre-IMP-07A)

- Duplicate **legacy desktop** layout (`tt-propfirm-legacy`) parallel to `PropFirmDesktopView` (768–1199px and redundant sections).
- **Light mode** breakage from `text-white`, `bg-white/5`, `propFirmDesktop.css` glass.
- **All Accounts** view: no desktop management center; only daily P&L list.
- Equity chart used **ResizeObserver self-measure** pattern (sizing risk).
- No explicit links to **Payouts** / **Expense Tracker** from prop analytics.

---

## 3. Parity achieved (Pass 1)

| Native account detail | Web after IMP-07A |
|----------------------|-------------------|
| Summary + status | Hero + primary objective cards |
| Metric chips | KPI metric grid |
| Rules / progress / drawdown | Requirements, account rules, warnings |
| Payout section (funded) | Payout status + history inline |
| Pass eval / record payout | Toolbar actions + existing modals |
| Daily performance | Right column / mobile section |

**Explicit web desktop enhancement (documented):** **Portfolio overview** when “All Accounts” is selected — lifecycle counts + expense-tracker-aligned KPIs + account table + workflow links. Native has no equivalent on `propFirm` route.

**Deferred (native elsewhere or P2):** Expandable rule education sheets; full firm profitability charts; tax reserve / export (Expense Tracker).

---

## 4. Desktop layout

- **768px+:** `PropFirmDesktopView` (single account) or `PropFirmPortfolioView` (all accounts).
- **&lt;768px:** `MobileWebPropFirmSurface` (unchanged hierarchy).
- Toolbar: account `CustomSelect` + payout / pass eval / record payout actions.
- Charts: `PropFirmEquityCurveCard` bounded height via `ChartWhenSized`.

---

## 5. Mobile presentation

- Existing `MobileWebPropFirmSurface` retained; equity now uses shared `PropFirmEquityCurveCard`.
- Pass 2: full V2 token pass on mobile card constants (P2-PROP-001).

---

## 6. Financial calculation definitions (portfolio strip)

| Metric | Definition | Source |
|--------|------------|--------|
| Recorded payouts | Sum of `filterPropFirmTrackerPayouts` withdrawal amounts (cents) | `useWithdrawalsHistory` + assignments |
| Total expenses | Expanded prop-firm tracker expenses via `summarizePropFirmExpenses` | `loadPropFirmExpenses` |
| Net | `payoutCents - totalSpentCents` | `lib/propFirmExpenses.ts` |
| ROI | `net / spent * 100` when `spent > 0`, else display `—` | `lib/propFirmPortfolioAnalytics.ts` |

**Not used for portfolio KPIs:** Trading cycle P&L, account balance, or unrealized eval progress.

---

## 7. Account lifecycle presentation

- Portfolio table: phase **Eval / Funded** via `isEvalPropfirmAccount` / `isFundedPropfirmAccount`.
- Single-account: existing eval `PASSED`/`FAILED`/`ACTIVE` and funded payout-ready/failed badges.

---

## 8. Firm and account comparisons

- Portfolio: top spending-by-firm rows from expense analytics (read-only).
- Full firm performance lists remain on `/prop-firm-expenses`.

---

## 9. Payout and expense integration

- Links: `/withdrawals`, `/prop-firm-expenses`, settings trading accounts.
- Payout history modal, record payout, pass eval, graduate funded — unchanged contracts.
- No changes to `/withdrawals` or `/prop-firm-expenses` page layouts.

---

## 10. Backend V2 limitations

| Item | Status |
|------|--------|
| `propFirm` flag | **Default OFF** in code; **may be ON** via `NEXT_PUBLIC_BACKEND_V2_PROP_FIRM=1` / localStorage (see IMP-07A.1) |
| `propFirmBootstrapRepository.ts` | Unchanged; page still uses legacy path when flag off / RPC fallback |
| Bootstrap payload | Accounts, trades, payout_cycles, achievements only — **no expense rows** |

---

## 11. State ownership and invalidation

- Account/trade/payout cycles: existing page state + `invalidatePropFirmBootstrap` on graduate funded.
- Portfolio expenses: loaded on mount; **does not yet** subscribe to expense mutations (P3-PROP-003).

---

## 12. Shared components reused

- `ChartWhenSized`, chart theme helpers, `CustomSelect` + account dropdown classes.
- `PropFirmDesktopView`, `MobileWebPropFirmSurface`, existing modals.
- `summarizePropFirmExpenses`, `filterPropFirmTrackerPayouts`, `propfirmMetrics` (unchanged definitions).

---

## 13. Appearance corrections

- `[data-tt-propfirm-v2]` + `propfirmV2Canvas.css` semantic surfaces (dark / light / OG).
- Removed page-level `tt-phase3-dark` / `text-white` shell.
- Scoped neutralization of legacy glass utilities under V2 attribute.
- `propFirmDesktop.css` light-mode winning-day dots retained; desktop breakpoint **768px**.

---

## 14. Tests and production build

| Check | Result |
|-------|--------|
| `lib/propfirmMetrics.test.ts` | **Pass** (52) |
| `lib/propFirmPortfolioAnalytics.test.ts` | **Pass** (4) |
| `npm run build` | **Fail** — pre-existing TypeScript error in `PsychologyCoachChat.tsx` (parallel IMP-05B); prop firm sources typecheck clean after portfolio `AccountRow` fix |

---

## 15. Authenticated runtime verification

**Not performed** in this session (no browser credentials in agent environment).

---

## 16. Numerical parity verification

**Not performed** — portfolio KPIs use same helpers as expense tracker but **year scope differs** (all expanded expenses vs native tax-year picker). Documented for P3-PROP-002.

---

## 17. Remaining limitations

- Mobile V2 token debt (P2-PROP-001).
- Native expandable rule copy not on web (P2-PROP-002).
- Portfolio strip refresh after expense CRUD without navigation (P3-PROP-003).
- `propFirm` RPC bootstrap still disabled by default.

---

## 18. Lessons learned

- Native **prop firm route ≠ business P&L**; desktop “management center” must link out, not fork Expense Tracker.
- Removing **duplicate legacy desktop JSX** (~600 lines) prevented drift between 768–1199 and 1200+ layouts.
- **ChartWhenSized** + fixed plot height avoids IMP-02J sizing loops on equity curve.

---

## 19. Protected-path confirmation

- No edits under `native-ios/`, `supabase/`, feature flags, global palettes, sidebar/header, Psychology implementation files, or `/withdrawals` / `/prop-firm-expenses` routes.
- **No commit, push, or deploy** per IMP instructions.