# Audit 04 — Performance & Runtime Verification

**Date:** 2025-11-30  
**Related:** [04-performance-baseline](./04-performance-baseline.md), [04-runtime-verification](./04-runtime-verification.md)

---

## 1. Scope & methods

Audit 04 adds **measurable baselines where safe** and resolves **RTV** items without changing code, flags, or production.

| Method | Used? |
|--------|-------|
| `npm run build` (production compile) | **Yes** — ~35–38s |
| `next start` + DevTools HAR | **No** — auth not configured in audit shell |
| Playwright cross-viewport | **No** — no config/tests |
| `scripts/benchmark-*.mjs` | **No** — `BENCHMARK_USER_JWT` unset |
| Source / architectural trace | **Yes** |
| Archived HAR 10 (`PHASE_D_WEB_LOADING.md`) | **Yes** — labeled historical |
| iOS read-only comparison | **Yes** |

---

## 2. Worst-performing screens (evidence-based)

| Rank | Screen | Why |
|------|--------|-----|
| 1 | **Trades** | `fullHistory: true` forces full journal via `rpc_v1_trades_owner_rows` (**RF-001**) |
| 2 | **Dashboard** | `analyticsHistory: true` + client chart math on growing cache (**RF-002**); 2k LOC page |
| 3 | **Community / trade rooms** | ~6.7k LOC client bundle; optional room bootstrap OFF → REST fan-out (**RF-010**) |
| 4 | **Feed** | Archived **~8.58s** bootstrap; 3.8k LOC; impressions + stories (**RF-003**) |
| 5 | **Messages thread** | 4.8k LOC; legacy path when `messageThreads` OFF |
| 6 | **Settings** | 2.4k LOC; many sequential REST sections |

**Not measured:** Absolute LCP/INP — **blocked** until production-mode HAR at 1440×900.

---

## 3. Cross-cutting problems (most screens affected)

| Problem | Screens hit | Root (verified) | Bundle |
|---------|-------------|-----------------|--------|
| **Trade history hub** | dashboard, trades, calendar, scorecard, prop firm overlays | `appDataCache.ts` | C, D, **B** |
| **No Analytics V3** | dashboard, widgets | No RPC caller | **B** |
| **Backend V2 flags OFF** | session, dashboard, threads, rooms, profile, activity, explore | `flags.ts` defaults | A, E, G–I |
| **Client-side aggregation** | dashboard, calendar | PHASE4_75 legacy ownership | **B** |
| **Monolithic pages** | feed, community, messages, settings | Single-file architecture | H refactor (later) |
| **Scroll reset on mount** | many routes using `useScrollPageTopOnMount` | **RF-007** | UX polish |

---

## 4. RPCs that eliminate the most loading (if wired, no SQL change)

| RPC | Replaces | Est. impact |
|-----|----------|-------------|
| `rpc_v1_analytics_dashboard_bootstrap_v3` (+ chart RPCs) | Full-trade client KPI math | **Largest** correctness + payload |
| `rpc_v1_analytics_daily_range_bootstrap` | Calendar trade scans | High for large histories |
| `rpc_v1_trades_list_bootstrap_v2` | `fullHistory` owner rows | **Critical** for trades page |
| `rpc_v1_session_bootstrap` | Profile + unread fan-out | Navbar + warm path |
| `rpc_v1_dashboard_bootstrap` | Parallel window fetches | Login critical path |
| `rpc_v1_conversation_thread_bootstrap` | Thread REST stack | Messages thread |
| `rpc_v1_room_bootstrap` | Community inline queries | Rooms |
| `rpc_v1_activity_bootstrap` | Notifications table shape | Activity |
| `rpc_v1_explore_bootstrap` | Multiple explore helpers | Explore |

---

## 5. Global cache & provider issues

| Issue | Owner | Recommendation |
|-------|--------|----------------|
| `warmAppDataCaches` always starts trade/account warm | `UserProfileProvider` | Gate on route or session flag (**RF-008**) |
| Trades cache not paginated at UI | `appDataCache` | Adopt trades list v2 applier |
| Analytics history completeness flags | `appDataCache` | Trigger only for dashboard/calendar owners |
| No analytics revision listener | web | Optional `rpc_v1_analytics_revision` on focus (iOS repair) |
| Sign-out reset | `resetDataPrefetchSession` | ✅ exists — RTV rapid user switch |
| Backend V2 telemetry | dev console only | Use in staging flag tests |

