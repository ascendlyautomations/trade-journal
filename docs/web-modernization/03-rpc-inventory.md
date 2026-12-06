# Audit 03 — RPC & Remote Procedure Inventory

**Date:** 2025-11-30  
**Phase 2 exit:** Closure RPC/legacy status — [141-i2-007](./141-i2-007-phase-2-closure-report.md) §5–6; staging export `supabase/staging/artifacts/wp000e-staging-rpc-inventory.txt`.  
**Scope:** Postgres RPCs and closely related remote functions used by native iOS or web for authenticated product behavior.

**Legend**

| Deployment | Meaning |
|------------|---------|
| **Repo-verified** | Named in `lib/database.types.ts` and/or `supabase/migrations/*.sql` in this repository |
| **Inferred** | Referenced in client code only; migration not traced in this audit pass |
| **RTV** | Requires runtime verification against deployed Supabase project |

| Web consumption class | Meaning |
|-------------------------|---------|
| **Active** | Called in production code path (may be flag-gated) |
| **Disabled** | Repository/decoder exists; flag default prevents use |
| **Partial** | Called but UI does not fully consume contract |
| **Available** | Types/decode exist; no UI/repository wiring |
| **Legacy** | Superseded but still used as fallback |
| **BFF-only** | iOS uses HTTP route; no direct browser RPC |

**Authority:** iOS `BackendV2Versioning.RPCName` + web `BackendV2RpcNames` + `lib/database.types.ts`.

---

## 1. Screen bootstrap RPCs (`rpc_v1_*` / `rpc_v2_*`)

| RPC | Domain | Args (summary) | Auth | Web TS contract | Web call path | iOS call path | Web flag | iOS shipped | Web class |
|-----|--------|----------------|------|-----------------|---------------|---------------|----------|-------------|-----------|
| `rpc_v1_session_bootstrap` | Session | none | authenticated | `lib/backendV2/contracts.ts` | `sessionBootstrapRepository.ts` | `SessionBootstrapRepository.swift` | `session` OFF | ON | Disabled |
| `rpc_v1_dashboard_bootstrap` | Dashboard | optional account | authenticated | yes | `dashboardBootstrapRepository.ts`; `appDataCache` when flag ON | `DashboardBootstrapRepository.swift` | `dashboard` OFF | ON | Disabled |
| `rpc_v1_feed_bootstrap` | Feed | cursor args | authenticated | yes | `feedBootstrapRepository.ts` | `FeedBootstrapRepository.swift` | `feed` ON | ON | **Active** (v1 fallback) |
| `rpc_v2_feed_bootstrap` | Feed | session rank args | authenticated | partial | `feedBootstrapRepository.ts` when `feedRotatingRank` | `FeedBootstrapRepository.swift` | `feedRotatingRank` OFF | ON | Partial |
| `rpc_v1_messaging_bootstrap` | Messaging | none | authenticated | yes | fallback in messaging repo | catch-up iOS | — | legacy | Legacy fallback |
| `rpc_v2_messaging_bootstrap` | Messaging | none | authenticated | yes | `messagingBootstrapRepository.ts` | `MessagingBootstrapRepository.swift` | `messages` ON | ON | **Active** |
| `rpc_v1_conversation_thread_bootstrap` | DM thread | conv id + cursor | authenticated | yes | `conversationThreadBootstrapRepository.ts` | `ConversationThreadBootstrapRepository.swift` | `messageThreads` OFF | ON | Disabled |
| `rpc_v1_room_bootstrap` | Trade room | room id | authenticated | yes | `roomBootstrapRepository.ts` | `RoomBootstrapRepository.swift` | `rooms` OFF | ON | Disabled |
| `rpc_v1_profile_bootstrap` | Profile | identifier | authenticated/anon | yes | `profileBootstrapRepository.ts` | `ProfileBootstrapRepository.swift` | `profile` OFF | ON | Disabled |
| `rpc_v1_activity_bootstrap` | Notifications | cursor | authenticated | yes | **no app caller** | `ActivityBootstrapRepository.swift` | `activity` OFF | ON | Available |
| `rpc_v1_explore_bootstrap` | Explore | none | authenticated | fixtures only | **no app caller** | `ExploreBootstrapRepository.swift` | `explore` OFF | ON | Available |
| `rpc_v1_leaderboard_bootstrap` | Leaderboard | filters | authenticated/anon | partial decode | `lib/leaderboardBootstrap.ts` (bypasses flag) | `LeaderboardBootstrapRepository.swift` | `leaderboard` OFF | ON | **Active** (ungated) |
| `rpc_v1_calendar_bootstrap` | Calendar | month/year | authenticated | fixtures only | **no app caller** | `CalendarBootstrapRepository.swift` | `calendar` OFF | ON | Available |
| `rpc_v1_trades_list_bootstrap` | Trades | window | authenticated | **no decode module** | **none** | `TradesListBootstrapRepository.swift` | N/A / iOS `tradesList` | ON | Available (iOS only) |
| `rpc_v1_trades_list_bootstrap_v2` | Trades | TradeSummary v2 | authenticated | contract tests only | **none** | iOS journal/profile | iOS `tradeJournalSummaryV2` | ON/Debug | Available (iOS only) |
| `rpc_v1_trade_detail_bootstrap` | Trade detail | trade id | authenticated | fixtures | **none** | iOS detail | `tradeDetail` OFF | OFF | Available |
| `rpc_v1_post_detail_bootstrap` | Post detail | post id | authenticated | fixtures | **none** | iOS | OFF | OFF | Available |
| `rpc_v1_settings_bootstrap` | Settings | none | authenticated | fixtures | **none** | iOS settings | `settings` OFF | OFF | Available |
| `rpc_v1_prop_firm_bootstrap` | Prop firm | none | authenticated | yes | `propFirmBootstrapRepository.ts` | `PropFirmBootstrapRepository.swift` | `propFirm` OFF | ON | Disabled |
| `rpc_v1_getting_started_signals` | Onboarding | none | authenticated | `gettingStartedSignalsRpc.ts` | `gettingStartedChecklistSignals.ts` | `GettingStartedRepository.swift` | no web flag | ON | **Active** (ungated RPC) |
| `rpc_v1_psychology_check_in_window` | Check-in | window | authenticated | daily check-in types | `dailyCheckIn/fetchPsychologyCheckInWindowRpc.ts` | iOS dashboard loader | none | via bootstrap | **Active** |
| `rpc_v1_check_in_history_bootstrap` | Check-in history | range | authenticated | **assumed types** | **RTV** thin usage | iOS | OFF | partial | Partial / RTV |
| `rpc_v1_viewer_sync_state` | Reconcile | none | authenticated | types only | **none** | `ViewerSyncReconciliationCoordinator.swift` | N/A | ON | iOS only |
| `rpc_v1_demo_snapshot` | Demo | none | special | — | admin/demo API | `AppLaunchController.swift` | — | — | Admin/demo |

