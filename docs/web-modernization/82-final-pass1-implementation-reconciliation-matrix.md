# Final Pass 1 Implementation Reconciliation Matrix

**Package:** CLOSURE-01 · **Date:** 2025-12-02  
**Committed HEAD:** `ca91778e` · **Source truth:** committed checkpoint + **uncommitted** IMP-03C/18A/18B WIP  
**Legend:** AV = automated verification · RTV = browser/runtime · iOS = native device regression

---

## Closure scope packages (this reconciliation)

| ID | Routes / markers | Report | Implementation | AV | RTV | Functional gaps |
|----|------------------|--------|----------------|----|----|-----------------|
| **IMP-03C** | `/trade/[id]` · `data-tt-trade-detail-v2` | [79](./79-imp-03c-trade-detail-implementation-report.md) | **Source complete (WIP)** | tsc/build/lib-units/tradeDetail tests | **NS** | FIND-03A-010 comparison analytics; FIND-03A-013 copy-link vs private visibility |
| **IMP-18A** | `/withdrawals`, `/withdrawals/[itemId]` · `data-tt-withdrawals-v2` | [78](./78-imp-18a-withdrawals-web-v2-report.md) | **Source complete (WIP)** | lib-units/withdrawalsPresentation | **NS** | PO visual + payout mutation RTV on staging |
| **IMP-18B** | `/prop-firm-expenses` · `data-tt-expense-tracker-v2` | [80](./80-imp-18b-expense-tracker-web-v2-report.md) | **Source complete (WIP)** | expenseTrackerPresentation tests | **NS** | Entitlement PO sign-off; preview/export RTV |
| **BUILD-01** | — | [75](./75-build-01-stabilization-report.md) | **Committed** | green at checkpoint | — | — |
| **HYGIENE-01** | — | [76](./76-hygiene-01-repository-reconciliation-report.md) | **Committed** | — | — | — |
| **TEST-01** | — | [76-test-01](./76-test-01-automated-test-stabilization-report.md) | **Committed** | `test:lib-units` 252 pass | — | — |
| **CHECKPOINT-01** | — | [77](./77-checkpoint-01-web-modernization-report.md) | **Committed** | green | — | — |
| **CLOSURE-01** | doc + 1 test fix | [81](./81-closure-01-integrated-regression-report.md) | **Complete (no commit)** | see 81 | **NS** | CHECKPOINT-02 pending PO |

---

## Pass 1 program rollup (all packages — status reconciliation)

| Class | Count (approx.) | Notes |
|-------|-----------------|-------|
| **ICRP** — Implemented, closure RTV pending | 50+ IMP sub-packages | See [74-master-implementation-completion-matrix](./74-master-implementation-completion-matrix.md) (updated 2025-12-02) |
| **AC** — Audit/complete, no V2 marker | Preflights, IMP-02A, IMP-13A | — |
| **INC** — Incomplete source | IMP-12E import build debt (historical) | Not expanded in CLOSURE-01 |
| **DEF** — Deferred Pass 3 / infra | WP analytics RPC, performance packs | — |

### Stale tracker hygiene

| Entry | Action |
|-------|--------|
| IMP-05/06/07 legacy rows | Remain **SUP** — superseded by 06A/15/16 |
| HYGIENE-01 “checkpoint pending” in old closure plan | **Superseded** by CHECKPOINT-01 + pending CHECKPOINT-02 |
| Master matrix “build blocked” | **Updated** — build/tsc pass on current tree |

---

## Shared component touch map (final three packages)

| Component / module | IMP-03C | IMP-18A | IMP-18B | Risk |
|--------------------|---------|---------|---------|------|
| `desktopAppNavConfig` | — | ✓ | ✓ | Low — tests updated |
| `desktopShellPageTitle` | — | ✓ | ✓ | Low |
| `WithdrawalsCalendar` | incidental fix | ✓ | — | **Reconciled** |
| Account selectors | trade detail | withdrawals | expenses | Inspect RTV only |
| Financial hooks | — | `useWithdrawalsHistory` | same + expense loaders | **No formula change** |

---

## Verification status summary

| Gate | Met? |
|------|------|
| All Pass 1 packages source-implemented | **Conditionally yes** (WIP uncommitted for 03C/18A/18B) |
| Project `tsc` + `build` | **Yes** |
| Mandated unit suites | **Yes** |
| Browser RTV (PO checklist) | **No** |
| Staging WP-000 | **No** |
| MF-001 numeric parity RTV | **No** |
| Formal PO Pass 1 sign-off | **No** |

Do **not** mark IMP-03C/18A/18B “Verified” until CHECKPOINT-02 lands and PO RTV executes.