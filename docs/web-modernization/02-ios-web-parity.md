# TradeTraxs Web Modernization — Audit 02: iOS vs. Web Feature Parity

**Date:** 2025-11-30 (static audit); **runtime parity status superseded for Phase 2 exit by** [140-I2-006](./140-i2-006-performance-native-parity-report.md) (2026-12-06)  
**Prerequisites:** [00-protection-rules](./00-protection-rules.md), [01-application-inventory](./01-application-inventory.md)  
**Method:** Read-only static trace of active code paths, feature flags, and fallbacks (no runtime testing)  
**Authority:** Native iOS behavior is the reference for correctness unless explicitly web-exclusive

**Legend**

| Tag | Meaning |
|-----|---------|
| **Verified** | Confirmed in source |
| **Assumption** | Inferred; needs runtime or product confirmation |
| **RTV** | Requires runtime verification |

---

## Executive summary

Web and iOS present the **same product areas** (five-tab shell, journal cockpit, social feed, messaging, trade rooms, settings) but they are **not on the same Backend V2 / analytics implementation plane** in production defaults.

**Critical structural gap:** iOS Release ships **~20 Backend V2 flags ON** (`BackendV2FeatureFlags.productionShippedFlags` in `native-ios/.../BackendV2FeatureFlags.swift`, **verified**). Web defaults **only `feed` and `messages` ON** (`lib/backendV2/flags.ts`, **verified**). Unless operators set `NEXT_PUBLIC_BACKEND_V2_*` env vars, web users routinely hit **legacy REST / client-side aggregation** while iOS uses **RPC bootstraps and analytics V3 / calendar V2 / Trade Summary V2** paths.

**Analytics semantics risk (P0):** iOS uses `dashboardAnalyticsV3`, `calendarAnalyticsV2`, and related RPCs when shipped flags are ON. Web dashboard charts derive from **`useCachedTrades` + client components** (`app/(app)/dashboard/page.tsx`, `app/components/dashboard/DashboardCharts.tsx`) and do **not** call `rpc_v1_analytics_dashboard_bootstrap_v3` anywhere under `app/` or active `lib/` loaders (**verified** via repo search). Metric parity with iOS is **not guaranteed** without cutover work.

**Messaging / feed:** Both platforms default messaging and feed RPC paths ON, but **`messageThreads` is ON on iOS and OFF on web**, so DM thread open/mark-read behavior diverges (**verified**).

**Legacy web surface:** `/chat` is an early public-channel experiment (`app/chat/page.tsx` queries `messages` by `channel`), **not linked from product nav** (**verified** — only `robots.ts` / `lib/seoAppPages.ts`). Product DMs live under `/messages`.

**Admin:** Web is a **superset** (`app/admin/*`); iOS admin module is smaller (`Features/Admin/`, **verified** file lists).

**Mobile web:** Phone layout (`< md`, 768px) uses **54+ `MobileWeb*` components**; several domains (feed clips, trades, calendar, prop firm) have intentional mobile UX that **exceeds** desktop-on-phone, while **analytics RPC gaps affect both** mobile and desktop equally.

---

## Methodology

1. Map Audit 01 routes to iOS `AppRoute` / `Features/` folders.  
2. For each domain, trace **active** loaders: `isBackendV2Enabled` (web) vs `BackendV2FeatureFlags.isEnabled` (iOS).  
3. Identify REST fallbacks when flags are OFF.  
4. Note desktop vs `MobileWeb*` split where present.  
5. Classify, assign **priority** (P0–P4) and **complexity** (S/M/L/XL).  
6. Separate **verified** from **assumption** and flag **RTV** items.

---

## Backend V2 flag parity (production defaults)

