# TradeTraxs Master Finalization Plan

**Program start:** 2026-12-16  
**Authority:** [`docs/audit/`](../audit/SYSTEM_AUDIT.md) (2026-12-15)  
**Integration branch:** `release/finalization-rc1` (local only — no remote push in Phase 1)

---

## Goal

Ship **modernization + Release B** safely on top of **documented Release A production** (`main` @ `8a680853`), with recoverable checkpoints and manifest-driven migrations.

---

## Phases (high level)

| Phase | Scope | Status |
|-------|--------|--------|
| **1** | Repository reconciliation, `main` → RC1 merge, migration **proposal**, local validation | **Complete** — see [`PHASE_1_REPORT.md`](PHASE_1_REPORT.md) |
| **2** | Migration reconciliation **proposal**, staging read-only inventory, security/deps/env docs, local contract tests | **Complete (prep)** — [`PHASE_2_REPORT.md`](PHASE_2_REPORT.md) |
| **2B** | Local EXEC-01 migration, types partial sync, validation | **Complete** — [`PHASE_2B_REPORT.md`](PHASE_2B_REPORT.md) |
| **2C** | Staging EXEC-04 helpers + regressions; EXEC-03 Realtime policies | **Partial** — [`PHASE_2C_REPORT.md`](PHASE_2C_REPORT.md); policies need Dashboard owner |
| **3** | Staging HTTP regressions + Vercel preview (non-prod) | Blocked on **2C-BLK-01** (P4-17 policies) + app URL for BFF tests |
| **4** | PO/RTV web + iOS sign-off | Blocked |
| **5** | Production promotion (web + SQL + flags) | Blocked |

---

## Principles

1. **Production migration history is immutable** — do not rewrite applied files (`20261217120001_*`, etc.).
2. **Release B forward-only** — B1/B2/P4-17 via manifest + flags (`FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md`).
3. **Reference audit IDs** (`AUD-*`, `BL-*`) in tracker — no parallel backlog.
4. **No production/staging DB mutation** without explicit phase authorization.

---

## Success criteria (program end)

- Single RC branch matches prod history + forward Release B on staging.
- `tsc`, `build`, security contract tests, staging HTTP regressions pass.
- iOS handoff criteria for private media met or flags remain off in prod.
- Documented rollback for each promotion step.