**iOS pattern to emulate (browser-appropriate):** paint cached trades window → background revalidate (`ARCHITECTURE.md` stale-while-revalidate); already partial via `getCachedTrades` before await.

---

## 6. Navigation & cache behavior (source-verified)

| Sequence | Expected if cache healthy | Verified in code? |
|----------|---------------------------|-------------------|
| Dashboard → Trades → Dashboard | Trades from cache; no fullHistory unless trades mount | Trades **always** requests fullHistory on mount — **reload cost** |
| Dashboard → Calendar → Dashboard | Same trade cache | Calendar filters cache — OK if cache warm |
| Trades → Detail → Trades | Detail may write `tradeDetailCache` | Partial |
| Feed → Profile → Feed | Feed session caches exist | **RTV** remount refetch |
| Messages → Thread → Messages | Inbox bootstrap cache | Thread legacy if flag OFF |

**iOS:** Tab roots retained — web remounts route components → more refetch unless cache hit (**architectural difference**).

**Realtime:** Web opens per-page channels; returning may not tear down — **RTV** subscription count on nav loops.

---

## 7. Network efficiency findings

| Pattern | Location | Severity |
|---------|----------|----------|
| Sequential warm | `dataPrefetch` when dashboard OFF | Medium |
| Duplicate unread | Navbar + Messages when session OFF | Medium |
| N+1 reels on trades | `fetchReelsByTradeIds` (HAR 10) | Medium — phase D claims fixes |
| Unbounded owner rows | `ensureFullTradesHistory` | **High** |
| Leaderboard RPC without flag gate | `leaderboardBootstrap.ts` | Low duplication risk |
| Tradovate mapping polling | `tradovateConnectionAutoSync.ts` | Low — integration only |
| LiveKit status polling | `tradeRoomBroadcastStore.ts` | Medium on broadcast routes |
| Global providers on all routes | `AppRootLayout` | Low — expected; defer non-critical warm |

---

## 8. Media & rendering (source-verified)

| Area | Pattern | Risk |
|------|---------|------|
| Feed images | Optimized transforms in many paths | Historical full URL screenshots HAR ~4.5s each |
| Reels idle | `ReelIdlePoster` — no video until play | ✅ per backend-v2 README |
| Stories | Signed media RPCs | Extra round-trips |
| Trade screenshots | List cards | HAR heavy without transform |
| Charts | Client Recharts/similar on dashboard | Main-thread cost with large arrays |
| Message history | Long thread DOM | Virtualization **RTV** in thread page |

---

## 9. Slow network & failure (not simulated in Audit 04)

**Documented web behaviors (source):**

- `MobileWebNetworkNotice` on feed errors
- `mobileWebTradesLoadErrorMessage` on trades
- Bootstrap repos fall back to REST on RPC error
- Skeletons per `PHASE_D_WEB_LOADING.md`

**Gap vs iOS:** Disk-first paint on feed/dashboard (**iOS GRDB**); web relies on memory cache + sometimes empty-first.

**Manual slow-3G test:** DevTools throttling on staging `next start`; verify dashboard shows cached trades while revalidating.

---

## 10. Proposed performance targets (post-modernization)

Based on iOS soft TTLs, HAR 10, and SQL baseline — **targets for implementation acceptance**, not current state.

| Metric | Target (staging, 1440×900, T1 user) |
|--------|--------------------------------------|
| Login → dashboard primary KPIs usable | **< 2.5s** on warm cache; **< 5s** cold (single session + dashboard or analytics v3) |
| Dashboard → trades warm | **< 1s** to interactive list (cache hit) |
| Trades cold (500 trades) | **≤ 1** journal list RPC + pagination; **no** full owner rows |
| Feed first page | **< 3s** RPC p95 staging (re-benchmark post-migration) |
| Messages inbox | **< 2s** v2 bootstrap |
| Duplicate identical RPC per navigation | **0** on warm back-nav |
| Analytics KPI vs iOS same filter | **≤ 0.1%** delta on P&L / win rate (RTV-05) |
| Full HAR login journey | **< 80** requests (vs HAR 10 **126**) |
| Transferred JS (journey) | **< 600 KB** (vs ~510 KB archival) |

