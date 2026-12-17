# Phase 3 — Data parity implementation tracker

**Workspace:** `trade-journal-phase3-data-parity` · branch `work/phase3-data-parity`  
**Baseline:** `2e5d959328755ccdc2a5a1ddb26851747354d14f`  
**Investigation archive:** [PHASE_3_PARITY_INVESTIGATION.md](./PHASE_3_PARITY_INVESTIGATION.md)  
**Master plan:** [MASTER_FINALIZATION_PLAN.md](./MASTER_FINALIZATION_PLAN.md) (read-only during Agent 1 Phase 2B)

| ID | Phase 3A scope | Status | Notes |
|----|----------------|--------|-------|
| PAR-001 | Flag plane mismatch | Documented | Staging ladder only; no env changes in 3A |
| PAR-002 | Incomplete trade history on legacy dashboard | **Implemented** | Block legacy KPIs until `isAnalyticsHistoryComplete` |
| PAR-003 | Calendar day semantics | **Documented + tests** | Policy change **deferred**; recommendation in Phase 3A report |
| PAR-004 | Null P&L semantics | **Proposal + fixtures** | No SQL/migration changes until approval |
| PAR-007 | Doc drift (activity, V3 flags) | **Partial** | `104-phase-2-backend-flag-readiness.md` corrected |
| PAR-012 | Shared parity fixtures | **Implemented** | `fixtures/parity/v1/`, `test:parity-v1` |
| Backend V2 rollout | Staging checklist | **Documented** | [BACKEND_V2_ROLLOUT_PLAN.md](./BACKEND_V2_ROLLOUT_PLAN.md) |

**Gates (stop):** product approval for PAR-003/004; Agent 1 security validation before staging flag activation.