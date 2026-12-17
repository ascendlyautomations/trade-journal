---
title: Backend V2 and Cross-Platform Data Parity Investigation
baseline_commit: 2e5d959328755ccdc2a5a1ddb26851747354d14f
branch: release/finalization-rc1
captured: 2026-12-16
phase: investigation (read-only)
---

# TradeTraxs — Backend V2 & Cross-Platform Data Parity Investigation

**Commit reviewed:** `2e5d959328755ccdc2a5a1ddb26851747354d14f` on `release/finalization-rc1`  
**Mode:** Read-only (no flag/env/DB changes, no builds, no production access)  
**Builds on:** Prior engineering audit (`docs/audit/*`), product readiness audit (conversation), `docs/web-modernization/02-ios-web-parity.md`, `104-phase-2-backend-flag-readiness.md` (partially superseded on this RC by new web analytics flags and wiring).

**Evidence types:** **S** = source-confirmed · **T** = deterministic unit test run this session · **RTV** = requires staging/production runtime · **Ops** = documented ops matrix, not verified live here.

---

## Executive conclusion

TradeTraxs already has a **shared Postgres analytics foundation** (`trade_daily_stats`, `analytics_calendar_day`, Dashboard V3 / Calendar V2 RPCs) and **web implementations that can consume the same RPCs as iOS** when flags are ON. The dominant production risk is **not** missing SQL—it is **which code path runs by default**:

| Plane | Web (source default) | iOS Release (`productionShippedFlags`) |
|-------|------------------------|----------------------------------------|
| Journal analytics | Client trade cache + aggregation unless env enables V3/V2 | Server aggregates via V3/V2 RPCs |
| Trade loading | 120-trade warm window; full journal via `fullHistory` / owner-rows RPC | Dashboard bootstrap window (500) + list V2 + GRDB caches |
| Calendar day bucket | **Legacy UI:** 18:00 ET (`getTradingDayKey`) when V2 OFF | **Modern:** ET civil day via `trade_daily_stats` when V2 ON |

Until web production env aligns with iOS shipped flags **and** staging proves numeric parity, cross-platform users may see **different calendar days, KPIs, and trade counts** without any single “bug” in SQL—only **path divergence**.

**Ops note:** `docs/web-modernization/91-environment-and-integration-verification-matrix.md` states production web may embed `NEXT_PUBLIC_BACKEND_V2_*` **ON**, while `104-phase-2-backend-flag-readiness.md` documents **default build = OFF** except `feed`/`messages`. **Actual production flag values are RTV** (`AUD-REL-008`, `BL-P1-04`, `BL-P1-10`). Staging `web-modernization` preview is documented as **branch overrides = 0** (`91`); local staging ladder example: `supabase/staging/phase3-backend-v2-flags.env.example`.

---

## A. Backend V2 feature flag matrix

### Resolution mechanics

| Platform | Precedence | Defaults location |
|----------|------------|-------------------|
| **Web** | test → localStorage → `NEXT_PUBLIC_BACKEND_V2_*` → code default | `lib/backendV2/flags.ts` |
| **iOS** | test → process env → UserDefaults → `productionShippedFlags` | `native-ios/.../BackendV2FeatureFlags.swift` |

**Web env names:** `NEXT_PUBLIC_BACKEND_V2_<SNAKE_FLAG>` (static `process.env` literals required for client bundles).

### Matrix (web keys + entitlement-adjacent)

