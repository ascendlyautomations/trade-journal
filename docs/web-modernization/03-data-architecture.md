# Audit 03 — Web Data Architecture, Caching & Target Model

**Date:** 2025-11-30  
**Related:** [03-rpc-inventory](./03-rpc-inventory.md), [03-flag-readiness](./03-flag-readiness.md), [02-ios-web-parity](./02-ios-web-parity.md)

---

## 1. Current web data plane (verified)

```
Browser
  AppRootLayout providers (UserProfile, Billing, Vault, Upload, Gates)
  PlatformChrome / WebAppChrome
  Page components (often "use client")
       │
       ├─► lib/backendV2/*BootstrapRepository (flag-gated RPC → decode → *BootstrapCache / session caches)
       ├─► lib/appDataCache.ts (trades, accounts in-memory + history/analytics expansion)
       ├─► Direct supabase.from / supabase.rpc (legacy domain libs)
       ├─► fetch("/api/...") BFF (AI, billing, broker, LiveKit)
       └─► supabase.channel (ad-hoc Realtime)
```

**iOS reference plane** (`native-ios/ARCHITECTURE.md`):

```
View → ViewModel → Repository → RPCClient / BFF → RealtimeHub patch
              └─► GRDB disk cache (per-feature)
```

**Gap:** Web lacks a single **RealtimeHub**; web analytics lack a single **AnalyticsRepository** equivalent to iOS `AnalyticsDashboardBootstrapRepository.swift`.

---

## 2. Screen-by-screen loading map (authenticated)

**Legend:** ✅ verified path; ⚠ assumption; 🔁 duplicate risk.

| Screen | Initial sequence | RPC / REST / BFF | Realtime | Client calc | iOS analogue | Notes |
|--------|------------------|------------------|----------|-------------|--------------|-------|
| **Login / onboarding** | Profile ensure, gates | profiles REST; RPC onboarding acks | — | — | Auth stack | Client gates only |
| **Dashboard** | `UserProfileProvider` → `warmAppDataCaches` / critical warm → `useCachedTrades` | REST trades window; dashboard bootstrap if flag; **no V3** | notifications channel optional | **DashboardCharts** from trades | Session∥Dashboard bootstrap + **V3 RPC** | 🔁 trades+accounts when dashboard OFF |
| **Trades** | `useCachedTrades(fullHistory)` | REST journal select | broker realtime bridge | filters, copy groups | `tradesList` V2 RPC | Full history download ⚠ P1 |
| **Trade detail** | cache + `tradeOwnerRead` RPC | `rpc_v1_trade_owner_read` | trade social layer | RR, screenshots | trade detail bootstrap path | Mobile surface wrapper only |
| **Calendar** | `useCachedTrades` + filter | **no analytics range RPC** | — | day/month aggregation | calendar V2 RPC | P0 semantics |
| **Prop firm** | prop firm page hooks | `propFirm` bootstrap OR legacy | — | charts | prop firm bootstrap | Mobile wrapper |
| **Scorecard** | `useScorecardPageHydration` | trades + check-in RPC window | — | `buildScorecard` | domain builder | Shared TS domain |
| **Psychology** | page loaders | check-in RPC; coach BFF | — | analytics components | psychology repos | Titles hidden mobile |
| **Feed** | feed bootstrap if ON | `rpc_v1/v2_feed_bootstrap`; stories RPCs | multiple channels in page | — | FeedScreenViewModel | Large page file |
| **Messages inbox** | messaging bootstrap | `rpc_v2_messaging_bootstrap` | inbox channel | — | MessagingDomain | ON default |
| **DM thread** | legacy OR thread bootstrap | thread RPC if flag | thread channel | — | ConversationViewModel | **messageThreads OFF** |
| **Community / room** | inline loads | room bootstrap if flag else REST fan-out | heavy inline | — | RoomConversationViewModel | Monolith ⚠ |
| **Profile** | profile bootstrap optional | statistics RPC; tab REST | profile realtime | — | profile bootstraps | TradeSummary V2 gap |
| **Explore** | `exploreDiscover` | legacy RPCs; **not** explore bootstrap | — | — | ExploreViewModel | Flag unused |
| **Leaderboard** | leaderboard page | `rpc_v1_leaderboard_bootstrap` | — | presentation | Leaderboard + curve | Ungated RPC |
| **Notifications** | table query | **no** activity bootstrap | notification realtime | display format | Activity bootstrap | iOS typed rows |
| **Settings** | massive client fetches | mixed REST + Stripe BFF | — | — | Settings VM | Monolith |
| **Vault** | VaultProvider | `rpc_v1_vault_state_batch` | — | — | Vault store | — |
| **Analyst / AI** | BFF turns | `/api/ai/*`, `analyze-trade` | — | — | DefaultAIRepository | Shared BFF |
| **Admin** | admin libs | admin RPC bundles | — | — | Admin clients | Web superset |

