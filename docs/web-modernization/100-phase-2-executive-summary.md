# Phase 2 — Executive summary

**Date:** 2025-12-04  
**Audit type:** Source + staging database + limited authenticated RPC runtime (no production mutations, no browser HAR)

---

## Why Phase 2 now

Phase 1 delivered Web V2 surfaces while web **defaults** keep most Backend V2 flags **OFF** (`lib/backendV2/flags.ts`). Native iOS Release ships **`productionShippedFlags` ON** for session, dashboard, analytics V3, calendar V2, trades list, profile, rooms, activity, explore, prop firm, and more (`BackendV2FeatureFlags.swift`). Users on production web therefore hit **legacy client aggregation and REST** for flows where iOS already uses **shared RPC bootstraps** — causing parity gaps, duplicate fetches, and manual-refresh behavior documented in Audits 03/04/06.

Continuing visual-only work before closing this gap risks rework when charts, badges, and lists rebind to bootstrap payloads.

---

## Top findings (prioritized)

| ID | Finding | Class | Evidence |
|----|---------|-------|----------|
| **P2-FLG-001** | Web/iOS flag matrix divergence | **Source-verified** | iOS ~20 flags ON Release; web only `feed` + `messages` default ON |
| **P2-RPC-001** | Shared RPC infrastructure exists but under-wired on web | **Source-verified** | `lib/backendV2/*Repository.ts` + caches; pages still call REST when flags OFF |
| **P2-STG-001** | Staging has **84+** `rpc_v1` functions; key bootstraps callable authenticated | **DB + runtime-verified** | Inventory export; smoke test on primary Pro fixture |
| **P2-STG-002** | `rpc_v1_trades_list_bootstrap` **overload ambiguity** blocks naive client calls | **Runtime-verified** | PostgREST error when args omitted |
| **P2-STG-003** | WP-000E `006` grants **broad authenticated DML on all public tables** | **DB-verified** | Staging security debt — tighten in Phase 2, not production pattern |
| **P2-STG-004** | Forward manifest (**98**) still lists repo-only migrations; ledger on staging branch needs PO-approved apply batch | **Doc + policy** | No blind replay |
| **P2-OWN-001** | Session/profile/entitlements split across `UserProfileProvider`, `sessionBootstrapCache`, navbar, prefetch | **Source-verified** | Audit 06 + grep |
| **P2-ANA-001** | Dashboard charts still trade-cache derived; iOS uses **Analytics V3** bootstrap | **Source-verified** | `03-flag-readiness`; RPC exists on staging |
| **P2-FIN-001** | MF-001 numeric parity still **D/unverified** in browser; WP-000E anchors ready | **Fixture-verified totals** | `manifest.json` — 87 trades, PnL **6769.73** |
| **P2-PERF-001** | No fresh authenticated browser baseline; build/tsc pass | **Source + partial runtime** | `dashboard_bootstrap` ~115KB JSON in RPC smoke test |

---

## Staging readiness snapshot

| Capability | Staging function present | Authenticated smoke (primary Pro) |
|------------|-------------------------|-----------------------------------|
| Session bootstrap | Yes | **OK** |
| Dashboard bootstrap | Yes | **OK** (large payload) |
| Feed bootstrap v1 | Yes | **OK** |
| Feed bootstrap v2 (rank) | Yes | Not exercised this audit |
| Analytics dashboard V3 | Yes | **OK** |
| Activity bootstrap | Yes | **OK** |
| Prop firm bootstrap | Yes | **OK** |
| Profile insights bootstrap | Yes | **OK** |
| Calendar bootstrap | Yes (params required) | **Not called** — needs typed args |
| Trades list bootstrap | Yes (2 overloads + v2) | **Failed** — overload resolution |

---

## Recommended strategic sequence (dependency-driven)

1. **Staging contract hardening** — grants, forward migration decision, overload cleanup policy (no prod).  
2. **Session + entitlement single writer** — align web with iOS; enable `session` on staging only.  
3. **Shared analytics loader (V3 + calendar V2)** — one module; dashboard + calendar consume server aggregates.  
4. **Journal list/detail RPC adoption** — trades list v2 / trade summary; mutation invalidation matrix.  
5. **Social/profile/message RPC gaps** — activity, profile bootstrap, messageThreads (already partially wired).  
6. **Controlled flag ladder on staging** — never production big-bang ([74-revised-pass3](./74-revised-pass3-roadmap.md) rollback rule).  
7. **Integrated parity RTV** — MF-001 + performance HAR (Phase 2 exit → Phase 3 polish).

**First implementation package (PO approval):** [108 § P2-001](./108-phase-2-implementation-packages.md#p2-001-staging-contract--session-foundation).

---

## Protection reaffirmed

Native iOS production, shared RPC signatures, production DB/env, and Phase 1 visual code remain protected per [00-protection-rules](./00-protection-rules.md). This audit performed **no** schema changes, flag enables on production, or application commits.