| Flag | Web default (S) | iOS Release default (S) | Staging (documented) | Production web (documented) | Web wired (S) | iOS wired (S) | Primary RPCs / routes | Migrations (foundation) | Depends on | Fallback when OFF | Tests (representative) | Known issues | Staged activation |
|------|-----------------|---------------------------|----------------------|-----------------------------|---------------|---------------|------------------------|---------------------------|------------|-------------------|-------------------------|--------------|-------------------|
| **session** | OFF | ON | OFF unless PO ladder (`91`, `phase3` example ON) | RTV Ops | Yes — `UserProfileProvider`, Navbar, prefetch | Yes | `rpc_v1_session_bootstrap` | Session bootstrap migrations | — | Profile SELECT + REST badges | `sessionBootstrap.phase*.test.ts` | Duplicate badge RPCs if ON without ownership cleanup (`03-flag-readiness`) | **Ready** — Group 1 |
| **dashboard** | OFF | ON | Ladder ON in phase3 example | RTV Ops | Yes — `dashboardBootstrapRepository`, `ensureTradesLoaded` | Yes | `rpc_v1_dashboard_bootstrap` (+ owner rows fallback) | Dashboard bootstrap | Often paired with `dashboardAnalyticsV3` for metrics | REST/RPC owner rows, 120 window | `dashboardBootstrap.phase3.test.ts` | `DASHBOARD_TRADE_LIMIT=500`; `history_complete` meta (`dashboardBootstrapRepository.ts`) | **Ready** — Group 1 |
| **dashboardAnalyticsV3** | OFF | ON | Ladder ON | RTV Ops | **Yes** — `useDashboardAnalyticsSource`, repos, mapper | Yes — `DashboardViewModel` | `rpc_v1_analytics_dashboard_bootstrap_v3`, charts V3, `rpc_v1_analytics_daily_range_bootstrap` | `20260921120000_trade_daily_stats_*`, V3 expansions | `dashboard` helpful; eligibility gates scopes | Legacy `useDashboardAnalytics` client aggregation | `dashboardAnalyticsV3Eligibility.test.ts`, `test:analytics-phase1b` | Custom scope / copy groups need daily-range RPC (`dashboardNeedsDailyRangeScope`) | **Ready** — Group 1 (journal) |
| **calendar** | OFF | ON | Ladder ON | RTV Ops | Partial — calendar page still dual-path | Yes | `rpc_v1_calendar_bootstrap` (reserved; web often uses V2 range instead) | Calendar RPC family | `calendarAnalyticsV2` for semantics | Client trade cache + `getTradingDayKey` aggregation | Contract tests | Legacy calendar UI ignores bootstrap if only `calendar` ON without V2 | Pair with **calendarAnalyticsV2** |
| **calendarAnalyticsV2** | OFF | ON | Ladder ON | RTV Ops | Yes — `useCalendarV2Month/YearData`, hooks | Yes — `CalendarViewModel` | `rpc_v1_analytics_daily_range_bootstrap`, `rpc_v1_analytics_calendar_day_trades` | Same analytical foundation | V3 flag for some shared repos | `getTradingDayKey` + `calendarTradeAggregation.ts` | `analyticsCalendarDay.test.ts` (T) | **Confirmed** civil vs 18:00 split (see §3) | **Ready** — Group 1 |
| **tradesList** | OFF | ON | Ladder ON | RTV Ops | Yes — `useTradesListV2`, `/trades` | Yes — `TradeHistoryViewModel` | `rpc_v1_trades_list_bootstrap_v2` | Trades list V2 | — | `ensureTradesLoaded` + `fullHistory` | `tradesListV2*.test.ts` | List metrics still client-side unless V2 ON | **Ready** — Group 1 |
| **tradeJournalSummaryV2** | OFF | OFF Release (DEBUG default ON) | Ladder ON | RTV Ops | Yes — analyst catalog gating | Partial / DEBUG | Same V2 list contract / profile tab V2 | Profile/list migrations | `tradesList` for analyst | REST pagination | `test:analytics-phase1b` | iOS DEBUG vs Release differ | After tradesList stable |
| **tradeDetail** | OFF | OFF shipped | Example ON in phase3 | OFF shipped | Partial — `rpc_v1_trade_owner_read` | Partial | `rpc_v1_trade_detail_bootstrap` (reserved) | Owner read RPCs | — | Table/RPC owner read | `tradeOwnerRead*.test.ts` | Not in iOS shipped set | **Defer** |
| **feed** | **ON** | ON | ON | ON | Yes — `feed/page.tsx` | Yes | `rpc_v1_feed_bootstrap` / `rpc_v2_feed_bootstrap` | Feed RPC migrations | `session` for some readiness | Legacy merged REST | `feedBootstrap.phase*.test.ts` | Large page perf (Audit 04) | **Monitor** (already ON) |
| **feedRotatingRank** | OFF | ON | OFF intentional | RTV Ops | Yes | Yes | `rpc_v2_feed_bootstrap` | Forward migrations 11–14 | `feed` | v1 bootstrap | `s2-001.rotatingRankFallback.test.ts` | Ranking parity RTV | Group 3 after journal |
| **messages** | **ON** | ON | ON | ON | Yes — `MessagesShell` | Yes | `rpc_v2_messaging_bootstrap` | Messaging v2 | — | v1 messaging | `messagingBootstrap.phase6.test.ts` | — | **Monitor** |
| **messageThreads** | OFF | ON | Ladder ON in phase3; S2 batch deferred | RTV Ops | Yes — `messages/[id]/page.tsx` | Yes | `rpc_v1_conversation_thread_bootstrap` | Phase 4A messaging | `messages` | Legacy thread loaders (duplicate fetch risk) | `conversationThreadBootstrap.phaseG.test.ts` | High LOC thread page | **Ready** — Group 2 |
| **profile** | OFF | ON | Ladder ON | RTV Ops | Yes — `profile/[id]/page.tsx` | Yes | `rpc_v1_profile_bootstrap` + tab RPCs | Profile RPC family | — | REST tabs | `profileBootstrap.profile.test.ts` | Achievements tab still legacy partial (`116`) | Group 3 |
| **profileInsights** | OFF | ON | OFF (forward SQL) | RTV Ops | Yes — insights client | Yes | `rpc_v1_profile_insights_bootstrap` | Insights migrations | `feed` impressions coupling | Hidden/blocked UI | Contract tests | — | Group 3 |
| **profileTradesSummaryV2** | *N/A web flag* | ON | — | — | Profile trades via tab RPCs | Yes | `rpc_v1_profile_tab_trades_v2` | 8E migrations | `profile` | REST tab trades | iOS tests | Web uses `tradeJournalSummaryV2` flag for related paths | Group 3 |
| **explore** | OFF | ON | Ladder ON | RTV Ops | Yes — `exploreBootstrapRepository` | Yes | `rpc_v1_explore_bootstrap` | Explore RPC | — | `exploreDiscover.ts` REST | `e2` wiring tests | Search still REST | Group 3 |
| **rooms** | OFF | ON | Ladder ON | RTV Ops | Yes — `community/page.tsx` early path | Yes | `rpc_v1_room_bootstrap`, trade rooms home | Rooms / security Phase 4 | — | Monolith inline queries | `roomBootstrap.phaseF.test.ts`, `batch3-c2` | Security coordination for Phase 4A | **Group 2** after journal |
| **roomPresence** | OFF | OFF shipped | OFF | OFF | Partial — `roomRealtimePresence.ts` | Partial | Presence + LiveKit BFF | — | `rooms` | Legacy presence | Limited | RTV | **Defer** |
| **activity** | OFF | ON | Ladder ON | RTV Ops | Yes — `notifications/page.tsx` + `activityBootstrapNotifications` | Yes | `rpc_v1_activity_bootstrap` | Activity bootstrap | — | Direct `notifications` table reads | `activityBootstrap*` (repos exist on RC) | Doc `104` “no caller” **obsolete** on this commit | Group 2 |
| **leaderboard** | OFF | ON | Ladder ON | RTV Ops | **Partial** — RPC often **without flag** (`leaderboardBootstrap.ts`) | Yes | `rpc_v1_leaderboard_bootstrap`, iOS curve RPC | Leaderboard RPC | — | Legacy chart windows | Bootstrap tests | Flag gating inconsistent | Align gating — Group 3 |
| **propFirm** | OFF | ON | Ladder ON | RTV Ops | Yes — `propfirm/page.tsx` | Yes | `rpc_v1_prop_firm_bootstrap` | Prop firm RPC | — | Legacy hydration | `propFirmBootstrap.phaseH1.test.ts`, `test:propfirm` | Client prop day uses **18:00** (`getPropfirmTradingDay`) | Group 2 (after journal) |
| **settings** | OFF | OFF | OFF | OFF | No bootstrap consumer | No | `rpc_v1_settings_bootstrap` (reserved) | — | — | Settings monolith REST | — | — | **NOT READY** |
| **Subscription entitlement** | *Not a B2 flag* | *Not a B2 flag* | Stripe/Apple neutralized on staging preview | Live billing RTV | `GET /api/billing/entitlement` + `useProGate` | Same BFF snapshot (`TraxProEffectiveEntitlement.swift`) | `app/api/billing/entitlement` | Billing tables + Apple/Stripe sync | — | Profile `is_pro` alone (unsafe) | `billingEntitlement.test.ts` (T), `entitlementResolutionMatrix.test.ts` | Stale cache / unknown state must not checkout | Parallel to flags, not gated by B2 |