### Cross-screen issues (verified / suspected)

| Issue | Severity | Evidence |
|-------|----------|----------|
| Unbounded / full trade history on trades page | P1 | `fullHistory: true` in `trades/page.tsx` |
| Dashboard + trades + calendar share one cache | P2 | `appDataCache.ts` |
| Sequential warm when dashboard OFF | P2 | `dataPrefetch.ts` parallel trades+accounts |
| Community page duplicate fetch on mount | P1 ⚠ | file size + rooms flag branch — **RTV** |
| Getting Started merges RPC + trade cache | P2 | `gettingStartedChecklistSignals.ts` |
| Profile statistics RPC while iOS moves to Analytics V2 | P1 | different contracts |

---

## 3. Analytics parity (detailed)

### Dashboard Analytics V3

| Dimension | iOS (authoritative) | Web (current) |
|-----------|---------------------|---------------|
| Data source | `rpc_v1_analytics_dashboard_bootstrap_v3` + account charts RPC | Filtered **raw trades** in memory |
| Time zone | ET civil (`analytics_calendar_day`) | Trade `created_at` / dashboard date helpers — **not same contract** |
| Account presets | Server multi-preset bundles | Client preset logic in dashboard components |
| Equity / DD | `analytics_realized_sort_ts` | Client sort on trades |
| Copy trading | Server scope in SQL | `copyTradePresentation`, account filters client-side |
| Empty states | RPC meta | Client |

**Conclusion:** Existing V3 RPC **can eliminate** client KPI drift (**verified** RPC exists). Web needs a **decoder + hook** (not new SQL). Preserve web-only: desktop multi-column chart layout, export/share modals.

### Calendar Analytics V2

| Dimension | iOS | Web |
|-----------|-----|-----|
| Month grid | `rpc_v1_analytics_daily_range_bootstrap` | Sum trades by date in browser |
| Day drill-down | `rpc_v1_analytics_calendar_day_trades` | Trade list filter |
| Prop-firm trading day rules | Server / mode filters | Partial client filters |

**Conclusion:** Calendar page should become a **consumer of range RPC + day RPC**, mirroring iOS `CalendarViewModel` — aligns with `PHASE4_75` (“Calendar consumes dashboard dataset”) **only for rollback**; parity requires analytics RPC ownership.

### Profile statistics & Trade Summary V2

- Web profile stats: `rpc_v1_profile_statistics_bootstrap` (**active**).
- iOS migrating to `rpc_v1_profile_analytics_bootstrap_v2` + `profileTradesSummaryV2` tab RPC.
- Web journal list: REST via `appDataCache`, not `trades_list_bootstrap_v2`.

**Trade Summary contract:** `docs/trade/TRADE_SUMMARY_V2_CONTRACT.md` — iOS production; web tests only.

### Prop firm, psychology, scorecard, leaderboard

