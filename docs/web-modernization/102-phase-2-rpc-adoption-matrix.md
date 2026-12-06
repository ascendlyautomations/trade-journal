# Phase 2 — RPC adoption and readiness matrix

**Date:** 2025-12-04  
**Staging:** `vasclfbyzwlhngbiwiaq` (inventory export: `supabase/staging/artifacts/wp000e-staging-rpc-inventory.txt`)

**Classification**

| Code | Meaning |
|------|---------|
| **A** | Adopted on web and verified in path (may still lack numeric RTV) |
| **B** | Shared RPC exists; web repository/decoder ready; adoption = flag + UI wiring |
| **C** | Shared RPC exists; web needs adaptation (mapping, overload, missing flag surface) |
| **D** | Blocked on staging deps, grants, overload, or forward migration |
| **E** | Missing shared backend capability (no function on staging or phantom name in web registry) |
| **F** | Legacy path to retire after cutover |

**Evidence:** **S** source · **D** database metadata · **R** authenticated runtime smoke (prior audit session; not re-run 2025-12-04 in this agent pass — local `.env.local` unavailable here)

---

## Priority bootstraps

| RPC | Signature (staging) | Purpose | iOS | Web today | Staging | Smoke | Class | Notes |
|-----|---------------------|---------|-----|-----------|---------|-------|-------|-------|
| `rpc_v1_session_bootstrap` | `()` | Shell badges, viewer slice, entitlement hints | ON `session` | Repo + cache; flag OFF | **D** | **R** OK | **B** | Enable after single session owner (P2-OWN) |
| `rpc_v1_dashboard_bootstrap` | `(p_account_id uuid, p_trade_limit int)` | Trade window + dashboard shell meta | ON `dashboard` | `dashboardBootstrapRepository`; flag OFF | **D** | **R** OK (~large JSON) | **B** | Does not replace Analytics V3 |
| `rpc_v1_analytics_dashboard_bootstrap_v3` | `()` | Authoritative KPI presets, equity blocks | ON `dashboardAnalyticsV3` | **Not called from `app/`** (**S**) | **D** | **R** OK | **C** | Needs web flag surface + loader module |
| `rpc_v1_analytics_dashboard_account_charts_v3` | `(p_account_id uuid)` | Account chart bundles | ON | **No UI** | **D** | **U** | **C** | Lazy-load per account |
| `rpc_v1_analytics_dashboard_aggregate_charts_v3` | `()` | Portfolio charts | ON | **No UI** | **D** | **U** | **C** | Pair with V3 bootstrap |
| `rpc_v1_analytics_daily_range_bootstrap` | `(p_start date, p_end date, p_account_id uuid, p_mode text)` | Calendar month rows | ON `calendarAnalyticsV2` | **No caller** | **D** | **U** | **C** | Replaces `calendarTradeAggregation` |
| `rpc_v1_analytics_calendar_day_trades` | `(p_calendar_day date, …)` | Day detail list | ON | **No caller** | **D** | **U** | **C** | Trading day detail sheet |
| `rpc_v1_calendar_bootstrap` | `(p_year, p_month, p_account_id, p_entry_from, p_entry_to)` | Calendar shell + meta | ON `calendar` | Fixtures/tests only | **D** | **R** needs args | **C** | Zero-arg call fails (**R**) |
| `rpc_v1_trades_list_bootstrap` | **Two overloads** (16 vs 18 params) | Journal list window | ON `tradesList` | **None** | **D** | **R** fail overload | **D** | PostgREST ambiguity — prefer **v2** |
| `rpc_v1_trades_list_bootstrap_v2` | `(p_limit, p_cursor, … p_session)` | TradeSummary v2 list | ON `tradeJournalSummaryV2` / summary | Contract tests only | **D** | **U** | **C** | No web flag key for `tradesList` (**S** `flags.ts`) |
| `rpc_v1_trade_owner_read` | `(p_trade_id text)` | Owner trade row JSON | Detail path | IMP-03C path (**S**) | **D** | **U** | **A/B** | Not a bootstrap; active for detail |
| `rpc_v1_trade_detail_owner_comparison` | `(p_trade_id text)` | Compare shadow | iOS optional | Tests | **D** | **U** | **F** | Dev/shadow only |
| `rpc_v1_trade_detail_bootstrap` | — | Reserved in `BackendV2RpcNames` | **E** | Fixtures only | **E** | — | **E** | **Not in staging inventory or migrations grep** |
| `rpc_v1_analytics_revision` | `()` | Revision token for analytics cache | ON `analyticsRevisionRepair` | **None** | **D** | **U** | **C** | Web needs revision hook when V3 ON |
| `rpc_v1_profile_statistics_bootstrap` | `(p_profile_id uuid)` | Legacy stats tab | Fallback | **Active** `profile/[id]` | **D** | **U** | **F** | Supersede with analytics v2 path |
| `rpc_v1_profile_analytics_bootstrap_v2` | `(p_profile_id uuid)` | Profile analytics v2 | DEBUG/shadow | **No** | **D** | **U** | **B** | iOS shadow flags — web Phase 2 optional |
| `rpc_v1_profile_bootstrap` | `(p_identifier, p_initial_tab, …)` | Profile shell | ON `profile` | Repo; flag OFF | **D** | **U** | **B** | |
| `rpc_v1_profile_insights_bootstrap` | `(p_days, p_start, p_end)` | Creator insights | ON `profileInsights` | Gated page | **D** | **R** OK | **B** | Forward migrations 1–6 may add columns (**98**) |
| `rpc_v1_profile_tab_trades_v2` | `(p_profile_id, p_limit, p_cursor)` | TradeSummary cards | ON `profileTradesSummaryV2` | **No** | **D** | **U** | **C** | No web flag |
| `rpc_v1_feed_bootstrap` | scope/filter/limit/cursor | Feed page v1 | ON | **Active** default ON | **D** | **R** OK | **A** | v1 path |
| `rpc_v2_feed_bootstrap` | + rank session fields | Rotating rank | ON `feedRotatingRank` | Repo; flag OFF | **D** | **U** | **B** | Forward 11–14 (**98**) for full parity |
| `rpc_v1_messaging_bootstrap` | `(p_limit, p_cursor timestamptz)` | Legacy inbox | catch-up | Fallback | **D** | **U** | **F** | |
| `rpc_v2_messaging_bootstrap` | `(p_limit, p_cursor text, p_mark_message_notifications_read bool)` | Inbox bootstrap | ON | **Active** | **D** | **R** OK | **A** | |
| `rpc_v1_conversation_thread_bootstrap` | `(p_conversation_id, …)` | Thread history | ON `messageThreads` | Repo; flag OFF | **D** | **U** | **B** | |
| `rpc_v1_conversation_bootstrap` | — | In `versioning.ts` | iOS refs | **E** | **E** | — | **E** | Use thread bootstrap |
| `rpc_v1_activity_bootstrap` | cursor filters | Activity/notifications | ON `activity` | **No app caller** (**S** 03-rpc) | **D** | **R** OK | **B** | IMP-17A wiring |
| `rpc_v1_explore_bootstrap` | trader/room limits | Explore home | ON `explore` | **Wired** — [118](./118-s2-004-implementation-report.md) | **D** | **U** | **B** | |
| `rpc_v1_leaderboard_bootstrap` | timeframe/category | Leaderboard | ON | **Ungated** `lib/leaderboardBootstrap.ts` | **D** | **U** | **A** | Flag exists but bypassed (**S**) |
| `rpc_v1_leaderboard_curve` | filters | Sparkline curve | ON | Partial | **D** | **U** | **B** | |
| `rpc_v1_room_bootstrap` | room/section limits | Trade room | ON `rooms` | Repo; flag OFF | **D** | **U** | **B** | |
| `rpc_v1_trade_rooms_home_bootstrap` | discovery cursors | Rooms home | ON | Partial community | **D** | **U** | **C** | |
| `rpc_v1_prop_firm_bootstrap` | `()` | Prop firm dashboard bundle | ON `propFirm` | Repo + legacy fallback | **D** | **R** OK | **B** | |
| `rpc_v1_getting_started_signals` | `()` | Checklist signals | ON `gettingStarted` | **Ungated** RPC | **D** | **U** | **A** | No web flag key |
| `rpc_v1_psychology_check_in_window` | `(p_account_id uuid)` | Check-in window | via loaders | **Active** RPC | **D** | **U** | **A** | |
| `rpc_v1_check_in_history_bootstrap` | date range | History | iOS | Thin/**RTV** | **D** | **U** | **C** | |
| `rpc_v1_viewer_sync_state` | `()` | Reconcile deltas | ON `viewerSyncState` | **None** | **D** | **U** | **C** | Optional Phase 2 — avoid duplicate RT |
| `rpc_v1_viewer_active_stories` | `()` | Story rail | ON | `activeStories.ts` | **D** | **U** | **A** | |
| `rpc_v1_story_for_viewer` / `story_record_view` / DM access | story id | Stories | ON | **Active** | **D** | **U** | **A** | |
| `rpc_v1_story_insights` | story id | Creator insights | ON | **No** | **D** | **U** | **B** | |
| `rpc_v1_ai_*` / coach tables | various | AI Analyst | iOS partial | BFF `app/api/ai/*` | Partial | **U** | **D** | Forward migrations 8–10 (**98**) |
| `rpc_v1_post_detail_bootstrap` | — | Registry only | OFF | **E** | **E** | — | **E** | |
| `rpc_v1_settings_bootstrap` | — | Registry only | OFF | **E** | **E** | — | **E** | Settings uses table reads |

---

## Mutations and side-effect RPCs (sample)

| RPC | Web | iOS | Class |
|-----|-----|-----|-------|
| `rpc_v1_profile_pin_content` / `unpin` / `reorder` | REST or partial | ON profile | **C** — align with profile bootstrap invalidation |
| `rpc_v1_feed_record_impressions` | Gated recorder | ON | **B** |
| `rpc_v1_creator_record_content_views` / `shares` | Partial | ON | **B** |
| `rpc_v1_vault_state_batch` | Vault provider | iOS | **B** |
| `rpc_v1_leave_group_conversation` | Messages UI | ON | **B** |
| Trade room admin RPCs | Community partial | ON | **C** |

Full historical catalog: [03-rpc-inventory](./03-rpc-inventory.md) — reconcile overload rows against this matrix.

---

## Web registry gaps vs staging

| Item | Action |
|------|--------|
| `BackendV2RpcNames` lacks analytics RPC keys | Add names only when implementing loaders (no SQL change) |
| `trade_detail_bootstrap`, `conversation_bootstrap`, `post_detail_bootstrap`, `settings_bootstrap` | Remove from active adoption plan — **E** on staging |
| `trades_list_bootstrap` dual overload | Web clients must call **`rpc_v1_trades_list_bootstrap_v2`** with full arg map (**D** until documented wrapper) |
| `rpc_v2_messaging_bootstrap` cursor type | `text` on staging — web decoder already targets v2 (**S**) |

---

## Adoption feature-flag map

| RPC family | Web flag today | iOS shipped | Phase 2 flag work |
|------------|----------------|-------------|-------------------|
| Analytics V3 / calendar V2 | **No env keys** in `flags.ts` | ON | Add `dashboardAnalyticsV3`, `calendarAnalyticsV2`, `tradesList`, `tradeJournalSummaryV2`, `profileTradesSummaryV2`, `viewerSyncState` or equivalent bundle flag |
| Session / dashboard | OFF | ON | Staging preview env ladder |
| Feed rank v2 | OFF | ON | `feedRotatingRank` + session persistence |
| Message threads | OFF | ON | `messageThreads` |

---

## Staging execution policy

- Read-only smoke: use WP-000E `primary_pro` fixture; never production credentials in docs.
- Do not enable production web flags until Phase 2 exit + PO sign-off ([88](./88-final-remaining-closure-requirements.md)).
- Reuse RPCs unchanged where iOS already ships — no new bootstrap unless **E** confirmed.