### iOS-only flags (no web equivalent — do not block web journal cutover)

| iOS flag | Shipped Release? | Notes |
|----------|------------------|-------|
| `dashboardAnalyticsGRDB` / `calendarAnalyticsGRDB` | ON | Local SQLite cache — **N/A web** |
| `analyticsRevisionRepair` | ON | Repair RPC on lifecycle — web can use lighter invalidation |
| `viewerSyncState` | ON | Optional reconciliation |
| `gettingStarted` | ON | Web calls `rpc_v1_getting_started_signals` **without** flag |
| `profileAnalyticsV2` / `Shadow` / `GRDB` | DEBUG defaults | Profile statistics presentation |
| `analyticsRealtime` | DEBUG only | Revision realtime |
| `tradeJournalSummaryV2` | DEBUG default ON, not in `productionShippedFlags` | Web flag exists; Release differs |

**RPC registry parity (T):** `lib/backendV2/i2-006.rpcContractParity.test.ts` — web RPC names ⊆ iOS registry, `web_only` empty.

### Recommended rollout order (flags)

1. **Journal truth:** `session` → `dashboardAnalyticsV3` → `calendarAnalyticsV2` → `dashboard` → `tradesList` → `tradeJournalSummaryV2`  
2. **Messaging / rooms:** `messageThreads` → `activity` → `rooms`  
3. **Social / growth:** `profile` → `explore` → `leaderboard` (add flag gate) → `feedRotatingRank` → `profileInsights`  
4. **Prop / tools:** `propFirm` (with prop-day UX review)  
5. **Defer:** `tradeDetail`, `settings`, `roomPresence`

---

## B. Cross-platform metric parity matrix