| Flag / concern | Web default | iOS Release (`productionShippedFlags`) | Active web consumer | Active iOS consumer |
|----------------|-------------|----------------------------------------|---------------------|---------------------|
| `session` | OFF | ON | Navbar badges when ON; prefetch optional | Session bootstrap everywhere |
| `dashboard` | OFF | ON | `lib/appDataCache.ts` accounts/trades when ON | `DashboardViewModel` |
| `feed` | ON | ON | `app/(app)/feed/page.tsx` | `FeedScreenViewModel` |
| `feedRotatingRank` | OFF | ON | Feed when env ON | Feed rank v2 |
| `messages` | ON | ON | `MessagesShell.tsx` | `MessagingDomain` |
| `messageThreads` | OFF | ON | `messages/[id]/page.tsx` | `ConversationViewModel` |
| `profile` | OFF | ON | `app/profile/[id]/page.tsx` | Profile bootstrap |
| `profileInsights` | OFF | ON | Gated insights UI | Creator insights |
| `rooms` | OFF | ON | `app/community/page.tsx` when ON | `RoomBootstrapRepository` |
| `activity` | OFF | ON | **No** `isBackendV2Enabled` in `app/notifications` | `ActivityBootstrapRepository` |
| `explore` | OFF | ON | **Unwired** in `app/explore` | `ExploreBootstrapRepository` |
| `leaderboard` | OFF | ON | `lib/leaderboardBootstrap.ts` calls RPC **without** flag gate | `LeaderboardBootstrapRepository` |
| `calendar` | OFF | ON | **Unwired** — calendar uses trades cache | `CalendarViewModel` |
| `propFirm` | OFF | ON | `propfirm/page.tsx` when ON | Prop firm bootstrap |
| `tradeDetail` | OFF | OFF | Legacy detail loads | Partial |
| `settings` | OFF | OFF | Settings REST | Settings |
| `dashboardAnalyticsV3` | **N/A (no web flag)** | ON | — | `DashboardViewModel` |
| `calendarAnalyticsV2` | **N/A** | ON | — | `CalendarViewModel` |
| `tradesList` / `tradeJournalSummaryV2` | **N/A** | ON / Debug+Release trades summary | `ensureTradesLoaded` REST window | `TradeHistoryViewModel` |
| `profileTradesSummaryV2` | **N/A** | ON | Profile trades REST | `TradesContainerViewModel` |
| `gettingStarted` | **N/A** | ON | Always tries `rpc_v1_getting_started_signals` + legacy | `GettingStartedStore` |
| `analyticsRealtime` / `analyticsRevisionRepair` | **N/A** | Repair ON; realtime DEBUG | — | Calendar/dashboard revision |

**Verified discrepancy:** Web has **no equivalent flags** for analytics V3, calendar V2, trades list V2, or profile analytics V2 presentation — even if env turned ON for `dashboard`, the dashboard **chart pipeline** does not mirror iOS V3 RPC composition.

**Opportunity:** Enabling existing web flags (`session`, `dashboard`, `messageThreads`, `rooms`, `profile`, `activity`, `explore`, `calendar`, `propFirm`) plus **new web-side analytics flags or shared loader module** could close many gaps **without backend changes** (RPCs already in `lib/database.types.ts`).

---

## Complete feature parity matrix

Priority: **P0** data/semantics, **P1** major missing, **P2** partial, **P3** polish, **P4** preserve web-only.  
Complexity: **S** small, **M** medium, **L** large, **XL** cross-cutting.

