# IMP-18B — Expense Tracker Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual + functional review)  
**Date:** 2025-12-02  
**Route:** `/prop-firm-expenses` (unchanged)  
**Authority:** [75-imp-18b-expense-tracker-proposed-scope](./75-imp-18b-expense-tracker-proposed-scope.md), native `PropFirmExpensesHomeRouteView` / `PropFirmExpensesView`, existing `propFirmExpenses` + `trackerIncome` contracts

---

## 1. Pre-implementation inventory

| Surface | Before | After |
|---------|--------|-------|
| Page | Monolithic `app/prop-firm-expenses/page.tsx` (~850 lines), legacy gradient + `utilityDesktopTheme` | Thin page + `PropFirmExpensesPageContent` |
| Canvas | None (`tt-phase4-dark` gradient) | `[data-tt-expense-tracker-v2]` + `expenseTrackerV2Canvas.css` |
| Modals | `PropFirmExpenseEditorModal`, `TrackerIncomeEditorModal`, `PropFirmExpenseTaxExportModal` | **Unchanged** mutation contracts |
| Data | `prop_firm_expenses`, `tracker_income`, `prop_firm_expense_settings`, payout assignments, `useWithdrawalsHistory` | **Preserved** |
| Entitlement | Full UI for free users; server `traxpro_assert_feature_access(..., 'prop_firm')` on writes | Client **TraxsPro gate** + read-only sample preview |

---

## 2. Native / web parity matrix

| Capability | Native iOS | Web Pass 1 | Classification |
|------------|------------|------------|----------------|
| TraxsPro gate | `PropFirmExpensesHomeRouteView` | Gate card + optional sample preview | Functional parity |
| Sample preview | `DemoExpenseTrackerDataset` + `PropFirmExpensesPreviewContainerView` | `buildDemoExpenseTrackerBundle` + read-only banner | Functional parity (in-page preview vs native full-screen) |
| Tax year scope | Yes | Yes | Functional parity |
| Income + expenses + net | Yes | Yes | Functional parity |
| Withdrawal bridge income | Yes | Yes | Functional parity |
| Filters (kind, project, firm, category, dates) | Yes | Yes | Functional parity |
| Breakdowns (kind / category / project) | Yes | Yes | Functional parity |
| Prop firm year overview | Yes | Yes | Functional parity |
| Tax reserve % | Yes | Yes (preview: local-only) | Functional parity |
| CSV export | Yes | Yes (gated) | Functional parity |
| Recurrence | Yes | Yes | Functional parity |
| Account link on expenses | Yes | Yes | Functional parity |
| Settings back link (mobile) | Chevron chrome | Mobile tab bar back | Intentional adaptation |
| Auto upgrade sheet on enter | Yes | `presentFeature('prop_firm')` once | Intentional adaptation |

---

## 3. Workspace direction

1. Page title **Expense Tracker** (sidebar terminology); desktop shell title via `resolveDesktopShellPageTitle`.
2. Compact KPI strip (income, expenses, net + withdrawal/business meta).
3. Workflow link to **Trading Payouts** (`/withdrawals`) — mirrors IMP-18A reciprocal link.
4. Two-column income / expense history on desktop; stacked on mobile.
5. Filters in card bar; breakdown + prop-firm analytics below `#prop-firm` anchor (tour + withdrawals deep link preserved).
6. No new financial formulas; `buildPropFirmYearOverview`, `summarizeMoneyTracker`, `summarizeExpenseTracker` unchanged.

---

## 4. Files changed (IMP-18B only)

| Path | Change |
|------|--------|
| `app/prop-firm-expenses/page.tsx` | Thin wrapper |
| `app/prop-firm-expenses/layout.tsx` | Canvas CSS import |
| `app/components/propFirmExpenses/PropFirmExpensesPageContent.tsx` | V2 workspace + gate |
| `app/components/propFirmExpenses/expenseTrackerV2Canvas.css` | Scoped tokens |
| `lib/demoExpenseTrackerDataset.ts` | TraxsPro preview sample |
| `lib/expenseTrackerPresentation.ts` | Presentation helpers |
| `lib/expenseTrackerPresentation.test.ts` | Unit tests |
| `lib/desktopShellPageTitle.ts` | Shell title |
| `package.json` | `test:lib-units` includes presentation tests |

**Not modified:** Supabase schema, RLS, RPC, `lib/propFirmExpenses.ts` mutations, affiliate `/payouts`, IMP-18A files (parallel WIP on branch preserved).

---

## 5. Financial metrics preserved

| Metric | Owner | Notes |
|--------|-------|-------|
| Year income / expense / net | `summarizeMoneyTracker` | Tax year bounds via `taxYearPeriod` |
| Filtered spending breakdown | `summarizeExpenseTracker(filtered)` | Same filter scope as expense list |
| Prop firm overview | `buildPropFirmYearOverview` | Payouts via `filterPropFirmTrackerPayouts` + assignments |
| Tax reserve estimate | Overview builder | Not a tax calculation; label unchanged |
| Deductible estimate | Overview | Unverified estimate label preserved |