**Canonical source (target):** Postgres `trade_daily_stats` + `analytics_trade_contribution` / aggregated RPCs (`rpc_v1_analytics_dashboard_bootstrap_v3`, `rpc_v1_analytics_daily_range_bootstrap`), composed in TS via `lib/analytics/tradeDailyStatsMetrics.ts` and `dashboardAnalyticsV3Mapper.ts`. **iOS** should match RPC JSON; **web** should use mapper output when `dashboardAnalyticsV3` eligible.

| Metric | Legacy web path | Modern web path | iOS path | SQL / RPC | Confirmed discrepancy | Suspected / RTV | Canonical source |
|--------|----------------|-----------------|---------|-----------|----------------------|-----------------|-------------------|
| **Total realized P&L** | Sum `knownPnl` over filtered trades (`useDashboardAnalytics`) | `net_pnl` from V3 bundle / daily stats merge | V3 RPC | `analytics_trade_contribution`, aggregates | **Yes** if cache incomplete (≤120 trades) vs full history / V3 | Scope filters (public-only, copy group) | **Server V3** |
| **Gross profit / loss** | Client sum wins/losses | `gross_profit`, `gross_loss` ingredients | V3 | SQL contributions | Same truncation risk | — | **Server** |
| **Commissions / fees** | If present on trade row, included in `pnl` | Same via stored `pnl` | Same | Trade row | RTV if brokers write net vs gross | — | **Trade row + import rules** |
| **Points / ticks** | `resolveTradePoints`, display libs | Chart/tab side paths | Native formatters | Column / derived | RTV broker import | — | **Trade row** |
| **R:R** | `averageRrFromTrades`, stored `rr` | `sum_rr` / `rr_count` → `composeAverageRr` | V3 | SQL counts non-null `rr` only | Null `rr` excluded both sides (S) | — | **Server aggregates** |
| **Win rate** | `wins/pricedPnls` (null PnL excluded) (`useDashboardAnalytics.ts`) | `win_count/trade_count` (`composeWinRate`) | V3 | SQL: null PnL → `coalesce` → **breakeven** | **Yes:** null/missing PnL: legacy excludes from rate; SQL counts as breakeven | Zero PnL aligned | **Server** |
| **Breakeven** | Implicit (not win/loss) | `breakeven_count` | V3 | `pnl = 0` | **Yes** null PnL handling | — | **Server** |
| **Profit factor** | Client from priced PnLs | `composeProfitFactor` | V3 | gross_profit / abs(gross_loss) | Truncation + null PnL | Infinity rules in `periodTradeStats` | **Server** |
| **Avg win / loss** | Client | `composeAverageWinner/Loser` | V3 | SQL | Truncation | — | **Server** |
| **Max drawdown** | Equity curve from client trades / live ledger | V3 equity series + live account rules | iOS V3 + native | RPC + account settings | **RTV** path mix on web when V3 OFF | — | **Server curve + account config** |
| **Equity curve** | Client chronological sort | V3 `equity` presets | V3 | `analytics_realized_sort_ts` for ordering | Order: exit→entry→created (S SQL comment) vs client sort | — | **Server V3** |
| **Streaks** | Client on filtered trades | V3 distributions / streak payloads | V3 | SQL / RPC | Truncation | — | **Server** |
| **Trade counts** | `filteredTrades.length` | `trade_count` | V3 | SQL | **Yes** when window incomplete | — | **Server** |
| **Session performance** | `dashboardChartBuckets` + `easternHour` | V3 insights / buckets | V3 + SQL session splits | `20261109160000_trading_session_ny_split.sql` | **RTV** Asia/London/NY labels | — | **Server** when V3 ON |
| **Weekday performance** | Client buckets | V3 / chart RPC | V3 | `analytics_calendar_day` weekday | Calendar day definition (below) | — | **Server** |
| **Symbol performance** | Client aggregation | V3 sym scope RPCs | V3 | SQL sym aggregations | Truncation | — | **Server** |
| **Long / short** | `normalizeTradeDirection` client | `long_count`, `short_count` | V3 | SQL: `direction = 'long'` else short if non-empty | Short detection edge cases **RTV** | — | **Server** |
| **Hold duration** | Client from entry/exit | `sum_hold_seconds/hold_count` | V3 | SQL hold function | Missing times → null hold | — | **Server** |
| **Calendar daily/monthly** | `getTradingDayKey` (18:00 ET) | `analytics_calendar_day` via V2 RPC | Calendar V2 | `analytics_calendar_day` vs `analytics_legacy_trading_day_key` | **Yes** after 6 PM ET (`analyticsCalendarDay.test.ts` T) | DST: uses `America/New_York` (S) | **`analytics_calendar_day` (V2)** |
| **Prop firm analytics** | Client + **18:00** `getPropfirmTradingDay` | `propFirm` bootstrap RPC | iOS bootstrap | Legacy key in SQL for shadow | **Intentional** 18:00 for prop vs civil for journal (S SQL comments) | User education | **Prop: legacy 18:00; journal: civil** |
| **Psychology analytics** | Scoped trades + BFF | Same | Native + coach BFF | Check-in window RPCs use `analytics_calendar_day` (S migrations) | RTV calc parity | — | **Server window RPCs** |
| **Scorecard** | `useScorecardPageHydration` can skip analytics history when V3 ON | Mixed | Native scorecard | RPC + client rules | RTV | — | **Server + scorecard policy** |
| **Copy trading aggregation** | `dedupeCopyTradedTradesForMetrics`, group filters | V3 account scope + copy group daily range | Native | RPC scope | **RTV** dedupe rules | — | **Documented dedupe libs + server scope** |
| **Account filtering** | Before client aggregate | RPC `account_id` / presets | Native | SQL WHERE | Applied before aggregate on server; client before filter on legacy | — | **Server when V3 ON** |