| Domain | Feature | Classification | Pri | Cplx | iOS (reference) | Web desktop | Web mobile (`<md`) | Notes |
|--------|---------|----------------|-----|------|-----------------|-------------|---------------------|-------|
| **Auth** | Email / Apple / Google sign-in | Partial parity | P2 | M | `Features/Authentication/` | `app/login/` | Same | Web adds creator signup flows |
| Auth | Onboarding + plan + checkout gates | Partial parity | P1 | M | Auth stack + StoreKit path | Client gate shells | Same | iOS StoreKit vs web Stripe (`/finish-trial`) |
| Auth | Session bootstrap RPC | Partial parity | **P0** | M | `session` ON | `session` OFF default | Same | Badge + prefetch differ (`Navbar.tsx`) |
| Auth | Server-side route protection | Intentionally platform-specific | P2 | L | Native shell | Client-only gates (**F-01**) | Same | **RTV** security expectations |
| **Dashboard** | Home layout / widgets | Partial parity | P2 | L | `DashboardHomeView.swift` | `dashboard/page.tsx` | Equity sheet mobile | Getting started both sides |
| Dashboard | **Analytics metrics & charts (V3)** | **Broken / inconsistent** | **P0** | **XL** | `dashboardAnalyticsV3` ON | Client charts from trade cache | Same | No V3 RPC in web UI path |
| Dashboard | Dashboard bootstrap RPC | Partial parity | P1 | M | ON | OFF unless env | Same | `loadDashboardBootstrapForUser` idle |
| Dashboard | Broker import card | Partial parity | P2 | M | `DashboardImportTradesSection` | `DashboardBrokerIntegrationCard` | Same | iOS Rithmic in prod UI |
| Dashboard | Trading scorecard widget | Partial parity | P2 | S | Scorecard push | `DashboardTradingScorecard` | Same | Links to `/scorecard` |
| Dashboard | Daily check-in | Partial parity | P2 | M | Psychology check-in RPC | `DailyCheckInSection` | Same | Shared `rpc_v1_psychology_check_in_window` |
| **Trades** | Trade list & filters | Partial parity | P1 | L | `TradeHistoryView` + `tradesList` RPC | `trades/page.tsx` + REST cache | `MobileWebTradesSurface` | Web `fullHistory` REST; iOS V2 summary |
| Trades | Screenshot grid filter | Missing on web | P2 | M | `TradeHistoryView` screenshot mode | **Assumption:** no equivalent grid | **RTV** | iOS-only UX |
| Trades | Quick add / edit | Partial parity | P2 | M | `AddTrade` modals | `QuickTradeModal` | Same modal | CSV `/import`, `/app` input |
| Trades | Copy-trading presentation | Partial parity | P2 | M | Feed dedupe + settings | `copyTradePresentation.ts` | Same | Shared domain libs |
| Trades | Trade detail | Partial parity | P2 | M | `Detail/Trade` | `trade/[id]` | `MobileWebTradeDetailSurface` | `tradeDetail` flag OFF both |
| Trades | Delete / share / reels | Full parity | P3 | S | Native viewers | Modals + `ReelViewer` | Same | — |
| **Calendar** | Month / day semantics | **Broken / inconsistent** | **P0** | L | `calendarAnalyticsV2` + bootstrap | `calendar/page.tsx` from **trade cache** | `MobileWebCalendar*` | No `calendar` flag wiring |
| Calendar | Trading day detail | Partial parity | P1 | M | `TradingDayDetailView` | Calendar day drill-down | Mobile summaries | **RTV** metric parity |
| **Analytics (Prop firm)** | Prop firm dashboard | Partial parity | P1 | M | Prop firm feature + bootstrap | `analytics/propfirm` | `MobileWebPropFirmSurface` | `propFirm` flag OFF web default |
| **Psychology** | Psychology analytics | Partial parity | P2 | M | `PsychologyAnalytics/` | `psychology/analytics` | Hides desktop titles on phone | **RTV** calc parity |
| Psychology | Psychology coach | Partial parity | P2 | M | Native coach UI | `psychology/coach` + API | Same | BFF `api/psychology-coach` |
| **Scorecard** | Trading scorecard detail | Partial parity | P2 | M | `TradingScorecardDetailView` | `/scorecard` + `lib/scorecard/` | Phone shell | Shared builder patterns |
| **Accounts** | Trading accounts settings | Partial parity | P2 | M | Settings accounts | `#trading-accounts` | Settings mobile nav | — |
| Accounts | Copy trading groups | Partial parity | P2 | M | `Settings/CopyTrading/` | `CopyTradingGroupsSection` | Same | — |
| **Brokers** | Tradovate connect + sync | Partial parity | P2 | L | `BrokerIntegrationsViewModel` | Settings + OAuth routes | Same | Shared BFF |
| Brokers | **Rithmic** | Partial parity | P1 | M | Onboarding + dashboard | Settings **test notice** + dev gate | Same | Web: `isRithmicDevelopmentIntegrationEnabled` |
| **Payouts** | Withdrawals / payouts | Partial parity | P2 | M | `Home/Payouts/` | `/withdrawals`, `/payouts` | Same | — |
| Payouts | Prop firm expenses | Partial parity | P2 | M | `PropFirmExpensesView` | `/prop-firm-expenses` | Same | Contextual tour iOS-only |
| **Feed** | Feed timeline + pagination | Partial parity | P1 | L | Feed RPC + disk | `feed/page.tsx` | `MobileWebClipsPager` immersive | Both `feed` ON |
| Feed | **Rotating rank / impressions** | **Broken / inconsistent** | **P1** | M | `feedRotatingRank` ON | OFF default | Same | Creator insights coupling |
| Feed | Stories bar + viewer | Partial parity | P2 | M | `FeedStoryViewerView` | `FeedStoryViewer` | Phone layout | — |
| Feed | Posts / reels / achievements | Partial parity | P2 | L | Detail modals | Feed modals | Clips pager | — |
| **Stories** | Create / publish | Partial parity | P2 | M | `CreateStoryView` | `create/story`, feed compose | Same | — |
| Stories | Archive | Partial parity | P2 | S | `StoryArchiveView` | `#story-archive` | Settings | — |
| Stories | Replies in DM | Partial parity | P2 | S | `StoryReplyMessageSupport` | `StoryReplyPreviewRow` | Same | — |
| Stories | Owner analytics | Partial parity | P3 | M | `StoryAnalyticsSheet` | **Assumption:** limited web | **RTV** | See story engagement docs |
| **Profile** | Public / private profile | Partial parity | P1 | L | Profile bootstrap ON | `profile/[id]` when `profile` OFF → REST | Header insights gated | — |
| Profile | Trades tab (Summary V2) | **Broken / inconsistent** | **P0** | L | `profileTradesSummaryV2` ON | REST pagination | Same | RPC exists, unused in web UI |
| Profile | Statistics / calendar tab | Partial parity | P1 | L | `profileAnalyticsV2` DEBUG+/shadow | `ProfileStatisticsTab` + statistics RPC | Same | iOS moving to Analytics V2 |
| Profile | Insights (`/profile/insights`) | Partial parity | P2 | M | Shipped `profileInsights` | Gated OFF default | Same | — |
| Profile | Achievements / posts / reels | Partial parity | P2 | M | Tab bootstraps | Profile tabs | Same | — |
| **Messages** | Inbox | Partial parity | P1 | M | Messaging v2 RPC | `MessagesShell` | Same | Both `messages` ON |
| Messages | **Thread bootstrap** | **Broken / inconsistent** | **P1** | L | `messageThreads` ON | OFF → legacy loaders | Same | High duplicate fetch risk |
| Messages | Reactions / voice | Partial parity | P2 | M | `MessageReactionSemantics` | `lib/voiceMessage.ts` | Mobile action sheets | Shared validation libs |
| Messages | Legacy `/chat` | Web-exclusive (obsolete) | P4 | S | — | `app/chat/page.tsx` | Same | **Not product DMs**; deprecate candidate |
| **Trade rooms** | Room list / chat | Partial parity | P1 | L | Trade Rooms home | `/community` monolith | **Assumption:** partial mobile | `rooms` OFF on web |
| Rooms | Live voice | Partial parity | P2 | L | `TradeRooms/Live/` | LiveKit clients + API | Mobile live policy tests | Shared BFF |
| Rooms | OBS broadcast | Partial parity | P2 | L | `TradeRoomObsBroadcastController` | OBS API + `MobileWebObsBroadcastSetupSheet` | Same | iOS preview-only OBS |
| Rooms | Moderation / stage | Partial parity | P2 | L | Native moderation | Broadcast components | Action sheets | **RTV** permission parity |
| **Explore** | Discover traders | **Partial parity** | **P1** | M | `explore` bootstrap ON | `exploreDiscover.ts` REST | **Assumption:** hamburger link | RPC unused by flag |
| **Leaderboard** | Rankings + curves | Partial parity | P1 | M | Bootstrap + curve repo | `leaderboardBootstrap.ts` **direct RPC** | Same | Web bypasses Backend V2 flag pattern |
| **Activity** | Notifications inbox | **Partial parity** | **P1** | M | `activity` bootstrap ON | `notifications/page.tsx` table reads | Same | No activity bootstrap on web |
| **AI** | Trade analyst | Partial parity | P2 | L | `TradeAI/` + pickers | `/analyst` | Same | iOS richer picker UX |
| AI | General / portfolio coach | Partial parity | P2 | M | AI conversation routes | `api/ai/*`, `general-trade-coach` | Same | — |
| AI | Screenshot extract import | Partial parity | P2 | M | On-device OCR pipeline | BFF only `api/trade-import/screenshot-extract` | **Assumption:** no web UI | iOS-primary capture |
| **Backtest** | Backtest lab | Partial parity | P2 | L | `BacktestLab/` | `/backtest` | Same | **RTV** feature depth |
| **Vault** | Saved content | Partial parity | P2 | M | `Vault/` + disk cache | `(app)/vault` + `VaultProvider` | Same | — |
| Achievements | List / detail | Partial parity | P2 | M | Profile achievements | `/achievements` | Same | — |
| Streaks | Dedicated page | Web-exclusive | P4 | S | Embedded in dashboard/stats | `/streaks` | Same | Preserve or align nav |
| **Settings** | Hash sections | Partial parity | P2 | XL | `SettingsRoute` segments | `settings/page.tsx` monolith (**F-03**) | Mobile section drawer | Same segments mostly |
| Settings | Trading rules / analytics prefs | Partial parity | P2 | M | Native sections | `TradingAnalyticsPreferencesSection` | Same | — |
| Settings | **Billing** | Intentionally platform-specific | P1 | L | StoreKit (`SettingsSubscriptionViewModel`) | Stripe portal + checkout | Same | Shared entitlement rows (**F-11**) |
| Settings | Affiliate / referrals | Partial parity | P2 | M | Settings affiliate | `#affiliate` + `/affiliate/dashboard` | Same | — |
| **Getting started** | Checklist signals | Partial parity | P2 | M | `gettingStarted` flag ON | Provider + RPC fallback | Same | Web lacks flag but calls RPC |
| **Contextual tour** | Product tours | Partial parity | P3 | M | `ContextualTourCoordinator` | `ContextualTourRoot` | Nav menu bridge | iOS tighter tab-bar targets |
| **Upload** | Global queue | Partial parity | P2 | M | `GlobalUploadCoordinator` | `UploadProgressProvider` + mobile sheet | Mobile sheet | **RTV** desktop queue UI |
| **Admin** | Staff tools | Partial parity | P3 | L | `AdminHomeView` subset | `/admin/*` superset | Same | Web-only admin routes (**F-08**) |
| **Billing (gates)** | Pro gates | Partial parity | P1 | M | StoreKit entitlement | `useProGate` + Stripe | Same | **RTV** edge cases |
| **Demo** | Guest demo | Web-exclusive | P4 | M | iOS `Demo/` | `/demo/*` | Tab bar demo profile | Preserve for marketing |
| **Capacitor** | Native iOS shell | Web-exclusive shell | P4 | L | — | `NativeIos*` chrome | Same | WebView uses same flags |
| **Marketing** | Homepage | De-prioritized | P4 | — | Legal in app | `(marketing)/*` | Same | Out of scope |