Large dataset (T3, 2000 trades): trades list **first paint < 4s** with v2 page size 50 — **RTV** after implementation.

---

## 11. Safe web-specific optimizations (no iOS risk)

| Optimization | Touches shared backend? |
|--------------|-------------------------|
| Enable existing B2 flags on staging only | No |
| Analytics loader module consuming existing RPCs | No |
| Remove `fullHistory` default on trades | No |
| Scope `analyticsHistory` to dashboard owner | No |
| Route-level `warmAppDataCaches` deferral | No |
| Virtualize trades/messages lists | No |
| Lazy-load settings sections | No |
| Playwright perf suite (new — needs approval) | No |

**Blocked without review:** Any `app/api/*` BFF change, RPC signature change, storage transform policy change.

---

## 12. Prioritized optimization opportunities

| Pri | ID | Opportunity | Bundle | iOS risk |
|-----|-----|-------------|--------|----------|
| P0 | RF-001 | Paginated trades list v2; drop default fullHistory | D | Low |
| P0 | RF-002 / RF-005 | Analytics V3 + calendar V2 loader | B | Low (read-only RPC) |
| P1 | RF-008 | session + dashboard bootstrap on login path | A, C | Low |
| P1 | RF-009 | messageThreads ON staging | E | Low |
| P1 | RF-003 | Feed RPC perf re-benchmark + optimize migration verify | F | Low |
| P2 | RF-010 | rooms bootstrap + shrink community | H | Low |
| P2 | RF-011 | Audit LiveKit polling frequency | H | BFF read-only |
| P2 | RF-012 | Leaderboard curve RPC | I | Low |
| P3 | RF-007 | Scroll restoration policy | — | N/A |

---

## 13. Native iOS risk summary

Highest risk if modernization touches: **broker BFF**, **LiveKit**, **AI routes**, **push**, **notification POST**, shared **RPC definitions**. Performance work should stay in **web loaders, flags, and UI consumption** per Audit 03 bundles.

---

## 14. Unverified & why

| Item | Reason |
|------|--------|
| All viewport timings | No Playwright / manual HAR in audit env |
| Effective production flags | Env/localStorage not inspected |
| RPC latency p50/p95 live | JWT unset |
| Analytics numeric parity | No paired iOS session |
| Duplicate request counts on back-nav | No HAR |
| Layout shift CLS | No Lighthouse run |
| Slow-3G recovery | Not simulated |
| 10k trade account | No approved fixture |

See [04-runtime-verification.md](./04-runtime-verification.md) for manual steps.

---

## Executive summary

1. **Worst screens:** **Trades** (unbounded full history), **Dashboard** (analytics history + client math), **Community**, **Feed**, **DM thread** — by source structure + archived HAR.

2. **Widest problems:** **Trade cache hub** pulling too much history; **missing Analytics V3/Calendar V2** RPC consumption; **Backend V2 flags OFF** for session, dashboard, threads, rooms.

3. **RPCs with highest leverage:** **`trades_list_bootstrap_v2`**, **`analytics_dashboard_bootstrap_v3`**, **`analytics_daily_range_bootstrap`**, **`session_bootstrap`**, **`conversation_thread_bootstrap`**.

4. **Global fixes:** Tame **`warmAppDataCaches`** / **`fullHistory`**; adopt **single analytics owner store**; enable **session** to dedupe badges.

5. **Safe web-only:** Flag staging, pagination, virtualization, settings/code splitting — no BFF edits.

6. **Still unverified:** Browser timings, flag deployment truth, RPC latency, analytics numbers, back-nav duplicates — **require staging HAR + JWT benchmarks** (playbook in 04-runtime-verification).

---

## Change log

| Date | Change |
|------|--------|
| 2025-11-30 | Audit 04 initial |