# Finalization Progress Tracker

| Phase | Item | Audit ref | Status | Evidence |
|-------|------|-----------|--------|----------|
| 1 | Audit docs committed | — | Done | `8b080ecd` |
| 1 | Branch `release/finalization-rc1` created | `BL-P0-01` | Done | from `8b080ecd` |
| 1 | Merge `origin/main` | `BL-P0-01` | Done | `39b034e1` |
| 1 | Conflict: Phase 4A SQL order | `BL-P0-03`, `AUD-SEC-002` | Done | Helper before RPCs (prod-compatible) |
| 1 | Conflict: broker OAuth routes | — | Done | Rate limits + staging guards retained |
| 1 | Add `20261217120001_*` from main | `AUD-MIG-002` | Done | Files added at merge |
| 1 | Migration reconciliation **proposal** | `BL-P0-02` | Done | `PHASE_1_REPORT.md` §4 |
| 1 | `tsc` / build / unit suites | `VALIDATION_EVIDENCE` | Done | Phase 1 report §6 |
| 2 | P4-11/P4-17 overlap + forward proposal | `AUD-MIG-002`, DEC-01 | Done (proposal) | `MIGRATION_EXECUTION_PLAN.md` |
| 2 | Staging read-only inventory | `BL-P1-01`, DEC-02 | Done | `PHASE_2_REPORT.md` §2 |
| 2 | Security / deps / env matrices | `AUD-SEC-*`, `BL-P1-05` | Done | `PHASE_2_REPORT.md` §3–6 |
| 2 | Release A contract unit tests | `VALIDATION_EVIDENCE` | Done | `npm run test:release-a-units` exit 0 |
| 2B | Commit `17120002` helpers (local) | EXEC-01 | Done | `3be21444` |
| 2 | No-op / reconcile `17120000` | EXEC-02 | **Investigation done — pending approval** | `PHASE_2B_REPORT.md` §3 |
| 2C | EXEC-04 helpers SQL on staging | EXEC-04 | Done | `psql` `17120002`; ledger unchanged |
| 2C | EXEC-03 Realtime policies | EXEC-03 | **Blocked** | `42501` owner of `realtime.messages` |
| 2C | Staging synthetic regressions | — | Pass | `PHASE_2C_REPORT.md` §4 |
| 2 | Dashboard P4-17 manual SQL | 2C-BLK-01 | **Operator** | SQL Editor owner session |
| 2 | Hosted migration ledger `17120002` | — | Deferred | Staging has `p4_17_*` name |
| 2B | Staging types partial sync | `BL-P1-03` | Done (surgical) | `PHASE_2B_REPORT.md` §5 |
| 2 | Full `supabase gen types` replace | `BL-P1-03` | Deferred | 12 tsc errors on full regen |
| 3 | Staging HTTP regressions | `BL-P1-02` | Not started | After EXEC-03 + flags |
| U | Unified audit docs committed | — | Done | `71c4f72b` |
| U | Phase 3A merged into RC1 | — | Done | `4c6027ed` |
| U | Production schema read-only verify | — | Done | `PRODUCTION_SCHEMA_COMPATIBILITY.md` |
| U | Integration validation (`tsc`, tests, build) | — | Done | `UNIFIED_INTEGRATION_REPORT.md` |
| U | Fast-forward `main` to RC1 tip | — | **Pending approval** | After staging RTV |
| U | Production web deploy (Option A) | — | **Blocked** | Release gate |

**Legend:** Done · Pending approval · Not started · Blocked