---

## Desktop vs. mobile web discrepancies

| Pattern | Desktop (`≥md`) | Mobile web (`<md`) | Parity note |
|---------|-----------------|-------------------|-------------|
| Primary navigation | `Navbar.tsx` header + links | `MobileWebTabBar` + hamburger | Aligns with iOS tabs |
| Feed | Center column + side rails | Clips immersive pager, hides chrome | Mobile **richer** for reels |
| Trades | `TradesPageMainContent` desktop table/cards | `MobileWebTradesSurface` + filter sheet | Feature parity **same data path** |
| Dashboard | Full grid | Mostly shared layout; equity **sheet** | Analytics gap affects both |
| Calendar | Full calendar | `MobileWebCalendarYearView` / month summary | Same trade-cache analytics gap |
| Prop firm | Charts + tables | `MobileWebPropFirmSurface` | Same `propFirm` flag |
| Messages | Split shell (`MessagesShell` 1600px) | Thread hides tab bar | Thread bootstrap gap affects both |
| Scorecard | Back link to dashboard | Full-bleed phone shell | Same scorecard builder |
| Psychology | Page titles visible | Titles `max-md:hidden` | UX-only difference |
| Settings | Sidebar sections | Collapsible section list | Same monolith page |
| Phone header | Navbar auto-hide (`useMobileAutoHideNavbar`) | `hidePhoneWebNavbar` on some routes | **RTV** scroll behavior |

