# E2-001 — Prop Firm, Payouts, Withdrawals & Expense Backend Modernization

**Status:** Implemented (client). Staging `rpc_v1_prop_firm_bootstrap` **blocked** by known trades RLS/INVOKER issue on `vasclfbyzwlhngbiwiaq`; legacy fallback remains active when RPC fails.  
**Tree:** `web-modernization` main working tree only. No commits.

---

## 1. Implementation changes

| Area | Change |
|------|--------|
| **Financial invalidation** | `lib/backendV2/financialCacheInvalidation.ts` — scoped bumps for prop firm bootstrap, expenses, withdrawals ledger, payout assignments; `FINANCIAL_INVALIDATION_EVENT` for cross-surface reload |
| **Bootstrap cache** | `invalidateEpoch` + `subscribePropFirmBootstrapCache` — prop firm page refetches on mutation without full app reload |
| **Expense cache** | `subscribePropFirmExpenseCache` / generation — expense tracker reloads after financial mutations |
| **Trade/account hooks** | `invalidateTradesCache` / `invalidateAccountsCache` → prop firm bootstrap invalidation (no social/analytics global clear) |
| **Mutations** | Expense CRUD, `account_payout_entries`, `recordAccountPayout` / `deletePropPayout` → financial invalidation |
| **Prop firm page** | Subscribes to bootstrap invalidate epoch; graduate-funded uses centralized financial invalidation |
| **Expense tracker** | Listens for financial event + expense cache generation |
| **Flags** | `NEXT_PUBLIC_BACKEND_V2_PROP_FIRM=1` in local `.env.local` (staging-only dev) |
| **Staging verify** | `npm run staging:e2-001-verify` |

---

## 2. Native iOS parity

| Topic | Finding |
|-------|---------|
| **Bootstrap RPC** | iOS `PropFirmRpcBootstrapRepository` + `PropFirmBootstrapApplier` ↔ web `loadPropFirmBootstrapForUser` + `snapshotPropFirmBootstrapPageData` (same contract v1) |
| **Metrics** | `lib/propfirmMetrics.ts` documented as behavioral parity with `PropFirmMetrics.swift` — unchanged formulas |
| **Expenses / payouts** | Separate REST loads on both platforms (bootstrap does not include expenses); web uses `summarizePropFirmExpenses` / tracker payouts aligned with IMP-18B |
| **Withdrawals** | P2-004 live ledger uses V3 lifetime P&L + `account_payout_entries`; prop cycles via `record_account_payout` RPC (unchanged) |

---

## 3. Prop firm bootstrap adoption

- **Flag ON:** single `rpc_v1_prop_firm_bootstrap` flight + cache; account-scoped trade/achievement slice via `snapshotPropFirmBootstrapPageData` (no full-history refetch on account switch).
- **Parallel legacy:** skipped when V2 active (`propFirmV2Active` gates legacy `accounts` / payout / trade fan-out).
- **Rollback:** `isPropFirmLegacyFallbackError` + session `backendV2.propFirm.forceLegacy` (IMP-07A.1).
- **Staging RPC:** **fails** — `permission denied for table trades` (see §13).

---

## 4. Financial calculation reconciliation

| Metric | Web authority | Notes |
|--------|---------------|-------|
| Prop account P&L | `computePropfirmAccountMetrics` on bootstrap trades | Account-scoped rows from RPC |
| Portfolio net (prop firm “All accounts”) | `summarizePropFirmExpenses` + tracker payouts | Expenses + trading payouts only (not affiliate) |
| Dashboard MF-001 total | V3 `all` preset | Staging **6769.73** |
| Live withdrawal balance | P2-004 V3 account preset + ledger entries | No `fullHistory` for ordinary path |

No product accounting rule changes in this package.

---

## 5. Payout & withdrawal

- Payout record/delete → financial invalidation (bootstrap + ledger + assignments).
- `recordAccountPayout(..., ownerUserId)` wired from achievement payout flow.
- `deletePropPayout(..., ownerUserId)` wired from withdrawal detail.
- Manual live withdrawals → `accountPayoutEntry` uses financial invalidation.

