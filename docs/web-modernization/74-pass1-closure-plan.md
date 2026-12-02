# Pass 1 Closure Plan

**Condition:** MASTER-AUDIT-01 decision **B — conditionally complete**  
**PO authorization (2025-12-01):** Approved remaining scope — BUILD-01, IMP-03C, IMP-18A, IMP-18B, HYGIENE-01, WP-000, integrated RTV. Pass 2/3 on hold.

## Status snapshot

| Package | Status |
|---------|--------|
| **BUILD-01** | **Complete** — [75-build-01-stabilization-report](./75-build-01-stabilization-report.md) |
| **IMP-03C** | Scope ready — [75-imp-03c-proposed-scope](./75-imp-03c-proposed-scope.md) · **awaiting implementation auth** |
| **IMP-18A** | Scope ready — [75-imp-18a-withdrawals-proposed-scope](./75-imp-18a-withdrawals-proposed-scope.md) · **awaiting implementation auth** |
| **IMP-18B** | Scope ready — [75-imp-18b-expense-tracker-proposed-scope](./75-imp-18b-expense-tracker-proposed-scope.md) · **awaiting implementation auth** |
| **HYGIENE-01** | Reconciliation **done** — [76-hygiene-01](./76-hygiene-01-repository-reconciliation-report.md); **git checkpoint pending PO commit** |
| **TEST-01** | **Complete** — [76-test-01](./76-test-01-automated-test-stabilization-report.md) |
| **WP-000** | Open — [75-mf-016-staging-readiness-assessment](./75-mf-016-staging-readiness-assessment.md) |
| **Integrated RTV** | PO checklist — [74-product-owner-manual-testing-checklist](./74-product-owner-manual-testing-checklist.md) |

## Required before Pass 1 formal sign-off

| Package | ID | Objective | Deps | Acceptance |
|---------|-----|-----------|------|------------|
| Build stabilization | **BUILD-01** | Fix all 6 `tsc` errors; `npm run build` green | None | CI + local build pass |
| Trade detail Pass 1 | **IMP-03C** | V2 desktop owner actions, journal fields, share/feed bridges | IMP-03B,D | `data-tt-trade-detail-v2`; playbook Stage 4 |
| Working tree hygiene | **HYGIENE-01** | Commit or revert uncommitted Feed/Activity/Settings WIP | PO | Clean `git status` at tag SHA |
| Staging isolation | **WP-000** | SEC-ENV-001 sign-off | Ops | Written doc |

## Recommended (product decision)

| Package | ID | Objective | If deferred |
|---------|-----|-----------|-------------|
| Trading payouts V2 | **IMP-18A** | `/withdrawals` V2 canvas + sidebar label clarity | Document OOS; keep legacy with token hotfix only |
| Expense tracker V2 | **IMP-18B** | `/prop-firm-expenses` V2 | Same |
| Holistic RTV | **IMP-11** | PO executes [74-product-owner-manual-testing-checklist](./74-product-owner-manual-testing-checklist.md) | Pass 2 entry blocked for release |

## Explicit exclusions (unless PO reopens)

- Marketing `(marketing)/*` redesign  
- Admin console V2  
- `/chat` retirement  
- Pass 3 RPC activation  

## Suggested sequencing

1. BUILD-01  
2. HYGIENE-01  
3. IMP-03C  
4. WP-000 (parallel with PO)  
5. IMP-18A/B **or** exclusion decision  
6. IMP-11 checklist execution  
7. Tag `pass-1-closure-candidate` on `web-modernization`