**Verified:** Mobile web is not a separate app; it is mostly **responsive branches**, not a second backend.

---

## Missing functionality grouped by domain

### Journal & analytics (highest product risk)

- Dashboard **Analytics V3** semantics (presets, multi-account bundles, streak snapshot) — iOS RPC path; web client aggregation.
- Calendar **V2** day/range semantics — iOS; web from filtered trades.
- Trade list **Journal Summary V2** — iOS; web REST history.
- Profile trades tab **Summary V2** — iOS; web REST.
- Profile statistics **Analytics V2 presentation** — iOS shadow/production flags; web on statistics bootstrap only.

### Social & realtime

- Feed **rotating rank** when web flag OFF (ranking / impression ordering).
- Activity **bootstrap** list shaping (follow requests, typed rows) — iOS; web generic notifications query.
- Explore **bootstrap** (live traders, curated sections) — iOS; web `exploreDiscover` REST.

### Messaging & rooms

- Conversation **thread bootstrap** default path on web (mark-read, pagination, reconciliation).
- Community **room bootstrap** when `rooms` OFF (larger inline Supabase fan-out).

### Platform / import

- **Screenshot import wizard** (camera/OCR pipeline) — iOS; web only BFF extract endpoint without equivalent guided UX (**verified** API exists, **assumption** on UI).
- **StoreKit** purchase, offer codes, manage subscriptions — iOS-native.