**Pagination / payload:** Bootstraps generally return bounded windows + cursors (feed, messages, thread, activity). Dashboard bootstrap ships trade **window** meta, not full history (**verified** phase docs). Feed v2 adds rank session (**verified** `lib/feedRotatingSession.ts`).

**Fallback:** Each `*BootstrapRepository.ts` dual-runs or falls back to REST when flag OFF or RPC error (**verified** pattern in `feedBootstrapRepository.ts`, `sessionBootstrapRepository.ts`).

---

## 2. Analytics RPCs (highest parity sensitivity)

| RPC | Purpose | Web UI consumes? | iOS | Contract doc | Web class |
|-----|---------|------------------|-----|--------------|-----------|
| `rpc_v1_analytics_dashboard_bootstrap_v3` | Owner dashboard metrics + preset bundles | **No** | **Yes** (`AnalyticsDashboardBootstrapRepository.swift`) | `docs/analytics/DASHBOARD_V3_CONTRACT.md` | Available; iOS Active |
| `rpc_v1_analytics_dashboard_account_charts_v3` | Per-account chart bundles | **No** | **Yes** | same | Available; iOS Active |
| `rpc_v1_analytics_dashboard_aggregate_charts_v3` | Aggregate charts | **No** | **Yes** | same | Available; iOS Active |
| `rpc_v1_analytics_daily_range_bootstrap` | Calendar month daily rows | **No** | **Yes** | `docs/analytics/CALENDAR_V2_CONTRACT.md` | Available; iOS Active |
| `rpc_v1_analytics_calendar_day_trades` | Day trade summaries | **No** | **Yes** | CALENDAR_V2 | Available; iOS Active |
| `rpc_v1_analytics_revision` | Analytics cache revision | **No** | **Yes** (`analyticsRevisionRepair` ON) | migrations | iOS only |
| `rpc_v1_analytics_shadow_compare_range` | Dev/shadow compare | tests | iOS shadow | phase1b tests | Dev only |
| `rpc_v1_profile_statistics_bootstrap` | Profile stats tab | **Yes** `profile/[id]/page.tsx` | **Yes** | `PROFILE_ANALYTICS_V2_CONTRACT.md` (successor) | **Active** (legacy stats path) |
| `rpc_v1_profile_analytics_bootstrap_v2` | Profile analytics v2 | **No** | DEBUG+/shadow | `PROFILE_ANALYTICS_V2_CONTRACT.md` | Available; iOS partial |
| `rpc_v1_profile_public_analytics_revision` | Public analytics rev | **No** | **Yes** | analytics docs | iOS only |
| `rpc_v1_profile_tab_trades` | Profile trades v1 | REST path | fallback iOS | TRADE_SUMMARY_V2 | Legacy |
| `rpc_v1_profile_tab_trades_v2` | TradeSummary v2 cards | **No** | **Yes** | TRADE_SUMMARY_V2 | Available; iOS Active |
| `rpc_v1_profile_tab_trades_summary_shadow_compare` | Shadow | tests | iOS | — | Dev |
| `rpc_v1_profile_account_insights` | Public account cards | partial web | **Yes** | migrations | Partial |
| `rpc_v1_profile_insights_bootstrap` | Creator insights | gated page | **Yes** | `lib/profileInsights/contract.ts` | Partial (`profileInsights` OFF) |

