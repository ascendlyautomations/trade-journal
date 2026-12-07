# Phase 2 — Program direction reconciliation

**Date:** 2025-12-04  
**Status:** Audit-only — supersedes sequencing assumptions in Pass 2 / Pass 3 labels where noted below  
**Scope:** Documentation alignment only (no implementation authorized)

---

## Revised product sequence (authoritative for Phase 2 planning)

| Phase | Focus | Outcome |
|-------|--------|---------|
| **Phase 1** | Core web modernization — page redesigns, shell, Web V2 presentation | **Largely complete** on `web-modernization` (Pass 1 + CLOSURE-01); visuals may be refactored when Phase 2 changes data plumbing |
| **Phase 2** | Backend architecture, Supabase/RPC adoption, iOS functional parity, state, realtime, caching, performance | **This audit** → implementation packages |
| **Phase 3** | Visual refinement, responsive polish, integrated acceptance testing, production readiness | Follows Phase 2 stabilization |

---

## Documents that assigned “backend architecture” to Pass 3

These remain **technically valid** as technical content but **mislabel the program phase** relative to PO direction:

| Document | What it says | Reconcile to Phase 2 |
|----------|--------------|----------------------|
| [74-revised-pass3-roadmap](./74-revised-pass3-roadmap.md) | Pass 3 = architecture & release (session, analytics V3, trades V2, flags) | **Rename mentally → Phase 2 roadmap**; package IDs (WP-020…) stay valid |
| [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md) | `P3-*` = data / perf / release items | **P3-*** items that are RPC/bootstrap/state → **Phase 2**; pure visual polish → **Phase 3** |
| [08-master-findings-register](./08-master-findings-register.md) | Many MF/IMP items tagged “Open Pass 3” | Retag at implementation time as **Phase 2** unless explicitly visual-only |
| [88-final-remaining-closure-requirements](./88-final-remaining-closure-requirements.md) | Pass 3 architecture / RPC activation gate | Becomes **Phase 2 exit criteria** before Phase 3 polish |
| [03-data-architecture](./03-data-architecture.md) | “Phase 3” enablement for dashboard/calendar | **Phase 2** enablement |
| [09-implementation-progress](./09-implementation-progress.md) | “Phase 2 — Shell” / “Phase 3 — Journal” section headers | Historical tracker only — do not use as Phase 2 scope |

**Unchanged:** [10-web-v2-product-direction](./10-web-v2-product-direction.md) (UX doctrine); [00-protection-rules](./00-protection-rules.md); WP-000 staging isolation reports ([90](./90-wp-000-staging-isolation-report.md)–[98](./98-proposed-staging-forward-migration-manifest.md)).

---

## What Phase 2 is not

- Not a wholesale visual redesign pass (defer polish to Phase 3 unless blocked by data plumbing).
- Not production flag big-bang or production schema apply.
- Not an excuse to add new RPCs where shared `rpc_v1_*` / `rpc_v2_*` contracts already exist ([`lib/backendV2/versioning.ts`](../../lib/backendV2/versioning.ts), iOS `BackendV2Versioning.swift`).

---

## Current operational baseline (verified 2025-12-04)

| Item | State |
|------|--------|
| Staging project | `vasclfbyzwlhngbiwiaq` — I2-003 applied; **wp000f seeded**; probes pass ([139](./139-i2-005-functional-acceptance-report.md)) |
| I2-003 DB corrections | **Applied** on staging 2026-12-06 ([136](./136-i2-003-database-correction-preparation.md)) |
| Preview web | `c368caba` on protected Vercel preview; staging Supabase env (**matrix 91**) |
| Production web / DB | Unchanged — read-only contract references only |
| iOS Release flags | `productionShippedFlags` (**source:** `BackendV2FeatureFlags.swift`) — ~20 ON vs web defaults **feed + messages only** |

---

## Deliverable index (Phase 2 audit package)