| Area | iOS | Web |
|------|-----|-----|
| Prop firm | `propFirm` bootstrap ON | Flag OFF; partial legacy |
| Psychology analytics | native reports | page-level components; BFF coach |
| Scorecard | `TradingScorecardBuilder` domain | `lib/scorecard/buildScorecard.ts` — **likely partial parity** ⚠ RTV |
| Leaderboard | bootstrap + **curve** RPC | bootstrap only, no curve |

### Web-specific analytics to preserve

- Desktop chart tooltips / expandable panels
- Marketing demo dashboards (`/demo/*`) using demo fixtures
- Admin analytics bundles (staff only)

---

## 4. Cache architecture

### Web layers (verified)

| Layer | Location | Owns |
|-------|----------|------|
| L0 Profile session | `UserProfileProvider` + profile pick | viewer slice, auth lifecycle |
| L1 Trade/account hub | `lib/appDataCache.ts` | trades[], accounts[], history/analytics completeness flags |
| L2 Bootstrap disks/memory | `lib/backendV2/*BootstrapCache.ts` | per-screen RPC payloads |
| L3 Session caches | `lib/*SessionCache.ts` (9 files) | feed, room, profile, inbox, etc. |
| L4 Domain micro-caches | leaderboard, explore, copy trading, trading prefs | feature-specific |
| L5 Browser persistence | localStorage (appearance, flags, tour), optional native bridge | `nativeSilentCacheBridge` |

### iOS layers (reference)

Memory → GRDB disk → image pipeline → Keychain (`ARCHITECTURE.md` §11). **Viewer-scoped keys** on disk.

### Problems (verified)

| Problem | Detail |
|---------|--------|
| Duplicate ownership | Trades loaded via REST while dashboard bootstrap could own window |
| Missing analytics revision | iOS `analyticsRevisionRepair`; web does not call `rpc_v1_analytics_revision` |
| Inconsistent invalidation | Trade mutate updates `appDataCache` but not bootstrap caches uniformly |
| Session cache without session flag | Caches exist but cold path skips population |
| Cross-user | Provider reset on sign-out (**verified**); RTV rapid user switch |

### Recommended unified ownership (reuse existing modules)

| Domain | Single owner module | Consumers |
|--------|---------------------|-----------|
| Viewer + badges | `sessionBootstrapCache` + `UserProfileProvider` | Navbar, tab bar, gates |
| Trade window (journal) | `appDataCache` **or** `tradesListBootstrap` applier | dashboard, trades, calendar **read-only** |
| Analytics aggregates | **New** `lib/analytics/ownerAnalyticsStore.ts` (proposed) wrapping V3 + calendar RPCs | dashboard, calendar, prop firm overlays |
| Inbox | `messagingBootstrapCache` + `messagesInboxSessionCache` | messages shell |
| Thread | `conversationThreadBootstrapCache` | thread page |
| Feed page 1 | `feedBootstrapCache` | feed |

**Do not** add Redux/Zustand unless audit proves insufficient — extend `appDataCache` + backendV2 caches.

### Stale-while-revalidate pattern (browser-appropriate)

Mirror iOS intent with existing tools:

1. **Paint** from `read*BootstrapCache` / `getCachedTrades` synchronously where pages already do.
2. **Revalidate** via repository single-flight (`*SingleFlight.ts` files exist).
3. **Patch** via Realtime (future hub) or targeted invalidation on mutate.

`docs/backend-v2/PHASE_D_WEB_LOADING.md` — skeletons; use for loading states when switching to RPC-first.

---

## 5. Desktop vs mobile web data sharing

**Verified:** Grep of `app/components/mobile/**` shows **no direct `supabase.from` / `.rpc`** in mobile components (presentation-only pattern).

