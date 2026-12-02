# Pass 1 Closure Plan

**Condition:** MASTER-AUDIT-01 decision **B — conditionally complete**  
**PO authorization (2025-12-01):** Approved remaining scope — BUILD-01, IMP-03C, IMP-18A, IMP-18B, HYGIENE-01, WP-000, integrated RTV. Pass 2/3 on hold.

## Status snapshot

| Package | Status |
|---------|--------|
| **BUILD-01** | **Complete** — [75-build-01-stabilization-report](./75-build-01-stabilization-report.md) |
| **IMP-03C** | **Implemented — PO RTV pending** — [79-imp-03c](./79-imp-03c-trade-detail-implementation-report.md) |
| **IMP-18A** | **Implemented — verification pending** — [78-imp-18a](./78-imp-18a-withdrawals-web-v2-report.md) |
| **IMP-18B** | **Implemented — verification pending** — [80-imp-18b](./80-imp-18b-expense-tracker-web-v2-report.md) |
| **HYGIENE-01** | **Complete** — [CHECKPOINT-01](./77-checkpoint-01-web-modernization-report.md) |
| **CLOSURE-01** | **Complete** — [81](./81-closure-01-integrated-regression-report.md) |
| **CHECKPOINT-02** | **Complete (local commits)** — [89-checkpoint-02](./89-checkpoint-02-web-modernization-report.md); push pending PO |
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