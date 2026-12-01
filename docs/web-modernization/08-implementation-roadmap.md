# Audit 08 — Consolidated Web Modernization Implementation Roadmap

**Date:** 2025-11-30  
**Status:** Investigation program **complete** — **IMP-01 in progress** (UI/UX-first shell; verification pending)

This document is the master plan. Detail lives in companion files listed in [README](./README.md#audit-08--implementation-planning).

---

## 0. Investigation completeness

| Audit | Deliverables | Status |
|-------|--------------|--------|
| 00 | `00-protection-rules.md` | ✅ Complete |
| 01 | `01-application-inventory.md` | ✅ Complete |
| 02 | `02-ios-web-parity.md` | ✅ Complete |
| 03 | `03-data-architecture.md`, `03-rpc-inventory.md`, `03-flag-readiness.md` | ✅ Complete |
| 04 | `04-performance.md`, `04-performance-baseline.md`, `04-runtime-verification.md` | ✅ Complete — **no current browser HAR** |
| 05 | `05-ui-ux-responsive.md`, `05-design-system.md`, `05-component-inventory.md` | ✅ Complete — **no screenshots** |
| 06 | `06-state-realtime.md`, `06-state-ownership.md`, `06-realtime-inventory.md`, `06-mutation-impact-matrix.md` | ✅ Complete |
| 07 | `07-security-isolation.md`, `07-protected-dependency-registry.md`, `07-implementation-guardrails.md`, `07-ios-regression-checklist.md` | ✅ Complete |

**Unresolved blockers (not fabricated):** [08-verification-release-plan.md](./08-verification-release-plan.md) §RTV; **SEC-ENV-001** staging isolation; effective prod flags **RTV-01**; analytics numeric parity **RTV-05/06**.

---

## 1. Product objectives

Authenticated TradeTraxs Web becomes **Web V2** — a **full visual and UX redesign** ([10-web-v2-product-direction](./10-web-v2-product-direction.md)) — that:

- Uses **native iOS V1.1** as the **product reference** for hierarchy, workflows, and metric importance (read-only inspection).
- Treats **Web V1 as engineering reference only** — no obligation to preserve legacy presentation.
- Consumes **server-authoritative** analytics (V3, calendar V2, trades list V2, trade summary V2) when data work runs under **IMP-12**; UI may ship ahead where semantics already match.
- **Desktop:** space-aware layouts with iOS information priorities; **mobile web:** native-aligned patterns.
- Modernizes **responsive** desktop + mobile together.
- Preserves web-exclusive features, privacy, entitlements, and **shipping iOS** behavior.
- Changes **Class C/D** web code only unless a separate program approves Class B/A work.

---

## 2. Final target architecture (consolidated)

```mermaid
flowchart TB
  subgraph presentation [Presentation — Class D]
    Shell[App shell + tokens]
    Desk[Desktop layouts]
    Mob[MobileWeb variants]
  end
  subgraph state [State — Class C]
    Session[sessionBootstrapCache]
    Journal[journalDataController]
    Eng[engagementPatchLayer]
    Msg[messagingStateModule]
    RTcoord[realtimeCoordinators]
  end
  subgraph data [Data — Class C reuse]
    RPC[backendV2 repositories]
    ADC[appDataCache trades/accounts]
    Hooks[shared feature hooks]
  end
  subgraph security [Security — unchanged B]
    RLS[Supabase RLS]
    BFF[/api routes/]
  end
  Shell --> Hooks
  Hooks --> RPC
  Hooks --> ADC
  Hooks --> Session
  Journal --> RPC
  Journal --> ADC
  Eng --> RTcoord
  Msg --> RTcoord
  RPC --> RLS
  Hooks --> BFF
```

| Layer | Preserve | Extend | Consolidate | Retire (later) |
|-------|----------|--------|-------------|----------------|
| Shell | `WebAppChrome`, tab bar, gates | Tokens, **collapsible sidebar (PD-NAV approved)** | Navbar overflow on mobile / non-shell desktop | — |
| Data | `lib/backendV2/*`, `rpcClient` | Analytics loader module **WP-030** | Dashboard vs cache dual path | Client chart math from full trades |
| Cache | `appDataCache`, bootstrap caches | Revision invalidation | Feed engagement | Unbounded `fullHistory` default |
| Realtime | `notificationRealtime` pattern | Coordinators **SR-B5** | 5× feed channels | Per-cell channels |
| UI | `uiPrimitiveStyles`, `Modal` | Semantic `--tt-*` **WP-010** | `MobileWebDashboard*` metrics | Glass CSS bypass |
| Security | RLS, BFF contracts | CI path guards **WP-001** | — | — |

**Explicit non-goals:** Redux/Zustand, new RPC client, new component library, iOS layout port.

---

## 3. Contradictions resolved

| Topic | Conflict | Resolution | Approval |
|-------|----------|------------|----------|
| Analytics path | Enable `dashboard` flag without V3 (Audit 03) vs chart parity (Audit 02 P-01) | **Never** enable dashboard bootstrap for charts without V3 loader — single journal pack **WP-030–033** | No |
| Performance vs visual order | Audit 04 P0 data vs Audit 05 tokens first | **Phase 0–1** readiness + minimal tokens; **Phase 3** coordinates data+UI for journal | No |
| Realtime hub | iOS single hub vs Audit 06 distributed | **Hybrid coordinators** + ref-count; not monolithic hub | No |
| Navigation | Audit 05 sidebar options vs current top nav | **PD-NAV approved (C)** — IMP-01 shell | **Product** |
| `fullHistory` removal | Performance vs scorecard/psychology deps | **Trace consumers** in **WP-033**; staged migration per [§12](#12-journal-coordinated-plan) | No |
| Trades warm on login | `warmAppDataCaches` always (RF-008) vs session ON | Gate warm paths when `session`+`dashboard` ON (**WP-020**) | No |

---

## 4. Recommended phase order

### 4a. Revised product order (UI/UX-first — 2025-11-30)

**Authoritative for presentation work sequencing.** Performance, session bootstrap, analytics loaders, and Realtime refactors are **deferred** unless required for correctness, security, or a blocking functional defect.

1. Global visual foundation & application shell (**IMP-01** / WP-040) — **in progress**
2. Dashboard (**IMP-02**)
3. Trades, trade details, trade creation (**IMP-03**)
4. Calendar (**IMP-04**)
5. Feed, stories, clips (**IMP-05**)
6. Profiles, Explore, Leaderboard (**IMP-06**)
7. Messaging (**IMP-07**)
8. Trade Rooms (**IMP-08**)
9. Extended journal & analytics (**IMP-09**)
10. Settings, integrations, remaining pages (**IMP-10**)
11. Comprehensive visual & functional verification (**IMP-11**)
12. Deferred performance & data architecture (**IMP-12** — original §4b critical path)

Track status: [09-implementation-progress](./09-implementation-progress.md).

**Within each page IMP (Pass model — approved 2025-11-30):**

| Pass | Scope |
|------|--------|
| **Pass 1** | Redesign + essential functionality (per [10-web-v2-product-direction](./10-web-v2-product-direction.md) §9) |
| **Pass 2** | Cross-page refinement — [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md) |
| **Pass 3** | Numeric RTV, data architecture, release — IMP-11 / IMP-12 |

**Methodology:** [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md). **Dashboard Pass 1 audit:** IMP-02G complete → IMP-03 next.

### 4b. Original dependency-critical path (deferred infrastructure-first)

Preliminary Audit 03 bundle order; **retained** for data/performance work under **IMP-12**. Not the current product implementation order.

| Order | Phase | Rationale |
|-------|-------|-----------|
| **0** | Safety & baseline **WP-000–002** | **SEC-ENV-001**, RTV tooling, baseline commit — blocks credible perf/analytics claims |
| **1** | Foundation **WP-010–022** | Tokens (enables light mode), session ownership, invalidation helpers, RT coordinator skeleton |
| **2** | Shell **WP-040–042** | After **PD-NAV** or explicit “keep top nav” |
| **3** | **Journal core** **WP-030–035** | P0 correctness + RF-001/002/005; unlocks most user value |
| **4** | Messaging **WP-050–052** | Independent after session; high engagement |
| **5** | Feed/social **WP-060–064** | Engagement store; depends on tokens not journal |
| **6** | Profiles/discovery **WP-070–072** | Trade Summary V2, explore flag |
| **7** | Trade Rooms **WP-080–082** | High risk; after rooms flag RTV |
| **8** | Extended analytics **WP-090** | Prop firm, psych — reuses journal foundation |
| **9** | Settings/brokers **WP-100–102** | Rithmic **PD-RITHMIC** |
| **10** | Remaining parity **WP-110** | AI, activity, admin-adjacent |
| **11** | Release **WP-120** | Regression, flags prod matrix |

**Critical path:** WP-000 → WP-030 → WP-031 → WP-033 → (parallel WP-010) → WP-032 → numeric parity gate → staging flags → prod.

**Parallelizable:** WP-010 (tokens) with WP-030 (loader scaffolding); WP-050 messaging after WP-020 session; WP-060 feed engagement after WP-022 RT skeleton.

**Combined bundles:** Journal Phase 3 = old Audit 03 “Analytics pack” + Audit 04 RF-001/002 + Audit 06 SR-B2 + Audit 05 UX-B3.

---

## 5. Implementation phases (summary)

See [08-implementation-work-packages.md](./08-implementation-work-packages.md) for WP IDs.

| Phase | Milestone ID | Deployable? |
|-------|--------------|-------------|
| 0 | M0 — Readiness | No (process) |
| 1 | M1 — Foundation | Yes (low risk Class D/C) |
| 2 | M2 — Shell | Yes |
| 3 | M3 — Journal | Yes (flag-gated) |
| 4 | M4 — Messaging | Yes |
| 5 | M5 — Social | Yes |
| 6 | M6 — Profiles | Yes |
| 7 | M7 — Rooms | Staging-first |
| 8–11 | M8–M11 | Incremental |

---

## 6. Critical path diagram

```mermaid
flowchart LR
  WP000[WP-000 Staging isolate]
  WP001[WP-001 CI guards]
  WP030[WP-030 Analytics loader]
  WP031[WP-031 Dashboard V3 UI]
  WP033[WP-033 Trades V2 list]
  WP032[WP-032 Calendar V2]
  PARITY[RTV Analytics parity]
  PROD[Controlled prod flags]
  WP000 --> WP001
  WP001 --> WP030
  WP030 --> WP031
  WP030 --> WP033
  WP030 --> WP032
  WP031 --> PARITY
  WP032 --> PARITY
  PARITY --> PROD
```

---

## 7. Effort estimates (one primary dev + Cursor)

| Scenario | Calendar | Notes |
|----------|----------|-------|
| **Optimistic** | ~14–18 weeks | Phases 0–3 only to journal parity + tokens |
| **Expected** | ~22–30 weeks | Through Phase 7 rooms decomposition |
| **Conservative** | ~36–44 weeks | Full parity Phase 10–11 |

| Phase | Eng hours (range) | Verify hours |
|-------|-------------------|--------------|
| 0 | 24–40 | 16–32 |
| 1 | 60–100 | 24–40 |
| 2 | 80–140 | 40–60 |
| 3 | 200–320 | 80–120 |
| 4–7 | 400–700 | 160–280 |
| 8–11 | 200–400 | 120–200 |

**Confidence:** Medium — RPC wiring exists; unknowns are parity RTV and community refactor.

---

## 8. Major risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| Prod Supabase on preview | P0 | WP-000 |
| Analytics numeric mismatch | P0 | Parity matrix before prod flags |
| Class B accidental edit | P0 | WP-001 + gates |
| Community monolith refactor | P1 | WP-082 incremental |
| Dual data paths during migration | P1 | Feature flags + legacy retention |
| Product nav indecision | P2 | Default keep top nav |

---

## 9. Recommended first work package

**[WP-000 — Modernization readiness & staging isolation](./08-implementation-work-packages.md#wp-000--modernization-readiness--staging-isolation)** (not application feature code).

**Why first:** **SEC-ENV-001**, **RTV-01/02**, and baseline capture are prerequisites for safe flag work and performance claims. Draft prompt: [08-implementation-prompt-template.md](./08-implementation-prompt-template.md#draft-wp-000).

**If readiness done:** First **code** package = **WP-030** (analytics loader module, no prod flags).

---

## 10. Roadmap completeness (§29 checklist)

| Check | Status |
|-------|--------|
| All audit findings mapped | ✅ [08-master-findings-register.md](./08-master-findings-register.md) |
| Work packages with acceptance | ✅ |
| Product decisions registered | ✅ [08-product-decisions.md](./08-product-decisions.md) |
| RTV tracked | ✅ [08-verification-release-plan.md](./08-verification-release-plan.md) |
| Rollback per significant WP | ✅ work packages doc |
| Native iOS protected | ✅ Class rules in each WP |
| Shared backend excluded | ✅ BLK-* separated |
| Gaps | Playwright harness **proposed not installed**; effective prod flags unknown |

**Ready for product approval?** **Conditional** — approve **roadmap process** and **Phase 0**; journal Phase 3 requires **PD-NAV** (non-blocking) and **parity RTV** gates.

---

## 11. Final executive summary (14 questions)

1. **Top problems:** Client-side journal analytics (P-01, RF-002/005), unbounded trades load (RF-001), fragmented state/realtime (ST-001, ST-003), theme/UX debt (UX-011/016), large monolith pages (community, messages, settings).
2. **Reuse:** `lib/backendV2/*`, `appDataCache`, repositories, contracts/tests, `uiPrimitiveStyles`, `notificationRealtime` pattern.
3. **Order:** Phase 0 → Foundation → **Journal core** → Messaging → Social → Profiles → Rooms → Rest.
4. **Foundational first:** Staging isolation, CI guards, analytics loader + invalidation, session bootstrap.
5. **Greatest user impact:** Journal dashboard/trades/calendar correctness + performance (Phase 3).
6. **Multi-finding WPs:** **WP-030** (P-01, RF-002/005, ST-001, SM-001), **WP-033** (RF-001, P-04), **WP-052** (P-05, SM-031, ST-031).
7. **Highest risk WPs:** **WP-082** (community), **WP-080** (LiveKit-adjacent UI), prod flag rolls (**WP-120**).
8. **RTV blockers:** RTV-01, 02, 05, 06, 14, 04; no Playwright; no JWT benchmark.
9. **Product decisions:** [08-product-decisions.md](./08-product-decisions.md) — nav, feed width, messages columns, Rithmic web.
10. **Effort:** ~22–30 weeks expected full program; ~6–10 weeks to journal milestone.
11. **iOS protection:** Class A/B rules, iOS checklist on Class B touches, no `native-ios/` edits.
12. **First prompt:** WP-000 staging + baseline + RTV schedule (no feature code).
13. **Roadmap approval:** Conditional yes for investigation closure; implementation gated on Phase 0.
14. **Before implementation:** Confirm staging Supabase, record baseline commit, assign RTV owner, approve Phase 0 WP-000.