---

## C. Backend modernization status matrix

| Feature | Classification | Web data path (default flags) | iOS data path (Release) | Notes |
|---------|----------------|------------------------------|-------------------------|-------|
| Dashboard | **PARTIALLY MODERNIZED** | Legacy client + optional V3 if env ON | V3 RPC + GRDB | V3 wiring exists (`useDashboardAnalyticsSource.ts`) |
| Trades journal | **PARTIALLY MODERNIZED** | REST window / `fullHistory` | `tradesList` V2 RPC | `/trades` uses V2 when eligible |
| Trade detail | **LEGACY** | `rpc_v1_trade_owner_read` | Owner read / detail | No shipped bootstrap flag |
| Calendar | **PARTIALLY MODERNIZED** | Legacy 18:00 aggregation | Calendar V2 RPC | **Confirmed day mismatch** when web V2 OFF |
| Prop firm | **PARTIALLY MODERNIZED** | Legacy + optional bootstrap | Bootstrap ON | 18:00 prop semantics |
| Psychology | **HYBRID** | BFF + scoped trades | Native + BFF | Not B2-flagged |
| Scorecard | **PARTIALLY MODERNIZED** | V3-aware hydration | Native | |
| Profiles | **PARTIALLY MODERNIZED** | REST | Bootstrap ON | Flag OFF web default |
| Feed | **VERIFIED MODERNIZED** (flag ON) | RPC bootstrap | RPC | Fallback exists |
| Explore | **IMPLEMENTED — NOT VERIFIED** | REST discover | Bootstrap ON | |
| DMs | **PARTIALLY MODERNIZED** | Inbox RPC; threads legacy | Threads ON | |
| Trade rooms | **PARTIALLY MODERNIZED** | Monolith + optional rooms RPC | Bootstrap ON | |
| Activity | **PARTIALLY MODERNIZED** | Table reads | Bootstrap ON | Web repo wired; flag OFF default |
| Leaderboard | **HYBRID** | RPC partially ungated | Bootstrap ON | |
| Settings | **LEGACY** | Direct Supabase | Table reads | |
| Subscription | **VERIFIED MODERNIZED** (contract) | Entitlement API | Same API | Not B2-flagged |
| Getting started | **HYBRID** | RPC without flag | Flag ON (noop) | |

**Duplicate business logic to retire only after validation:** `useDashboardAnalytics` (legacy), `calendarTradeAggregation` + `getTradingDayKey` for KPI calendar, client win-rate in `periodTradeStats` / dashboard when V3 covers same scope.

**Keep fallbacks until:** staging `i2-006` financial parity probes + product sign-off per scope.

---

## D. Deterministic parity test plan

### Design: `PARITY_FIXTURE_V1` (recommended shared format)

```json
{
  "schema": "tradetraxs.parity.fixture.v1",
  "timezone": "America/New_York",
  "accounts": [{ "id": "acct-a", "mode": "live" }],
  "trades": [
    {
      "id": "t1",
      "account_id": "acct-a",
      "direction": "Long",
      "ticker": "MNQ",
      "entry_time": "2026-08-10T23:30:00Z",
      "exit_time": "2026-08-11T01:00:00Z",
      "pnl": 100,
      "rr": 2,
      "points": 10
    }
  ],
  "expectations": {
    "analytics_calendar_day": { "t1": "2026-08-10" },
    "analytics_legacy_trading_day_key": { "t1": "2026-08-11" },
    "scoped_preset_all_time": {
      "trade_count": 1,
      "win_count": 1,
      "net_pnl": 100,
      "win_rate": 1.0
    }
  }
}
```

**Consumers:**  
- **TS:** load trades → run `analyticsCalendarDay`, `analyticsLegacyTradingDayKey`, `mergeDailyStatsIngredients` + `compose*` OR call RPC against local benchmark DB.  
- **SQL:** `SELECT analytics_trade_contribution(t.*) FROM json populate…` or apply fixture via staging seed (`i2-004-seed`).  
- **Swift:** decode same JSON in `TradeTraxsTests` with `BackendV2ContractTests` patterns.

### Fixture scenarios (minimum set)