### Minor / web gaps

- Trades **screenshot-only grid** view — iOS.
- Story **owner analytics sheet** depth — **RTV**.
- iOS **Live Activity** for broadcast — no web equivalent (intentional).

---

## Business logic & analytics discrepancies

| Topic | iOS (reference) | Web (current) | Risk |
|-------|-----------------|---------------|------|
| Dashboard KPIs / charts | `rpc_v1_analytics_dashboard_bootstrap_v3` + GRDB optional | Trades in `appDataCache` → `DashboardCharts` | **P0** numeric drift |
| Calendar P&L by day | `calendarAnalyticsV2` + daily stats | Client filter on trades | **P0** |
| Trade list cards | `tradeJournalSummaryV2` + `tradesList` bootstrap | `ensureTradesLoaded` projections | **P1** missing fields |
| Profile trade rows | `rpc_v1_profile_tab_trades_v2` | Legacy tab fetch | **P0** public card parity |
| Profile statistics | Analytics V2 path (flags) | `rpc_v1_profile_statistics_bootstrap` | **P1** mid-migration |
| Prop firm metrics | `rpc_v1_prop_firm_bootstrap` when ON | Mixed; flag OFF default | **P1** |
| Leaderboard sort keys | Bootstrap + curve RPCs | Direct `rpc_v1_leaderboard_bootstrap` in `lib/leaderboardBootstrap.ts` | **P2** may match if args align — **RTV** |
| Trading rules compliance | `StatsContainer` / dashboard | `lib/analytics/tradingRulesComplianceAnalytics.ts` | **P2** — shared SQL helpers exist |
| Analytics mode (`eval`/`funded`/…) | SQL `analytics_mode_effective` | `lib/analytics/analyticsModeEffective.ts` | **Verified** mirrored TS |
| Known P&L handling | iOS domain | `lib/analytics/knownPnl.ts` | **RTV** |

Contracts: `docs/analytics/DASHBOARD_V3_CONTRACT.md`, `CALENDAR_V2_CONTRACT.md`, `docs/trade/TRADE_SUMMARY_V2_CONTRACT.md` — web UI **not fully bound** to these (**verified** for dashboard V3 UI absence).

---

## Existing backend capabilities available for reuse (no migration required)

These RPCs / BFF routes already exist; web modernization can **wire UI** behind flags:

| Capability | RPC / route | Web today |
|------------|-------------|-----------|
| Session bootstrap | `rpc_v1_session_bootstrap` | Flag OFF; optional in `UserProfileProvider` |
| Dashboard bootstrap | `rpc_v1_dashboard_bootstrap` | Flag OFF; cache applier in `dashboardBootstrapRepository.ts` |
| Analytics dashboard V3 | `rpc_v1_analytics_dashboard_bootstrap_v3`, chart RPCs | **Not called from UI** |
| Calendar bootstrap | `rpc_v1_calendar_bootstrap` | Not wired |
| Calendar V2 day | `rpc_v1_analytics_calendar_day_trades`, `rpc_v1_analytics_daily_range_bootstrap` | Not wired |
| Trades list | `rpc_v1_trades_list_bootstrap` / `_v2` | Not wired |
| Profile bootstrap + tabs | `rpc_v1_profile_*` | Partial; `profile` flag OFF |
| Activity bootstrap | `rpc_v1_activity_bootstrap` | Not wired |
| Explore bootstrap | `rpc_v1_explore_bootstrap` | Not wired |
| Settings bootstrap | `rpc_v1_settings_bootstrap` | Not wired |
| Conversation thread | `rpc_v1_conversation_thread_bootstrap` | Flag OFF |
| Room bootstrap | `rpc_v1_room_bootstrap` | Flag OFF on community |
| Analytics revision | `rpc_v1_analytics_revision` | iOS `analyticsRevisionRepair` only |
| Getting started | `rpc_v1_getting_started_signals` | Called; not flag-gated |
| Screenshot extract | `POST /api/trade-import/screenshot-extract` | BFF; iOS + potential web |
| Leaderboard | `rpc_v1_leaderboard_bootstrap` | Used in `lib/leaderboardBootstrap.ts` |