| # | Document |
|---|----------|
| 1 | [100-phase-2-executive-summary](./100-phase-2-executive-summary.md) |
| 2 | [101-phase-2-web-ios-architecture-comparison](./101-phase-2-web-ios-architecture-comparison.md) |
| 3 | [102-phase-2-rpc-adoption-matrix](./102-phase-2-rpc-adoption-matrix.md) |
| 4 | [103-phase-2-staging-contract-readiness](./103-phase-2-staging-contract-readiness.md) |
| 5 | [104-phase-2-backend-flag-readiness](./104-phase-2-backend-flag-readiness.md) |
| 6 | [105-phase-2-state-realtime-consolidation](./105-phase-2-state-realtime-consolidation.md) |
| 7 | [106-phase-2-financial-parity](./106-phase-2-financial-parity.md) |
| 8 | [107-phase-2-performance-baseline](./107-phase-2-performance-baseline.md) |
| 9 | [108-phase-2-implementation-packages](./108-phase-2-implementation-packages.md) |
| — | [109-p2-001-implementation-report](./109-p2-001-implementation-report.md) (**P2-001 done**) |
| — | [110-p2-002-implementation-report](./110-p2-002-implementation-report.md) (**P2-002 done**) |
| — | [111-p2-003-implementation-report](./111-p2-003-implementation-report.md) (**P2-003 done**) |
| — | [112-p2-004-implementation-report](./112-p2-004-implementation-report.md) (**P2-004 done**) |
| — | [113-p2-005-implementation-report](./113-p2-005-implementation-report.md) (**P2-005 done**) |
| — | [115-s2-001-implementation-report](./115-s2-001-implementation-report.md) (**S2-001 done**) |
| — | [116-s2-batch2-implementation-report](./116-s2-batch2-implementation-report.md) (**S2-002–005 batch**) |
| — | [117-s2-003-implementation-report](./117-s2-003-implementation-report.md) (**S2-003 Stories/Clips done**) |
| — | [118-s2-004-implementation-report](./118-s2-004-implementation-report.md) (**S2-004 Explore/Leaderboard done**) |
| — | [119-s2-005-batch2-completion-report](./119-s2-005-batch2-completion-report.md) (**S2-005 / Batch 2 complete**) |
| — | [122-e2-001-implementation-report](./122-e2-001-implementation-report.md) (**E2-001 Prop Firm / financial backend**) |
| — | [123-e2-002-implementation-report](./123-e2-002-implementation-report.md) (**E2-002 AI Analyst / Coach persistence & cache**) |
| — | [124-e2-003-implementation-report](./124-e2-003-implementation-report.md) (**E2-003 Backtest / Vault / Trading Rules cache & parity**) |
| — | [125-e2-004-implementation-report](./125-e2-004-implementation-report.md) (**E2-004 Broker / CSV import / account retrieval & reconcile**) |
| — | [126-e2-005-implementation-report](./126-e2-005-implementation-report.md) (**E2-005 Settings / billing / entitlements / affiliate reconcile**) |
| — | [127-e2-006-implementation-report](./127-e2-006-implementation-report.md) (**E2-006 Achievements / onboarding / progression reconcile**) |
| — | [128-e2-007-batch4-closure-report](./128-e2-007-batch4-closure-report.md) (**E2-007 Batch 4 integrated acceptance — closure**) |
| — | [129-pre-batch-5-readiness-audit](./129-pre-batch-5-readiness-audit.md) (**Pre–Batch 5 readiness**) |
| — | [130–134](./130-batch-3-c2-communication-report.md) (**Batch 3 C2 reports — renumbered 130–134 post-integration**) |
| — | [135-i2-002-integration-report](./135-i2-002-integration-report.md) (**I2-002 combined branch integration**) |
| — | [136-i2-003-database-correction-preparation](./136-i2-003-database-correction-preparation.md) (**I2-003 DB package — apply gated**) |
| — | [137-i2-004-staging-fixture-expansion-report](./137-i2-004-staging-fixture-expansion-report.md) (**I2-004 wp000f fixtures — seed gated**) |
| — | [138-i2-005-runtime-fixture-guide](./138-i2-005-runtime-fixture-guide.md) (**I2-005 browser handoff**) |
| — | [139-i2-005-functional-acceptance-report](./139-i2-005-functional-acceptance-report.md) (**I2-005 conditional acceptance**) |
| — | [140-i2-006-performance-native-parity-report](./140-i2-006-performance-native-parity-report.md) (**I2-006 performance + parity — conditional**) |
| — | [141-i2-007-phase-2-closure-report](./141-i2-007-phase-2-closure-report.md) (**I2-007 Phase 2 closure + Phase 3 handoff**) |
| — | [142-batch5-independent-integration-audit](./142-batch5-independent-integration-audit.md) (**Batch 5 independent audit — no code changes**) |
| — | [143-i2-008-correction-report](./143-i2-008-correction-report.md) (**I2-008 audit corrections + acceptance**) |
| — | [144-p3-000-phase-3-preparation-report](./144-p3-000-phase-3-preparation-report.md) (**P3-000 visual prep — PO gate before Batch 1**) |

