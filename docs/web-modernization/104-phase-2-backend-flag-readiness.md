# Phase 2 — Backend feature flag readiness matrix

**Date:** 2025-12-04  
**Sources:** `lib/backendV2/flags.ts` (**S**), `BackendV2FeatureFlags.swift` (**S**), [03-flag-readiness](./03-flag-readiness.md) (historical)

**Legend:** Staging web = Vercel preview `web-modernization` unless `NEXT_PUBLIC_*` override documented in [91](./91-environment-and-integration-verification-matrix.md). Production web = default build flags only.

---

## Web `BackendV2FlagKeys` (complete)

| Key | Env variable | Default web | Staging preview (typical) | Production web | iOS Release (`productionShippedFlags`) | Legacy path when OFF | V2 path when ON | DB contracts | Staging ready? | Rollback |
|-----|--------------|-------------|---------------------------|----------------|----------------------------------------|---------------------|-----------------|--------------|----------------|----------|
| `session` | `NEXT_PUBLIC_BACKEND_V2_SESSION` | OFF | OFF unless PO sets | OFF | **ON** | Profile SELECT + REST badges | `rpc_v1_session_bootstrap` | session bootstrap | **Yes R** | Env `0` / localStorage |
| `dashboard` | `NEXT_PUBLIC_BACKEND_V2_DASHBOARD` | OFF | OFF | OFF | **ON** | Trade cache window only | `rpc_v1_dashboard_bootstrap` | dashboard bootstrap | **Yes R** | same |
| `feed` | `NEXT_PUBLIC_BACKEND_V2_FEED` | **ON** | ON | ON | **ON** | Legacy feed fetch | `rpc_v1_feed_bootstrap` | feed RPC | **Yes R** | Env `0` |
| `feedRotatingRank` | `NEXT_PUBLIC_BACKEND_V2_FEED_ROTATING_RANK` | OFF | OFF | OFF | **ON** | v1 bootstrap | `rpc_v2_feed_bootstrap` | v2 + forward 11–14 | **Partial U** | OFF |
| `profileInsights` | `NEXT_PUBLIC_BACKEND_V2_PROFILE_INSIGHTS` | OFF | OFF | OFF | **ON** | Page blocked/hidden | `rpc_v1_profile_insights_bootstrap` | insights + forward 1–6 | **Yes R** | OFF |
| `profile` | `NEXT_PUBLIC_BACKEND_V2_PROFILE` | OFF | OFF | OFF | **ON** | REST profile tabs | `rpc_v1_profile_bootstrap` + tab RPCs | profile RPCs | **Partial U** | OFF |
| `messages` | `NEXT_PUBLIC_BACKEND_V2_MESSAGES` | **ON** | ON | ON | **ON** | Legacy inbox | `rpc_v2_messaging_bootstrap` | v2 messaging | **Yes R** | Env `0` |
| `messageThreads` | `NEXT_PUBLIC_BACKEND_V2_MESSAGE_THREADS` | OFF | OFF | OFF | **ON** | Partial thread load | `rpc_v1_conversation_thread_bootstrap` | thread RPC | **Partial U** | OFF |
| `rooms` | `NEXT_PUBLIC_BACKEND_V2_ROOMS` | OFF | OFF | OFF | **ON** | Community legacy | `rpc_v1_room_bootstrap` | room RPCs | **Partial U** | OFF |
| `roomPresence` | `NEXT_PUBLIC_BACKEND_V2_ROOM_PRESENCE` | OFF | OFF | OFF | OFF (not in shipped set) | N/A | Presence channel | LiveKit/BFF | **U** | OFF |
| `activity` | `NEXT_PUBLIC_BACKEND_V2_ACTIVITY` | OFF | OFF | OFF | **ON** | Notifications REST fallback | `rpc_v1_activity_bootstrap` via `activityBootstrapRepository` | activity RPC | **Yes R** (wire **S** on RC: `app/notifications/page.tsx`) | OFF — enable after staging RTV |
| `calendar` | `NEXT_PUBLIC_BACKEND_V2_CALENDAR` | OFF | OFF | OFF | **ON** | Client trade calendar | `rpc_v1_calendar_bootstrap` | calendar bootstrap | **C** needs params | OFF |
| `explore` | `NEXT_PUBLIC_BACKEND_V2_EXPLORE` | OFF | OFF | OFF | **ON** | Partial explore | `rpc_v1_explore_bootstrap` | explore RPC | **Partial U** | OFF |
| `leaderboard` | `NEXT_PUBLIC_BACKEND_V2_LEADERBOARD` | OFF | OFF | OFF | **ON** | N/A — RPC often **ungated** | `rpc_v1_leaderboard_bootstrap` | leaderboard | **Partial** | Align gating |
| `tradeDetail` | `NEXT_PUBLIC_BACKEND_V2_TRADE_DETAIL` | OFF | OFF | OFF | OFF shipped | `trade_owner_read` | Reserved bootstrap **E** | owner read | N/A | OFF |
| `settings` | `NEXT_PUBLIC_BACKEND_V2_SETTINGS` | OFF | OFF | OFF | OFF | Table reads | bootstrap **E** | settings tables | N/A | OFF |
| `propFirm` | `NEXT_PUBLIC_BACKEND_V2_PROP_FIRM` | OFF | OFF | OFF | **ON** | Legacy hydration | `rpc_v1_prop_firm_bootstrap` + fallback | prop firm RPC | **Yes R** | OFF |