| Pattern | Examples | Recommendation |
|---------|----------|------------------|
| Presentation split | `MobileWebTradesSurface`, `MobileWebPropFirmSurface`, `MobileWebClipsPager` | Keep; pass data via shared hooks |
| Shared hook | `useCachedTrades`, `useUserProfile`, page-level state | Extend hooks, not mobile forks |
| Hidden fetch | ⚠ feed page mounts both viewports — **RTV** if desktop queries run hidden on phone | Guard fetches with `usePhoneWebTouchTarget` or single data parent |
| Mutation | Quick trade, compose — shared modals | Already shared |

**Target:** One **screen controller hook** per major route (e.g. `useDashboardData()`, `useCalendarAnalytics()`) returning view-model shape; mobile/desktop only map to UI.

---

## 6. Protected dependency registry (preliminary)

### BFF routes used by iOS (**do not change contracts** without iOS review)

Verified from `native-ios/**/*.swift` path strings:

| Prefix | Purpose |
|--------|---------|
| `/api/integrations/tradovate/*` | OAuth, link, sync, import |
| `/api/integrations/rithmic/*` | Connect, accounts, sync |
| `/api/integrations/broker/import/*` | Unified import run |
| `/api/livekit/*` | Voice, broadcast, OBS, stage |
| `/api/ai/*` | Trade AI, portfolio, conversations |
| `/api/analyze-trade` | Legacy/semi trade analysis |
| `/api/psychology-coach` | Psychology coach turns |
| `/api/push/register`, `/api/push/badge`, performance reminders | Push |
| `/api/notifications/*` | Activity notification writes |
| `/api/trade-room-join-requests/*` | Approve/decline |
| `/api/trade-import/screenshot-extract` | Screenshot import |
| `/api/accounts/select-free-slots` | Free tier |
| `/api/admin/platform-updates` | Demo admin (subset) |

### Shared TypeScript affecting BFF

| Module | Risk |
|--------|------|
| `lib/integrations/tradovate/*` | Broker payloads |
| `lib/livekit/*` | LiveKit contracts |
| `lib/server/ai/*` | AI turn shapes |
| `lib/billingEntitlement` | Entitlement checks |

### Web-safe to modify (typical)

- Pure UI components without API shape changes
- `MobileWeb*` presentation
- Marketing routes
- Web-only admin pages **if** BFF unchanged

### Shared Supabase RPCs

Any change to listed RPCs in [03-rpc-inventory](./03-rpc-inventory.md) is **blocked pending iOS review**.

---

## 7. Recommended target architecture (web-specific)

### Session initialization

1. Auth cookie/session via `supabaseClient` (unchanged).
2. **Parallel** on login: `loadSessionBootstrapForUser` (when `session` ON) + `startCriticalDashboardWarm` (existing `dataPrefetch.ts`).
3. Apply session cache → `UserProfileProvider` picks slice; navbar reads badges from cache only.

### Screen bootstrap ownership

| Screen | Owner call | Cache |
|--------|------------|-------|
| Dashboard | session + **analytics V3** + optional `dashboard` bootstrap | session + analytics store + trade window |
| Feed | `loadFeedBootstrap` | feedBootstrapCache |
| Messages | `loadMessagingBootstrap` | messagingBootstrapCache |
| Thread | `loadConversationThreadBootstrap` | conversationThreadBootstrapCache |
| Profile | `loadProfileBootstrap` + tab loaders | profileSessionCache |
| Community room | `loadRoomBootstrap` | roomSessionCache |

Use existing `BackendV2RpcClient` + decode functions — **no second RPC client**.

### Shared hooks (proposed names)

- `useOwnerAnalyticsDashboard()` — wraps V3 + chart RPCs, revision-aware
- `useOwnerCalendarMonth(year, month)` — range bootstrap
- `useJournalTradesList()` — trades list v2 with pagination
- `useMessagingInbox()` / `useConversationThread(id)` — thin wrappers over existing repos

### Realtime