---

## Web-exclusive functionality to preserve

| Feature | Rationale |
|---------|-----------|
| Stripe checkout, billing portal, creator checkout | Web commerce |
| Marketing / legal / download minimal shell | Acquisition |
| `/demo/*` sandbox | Guest conversion |
| `/admin/*` extended ops (affiliates, payouts, beta) | Operations efficiency |
| `/streaks` dedicated page | Optional; or merge into dashboard semantics |
| Capacitor `NativeIos*` chrome + silent cache bridge | Same codebase, hybrid shell |
| Rithmic **dev** integration UI | Broker QA (gate env) |
| Desktop-wide layouts (1600px, multi-column messages) | Desktop advantage |
| Early access / creator signup web flows | Growth |

---

## Shared dependencies between improvements

```mermaid
flowchart LR
  subgraph flags [Enable flags + env]
    F1[session]
    F2[dashboard]
    F3[messageThreads]
    F4[rooms profile activity]
  end

  subgraph loaders [Shared loaders]
    ADC[lib/appDataCache.ts]
    B2[lib/backendV2/*Repository.ts]
    APR[Analytics loader module NEW]
  end

  subgraph surfaces [Surfaces]
    DASH[dashboard/page]
    CAL[calendar/page]
    TRD[trades/page]
    PROF[profile tabs]
    MSG[messages/id]
    COM[community]
  end

  flags --> B2
  B2 --> ADC
  APR --> DASH
  APR --> CAL
  B2 --> DASH
  B2 --> MSG
  B2 --> COM
  ADC --> TRD
  ADC --> PROF
```

**Recommended bundling (investigation-only recommendation, not implementation):**

1. **“Analytics parity pack”** — One web module calling V3 + calendar V2 RPCs → feeds dashboard, calendar, prop firm overlays (**P0**, **XL**).
2. **“Backend V2 enablement pack”** — Turn on `session`, `dashboard`, `messageThreads`, `rooms`, `profile`, `activity` together with regression tests (`npm run test:backend-v2`) (**P1**, **L**).
3. **“Messaging parity pack”** — `messageThreads` + shared mark-read coordinator → navbar badges + thread page (**P1**, **L**).
4. **“Profile trades V2 pack”** — Wire `rpc_v1_profile_tab_trades_v2` + trade summary contract tests (**P0**, **M**).

---

## Prioritized findings (with sources)

| ID | Finding | Pri | Cplx | Web | iOS |
|----|---------|-----|------|-----|-----|
| P-01 | Dashboard analytics not on V3 RPC | P0 | XL | `dashboard/page.tsx`, `DashboardCharts.tsx` | `DashboardViewModel.swift` |
| P-02 | Calendar not on analytics V2 / calendar bootstrap | P0 | L | `calendar/page.tsx` | `CalendarViewModel.swift` |
| P-03 | Profile trades tab not on Summary V2 RPC | P0 | L | `ProfileTradesTab.tsx` | `TradesContainerViewModel.swift` |
| P-04 | Trade journal list not on `trades_list` V2 | P1 | L | `lib/appDataCache.ts`, `trades/page.tsx` | `TradeHistoryViewModel.swift` |
| P-05 | `messageThreads` OFF → legacy DM path | P1 | L | `messages/[id]/page.tsx` | `ConversationViewModel.swift` |
| P-06 | `rooms` OFF → community REST fan-out | P1 | L | `community/page.tsx` | `RoomBootstrapRepository.swift` |
| P-07 | `activity` bootstrap unused on notifications | P1 | M | `notifications/page.tsx` | `ActivityHomeViewModel.swift` |
| P-08 | `explore` bootstrap unwired | P1 | M | `explore/page.tsx` | `ExploreViewModel.swift` |
| P-09 | `feedRotatingRank` OFF on web | P1 | M | `feed/page.tsx` | `FeedScreenViewModel.swift` |
| P-10 | `session` OFF → badge/session drift | P1 | M | `Navbar.tsx`, `UserProfileProvider.tsx` | Session ON everywhere |
| P-11 | Rithmic prod UX on iOS vs dev-gated web | P1 | M | `RithmicIntegrationSettingsSection.tsx` | `BrokerIntegrationsViewModel.swift` |
| P-12 | Stripe vs StoreKit entitlement edge cases | P1 | L | `settings/page.tsx`, `billingEntitlement` | `SettingsSubscriptionViewModel.swift` |
| P-13 | `/chat` legacy channel page | P3 | S | `app/chat/page.tsx` | N/A |
| P-14 | Settings 2.4k-line monolith | P2 | XL | `settings/page.tsx` | `Features/Settings/` |
| P-15 | Screenshot import UX iOS-only | P2 | L | API only | `ScreenshotImport/` |
| P-16 | Admin web superset | P3 | M | `app/admin/` | `Features/Admin/` |
| P-17 | Realtime scatter vs `RealtimeHub` | P2 | XL | Multiple `supabase.channel` | `RealtimeHub` (**F-02**) |
| P-18 | Profile statistics vs Analytics V2 | P1 | L | `ProfileStatisticsTab.tsx` | `StatsContainerViewModel.swift` |