**Auxiliary (not in `BackendV2FlagKeys`):** `NEXT_PUBLIC_BACKEND_V2_DUAL_RUN` — dual-run telemetry in session/dashboard repos (**S**).

---

## Web analytics / journal flags (RC — keys in `BackendV2FlagKeys`, default OFF on web)

| iOS flag | Env (iOS) | iOS Release | Web key (`flags.ts`) | Read/write | Staging activation prerequisites |
|----------|-----------|-------------|----------------------|------------|----------------------------------|
| `dashboardAnalyticsV3` | `BACKEND_V2_DASHBOARD_ANALYTICS_V3` | **ON** | `dashboardAnalyticsV3` — loaders **S** | Reads | Analytics V3 RPCs; security reconciliation (Agent 1) |
| `calendarAnalyticsV2` | `BACKEND_V2_CALENDAR_ANALYTICS_V2` | **ON** | `calendarAnalyticsV2` — loaders **S** | Reads | daily range + day trades RPCs |
| `tradesList` | `BACKEND_V2_TRADES_LIST` | **ON** | `tradesList` — list V2 **S** | Reads | `trades_list_bootstrap_v2` |
| `tradeJournalSummaryV2` | `BACKEND_V2_TRADE_JOURNAL_SUMMARY_V2` | **ON** (shipped set) | `tradeJournalSummaryV2` — contract **S** | Reads | Follow-up activation (iOS ships; web default OFF) |
| `profileTradesSummaryV2` | `BACKEND_V2_PROFILE_TRADES_SUMMARY_V2` | **ON** | **Missing** | Reads | `profile_tab_trades_v2` |
| `gettingStarted` | — | **ON** | Ungated RPC only | Reads | No flag needed if RPC stays always-on |
| `viewerSyncState` | — | **ON** | **None** | Reads | Optional — avoid if RT matrix covers |
| `analyticsRevisionRepair` | — | **ON** | **None** | Reads | Pair with V3 loader |
| `analyticsRealtime` | — | OFF Release | Partial web RT | RT | Consolidation package |
| `dashboardAnalyticsGRDB` / `calendarAnalyticsGRDB` | — | ON / ON | **N/A web** | Local cache | Do not port SQLite pattern |
| `profileAnalyticsV2Shadow` / `profileAnalyticsV2` | — | DEBUG defaults | **None** | Reads | Optional shadow phase |
| `recordsCreatorContentViews` | — | separate | Partial web | Writes | Impression RPCs |

---

## Readiness verdict

| Category | Flags |
|----------|-------|
| **Ready for controlled staging ON** (repos exist + staging RPC OK) | `session`, `dashboard`, `messages`, `propFirm`, `activity`, `dashboardAnalyticsV3`, `calendarAnalyticsV2`, `tradesList`, `profileInsights` |
| **Requires staging RTV / security before ON** | `messageThreads`, `profile`, `explore`, `rooms`, `calendar`, `feedRotatingRank`, `tradeJournalSummaryV2` |
| **Already ON prod web — monitor only** | `feed`, `messages` |
| **Do not enable on production in Phase 2** | All ladder flags ([74](./74-revised-pass3-roadmap.md)) |

**Test coverage:** `lib/backendV2/*.test.ts`, `*.phase*.test.ts` — contract and flag resolution (**S**). No integrated browser flag ladder test (**U**).

**Fallback:** Repositories implement legacy REST/table paths when flag OFF or RPC error (**S** pattern). Dual-run optional via `DUAL_RUN`.

**No flags were enabled during this audit.**