**Phase approach:** Keep per-feature channels short-term; introduce `lib/realtime/realtimeRegistry.ts` mapping table (event → cache patch function) inspired by iOS `RealtimeHub` — **documentation-only proposal**.

### Errors & rollback

Use `BackendV2RpcError` + existing REST fallbacks in repositories; flags OFF = instant rollback.

---

## 8. Implementation bundles

### Bundle A — Shared web data foundation

| Field | Content |
|-------|---------|
| Prerequisites | None |
| Screens | All authenticated |
| Reuse | `sessionBootstrapRepository`, `dataPrefetch`, cache invalidation on sign-out |
| Changes | Enable `session` in staging; navbar unread ownership; document cache keys |
| Complexity | M |
| Risk | Duplicate session RPC — use `PHASE5_2` checklist |
| Acceptance | One session bootstrap per login; badges match iOS |
| Rollback | `NEXT_PUBLIC_BACKEND_V2_SESSION=0` |

### Bundle B — Analytics V3 + Calendar V2

| Field | Content |
|-------|---------|
| Prerequisites | Bundle A optional; decoders in `lib/analytics/` |
| Screens | dashboard, calendar, dashboard widgets on other pages |
| Reuse | RPCs in DB types; `tradeDailyStatsMetrics.ts` for client-side derivation parity tests |
| Changes | New owner analytics store; replace trade-aggregation in `DashboardCharts` + calendar |
| Complexity | **XL** |
| Risk | **P0** — wrong chart if decoder drift |
| Acceptance | Shadow compare with iOS account OR `analytics_shadow_compare_range` in staging |
| Rollback | Feature flag env; keep trade cache path behind flag |

### Bundle C — Dashboard bootstrap (trade window)

| Field | Content |
|-------|---------|
| Prerequisites | Bundle A |
| Screens | dashboard, trades (initial window), getting started |
| Reuse | `dashboardBootstrapRepository`, `appDataCache` integration exists |
| Changes | Enable `dashboard`; stop full REST window when bootstrap supplies meta |
| Complexity | M |
| Risk | Double fetch if both ON without cleanup |
| Acceptance | Single dashboard bootstrap per session cold start |
| Rollback | dashboard flag OFF |

### Bundle D — Trades list V2 + trade detail

| Field | Content |
|-------|---------|
| Prerequisites | Bundle C or independent |
| Screens | trades, profile trades tab, trade detail |
| Reuse | iOS contract tests mirror in `lib/trade/tradeSummaryV2.*` |
| Changes | New repository applier; paginate; stop `fullHistory` default |
| Complexity | L |
| Risk | iOS journal privacy contract |
| Acceptance | Contract tests + page parity RTV |
| Rollback | REST `ensureTradesLoaded` |

### Bundle E — Messaging threads

| Field | Content |
|-------|---------|
| Prerequisites | `messages` ON (already) |
| Screens | messages thread, navbar |
| Reuse | `conversationThreadBootstrapRepository` |
| Changes | Enable `messageThreads`; remove legacy parallel loaders |
| Complexity | M |
| Risk | Unread drift |
| Acceptance | Thread open mark-read RTV |
| Rollback | messageThreads OFF |

### Bundle F — Feed rotating rank

| Field | Content |
|-------|---------|
| Prerequisites | `feed` ON |
| Screens | feed |
| Reuse | `feedBootstrapRepository` v2 path |
| Changes | Enable `feedRotatingRank` env |
| Complexity | S |
| Risk | Ranking regressions |
| Acceptance | Impression + order RTV |
| Rollback | flag OFF → v1 feed |

### Bundle G — Profile + insights

| Field | Content |
|-------|---------|
| Screens | profile, insights |
| Reuse | `profileBootstrapRepository`, profile insights repo |
| Changes | Enable flags; wire tab v2 trades |
| Complexity | L |

### Bundle H — Rooms + community

