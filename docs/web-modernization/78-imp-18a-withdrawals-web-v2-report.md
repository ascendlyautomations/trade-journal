# IMP-18A — Trading Payouts Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual + functional review)  
**Date:** 2025-12-02  
**Routes:** `/withdrawals`, `/withdrawals/[itemId]` (create flow `/create/withdrawal` unchanged)  
**Authority:** [75-imp-18a-withdrawals-proposed-scope](./75-imp-18a-withdrawals-proposed-scope.md), native `PayoutsScreenView.swift` / `WithdrawalDetailView.swift`, existing `useWithdrawalsHistory` contract

---

## 1. Pre-implementation inventory

### 1.1 Routes and components (web)

| Surface | Implementation |
|---------|----------------|
| List | `app/withdrawals/page.tsx` → `WithdrawalsPageContent` |
| Detail | `app/withdrawals/[itemId]/page.tsx` → `WithdrawalDetailClient` |
| Create | `CreateWithdrawalFlow` on `/create/withdrawal` (IMP-09A V2 form tokens — **not modified**) |
| Child UI | `WithdrawalHistoryRow`, `WithdrawalsEquityCurve`, `WithdrawalsCalendar`, `AccountPayoutEntryEditorModal`, `PropFirmPayoutAssignmentSection` |

### 1.2 Data path (preserved)

| Layer | Contract |
|-------|----------|
| Owner hook | `useWithdrawalsHistory` → ledger entries + prop cycles + unmatched payout achievements |
| Tables | `account_payout_entries`, payout cycles via `propfirmPayoutCycles`, `achievements` (payout types) |
| Mutations | `accountPayoutEntry`, `deletePropPayout`, achievement delete on detail — **unchanged** |
| Invalidation | `withdrawalsLedgerInvalidate` — **unchanged** |
| Downstream reader | `prop-firm-expenses` / Prop Firm analytics via same hook — **unchanged** |

### 1.3 Financial metrics (preserved)

| Metric | Source | Scope |
|--------|--------|-------|
| Total withdrawn | `payoutHistorySummary(filteredByAccount).total` | Account filter |
| Count | `payoutHistorySummary.count` | Same |
| Average payout | `total / count` when `count > 0` | Presentation-only derivative of summary |
| Cumulative curve | `buildCumulativeWithdrawalChartPoints` | Same filter as summary |
| Calendar month total | Sum of `groupWithdrawalsByDateKey` in visible month | Calendar UI |
| History list | `filterLiveWithdrawals` / `filterPropPayouts` after account + optional date | Date filter only on list |

**Terminology:** Recorded **withdrawals** (live ledger) and **prop payouts** (funded cycles + prop-linked achievements). **Not** affiliate Stripe commissions (`/payouts`).

### 1.4 Affiliate route isolation

| Route | Product |
|-------|---------|
| `/withdrawals` | Trading journal payouts (IMP-18A) |
| `/payouts` | Affiliate commissions — **untouched** |

Sidebar item id `payouts` still routes to `/withdrawals`; label updated to **Trading Payouts** for clarity.

---

## 2. Native / web parity matrix

| Capability | Native iOS | Web Pass 1 | Classification |
|------------|------------|-------------|----------------|
| Total withdrawn KPI | Yes | Yes | Functional parity |
| Live vs prop sections | Yes | Yes | Functional parity |
| Account filter | Yes (+ copy groups on dashboard scope) | Account picker, no copy-group scope | **P3-WDL-001** — backend limitation / deferred |
| Date filter (calendar) | Partial | Desktop calendar date filter | Intentional desktop adaptation |
| Cumulative equity curve | Yes | Yes | Functional parity |
| Add withdrawal | Toolbar + | Record payout CTA | Functional parity |
| Edit / delete ledger | Detail | Detail modals + confirm | Functional parity |
| Delete prop cycle | Detail + drawdown choice | Preserved | Functional parity |
| Delete achievement-only payout | Detail | Preserved | Achievement sync preserved |
| Prop firm expense workflow link | Yes | Link card → `/prop-firm-expenses` | Functional parity |
| Dashboard filter seed | Yes | No auto-seed | **P3-WDL-002** |
| Pull to refresh | Yes | Retry buttons | Intentional desktop adaptation |
| MF-001 amount semantics | Shared ledger | Unchanged | Documented open (no formula change) |

---

## 3. Workspace direction (Pass 1)

| Layer | Decision |
|-------|----------|
| Scope | `[data-tt-withdrawals-v2]` + `withdrawalsV2Canvas.css` |
| Container | `AUTH_PAGE_CONTAINER_CLASS` |
| Header | Compact toolbar; shell title **Trading Payouts** (`lg:sr-only` page H1) |
| Summary | Compact KPI row (total + average when count > 0) |
| Filters | Account picker in filter bar; calendar date filter (md+) |
| Analytics | Cumulative curve + calendar in bounded grid |
| History | Semantic list rows; live / prop columns when both present |
| Appearances | Light, Dark, TradeTraxs OG via `--tt-*` tokens |
| Legacy chrome | Removed `tt-phase4-dark` gradient page wrapper on list/detail |

---

## 4. Files changed

