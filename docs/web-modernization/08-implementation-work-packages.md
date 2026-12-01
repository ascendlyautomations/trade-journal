# Audit 08 — Implementation Work Packages

**Date:** 2025-11-30

**ID format:** `WP-###`  
**Complexity:** XS / S / M / L / XL  
**Classification:** [07-implementation-guardrails.md](./07-implementation-guardrails.md) Class A–D

---

## Phase 0 — Readiness

### WP-000 — Modernization readiness & staging isolation

| Field | Value |
|-------|-------|
| **Objective** | Prove staging ≠ prod; baseline git; RTV schedule |
| **Findings** | MF-016, MF-022, RTV-01–02, SEC-ENV-001 |
| **Prerequisites** | None |
| **Scope** | Document Vercel/Supabase URLs; tag baseline; secrets checklist (names only); assign test accounts |
| **Exclusions** | Feature code; flag changes |
| **Files** | `docs/web-modernization/09-implementation-progress.md` updates only; optional `docs/web-modernization/08-staging-env.md` if created |
| **Class** | D (docs) |
| **Effort** | S — 16–24 eng h, 16–24 verify h |
| **Tests** | Manual URL comparison |
| **Acceptance** | Written staging isolation sign-off; baseline SHA recorded |
| **Rollback** | N/A |
| **Approvals** | Ops/product |

### WP-001 — Implementation protection automation

| Findings | MF-016 (process) |
| **Objective** | CI fail on `native-ios/`, migrations without label |
| **Scope** | Add GitHub workflow per 07 guardrails **proposal** |
| **Class** | D (CI config — **first code repo change**, still no app logic) |
| **Effort** | S — 8–16 h |
| **Acceptance** | PR touching `native-ios/` fails CI |

### WP-002 — Performance & RPC baseline capture

| Findings | MF-022, RTV-03, RTV-02 |
| **Objective** | HAR at 1440×900 + 390×844; JWT benchmark script where safe |
| **Scope** | Manual playbook execution; store artifacts under `docs/` or secure storage — **no secrets in git** |
| **Effort** | M — 12 eng, 24 verify |
| **Acceptance** | Baseline doc updated with **measured** cold load counts (T1 account) |

---

## Phase 1 — Foundation

### WP-010 — Global design tokens (UX-B1)

| Findings | MF-008, UX-011–016 |
| **Objective** | Migrate dashboard/trades/social glass to `--tt-*` |
| **Routes** | `/dashboard`, `/trades`, feed, prop firm |
| **Files** | `authenticatedAppearance.css`, `dashboardCanvas.css`, `tradesNativeTheme.css`, `socialDesktopTheme.css`, consumers |
| **Class** | D |
| **Desktop/Mobile** | Both |
| **Effort** | M — 40–60 eng, 16 verify |
| **Acceptance** | Light mode RTV on 5 routes; no new hardcoded `white/5` on touched files |
| **Rollback** | Git revert |

### WP-020 — Session bootstrap ownership

| Findings | MF-004, P-10, RF-008 |
| **Objective** | Staging: enable `session`; remove duplicate badge/unread fetches |
| **RPC** | `rpc_v1_session_bootstrap` |
| **Files** | `UserProfileProvider.tsx`, `Navbar.tsx`, `dataPrefetch.ts`, `sessionBootstrapRepository.ts` |
| **Class** | C |
| **Flags** | `NEXT_PUBLIC_BACKEND_V2_SESSION=1` staging only |
| **Effort** | M — 32–48 eng |
| **Acceptance** | Single session RPC on login; navbar badges from cache |
| **Rollback** | Env `=0` + redeploy |
| **iOS** | S smoke |

### WP-021 — Sign-out & multi-tab hardening

| Findings | MF-018, SEC-081 |
| **Scope** | Abort in-flight on sign-out; optional BroadcastChannel auth — **only if RTV proves need** |
| **Class** | C |
| **Effort** | S–M |

### WP-022 — Realtime coordinator skeleton

| Findings | MF-010, ST-014 |
| **Scope** | `lib/realtime/feedCoordinator.ts` ref-count pattern; no behavior change day 1 |
| **Class** | C |
| **Effort** | M |

---

## Phase 3 — Journal core (coordinated plan §12)

### WP-030 — Shared analytics loader module

| Findings | MF-001, MF-003, MF-020, RF-005, ST-001 |
| **Objective** | `lib/analytics/webAnalyticsLoader.ts` (name TBD): V3 bootstrap, calendar range, revision poll |
| **RPC** | `rpc_v1_analytics_dashboard_bootstrap_v3`, chart RPCs, `rpc_v1_analytics_revision`, calendar V2 |
| **Exclusions** | No SQL; no RPC signature changes |
| **Files** | New module + tests; **no** page switch yet |
| **Class** | C |
| **Effort** | L — 60–80 eng |
| **Acceptance** | Decoder tests pass; staging RPC 200 RTV-02 |
| **Rollback** | Remove module unused |

### WP-031 — Dashboard V3 presentation