---

## Audit 01 findings F-01–F-12 (resolution)

| ID | Audit 01 summary | Audit 02 resolution |
|----|------------------|---------------------|
| F-01 | Client-only auth gating | **Confirmed.** Classified intentional for web SSR model; **RTV** for sensitive routes (`/admin`, API still protected). |
| F-02 | Realtime scatter | **Confirmed** parity gap; affects feed/messages/rooms incremental sync consistency. |
| F-03 | Settings monolith | **Confirmed**; does not block data parity but raises implementation cost (**P-14**). |
| F-04 | Route `(app)` split | **Confirmed** organizational only; no parity impact. |
| F-05 | Backend V2 flag matrix | **Resolved** — see flag table above; **primary modernization lever**. |
| F-06 | README flag doc drift | **Confirmed**; feed/messages ON in code vs README all OFF. |
| F-07 | `/chat` vs `/messages` | **Resolved** — `/chat` is legacy public channel; product DMs are `/messages` (**verified**). |
| F-08 | Admin split | **Resolved** — web superset; iOS subset (**P-16**). |
| F-09 | Community vs room bootstrap | **Confirmed** — `rooms` OFF on web (**P-06**). |
| F-10 | Rithmic parity | **Partial** — iOS production UI; web dev-gated (**P-11**). |
| F-11 | Billing parity | **Open** — platform-specific purchases; shared DB fields (**P-12**, **RTV**). |
| F-12 | BFF ownership | **Partial** — iOS calls subset (Rithmic, screenshot, AI, LiveKit, admin); full trace deferred to Audit 03 / network audit. |

---

## Items requiring runtime verification (RTV)

1. **Numeric parity:** Dashboard KPIs and calendar day P&L — same account preset as iOS, same date range.  
2. **Leaderboard:** Web `leaderboardBootstrap.ts` args vs iOS bootstrap — category/timeframe alignment.  
3. **Prop firm:** Page metrics with `propFirm` flag ON vs OFF.  
4. **DM thread:** Unread counts, mark-read on navigation with `messageThreads` toggled.  
5. **Feed ranking:** Item order with `feedRotatingRank` ON vs OFF.  
6. **Billing:** Cross-platform subscription (Apple subscribe, web login) — entitlement display.  
7. **Rithmic:** Behavior when web dev gate enabled vs iOS TestFlight.  
8. **Live broadcast:** End-to-end OBS + viewer counts web vs iOS.  
9. **Psychology analytics:** Coach + analytics screens vs iOS reports.  
10. **Backtest lab:** Feature depth equivalence.  
11. **Pro gating:** Blocked actions list parity.  
12. **Mobile:** Tab bar hide rules on thread/room/detail routes.

---

## Out of scope (per program)

- RPC architecture audit (beyond flag + wiring notes).  
- Visual redesign audit.  
- Performance benchmarking (see `scripts/benchmark-*.mjs`).  
- Implementing flag flips or UI refactors.

---

## Change log

| Date | Change |
|------|--------|
| 2025-11-30 | Initial parity audit (Audit 02) |