| # | Scenario | Key assertion |
|---|----------|----------------|
| 1 | Win / loss / `pnl=0` / `pnl=null` | Win rate & breakeven counts vs SQL |
| 2 | Trade at **Mon 7:30 PM ET** | `analytics_calendar_day` Mon vs legacy Tue (`analyticsCalendarDay.test.ts` T) |
| 3 | **DST** spring forward / fall back instant | ET wall-clock (`calendarTradingDay.test.ts` T for rollover) |
| 4 | Overnight entry Sun → exit Mon | `getTradingDayKey` tests (T) |
| 5 | Long + short + empty direction | `long_count` / `short_count` |
| 6 | Multi-account + account filter | Scoped RPC vs client filter |
| 7 | Copy-traded duplicates | `dedupeCopyTradedTradesForMetrics` |
| 8 | **501 trades** | `history_complete=false` at 500 window; totals differ until full load |
| 9 | Prop firm account | `getPropfirmTradingDay` vs civil day |
| 10 | Paginated list V2 | `trades_list_bootstrap_v2` meta vs client `fullHistory` |

### Existing coverage (this commit)

| Area | Tests |
|------|-------|
| Calendar civil vs legacy | `lib/analytics/analyticsCalendarDay.test.ts` (T pass) |
| 18:00 rollover | `lib/calendarTradingDay.test.ts` (T pass) |
| Composed metrics | `lib/analytics/tradeDailyStatsMetrics.test.ts` (T pass) |
| V3 eligibility | `lib/analytics/dashboardAnalyticsV3Eligibility.test.ts` (T pass) |
| Daily stats merge | `lib/analytics/dailyStatsIngredientsMerge.test.ts` |
| Entitlement | `lib/billingEntitlement.test.ts` (T pass) |
| RPC names | `i2-006.rpcContractParity.test.ts` (T pass) |
| Prop firm client math | `lib/propfirmMetrics.test.ts` (extensive) |
| Journal pagination policy | `lib/journal/journalScopeCompleteness.test.ts` |
| Staging financial parity | `supabase/staging/scripts/i2-006-performance-probes.mjs` (**RTV**, needs JWT) |

### Missing regression tests (backlog)

- Cross-path test: legacy `useDashboardAnalytics` vs mapper output for same fixture trades  
- Calendar page: legacy month grid vs V2 month hook for fixture month  
- `ensureTradesLoaded` behavior: 120 → analyticsHistory → fullHistory state machine  
- Swift parity suite importing `PARITY_FIXTURE_V1`  
- SQL golden: `rpc_v1_analytics_dashboard_bootstrap_v3` JSON snapshot for fixture user  

---

## E. Staged rollout plan

### Group 0 — Prerequisites (no flag flips)

| Item | Acceptance |
|------|------------|
| Document **production** `NEXT_PUBLIC_BACKEND_V2_*` matrix (`BL-P1-04`) | Written diff vs `phase3-backend-v2-flags.env.example` |
| Staging schema parity signed | `96-staging-schema-parity` |
| Security Phase 4A messaging stable | Separate agent — no prod flag blast before |

### Group 1 — Journal truth (highest priority)

**Flags:** `NEXT_PUBLIC_BACKEND_V2_SESSION=1`, `DASHBOARD_ANALYTICS_V3=1`, `CALENDAR_ANALYTICS_V2=1`, `DASHBOARD=1`, `TRADES_LIST=1`, `TRADE_JOURNAL_SUMMARY_V2=1`

| Item | Detail |
|------|--------|
| Code | Already on RC; enable via env only |
| Migrations | `20260921120000` foundation + V3/V2 forward SQL (already in repo) |
| Security | RLS unchanged; read RPCs viewer-scoped |
| Performance expectation | Fewer client aggregates; more RPC payload (Audit 04 RF-001 mitigation) |
| Regressions | Custom dashboard scopes; public-only mode stays legacy rows; demo users ineligible |
| Staging validation | `i2-006-acceptance-probes.mjs`, `i2-006-browser-routes.mjs`, manual dashboard/calendar/trades parity checklist |
| Acceptance | Same user, same filters: win rate, net P&L, trade count, calendar cell for **boundary fixture** match iOS within ε |
| Rollback | Env `=0` + redeploy; localStorage rollback for internal testers |
| Monitoring | RPC error rates; `history_complete` false rate; client `analyticsV3Error` console aggregation |

**Do not enable simultaneously with Group 2** until Group 1 passes.

### Group 2 — Messaging & notifications

**Flags:** `MESSAGE_THREADS=1`, `ACTIVITY=1`, `ROOMS=1`

| Risks | Duplicate fetches if threads OFF while messages ON |
| Security | Phase 4A RPCs — coordinate with reconciliation agent |
| Acceptance | Open thread: single bootstrap; notifications inbox uses activity bootstrap; community cold load uses room bootstrap |

### Group 3 — Social graph

**Flags:** `PROFILE=1`, `EXPLORE=1`, `LEADERBOARD=1` (+ gate leaderboard RPC), optional `FEED_ROTATING_RANK=1`, `PROFILE_INSIGHTS=1`