**Semantics (verified from contracts):** V3 uses **America/New_York** civil days (`analytics_calendar_day`), `analytics_realized_sort_ts`, preset bundles — **not** reproduced in web `DashboardCharts` (**verified** Audit 02).

**Doc drift note:** `DASHBOARD_V3_CONTRACT.md` states `dashboardAnalyticsV3` default OFF and not in `productionShippedFlags`; **`BackendV2FeatureFlags.swift` includes `dashboardAnalyticsV3` in `productionShippedFlags`** (**verified**). Treat contract doc as stale for flag defaults.

---

## 3. Feed, stories, social

| RPC | Web | iOS | Class |
|-----|-----|-----|-------|
| `rpc_v1_feed_record_impressions` | `feedImpressionRecorder.ts` (gated) | `FeedImpressionCoordinator.swift` | Partial |
| `rpc_v1_viewer_active_stories` | `activeStories.ts` | `DefaultFeedRepository.swift` | **Active** |
| `rpc_v1_story_record_view` | `activeStories.ts` | feed repo | **Active** |
| `rpc_v1_story_for_viewer` | `storyMediaAccess.ts` | feed repo | **Active** |
| `rpc_v1_owner_story_archive` | `storyMediaAccess.ts` | feed repo | **Active** |
| `rpc_v1_story_dm_media_access` | `storyMediaAccess.ts` | feed repo | **Active** |
| `rpc_v1_story_insights` | **No** | `DefaultFeedRepository.swift` | iOS only |
| `rpc_v1_creator_record_shares` | `creatorShareTracking.ts` | `CreatorShareTracking.swift` | Partial |
| `feed_engagement_counts` | `feedEngagementCounts.ts` | `DefaultInteractionRepository.swift` | **Active** |
| `explore_social_counts` | `exploreDiscover.ts` | `DefaultExploreRepository.swift` | **Active** (non-bootstrap explore) |
| `explore_trade_meta_aggregates` | `exploreDiscover.ts` | explore repo | **Active** |

---

## 4. Messaging & conversations

| RPC | Web | iOS | Class |
|-----|-----|-----|-------|
| `rpc_v1_leave_group_conversation` | `leaveGroupConversation.ts`, messages page | `DefaultMessageRepository.swift` | **Active** |
| `mark_conversation_read` / `mark_conversation_unread` | `conversationReadMarking.ts` | message repo | **Active** (legacy when threads OFF) |
| `get_conversation_unread_counts` | `messageUnread.ts`, Navbar | message repo | **Active** |
| `get_conversation_shared_media` | `conversationSharedMedia.ts` | iOS fetcher | **Active** |
| `get_hidden_blocked_dm_conversation_ids` | blocks helpers | message repo | **Active** |
| `users_have_active_block` | `dmConversation.ts` | message repo | **Active** |