---

## 6. Expense tracker

- Loads unchanged (bounded `loadPropFirmExpenses`); reload on expense cache generation + `FINANCIAL_INVALIDATION_EVENT`.
- Mutations call `notifyFinancialExpenseMutation` (bootstrap + expense caches).

---

## 7. Entitlements

- Unchanged: `useProGate` / TraxPro server enforcement on prop firm surfaces; demo uses isolated datasets (`isDemoUserId`, `demoExpenseTrackerDataset`).
- Guest showcase: prop firm RPC returns **0** prop accounts (authorized empty bundle) — not other users’ data.

---

## 8. Cache ownership

| Data | Owner |
|------|--------|
| Prop firm bundle | `propFirmBootstrapCache` + `loadPropFirmBootstrapForUser` |
| Expenses | `propFirmExpenses` module cache |
| Payout assignments | `propFirmPayoutAssignments` cache |
| Withdrawals history | `useWithdrawalsHistory` + `withdrawalsLedgerInvalidate` generation |
| Financial coordination | `invalidateBackendV2FinancialCaches` |

Logout: existing `clearPropFirmBootstrapCache` in `UserProfileProvider` (unchanged).

---

## 9. Authorization (staging)

| Probe | Result |
|-------|--------|
| Primary Pro `rpc_v1_prop_firm_bootstrap` | **Denied** at SQL (`trades`) |
| Showcase guest same RPC | **OK**, 0 prop accounts |
| Expense row count (owner) | **3** (matches manifest) |

---

## 10. Fixture financial results (`staging:e2-001-verify`)

| Check | Expected | Observed |
|-------|----------|----------|
| V3 all net P&L | 6769.73 | **6769.73** |
| Prop firm RPC | OK | **permission denied for table trades** |
| `prop_firm_expenses` count | 3 | **3** |
| MF1-01 (p2-003 script) | 250.50 | *(unchanged; re-run `staging:p2-003-verify`)* |

---

## 11. Performance

| Measurement | Source |
|-------------|--------|
| Prop firm RPC attempt | ~88ms, 0 bytes (error) |
| V3 dashboard RPC | part of verify script (OK) |

**Not measured:** browser HAR for prop firm V2 vs legacy (flag ON + RPC failure → legacy path in practice on staging).

---

## 12. Feature flags

| Flag | Local staging | Default prod |
|------|---------------|--------------|
| `NEXT_PUBLIC_BACKEND_V2_PROP_FIRM` | **1** (`.env.local`) | **0** (`flags.ts`) |

Depends on: authenticated session, TraxPro entitlement, RPC execute grant. Rollback: flag OFF or `forceLegacy` session.

---

## 13. Tests & build

| Command | Result |
|---------|--------|
| `lib/backendV2/financialCacheInvalidation.test.ts` | **4 pass** |
| `lib/backendV2/propFirmBootstrap.phaseH1.test.ts` | **Unchanged** — bare `node --test` cannot resolve `@/` imports via `propFirmBootstrapRepository` → `propfirmPayoutCycles` (pre-existing runner limitation); **tsc/build pass** |
| `lib/backendV2/propFirmRpcCompat.test.ts` | **Pass** |
| `staging:e2-001-verify` | **Fail** (RPC trades permission — expected until DB) |
| `tsc --noEmit` / `npm run build` | **Pass** |

---

## 14. Database / fixture dependencies

1. **Staging `rpc_v1_prop_firm_bootstrap`:** apply or verify `security definer` / trades read policy per migration `20261001161722_feed_viewer_sync_safe_trade_reads.sql` (or equivalent PO-approved fix) — **not applied in this task**.
2. **Cross-metrics MF scenarios** (MF-02–06) — proposal only, no persistent fixture expansion.

---

## 15. Product decisions

- Historical free/expired financial edit rights — unchanged; no silent entitlement changes.
- Prop firm RPC fail-closed → legacy hydration (existing IMP-07A.1 policy).

---

## 16. Phase 3 (deferred visual)

Prop firm / expense tracker Web V2 canvas polish, browser RTV screenshots, and integrated HAR budgets remain Phase 3.