### Group 4 — Prop firm

**Flags:** `PROP_FIRM=1` — **require UX note** that prop **session day** remains 18:00 ET while journal calendar uses civil day.

### Not ready for activation

| Item | Reason |
|------|--------|
| `settings` bootstrap | No consumer |
| `tradeDetail` bootstrap | Not shipped iOS |
| `roomPresence` | Not shipped; RTV |
| Web `profileAnalyticsV2*` | No web flag / loader |
| Production **feedRotatingRank** | Forward migration dependency; OFF in S2 ladder |

---

## F. Prioritized implementation backlog

| ID | Ref | Sev | Platforms | Evidence (S) | User impact | Remediation | Effort | Deps | Acceptance | RTV? |
|----|-----|-----|-----------|--------------|-------------|-------------|--------|------|------------|------|
| **PAR-001** | PRD-P0-01, BL-P1-07, AUD-FTR-001 | **P0** | Web+iOS | `flags.ts` vs `productionShippedFlags`; `useDashboardAnalyticsSource` | Different KPIs cross-device | Align prod web env to Group 1 ladder; verify | **M** Ops + **S** QA | BL-P1-04 | Numeric parity probes pass | **Yes** |
| **PAR-002** | MF-001, Audit 04 RF-001 | **P0** | Web | `INITIAL_TRADES_LIMIT=120`; dashboard without V3/history | Under-reported P&L/counts | Enable V3 **or** force `analyticsHistory`/`fullHistory` where metrics need completeness | **M** | PAR-001 or code guards | All-time scope never uses 120 window alone | **Yes** |
| **PAR-003** | New | **P0** | Web | `calendarTradeAggregation.ts` uses `getTradingDayKey`; SQL uses `analytics_calendar_day` | Trade on wrong calendar day vs iOS | Enable `calendarAnalyticsV2` prod; deprecate legacy grid path | **M** | PAR-001 | Mon 7:30 PM ET fixture same cell web/iOS | **Yes** |
| **PAR-004** | New | **P1** | Web+iOS | SQL `coalesce(pnl,0)`; legacy `knownPnl` skips null | Win rate / counts skew for incomplete rows | Align client with SQL **or** exclude null trades server-side consistently | **S** | — | Fixture with null `pnl` | Partial (unit) |
| **PAR-005** | 02-ios-web-parity | **P1** | Web | `messageThreads` OFF default | Slow DMs, duplicate fetch | Group 2 rollout | **S** Ops | Thread open 1 bootstrap RTV | **Yes** |
| **PAR-006** | 02-ios-web-parity | **P1** | Web | `rooms`/`activity` OFF | Community/notifications slow | Group 2 | **S** | Security sign-off | Cold load RPC | **Yes** |
| **PAR-007** | Doc drift | **P2** | Docs | `104` says activity blocked | Wrong planning | Update matrix: activity wired on RC | **S** | — | Doc matches code | No |
| **PAR-008** | 02-ios-web-parity | **P2** | Web | `leaderboardBootstrap` ungated | Inconsistent rollback | Wrap with `isBackendV2Enabled("leaderboard")` | **S** | — | Flag OFF → legacy path | **Yes** |
| **PAR-009** | Intentional split | **P2** | Product | SQL comments vs `getPropfirmTradingDay` | Confusion for prop traders | In-app copy: journal calendar ≠ prop session day | **S** UX | — | Help text | No |
| **PAR-010** | BL-P1-13 | **P1** | Web+iOS | `billingEntitlement.ts` | Wrong paywall | Entitlement RTV matrix (Stripe/Apple/lifetime) | **M** QA | Billing audit | `test:e2-005-settings` + sandbox | **Yes** |
| **PAR-011** | New | **P2** | Eng | Duplicate legacy aggregators | Maintenance / drift | Delete legacy paths post PAR-001 RTV | **L** | PAR-001 | Coverage via PARITY_FIXTURE_V1 | **Yes** |
| **PAR-012** | i2-006 | **P2** | Eng | No unified fixture file | Slow parity CI | Add `supabase/staging/fixtures/parity-v1/` + TS/Swift loaders | **M** | — | CI runs `test:analytics-phase1b` + SQL golden | Partial |

**Bugs vs architecture:** PAR-001–003 are **architecture + env** (user-visible). PAR-004 is **confirmed semantic bug** for null PnL. PAR-009 is **documented intentional** split, not a bug.

---

## §3. Trading day & timezone (dedicated)

| Rule | Implementation | Used for |
|------|----------------|----------|
| **ET civil calendar day** | `analytics_calendar_day` / `analyticsCalendarDay()` — entry → exit → created, **no 18:00 roll** | Dashboard V3, Calendar V2, psychology window RPCs, `trade_daily_stats.calendar_day` |
| **18:00 America/New_York session day** | `getTradingDayKey` / `analytics_legacy_trading_day_key` | Legacy web calendar UI; **prop firm** (`getPropfirmTradingDay`); live session open helpers |
| **Realized sort** | exit → entry → created | Equity curve ordering |
| **DST** | `America/New_York` via `Intl` / SQL `AT TIME ZONE` | **RTV** on transition instants; unit tests cover rollover math (T) |