**Integration branch (local):** `phase2/backend-integration` @ worktree `trade-journal-phase2-integration` (parents: main `276a744a` + Batch 3 `bfa038b3`). Latest acceptance — doc **143** §16 (after hotfix **`6cf23ee7`**).

**Phase 3 branch (local):** `phase3/visual-refinement` @ worktree `trade-journal-phase3` — starts @ **`b7452ac8`**; preparation doc **144**.

**Staging RPC inventory export (database-verified):** `supabase/staging/artifacts/wp000e-staging-rpc-inventory.txt` (86 `rpc_v1` / `rpc_v2` overload rows).

### Phase 2 implementation progress

| Package | Status |
|---------|--------|
| P2-001 | **Complete** — [109](./109-p2-001-implementation-report.md) |
| P2-002 | **Complete** — [110](./110-p2-002-implementation-report.md) (flags OFF default; staging RPC + MF-001 anchors verified) |
| P2-003 | **Complete** — [111](./111-p2-003-implementation-report.md) (Trades List V2; env isolation fixed; build verified) |
| P2-004 | **Complete** — [112](./112-p2-004-implementation-report.md) (full-history retirement on journal surfaces; staging verified) |
| P2-005 | **Complete** — [113](./113-p2-005-implementation-report.md) (comparison RPC, psychology V2 scope, fetch-all policy; browser checklist) |
| S2-001 | **Complete** — [115](./115-s2-001-implementation-report.md) (feed V2 pagination hardening, staging social RPC verify, messaging reconciliation) |
| S2-002 | **Complete** — [116](./116-s2-batch2-implementation-report.md) (profile tab RPCs) |
| S2-003 | **Complete** — [117](./117-s2-003-implementation-report.md) (stories retrieval, viewer contexts, signed media, clips engagement dedupe) |
| S2-004 | **Complete** — [118](./118-s2-004-implementation-report.md) (explore bootstrap apply, pagination, search, room seed) |
| S2-005 | **Complete** — [119](./119-s2-005-batch2-completion-report.md) (integrated social state, block/follow propagation, Batch 2 closure) |
| E2-001 | **Complete (client)** — [122](./122-e2-001-implementation-report.md) (prop firm bootstrap wiring, financial invalidation; staging RPC trades grant **blocked**) |
| E2-002 | **Complete (client)** — [123](./123-e2-002-implementation-report.md) (analyst coach history + persist-turn reconcile, psychology recovery, AI cache invalidation; staging verify **pass**) |
| E2-003 | **Complete (client)** — [124](./124-e2-003-implementation-report.md) (backtest/vault caches, trading rules column parity + compliance gate, save guard; staging verify **pass**) |
| E2-004 | **Complete (client)** — [125](./125-e2-004-implementation-report.md) (broker session cache, link eligibility, import guard/reconcile, CSV + dashboard import bumps; staging verify **pass**) |
| E2-005 | **Complete (client)** — [126](./126-e2-005-implementation-report.md) (settings profile/privacy/subscription reconcile, billing logout caches, affiliate repository wiring; staging verify **pass**) |
| E2-006 | **Complete (client)** — [127](./127-e2-006-implementation-report.md) (progression mutation reconcile, achievement invalidation on trade/import, checklist refresh; staging verify **pass**) |
| E2-007 | **Batch 4 closure** — [128](./128-e2-007-batch4-closure-report.md) (integrated acceptance, logout Batch 4 caches, regression + build; prop firm RPC **db_blocked** on staging) |
| Batch 3 C2 | **Integrated (client)** — [135](./135-i2-002-integration-report.md) (rooms/activity merged; DB/runtime blockers unchanged) |
| I2-001 | **Checkpoints** — main `276a744a`, Batch 3 `bfa038b3` |