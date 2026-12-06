# 140 — I2-006 Integrated Performance Acceptance and Native iOS Functional Parity

**Date:** 2026-12-06  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase2-integration`  
**Branch:** `phase2/backend-integration`  
**Commit:** `f2c2cc2473e67e05862b520e8163a8d0c106bfe1` (pre-checkpoint; see §22)  
**Parents:** [139-I2-005](./139-i2-005-functional-acceptance-report.md), [107-performance-baseline](./107-phase-2-performance-baseline.md), [02-ios-web-parity](./02-ios-web-parity.md)

---

## 1. Executive acceptance verdict

| Gate | Verdict |
|------|---------|
| Staging isolation + fixture anchors | **PASS** — `staging:i2-006-probes` |
| Financial parity (primary wp000e + V3 RPC) | **PASS** — anchors **87** / **6769.73** / MF1-01 **250.50** |
| RPC-layer legacy vs Backend V2 comparison | **PASS** — measured payload reduction on dashboard + trades paths |
| Production local build (`npm run build`) | **PASS** |
| Automated regression (Backend V2 + Phase 2) | **PASS** — §18 |
| Production-mode browser route timing | **PARTIAL** — shell heading readiness captured; Supabase request dedupe in browser **not instrumented** (see §2) |
| Legacy vs V2 browser flag ladder | **UNAVAILABLE** — single build with default flags only |
| Native iOS runtime regression | **NOT EXECUTED** — contract parity static only |
| Cross-platform live synchronization | **NOT EXECUTED** |
| Dual-session realtime browser | **NOT EXECUTED** (inherited I2-005) |

**Overall:** **CONDITIONAL PASS** for Phase 2 performance measurement package and **shared-contract** native parity; **not** full production browser HAR acceptance or native runtime sign-off. Safe to hand off **I2-007** (Phase 2 closure prep) with documented gaps.

---

## 2. Reproducible measurement methodology

| Field | RPC probes (`staging:i2-006-performance`) | Browser (`staging:i2-006-browser`) |
|-------|------------------------------------------|--------------------------------------|
| Application commit | `git rev-parse HEAD` | same |
| Browser | n/a | Chromium Headless 149 (Playwright) |
| Viewport | n/a | 1440×900 |
| Fixture | `wp000e` `primary_pro` | same |
| Feature flags | RPC layer n/a; web build defaults | `feed`/`messages` ON; analytics V3 OFF unless env baked |
| Network | Dev machine → staging Supabase | Local `next start` → staging Supabase |
| Repetitions | 5 (override `I2_006_REPS`) | 2 (`I2_006_BROWSER_REPS`) |
| Cache | Warm Supabase session; repeated RPC per rep | Injected GoTrue session; warm = immediate `goto` revisit |
| Primary metric | RPC median ms + JSON byte length | Time to route heading visible |
| Artifacts | Sanitized JSON stdout only | No HAR retained |

**Commands**

```bash
TRADETRAXS_ENV=staging npm run staging:i2-006-probes
# Browser (after `npm run build`):
HOSTNAME=127.0.0.1 PORT=3010 npm run start
TRADETRAXS_ENV=staging npm run staging:i2-006-browser
```

**Limits:** Browser script does not yet attribute Supabase traffic (requests complete before observer wiring in headless run). Use RPC probes for request/byte comparisons. Do not compare isolated RPC ms to full browser ms directly.

---

## 3. Staging isolation verification

| Check | Result |
|-------|--------|
| Project ref | `vasclfbyzwlhngbiwiaq` |
| Production `fobudrkniacatvilbofw` | **Blocked** (env guards) |
| I2-003 corrections | **Present** (`staging:i2-003-verify`) |
| wp000f expansion | **Present** (`staging:i2-004-verify`) |
| WP-000E anchors post probes | **87** trades, **6769.73** P&L |
| External integrations | Not activated |

---

## 4. I2-005 defects affecting measurement

| Defect | Impact on I2-006 |
|--------|-------------------|
| No authenticated browser E2E matrix (I2-005) | Performance acceptance uses **new** Playwright harness; not full PO HAR matrix |
| Dual-session DM realtime not browser-verified | Realtime subscription counts **not** measured in browser |
| Feed rotating rank / batch C migrations | Feed V2 rank path **not** benchmarked |
| Change Share hotfix not merged | Broadcast lifecycle still outstanding |

Benchmarks exclude known-broken surfaces; feed rank and browser RTV gaps are called out rather than treated as pass.

---

## 5. Legacy versus Backend V2 (RPC layer, primary_pro)

| Path | Legacy (median) | Backend V2 (median) | Legacy bytes | V2 bytes |
|------|-----------------|---------------------|--------------|----------|
| Dashboard data plane | `profiles` REST + `rpc_v1_trades_owner_rows` (**2** calls, **~68** ms, **~144 KB**) | `session_bootstrap` + `analytics_dashboard_bootstrap_v3` (**~123** ms, **~16.5 KB**) | 144,023 | 16,525 |
| Trades first screen | Full owner rows (**~144 KB**) | `trades_list_bootstrap_v2` page 1 (**~33 KB**, **~104** ms) | 144,023 | 33,115 |

**Functional equivalence (RPC JSON):** Dashboard V3 `net_pnl` **6769.73**, trade count **87** — matches wp000e anchors.

**Warm navigation:** Browser revisit medians **82–106** ms to heading (§6); RPC warm reps not separately isolated.

**Remaining limitation:** Default web build still uses client trade cache for dashboard charts when `dashboardAnalyticsV3` flag OFF — browser UX may not exercise V3 path without staging flag ladder.

---

## 6. Cold and warm route measurements (production local build)

Headless Chromium, injected session, median ms to **page heading** visible:

| Route | Cold median | Range | Warm median | Range |
|-------|-------------|-------|-------------|-------|
| Auth → dashboard | 519 | — | — | — |
| `/dashboard` | 105 | 98–112 | 93 | 82–103 |
| `/trades` | 136 | 99–172 | 101 | 96–106 |
| `/calendar` | 112 | 88–136 | 91 | 89–92 |
| `/feed` | 129 | 92–165 | 92 | 86–98 |
| `/messages` | 102 | 72–132 | 74 | 70–77 |
| `/community` | 127 | 75–178 | 82 | 79–85 |
| `/notifications` | 96 | 74–118 | 79 | 72–86 |

**Proposed targets (PO):** p50 heading-ready **< 250** ms warm, **< 600** ms cold on fixture account (1440×900, prod build, staging API). No approved program target existed previously.

---

## 7. RPC benchmark medians (staging, n=5)

| RPC | Median ms | Range | ~JSON bytes |
|-----|-----------|-------|-------------|
| `rpc_v1_session_bootstrap` | 77 | 51–83 | 2,705 |
| `rpc_v1_analytics_dashboard_bootstrap_v3` | 88 | 60–90 | 13,820 |
| `rpc_v1_trades_list_bootstrap_v2` (p1) | 104 | 93–108 | 33,115 |
| `rpc_v1_calendar_bootstrap` (2025-10) | 63 | 58–108 | **106,027** |
| `rpc_v1_analytics_daily_range_bootstrap` | 48 | 35–82 | 428 |
| `rpc_v2_messaging_bootstrap` | 52 | 46–102 | 3,207 |
| `rpc_v1_feed_bootstrap` | 214 | 206–293 | 1,167 |
| `rpc_v1_prop_firm_bootstrap` | 45 | 43–76 | 9,790 |
| `rpc_v1_trade_rooms_home_bootstrap` | (see probe log) | | |
| `rpc_v1_activity_bootstrap` | (see probe log) | | |
| `rpc_v1_profile_bootstrap` | (see probe log) | | |

**Bottleneck:** `calendar_bootstrap` payload remains **~106 KB** for Oct 2025 month on fixture user — prioritize calendar V2 / daily-range path when flag ladder ON (aligned with [107](./107-phase-2-performance-baseline.md) rank #3).

---

## 8. Realtime subscription measurements

| Scenario | Count | Status |
|----------|-------|--------|
| Login / startup | — | **Not measured** (browser harness) |
| Messages mounted | — | **Not measured** |
| Trade room open | — | **Not measured** |
| Activity | — | **Not measured** |

**Contract:** `conversation_member_preferences` publication verified in I2-005. Lifecycle acceptance remains **I2-007 / PO browser** scope.

---

## 9. Cache and memory findings

| Area | Finding | Class |
|------|---------|-------|
| Session bootstrap cache | Wired; active when `session` flag ON | **S** |
| Trades list V2 | Page 1 bounded vs owner-rows full journal | **R** verified |
| Dashboard with V3 OFF | Client `ensureAnalyticsTradesHistory` still dominant legacy path | **S** (source + RPC compare) |
| Logout / account switch | Phase 2 integration tests pass cache clears | **R** |

No unbounded cache growth observed in automated tests; browser memory not profiled.

---

## 10. Financial parity results

| Check | Expected | Observed | Source |
|-------|----------|----------|--------|
| Trade count | 87 | 87 | V3 dashboard metrics |
| Total net P&L | 6769.73 | 6769.73 | V3 + `staging:wp000e-verify` |
| MF1-01 P&L | 250.50 | 250.50 | `rpc_v1_trade_owner_read` |
| wp000f trade rows | 12 | 12 (SQL) | `staging:i2-004-verify` |
| Secondary user V3 rollup | 693–694 class | **0** on `all` preset | Probe limitation — secondary trades not in combined preset; SQL counts authoritative |

**Blockers:** None for primary anchors. Secondary dashboard preset scope needs fixture RTV for cross-user journal parity (product/fixture, not formula change).

---

## 11. Native iOS functional parity matrix (summary)

Static read-only comparison (`BackendV2Versioning.swift` vs `lib/backendV2/versioning.ts`, flags, route wiring). Full historical matrix: [02-ios-web-parity](./02-ios-web-parity.md).

| Domain | Classification | Notes |
|--------|----------------|-------|
| Session bootstrap | **Partial parity** | iOS ON by default; web OFF — latency + duplicate hydration risk |
| Dashboard analytics V3 | **Shared contract verified** | Web UI uses V3 when flag ON; default OFF → client charts |
| Calendar analytics V2 | **Partial parity** | RPC exists; web calendar often trade-cache backed |
| Trades list V2 | **Functional parity verified** (RPC) | Web flag OFF default |
| Feed / messages | **Functional parity verified** | Defaults ON both platforms |
| Message threads | **Partial parity** | iOS ON; web OFF |
| Trade rooms / activity | **Partial parity** | Web flags OFF default; wp000f + I2-003 enable staging RTV |
| Prop firm bootstrap | **Functional parity verified** (RPC) | Post I2-003 definer |
| Profile / explore / leaderboard | **Partial parity** | iOS ON; web flags OFF or unwired |
| AI / broker / billing | **External / mock blocked** | BFF + env |
| Voice / LiveKit / OBS | **Mock verified** (web tests) | No staging voice |
| Admin | **Intentional web superset** | |

**RPC registry:** 35 web names ⊆ 51 iOS names — `staging:i2-006-rpc-parity` (16 iOS-only, expected).

---

## 12. Native contract compatibility

| Area | Result |
|------|--------|
| Shared bootstrap RPC names | **Compatible** — web ⊆ iOS |
| I2-003 room message row predicate | **Compatible** — native unchanged |
| Prop firm bootstrap definer | **Compatible** |
| Messaging V2 bootstrap | **Both platforms reference** |
| wp000e / wp000f fixtures | **Do not break** native argument shapes |

---

## 13. Native runtime verification

| Mode | Result |
|------|--------|
| TestFlight / staging native app | **Not executed** — would require PO device config; no native source changes authorized |
| Contract-level | **PASS** per §12 |

---

## 14. Cross-platform synchronization

**Not executed.** Shared DB persistence assumed only for fixture reads. Mutable cross-device scenarios deferred to I2-007 / PO.

---

## 15. External integration acceptance boundaries

| Integration | Staging verification | Blocks prod? |
|-------------|---------------------|--------------|
| LiveKit / OBS / browser broadcast | Mock lifecycle tests (153) | Yes — env + manual RTV |
| Tradovate / Rithmic | Not connected | Yes |
| Stripe / Apple IAP | Mock / UI only | Yes |
| OpenAI | Mock / BFF | Yes |
| Email / push | Not activated | Yes |
| Change Share hotfix | Not merged | Release dependency |

---

## 16. Confirmed defects (performance / parity)

| ID | Severity | Description |
|----|----------|-------------|
| I2-006-PERF-01 | P2 | `calendar_bootstrap` ~106 KB month payload on fixture |
| I2-006-PERF-02 | P2 | Default web flags skip V3 dashboard path despite RPC parity |
| I2-006-PERF-03 | P3 | Browser harness lacks Supabase request attribution |
| I2-006-PARITY-01 | P2 | `messageThreads` OFF on web vs iOS ON |
| I2-006-PARITY-02 | P3 | 16 iOS-only RPCs not in web versioning map (expected gaps) |

No material financial formula defects found.

---

## 17. Corrections implemented (this package)

| Change | Purpose |
|--------|---------|
| `i2-006-performance-probes.mjs` | Repeatable RPC timing + legacy/V2 byte compare + financial anchors |
| `i2-006-browser-routes.mjs` | Production-mode route heading timings |
| `i2-006-rpc-contract-parity.mjs` | iOS/web RPC registry diff |
| `i2-006-acceptance-probes.mjs` | Aggregated gate |
| `i2-006.rpcContractParity.test.ts` | Regression guard for web ⊆ iOS RPC names |
| `package.json` scripts | `staging:i2-006-*` |

No protected RPC/SQL/native changes.

---

## 18. Regression test results

| Command | Result |
|---------|--------|
| `staging:i2-006-probes` | **PASS** |
| `staging:i2-006-performance` | **PASS** |
| `staging:i2-006-rpc-parity` | **PASS** |
| `staging:i2-006-browser` | **PASS** (partial metrics) |
| `test:backend-v2` | **379/379** |
| `test:phase2-integration` | **6/6** (incl. I2-006 parity test) |
| `npx tsc --noEmit` | **PASS** |
| `npm run build` | **PASS** |

I2-005 suite items (`test:batch3-c2*`, `test:livekit-phase0`, etc.) remain green from [139](./139-i2-005-functional-acceptance-report.md); not re-run exhaustively in this session except Backend V2 + phase2 integration.

---

## 19. Performance acceptance matrix (route-level)

| Route | Legacy req (modeled) | V2 req (modeled) | Legacy bytes | V2 bytes | Cold browser p50 | Warm browser p50 | Dup req | RT subs | Equivalence | Verdict |
|-------|---------------------|------------------|--------------|----------|------------------|------------------|---------|---------|-------------|---------|
| Startup | REST+rows | session+V3 | ~144k | ~16k | 519 ms | — | — | — | Primary P&L match | **Conditional** |
| Dashboard | client cache | V3 if flag | ~144k | ~16k | 105 ms | 93 ms | TBD | TBD | RPC match | **Conditional** |
| Trades | owner rows | list v2 p1 | ~144k | ~33k | 136 ms | 101 ms | TBD | — | RPC pagination | **Pass** |
| Calendar | cache / bootstrap | daily range | ~106k bootstrap | ~0.4k range | 112 ms | 91 ms | — | — | Partial | **Conditional** |
| Feed | v1 bootstrap | v2 rank N/A | ~1k | — | 129 ms | 92 ms | — | — | Partial | **Conditional** |
| Messages | v2 | v2 | ~3k | ~3k | 102 ms | 74 ms | — | TBD | RPC ok | **Conditional** |
| Rooms | REST/flag | bootstrap | — | — | 127 ms | 82 ms | — | TBD | wp000f | **Conditional** |
| Activity | flag OFF default | bootstrap | — | — | 96 ms | 79 ms | — | TBD | partial | **Conditional** |

---

## 20. Remaining Phase 2 blockers

1. PO/browser HAR + SSO preview matrix ([138](./138-i2-005-runtime-fixture-guide.md)).  
2. Staging flag ladder ON for dashboard/calendar/session — remeasure browser bytes.  
3. Dual-session realtime + subscription counting.  
4. Native TestFlight staging numeric compare.  
5. Forward migrations batch C (feed rank, stories depth).  
6. Change Share hotfix merge decision.

---

## 21. I2-007 handoff

I2-007 should:

1. Execute PO browser performance matrix with HAR (sanitized) using harness in `staging:i2-006-browser` + flag ladder.  
2. Complete realtime subscription audit (messages, rooms, activity, badges).  
3. Close native runtime verification or record formal waiver.  
4. Resolve remaining **PD-FLAGS-PROD** / staging ladder approval.  
5. Final Phase 2 closure sign-off — **do not** start until PO accepts I2-006 conditional gate.

---

## 22. Checkpoint

Local commit on `phase2/backend-integration` includes probes, browser harness, doc **140**, baseline update **107**, tracker updates. **Not pushed.**

**I2-006 complete** — stop before Phase 2 closure (I2-007).