**Confirmed:** A trade at **Monday 7:30 PM ET** maps to **Monday** civil day and **Tuesday** legacy session day (`analyticsCalendarDay.test.ts` T).

**Regression tests to add:** DST boundary fixtures in `PARITY_FIXTURE_V1`; prop vs journal same trade shows two labels intentionally.

---

## §4. Trade history completeness & pagination

| Mechanism | Behavior (S) | Scale implications |
|-----------|--------------|-------------------|
| `INITIAL_TRADES_LIMIT = 120` | First paint window (`appDataCache.ts`) | 0–120: complete; **121+**: incomplete until stage 2 |
| `fullHistory` | `rpc_v1_trades_owner_rows` with `p_limit: null` | Loads **all** owner rows in one RPC when requested (`tradeOwnerRead.ts`) |
| `analyticsHistory` | Narrow projection merge | Does not mark full journal |
| Dashboard bootstrap | `DASHBOARD_TRADE_LIMIT = 500` + `history_complete` | **501+** trades: metrics from bootstrap **may be partial** unless `fullHistory` / V3 |
| Trades page V2 | Paginated bootstrap when `tradesList` ON | Avoids `fullHistory` on list (`trades/page.tsx`) |
| V3 active | Skips `analyticsHistory` fetch (`dashboard/page.tsx`) | Metrics from RPC, not cache length |

| Account size | Expected legacy web (flags OFF) | Expected modern (Group 1 ON) |
|--------------|--------------------------------|------------------------------|
| 0 | Empty UI; no false cache on error (S) | RPC zeros |
| 10 | Full in 120 window | RPC |
| 100 | Full in 120 window | RPC |
| 500 | Full after analytics/fullHistory or bootstrap meta complete | RPC / bootstrap window |
| 1000 | **Risk:** dashboard client metrics wrong until `fullHistory` or V3 | RPC aggregates (not limited to 500 trades for KPIs) |
| 10000 | **Risk:** memory + many REST calls if legacy; single owner-rows RPC when `fullHistory` | Server aggregation preferred |

**Duplicate trades:** `mergeTradeRowsById`, `dedupeTradesById` in prop firm tests — refresh merges by id (S).

---

## §5–6. Performance & entitlements (summary)

**Performance (architectural expectation — not measured this session):**

| Area | Legacy | Modernized |
|------|--------|------------|
| Dashboard load | Trade cache + client O(n) aggregate | 1–3 RPCs (bootstrap V3 + charts + optional daily range) |
| Trades list | `fullHistory` owner rows | Paginated V2 list |
| Feed/messages | Already RPC ON | Same |
| Realtime | Many postgres_changes sites (Audit 06) | Unchanged by flags |

**Measured this session (T):** 26 unit tests pass in analytics/entitlement/RPC parity subset (~254 ms).

**Entitlements:** Web and iOS share **`GET /api/billing/entitlement`** snapshot (`lib/billingEntitlement.ts`, `TraxProEffectiveEntitlement.swift`). Client rules: `resolveClientProAccess` treats **loading as unknown, not free** (`entitlementResolutionMatrix.test.ts`). Profile `is_pro` / `isProActive` supplement but must not be sole gate for Apple. Free tier account slots are **orthogonal** (`freePlanAccountSlots.ts`) — server enforced, not B2 flags.

Coordinate with billing/security audit for server enforcement flags; **do not duplicate** their migration backlog here.

---

## §8. Performance vs complexity tradeoffs

| Migrate | Benefit | Cost |
|---------|---------|------|
| Dashboard/Calendar V3/V2 | Correctness + iOS parity | RPC payload size, invalidation complexity |
| `messageThreads` | Latency, duplicate fetch removal | Large thread page QA |
| `rooms` / `activity` | Community/notifications scale | Security Phase 4A coupling |
| `feedRotatingRank` | iOS feed ordering | Impression side effects |
| `settings` bootstrap | Low | No UI consumer — skip |

---

## Stop condition

Investigation complete through planning. **No implementation, flag changes, or migrations** were performed. Next step for the organization: execute **Group 0 + Group 1** on staging with `i2-006` probes and PARITY_FIXTURE_V1, then update production env matrix (`BL-P1-04`, `BL-P1-10`) before marketing cross-platform numeric claims.

**References:** `lib/backendV2/flags.ts`, `BackendV2FeatureFlags.swift`, `docs/web-modernization/104-phase-2-backend-flag-readiness.md`, `supabase/staging/phase3-backend-v2-flags.env.example`, `supabase/migrations/20260921120000_trade_daily_stats_analytical_foundation.sql`, `docs/audit/PRIORITIZED_BACKLOG.md` (BL-P1-07, BL-P1-10, BL-P1-12, BL-P1-13).