When `messageThreads` ON, thread bootstrap should own read cursors; legacy mark-read RPCs **skipped** in web (`messages/[id]/page.tsx`, **verified** grep).

---

## 5. Trade rooms & LiveKit adjunct RPCs

| RPC | Web | iOS | Class |
|-----|-----|-----|-------|
| `rpc_v1_create_trade_room` | `tradeRoomClient.ts` | `DefaultRoomRepository.swift` | **Active** |
| `rpc_v1_request_trade_room_join` | tradeRoomClient | room repo | **Active** |
| `rpc_v1_viewer_trade_room_join_request` | tradeRoomClient | room repo | **Active** |
| `rpc_v1_list_trade_room_join_requests` | tradeRoomClient | room repo | **Active** |
| `rpc_v1_trade_room_invite_lookup` | `tradeRoomInviteLookup.ts` | room repo | **Active** |
| `rpc_v1_ban_trade_room_member` | `banTradeRoomMember.ts` | room repo | **Active** |
| `rpc_v1_trade_room_discovery` | `exploreCommunityTradeRooms.ts` | explore repo | **Active** |
| `rpc_v1_trade_rooms_home_bootstrap` | **No** | explore repo | iOS only |
| `rpc_v1_search_trade_rooms` | **No** | explore repo | iOS only |
| `popular_trade_rooms` | `popularTradeRooms.ts` | explore repo | **Active** |
| `mark_room_read` | `community/page.tsx`, room bootstrap | room repo | **Active** |
| `get_room_unread_counts` | room bootstrap repo | room repo | **Active** |
| `rpc_v1_broadcast_chat_register_trade_share` | livekit client | broadcast coordinator | **Active** |
| `rpc_v1_public_room_guest_bootstrap` | **RTV** guest paths | iOS | Partial |

LiveKit **session control** is BFF (`/api/livekit/*`), not Postgres RPC — see protected registry in `03-data-architecture.md`.

---

## 6. Trades, accounts, mutations (selected)

| RPC | Web | iOS | Notes |
|-----|-----|-----|-------|
| `rpc_v1_trade_owner_read` | `tradeOwnerRead.ts` | `DefaultTradeRepository.swift` | Detail hydration |
| `rpc_v1_trades_owner_rows` | `tradeOwnerRead.ts` | trade repo | Owner rows |
| `delete_own_trade` | `deleteTrade.ts` | trade repo | Mutation |
| `graduate_eval_to_funded` | `accountLifecycle.ts` | trade repo | Mutation |
| `record_account_payout` / `delete_*` | prop firm libs | trade repo | Payouts |
| `select_free_plan_trade_accounts` | BFF `/api/accounts/select-free-slots` | iOS BFF | Protected |
| `rpc_v1_vault_state_batch` | `vault/repository.ts` | iOS vault | **Active** |

---

## 7. Auxiliary & admin (web-heavy)

| RPC | Typical consumer | Shared with iOS |
|-----|------------------|-----------------|
| `rpc_v1_product_events_ingest` | `lib/productAnalytics/tracker.ts` | iOS analytics repo |
| `admin_*` bundles | `lib/admin*.ts` | iOS admin repos (subset) |
| `rpc_v1_admin_demo` | `app/api/admin/demo` | iOS `DemoAdminClient` |

---

## 8. Deployment verification disclaimer

**Verified in repo:** Function names and grants appear in `lib/database.types.ts` generated from Supabase schema (snapshot at codegen time).

**Not verified in this audit:** Whether production/project branch matches current `main` migrations, RPC grants to `anon`, or v2 feed exclusively deployed.

**RTV for Audit 04:** Call each bootstrap RPC with test JWT; confirm 404/permission vs success; compare `meta.contract_version`.

---

## 9. Summary classification counts (approximate)

| Class | Count (bootstrap + analytics core) |
|-------|-------------------------------------|
| Active & correct on web | ~15 (feed/messages partial, leaderboard, stories, many mutations) |
| Implemented but flag-disabled | ~10 bootstrap repos |
| Available, iOS-only analytics | ~8 (V3, calendar V2, trades list v2) |
| Partial | ~12 |
| Legacy fallbacks | messaging v1, profile trades v1, client-side dashboard |

See [03-flag-readiness.md](./03-flag-readiness.md) for enablement prerequisites per flag.