| Field | Content |
|-------|---------|
| Screens | community, room |
| Reuse | `roomBootstrapRepository`, phase F tests |
| Changes | Enable `rooms`; shrink `community/page.tsx` |
| Complexity | XL (file size) |

### Bundle I — Activity, explore, leaderboard

| Field | Content |
|-------|---------|
| Blocked items | Activity + explore need repos |
| Leaderboard | Wire flag + curve RPC |
| Complexity | M–L |

### Bundle J — Prop firm + settings + broker

| Field | Content |
|-------|---------|
| Reuse | `propFirmBootstrapRepository`, existing BFF broker routes |
| Changes | Enable propFirm; settings decomposition (later) |
| Complexity | M |

**Dependency graph:** A → C → D; B parallel to C but needs trade account list from session/dashboard; E independent; H depends on A for badges optional.

---

## 9. Runtime verification plan (Audit 04)

Consolidated from Audits 01–03:

| ID | Verify |
|----|--------|
| RTV-01 | Effective prod `NEXT_PUBLIC_BACKEND_V2_*` and localStorage overrides |
| RTV-02 | RPC 404/permission for V3, calendar range, trades list v2 |
| RTV-03 | Cold load request count: login → dashboard idle (HAR) vs iOS |
| RTV-04 | Duplicate `session_bootstrap` / `dashboard_bootstrap` on navigation back |
| RTV-05 | Dashboard KPI parity (same account, preset, date) iOS vs web |
| RTV-06 | Calendar month totals vs iOS |
| RTV-07 | Profile trade card fields Summary V2 |
| RTV-08 | `messageThreads` ON: unread + mark-read |
| RTV-09 | Feed order with `feedRotatingRank` |
| RTV-10 | Leaderboard category/timeframe + curve |
| RTV-11 | `fullHistory` trades payload size |
| RTV-12 | Mobile vs desktop duplicate fetch on feed |
| RTV-13 | Community room cold load with `rooms` ON/OFF |
| RTV-14 | Stripe/Apple cross-login entitlement |
| RTV-15 | Fallback when RPC error (REST semantics) |

**Method:** Staging only; test user with large history; compare Network tab + optional `analytics_shadow_compare_range` (non-prod).

---

## Executive summary

1. **Reuse:** Most building blocks exist — `lib/backendV2/*` (repositories, caches, single-flight, contracts, tests), `appDataCache`, domain libs (`scorecard`, `leaderboardBootstrap`, `gettingStartedChecklistSignals`), and BFF routes already shared with iOS. The program is **wiring and analytics presentation**, not a new platform layer.

2. **Closest ready flags:** `feed`, `messages` (production ON); **`messageThreads`**, **`feedRotatingRank`**, **`session`**, **`propFirm`**, **`profileInsights`** have repositories and UI branches awaiting env ON. **`leaderboard`** already calls RPC but needs iOS **curve** parity and optional flag gating.

3. **Foundational first:** (A) **`session` bootstrap** with duplicate audit, then (B) **owner analytics module** for Dashboard V3 + Calendar V2 RPCs — largest P0 semantics win. Optional (C) **`dashboard` bootstrap** for trade/account window ownership without alone fixing charts.

4. **Widest screen benefit:** Analytics bundle touches **dashboard, calendar, prop firm overlays, getting started trade counts, and future profile stats alignment** — more surfaces than any single bootstrap flag.

5. **Greatest iOS risk:** Modifying **broker** (`app/api/integrations/*`), **LiveKit**, **AI**, **push**, or **notification** BFF handlers; changing **shared RPC definitions** used in production iOS; or altering **entitlement** fields without StoreKit/Stripe coordination.

6. **Runtime verification before implementation:** Confirm deployed RPCs (RTV-02), measure duplicate fetches (RTV-03–04), and prove **numeric analytics parity** (RTV-05–06) before flipping analytics-related paths in production.

---

## Change log

| Date | Change |
|------|--------|
| 2025-11-30 | Audit 03 initial |