| Findings | MF-001, P-01, UX-030–032 |
| **Prerequisites** | WP-030, numeric parity plan signed |
| **Objective** | Replace `DashboardCharts` trade-cache source with loader output |
| **Flags** | Staging: add web env for V3 consumption; pair `dashboard` carefully |
| **Files** | `app/(app)/dashboard/page.tsx`, `DashboardCharts.tsx`, `MobileWebDashboard*` data props |
| **Class** | C/D |
| **Effort** | XL — 80–120 eng |
| **Acceptance** | RTV-05 parity within contract rules; cached-first paint |
| **Rollback** | Flag OFF + revert UI |
| **Coexistence** | Legacy trade warm **gated** when V3 active |

### WP-032 — Calendar Analytics V2

| Findings | MF-001, P-02, RTV-06 |
| **Prerequisites** | WP-030 |
| **RPC** | `rpc_v1_analytics_daily_range_bootstrap`, day trades RPC |
| **Files** | `app/calendar/page.tsx`, mobile calendar components |
| **Effort** | L — 50–70 eng |
| **Acceptance** | Month/day totals match iOS staging |

### WP-033 — Trades list V2 + pagination

| Findings | MF-002, P-04, RF-001 |
| **Prerequisites** | WP-030 (shared invalidation) |
| **RPC** | `rpc_v1_trades_list_bootstrap_v2` |
| **Objective** | Remove default `fullHistory: true`; paginate |
| **Trace** | Keep `appDataCache` for: edit/delete, broker RT, scorecard hooks until WP-090 |
| **Files** | `trades/page.tsx`, `MobileWebTradesSurface.tsx`, `useAppDataCache.ts`, repositories |
| **Effort** | L — 60–90 eng |
| **Acceptance** | T2 load: bounded requests; trade detail still works |

### WP-034 — Trade mutation propagation

| Findings | MF-024, SM-001, SM-010 |
| **Prerequisites** | WP-030 |
| **Objective** | Central `invalidateJournalAfterTradeMutation()` → revision + bootstrap bump |
| **Files** | `saveManualTrade.ts`, `deleteTrade.ts`, import handlers |
| **Effort** | M |
| **Acceptance** | Audit 06 scenarios R2, R3 |

### WP-035 — Dashboard journal UX (UX-B3)

| Findings | MF-008, UX-B3 bundle |
| **Prerequisites** | WP-031 functional |
| **Class** | D |
| **Effort** | L |
| **Acceptance** | Responsive matrix §16 on dashboard |

---

## Phase 4 — Messaging

### WP-050 — Messaging bootstrap hardening | MF-004 subset | C | M |

### WP-051 — messageThreads thread path | MF-005 | `messages/[id]/page.tsx` | C | L |

### WP-052 — Unread single writer | MF-015 | WP-051 + local patch | C | M |

---

## Phase 5 — Social

### WP-060 — feedRotatingRank staging | MF-014 | C | S |

### WP-061 — Engagement store | MF-007 | C | L |

### WP-062 — Stories refresh policy | MF-025 | C | M |

### WP-063 — Feed RT coordinator | MF-010 | C | M |

### WP-064 — Feed desktop layout | PD-FEED | D | M |

---

## Phase 6 — Profiles

### WP-070 — Profile bootstrap flags | P-03 area | C | M |

### WP-071 — Trade Summary V2 on profile | MF-012 | C | L |

### WP-072 — Explore + leaderboard curve | MF-013 | C | M |

---

## Phase 7 — Trade Rooms

### WP-080 — rooms bootstrap staging | MF-006 | C | L |

### WP-081 — Room live channel cleanup | RT-014 | C | M |

### WP-082 — Community page decomposition | MF-006, RF-010 | C | XL |

---

## Phase 8–11

### WP-090 — Prop firm / extended journal | C | L |

### WP-100 — Settings layout extraction | MF-011 | D/C | XL |

### WP-102 — Broker UI (Tradovate polish; Rithmic PD-gated) | MF-019 | C | L |

### WP-110 — Activity, parity gaps, admin RTV | MF-013, MF-017 | C | M |

### WP-120 — Release candidate & prod flag matrix | All RTV | | L |

---

## §12 Journal migration sequence (WP-030–035)

| Step | Action | Legacy path |
|------|--------|-------------|
| 1 | Ship WP-030 decoders + staging RPC RTV | Unchanged UI |
| 2 | WP-034 invalidation helpers | Both paths |
| 3 | WP-031 dashboard reads V3 when **staging flag ON** | Parallel: trade cache for non-metric widgets |
| 4 | WP-032 calendar RPC | Client month sum **off** when flag ON |
| 5 | WP-033 trades list V2; **narrow** `fullHistory` to explicit routes (detail, export) | `appDataCache` window for mutations |
| 6 | Parity gate RTV-05/06 | Block prod until pass |
| 7 | Disable redundant `analyticsHistory` warm | `dataPrefetch` gated |
| 8 | WP-035 visual | — |

**Consumers still needing raw trades (until later WP):** Quick trade form, CSV import review, scorecard builder (partial), psychology reports, prop firm legacy page, broker enrichment, trade detail owner read.

**Do not** delete `ensureFullTradesHistory` until WP-090 traces complete.

---

## Work package count

**28** primary packages + sub-tasks in acceptance docs. Progress tracked in [09-implementation-progress.md](./09-implementation-progress.md).