**MF-001:** Unchanged — no aggregation formula edits; any ledger vs analytics drift remains open.

---

## 6. Expense category semantics preserved

- `EXPENSE_TRACKER_KINDS`, `PROP_FIRM_EXPENSE_TYPES`, custom categories via `loadExpenseCategories` / `saveExpenseCategory`.
- `expenseCategoryLabel` used in history via `buildExpenseHistoryLineMeta`.
- Stored values not renamed.

---

## 7. Workflows preserved

| Workflow | Behavior |
|----------|----------|
| Add / edit / delete expense | Same modals + `createPropFirmExpense` / `update` / `delete` |
| Add / edit / delete income | `TrackerIncomeEditorModal` + tracker income APIs |
| CSV export | `PropFirmExpenseTaxExportModal` |
| Tax reserve | Debounced `saveTaxReservePercent` |
| Cache | `reload(true)` after mutations; assignment subscription unchanged |

Gated users: writes call `presentFeature('prop_firm')`; preview mode blocks Supabase loads.

---

## 8. Prop Firm reconciliation

- Expense records still feed Prop Firm portfolio analytics via existing readers (no formula change).
- Payout assignment store subscription unchanged for Pro users.
- Preview mode does not touch Supabase or account balances.

---

## 9. Trading Payouts presentation consistency (IMP-18A)

| Element | Shared convention |
|---------|-------------------|
| Canvas marker pattern | `data-tt-*-v2` + scoped CSS |
| Container | `AUTH_PAGE_CONTAINER_CLASS` |
| KPI cards | Compact grid, tabular nums |
| Workflow cross-link | Card link between `/withdrawals` ↔ `/prop-firm-expenses` |
| History lists | Bordered surface, row hover |
| Primary CTA | Accent button in toolbar |

---

## 10. Appearance matrix

| Token / surface | Light | Dark | TradeTraxs OG |
|-----------------|-------|------|---------------|
| Page background | `--tt-page` | `--tt-page` | Gradient override in CSS |
| Toolbar / KPI / cards | `--tt-surface` + light white fallback | `--tt-surface` | OG gradient on page |
| Text | `--tt-text` / `--tt-text-muted` | Same | OG light text |
| Positive / negative KPI | `--tt-positive` / `--tt-negative` | Same | Same |
| Charts (month bars) | Semantic payout/expense colors | Same | Same |

---

## 11. Responsive matrix (source + build verified)

| Width | Expected behavior |
|-------|-------------------|
| 390px | Stacked toolbar actions; section titles de-uppercased; history lists full width |
| 768px+ | KPI auto-fit grid; filter wrap |
| 1024px+ | Income/expense two-column; prop-firm analytics two-column |
| Sidebar expanded/collapsed | Uses shell content column only — no horizontal scroll introduced |

**Runtime visual verification:** Not run (no authorized production session in agent environment).

---

## 12. Automated verification

| Command | Result |
|---------|--------|
| `npm run test:lib-units` | **Pass** (251 tests) |
| `npm run test:propfirm` | **Pass** (48 tests) |
| `lib/propFirmExpenses.test.ts` | **Pass** |
| `lib/expenseTrackerPresentation.test.ts` | **Pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |

---

## 13. Authenticated runtime verification

| Scenario | Status |
|----------|--------|
| Pro user full workflow | **Not run** |
| Free user gate + preview | **Not run** |
| Three appearances | **Not run** |
| Filter + export + edit | **Not run** |

---

## 14. Remaining Pass 2 / Pass 3

| ID | Item |
|----|------|
| P2-ETRK-001 | Modal field tokens inside portaled editors (scoped V2 form classes) |
| P2-ETRK-002 | Desktop table layout for very wide histories |
| P3-ETRK-001 | Consolidate expense page file split further (sections as components) |
| P3-ETRK-002 | Single-flight expense reload with Prop Firm portfolio strip |

---

## 15. Protected dependencies

Confirmed **no changes** to: migrations, RLS, RPC, native iOS, global appearance palettes, affiliate billing, financial formulas, mutation contracts.

---

## 16. Pass 1 implementation reconciliation

| Package | Recorded status |
|---------|-----------------|
| IMP-03C | Implemented — verification pending (parallel branch WIP) |
| IMP-18A | Implemented — verification pending ([78-imp-18a](./78-imp-18a-withdrawals-web-v2-report.md)) |
| **IMP-18B** | **Implemented — verification pending (this report)** |
| BUILD-01 | Complete |
| TEST-01 | Complete |
| CHECKPOINT-01 | Baseline preserved (build + lib-units green) |

**Pass 1 not closed:** WP-000, MF-001 RTV, integrated authenticated RTV, native merge-scope, PO approval.

---

## 17. Stop condition

IMP-18B complete. No Pass 2/3 work started. No commit, push, or deploy.