| Path | Role |
|------|------|
| `app/components/withdrawals/withdrawalsV2Canvas.css` | V2 scoped surfaces |
| `app/components/withdrawals/WithdrawalsPageContent.tsx` | List workspace |
| `app/withdrawals/layout.tsx` | Canvas import |
| `app/withdrawals/page.tsx` | Thin entry |
| `app/withdrawals/[itemId]/page.tsx` | Detail V2 shell |
| `app/components/withdrawals/WithdrawalHistoryRow.tsx` | V2 row classes |
| `app/components/withdrawals/WithdrawalsEquityCurve.tsx` | V2 card + plot height |
| `app/components/withdrawals/WithdrawalsCalendar.tsx` | V2 calendar |
| `app/components/withdrawals/WithdrawalDetailClient.tsx` | V2 presentation only |
| `lib/desktopAppNavConfig.ts` | Sidebar label **Trading Payouts** |
| `lib/desktopShellPageTitle.ts` | Shell titles for `/withdrawals` |
| `lib/withdrawalsPresentation.test.ts` | Unit tests |
| `lib/desktopAppNavConfig.test.ts` | Label assertion |
| `package.json` | Register new test in `test:lib-units` |
| `docs/web-modernization/*` | Progress, findings, backlog, scope status |

**Unchanged (protected):** `useWithdrawalsHistory`, `payoutHistory` build logic, Supabase schemas/RLS/RPC, `accountPayoutEntry` mutations, achievement sync contracts, `/payouts` affiliate UI, native iOS, `CreateWithdrawalFlow` logic.

---

## 5. Achievement synchronization assessment

| Flow | Behavior |
|------|----------|
| Unmatched payout achievements merged into history | Preserved in `useWithdrawalsHistory` |
| Achievement payout delete on detail | Still deletes `achievements` row — **no new owner** |
| Prop assignment section | `PropFirmPayoutAssignmentSection` unchanged |
| Risk | None introduced — presentation-only pass |

**Limitation (pre-existing):** Achievement rows without ledger/cycle links remain read-only history items; edit requires achievement workspace.

---

## 6. Prop Firm reconciliation

| Integration | Assessment |
|-------------|------------|
| Prop Firm analytics income bridge | `useWithdrawalsHistory` contract stable — **no change** |
| Expense tracker cross-link | Workflow card preserved |
| Funded cycle amounts | Still from `selectCompletedPayoutHistory` — **no balance mutation in this IMP** |
| Record payout on analytics | Stays on `/analytics/propfirm` per scope |

---

## 7. Financial correctness (MF-001)

**MF-001 remains unresolved at program level.** This IMP did **not** alter:

- Ledger amount parsing/storage
- `payoutHistorySummary` aggregation
- Cycle payout amounts
- Currency formatting (`formatCurrency`)

Average payout is `summary.total / summary.count` for the **same filtered set** as the total KPI.

---

## 8. Appearance matrix

| Surface | Dark | Light | TradeTraxs OG | Evidence |
|---------|------|-------|---------------|----------|
| Page background | `--tt-page` | `--tt-page` | Gradient via canvas | Source + CSS |
| Toolbar / KPI / cards | `--tt-surface` | White cards | Semantic + OG page gradient | Source |
| History rows | Hover `--tt-surface-hover` | Same | Same | Source |
| Chart line | `--tt-positive` | Same | Same | Source |
| Error / warning | `--tt-negative` / warning mix | Same | Same | Source |

**Browser RTV:** **Not run** (no authenticated session executed by agent).

---

## 9. Responsive matrix

| Width | Expected behavior | Evidence |
|-------|-------------------|----------|
| 390px | Stacked toolbar; full-width CTA; calendar hidden; list readable | Source/CSS |
| 768px+ | Calendar visible; analytics 2-col at 1024px | Source |
| 1024px+ | Split live/prop columns when both sets non-empty | Source |
| Sidebar expanded/collapsed | `AUTH_PAGE_CONTAINER_CLASS` max 1600px | Source |

**Browser RTV:** **Not run**.

---

## 10. Automated verification

| Check | Result |
|-------|--------|
| `npm run test:lib-units` | **Pass** (247 tests, incl. `withdrawalsPresentation.test.ts`) |
| `npm run test:propfirm` | **Pass** (48 tests) |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| ESLint (touched IMP-18A files) | **Pass** |

---

## 11. Authenticated runtime verification

| Scenario | Status |
|----------|--------|
| Populated history | **Not run** |
| Empty history | **Not run** |
| Account / date filters | **Not run** |
| Add / edit / delete | **Not run** |
| Three appearances | **Not run** |
| Native iOS compare | **Not run** (source compared) |

**Parallel workstream:** IMP-03C trade detail WIP present in working tree; **not modified** by IMP-18A.

---

## 12. Pass 2 refinements (deferred)

See [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md) §Trading payouts — P2-WDL-001..003.

---

## 13. Pass 3 architecture gaps (deferred)

P3-WDL-001..003 — copy-trading scope, dashboard filter seed, native revalidation hooks.

---

## 14. Protected dependency confirmation

No changes to: native iOS, Supabase migrations/RLS/RPC, payout mutation contracts, achievement synchronization logic, affiliate `/payouts`, billing, broker infrastructure, global appearance palettes.

**No commit, push, merge, or deploy** per IMP authorization.

---

## 15. Stop condition

IMP-18A complete. **IMP-18B**, Pass 2, and Pass 3 **not started**. Awaiting product owner review.