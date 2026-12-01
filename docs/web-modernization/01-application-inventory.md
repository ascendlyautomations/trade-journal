# TradeTraxs Web Modernization — Audit 01: Application Inventory & Architecture

**Date:** 2025-11-30  
**Scope:** Authenticated and app-adjacent web surfaces (marketing homepage de-prioritized per protection rules)  
**Method:** Read-only repo inspection; no runtime testing  
**iOS reference:** `native-ios/TradeTraxs/TradeTraxs/`, `native-ios/ARCHITECTURE.md`

**Legend:** **Verified** = confirmed in source tree. **Assumption** = inferred; needs validation in a follow-up audit.

---

## Executive summary

TradeTraxs Web is a **Next.js 16** application (`package.json`, **verified**) with a single root document fork (`app/layout.tsx` → `AppRootLayout` vs `MinimalPublicRootLayout` for `/download` only, **verified**). Authenticated UX is wrapped in a **deep client provider stack** (`app/AppRootLayout.tsx`) with **client-side gate shells** (onboarding, subscription, banned, demo) rather than a centralized server `requireAuth` (**verified** — no `middleware.ts`; edge logic in `proxy.ts`).

The product surface mirrors native iOS’s **5-tab mental model** (Home/Dashboard, Feed, Create, Messages, Profile) but routes are **split across** the `(app)` route group and many **top-level** `app/*` routes. There is a **parallel mobile-web layer** (~54 `MobileWeb*.tsx` components, **verified**) and a **platform adapter layer** (`app/components/platform/web/*` vs `native/*`).

Data loading is mid-migration to **Backend V2** RPC bootstraps shared with iOS (`lib/backendV2/`, **verified**). Web has **`feed` and `messages` Backend V2 flags ON by default**; iOS uses the same RPC names behind `BackendV2FeatureFlags` (**verified** in respective flag modules). Most other screen flags default OFF on web.

---

## Guidance sources used

| Document | Status |
|----------|--------|
| **Data Efficiency Roadmap** (by name) | **Not found** in repository (**verified** search) |
| `docs/backend-v2/README.md` + phase docs | **Used** for bootstrap ownership, flags, cutover discipline |
| `native-ios/ARCHITECTURE.md` | **Used** for cache tiers, realtime, navigation model |
| Analytics contracts under `docs/analytics/` | **Referenced** for protected metrics |

---

## Route inventory

### Route groups (URL-invisible)

| Group | Paths | Layout | Verified |
|-------|-------|--------|----------|
| `(app)` | See core app table below | `app/(app)/layout.tsx` (pass-through children) | Yes |
| `(marketing)` | `/`, `/faq`, `/pricing`, … | `MarketingGateShell` | Yes |

**Assumption:** `(app)` exists for documentation/organization; it does **not** uniquely enforce auth — the whole app uses `AppRootLayout`.

### Auth, onboarding, and billing flows

| Route | Purpose | iOS equivalent | Key paths |
|-------|---------|----------------|-----------|
| `/login` | Sign-in | `AuthRoute.login` | `app/login/` |
| `/reset-password` | Password recovery | `AuthRoute.resetPassword` | `app/reset-password/` |
| `/creator`, `/creator/signup` | Creator invite auth | Partial / web-primary | `app/creator/` |
| `/onboarding` | Profile setup | `AuthRoute.onboarding` | `app/onboarding/` |
| `/choose-plan` | Plan selection | `AuthRoute.choosePlan` | `app/choose-plan/` |
| `/finish-trial` | Stripe checkout step | `AuthRoute.finishTrial` | `app/finish-trial/` |
| `/banned` | Banned account | iOS gate (shell) | `app/banned/` |
| `/auth/native-callback` | Native OAuth callback | iOS deep link | `app/auth/native-callback/` |
| `/early-access/welcome` | Early access | Web-primary | `app/early-access/` |
| `/native` | Native shell entry | Capacitor / WKWebView | **Assumption** — see `lib/nativeRequest` |

**Gate shells:** `BannedAccountShell`, `OnboardingGateShell`, `SubscriptionGateShell`, `FreePlanAccountSlotShell`, `DemoAppShell` in `app/AppRootLayout.tsx` (**verified**).

### Core app — `(app)` routes

| Route | Feature | iOS tab / route | Primary files |
|-------|---------|-----------------|---------------|
| `/dashboard` | Home / journal cockpit | Home tab → `DashboardHomeView` | `app/(app)/dashboard/page.tsx` |
| `/feed` | Social feed + stories | Feed tab | `app/(app)/feed/page.tsx`, `feed/layout.tsx` (+ `ContentModerationRoot`) |
| `/messages` | DM inbox | Messages tab | `app/(app)/messages/page.tsx`, `MessagesShell.tsx` |
| `/messages/[id]` | DM thread | Messages push | `app/(app)/messages/[id]/page.tsx` |
| `/trades` | Trade list | `HomeRoute.trades` | `app/(app)/trades/page.tsx` |
| `/analytics/propfirm` | Prop firm analytics | `HomeRoute.propFirm` | `app/(app)/analytics/propfirm/` |
| `/scorecard` | Trading scorecard | `HomeRoute.tradingScorecard` | `app/(app)/scorecard/page.tsx` |
| `/psychology/analytics` | Psychology analytics | `HomeRoute.psychologyAnalytics` | `app/(app)/psychology/analytics/` |
| `/psychology/coach` | Psychology coach | `HomeRoute.psychologyCoach` | `app/(app)/psychology/coach/` |
| `/check-in-history` | Check-in list | `HomeRoute.checkInHistory` | `app/(app)/check-in-history/` |
| `/check-in-history/[dateKey]` | Check-in day | `HomeRoute.checkInDay` | `app/(app)/check-in-history/[dateKey]/` |
| `/vault` | Saved content vault | Settings + `Features/Vault` | `app/(app)/vault/page.tsx` |
| `/affiliate/dashboard` | Affiliate earnings | Settings affiliate | `app/(app)/affiliate/dashboard/` |
| `/whats-new` | Platform updates | Settings `.whats-new` | `app/(app)/whats-new/page.tsx` |
| `/app` | App entry redirect? | — | `app/app/page.tsx` — **needs parity audit** |

### Core app — top-level authenticated routes (outside `(app)`)

| Route | Feature | iOS equivalent | Primary files |
|-------|---------|----------------|---------------|
| `/settings` | Settings hub (hash tabs) | `SettingsRoute` | `app/settings/page.tsx` |
| `/settings/integrations/tradovate` | Tradovate OAuth UI | Broker settings | `app/settings/integrations/tradovate/` |
| `/profile` | Own profile | Profile tab | `app/profile/page.tsx` |
| `/profile/[id]` | Public profile | `ProfileRoute` / `otherProfile` | `app/profile/[id]/` |
| `/profile/insights` | Profile analytics | Profile insights bootstrap | `app/profile/insights/` |
| `/calendar` | Trading calendar | `HomeRoute.calendar` | `app/calendar/` |
| `/explore` | Discover traders | `FeedRoute` / Explore | `app/explore/` |
| `/leaderboard` | Leaderboard | Leaderboard feature | `app/leaderboard/` |
| `/community` | Trade rooms discovery | Rooms (partial) | `app/community/page.tsx` |
| `/notifications` | Activity / alerts | `HomeRoute.activity` | `app/notifications/` |
| `/search` | Search | Search repository | `app/search/` |
| `/trade/[id]` | Trade detail | `HomeRoute.tradeDetail` | `app/trade/[id]/` |
| `/post/[id]` | Post deep link | `HomeRoute.post` | Redirects toward `/feed?…` **verified** pattern in explore agent |
| `/reel/[id]` | Reel deep link | Clip detail | `app/reel/[id]/` |
| `/story/[id]` | Story deep link | Story viewer | `app/story/[id]/` |
| `/room/[id]` | Trade room | `HomeRoute.room` | `app/room/[id]/` |
| `/achievements` | Achievements list | `HomeRoute.achievements` | `app/achievements/` |
| `/streaks` | Streaks | Home-adjacent | `app/streaks/` |
| `/withdrawals`, `/withdrawals/[itemId]` | Withdrawal history | Payouts | `app/withdrawals/` |
| `/payouts` | Payouts | `HomeRoute.payouts` | `app/payouts/` |
| `/prop-firm-expenses` | Expense tracker | Prop firm expenses | `app/prop-firm-expenses/` |
| `/backtest` | Backtest lab | `HomeRoute.backtest` | `app/backtest/` |
| `/import` | CSV / import entry | CSV import flows | `app/import/` |
| `/csv-support` | CSV help | Support | `app/csv-support/` |
| `/analyst` | AI trade analyst | Trade AI / analyst | `app/analyst/` |
| `/chat` | Legacy chat? | **Assumption:** superseded by messages | `app/chat/` — **obsolete candidate** |
| `/input` | Quick input | Add trade variant | `app/input/` |
| `/referrals` | Referrals landing | Affiliate | `app/referrals/` |
| `/suggestions` | Product suggestions | — | `app/suggestions/` |
| `/feature-requests` | Feature requests | — | `app/feature-requests/` |
| `/feedback` | Feedback | Settings link | `app/feedback/` |
| `/help` | Help | Settings support | `app/help/` |
| `/support` | Support tickets | Settings support | `app/support/` |
| `/review` | User review capture | Settings review item | `app/review/` |

### Create flows

| Route | Purpose | iOS |
|-------|---------|-----|
| `/create/post` | Create post | `ComposeKind` post |
| `/create/clip` | Create reel | `ComposeKind` reel |
| `/create/story` | Create story | Story compose |
| `/create/achievement` | Create achievement | Achievement share |
| `/create/withdrawal` | Log withdrawal | Withdrawal compose |
| Layout | Shared create chrome | `app/create/layout.tsx` |

**Modals (same flows):** `QuickTradeModal`, story/post compose modals on Feed/Dashboard (**verified** filenames).

### Demo mode (guest)

| Route | Purpose |
|-------|---------|
| `/demo`, `/demo/dashboard`, `/demo/feed`, `/demo/trades`, `/demo/profile`, `/demo/journal`, `/demo/community`, `/demo/achievements`, `/demo/analyst`, `/demo/propfirm` | Sandboxed demo (`DemoAppShell`, `lib/demo/`) |

**Verified:** Demo blocks real Supabase writes via `isDemoSupabaseBlocked()` (referenced in settings page).

### Admin (staff)

| Route | Purpose |
|-------|---------|
| `/admin` | Admin home |
| `/admin/users`, `/admin/analytics`, `/admin/activity` | User & product ops |
| `/admin/demo`, `/admin/beta`, `/admin/beta-testimonials` | Demo / beta |
| `/admin/content-reports`, `/admin/feedback`, `/admin/bug-reports` | Moderation & quality |
| `/admin/support`, `/admin/csv-support` | Support |
| `/admin/affiliates`, `/admin/payout-requests` | Affiliates |
| `/admin/feature-requests`, `/admin/reviews`, `/admin/updates` | Product |
| Layout | `app/admin/layout.tsx` |

**iOS:** `Features/Admin/` exists; **assumption:** full parity with web admin is incomplete.

### Marketing & legal (de-prioritized for redesign)

| Route | Notes |
|-------|-------|
| `(marketing)/*` | `/`, `/faq`, `/pricing`, `/about`, `/legal`, `/contact`, `/affiliate`, guidelines |
| Standalone legal | `/privacy`, `/terms`, `/refund-policy`, `/cookie-policy`, `/acceptable-use`, `/copyright` |
| `/download` | **Minimal** public document only |
| `/marketing/*` (under `app/marketing/`) | Ad/export frames, `noindex` |

### Dev / internal

| Route | Notes |
|-------|-------|
| `/dev/content-image-v2`, `/dev/trade-share-card` | Internal QA — not user-facing |

---

## Settings inventory (`/settings`)

Hash-driven panels (**verified** `SETTINGS_SECTIONS` in `app/settings/page.tsx`):

| Hash / tab id | Section | iOS `SettingsRoute` segment |
|---------------|---------|----------------------------|
| `#account` | Login, security, data | `account` |
| `#profile` | Public profile | `profile` |
| `#notifications` | Notification prefs | `notifications-*` |
| `#trading-analytics` | Style, sessions, limits | `trading-analytics` |
| `#privacy` | Visibility, blocks, reports | `privacy-*` |
| `#subscription` | Plan & billing | monetization |
| `#trading-accounts` | Accounts, rules, copy groups | `trading-accounts`, `copy-trading-accounts` |
| `#broker-integrations` | Tradovate (web); Rithmic UI present | `broker-integrations` |
| `#affiliate` | Referrals (alias `#referrals`) | `affiliate` |
| `#vault` | Vault prefs | `vault` |
| `#story-archive` | Expired stories | `story-archive` |
| `#appearance` | Theme | appearance |

**Linked routes from settings nav (not hash panels):** `/withdrawals`, `/prop-firm-expenses`, `/help`, `/feedback`, `/whats-new`, legal URLs.

**Preliminary finding:** Settings is a **~2.4k-line client monolith** — high-risk for modernization (splitting, RPC `rpc_v1_settings_bootstrap` cutover when flagged).

---

## Major modals, sheets, and drawers

**Primitives:** `app/components/ui/Modal.tsx`, `ScrollableModalShell`, `DetailModalShell`, `ConfirmModal`, `FeedbackModal`; platform wrappers `PlatformModal` / `PlatformSheet` / `NativeIosPlatformModal` (**verified**).

**Representative feature modals (non-exhaustive, verified via file search):**

| Domain | Examples |
|--------|----------|
| Feed / social | `FeedPostDetailModal`, `FeedReelDetailModal`, `FeedProfilePostDetailModal`, `StoryComposeModal`, `ShareToConversationsModal` |
| Trade / journal | `QuickTradeModal`, `PostTradeReflectionSheet`, `PerformanceShareModal`, `TradingReportModal` |
| Trade rooms / live | `ManageTradeRoomModal`, `TradeRoomBroadcastGoLiveDialog`, broadcast action sheets |
| Monetization | `ProUpgradeModal`, `FreePlanAccountSlotModal`, `OnboardingModal` |
| Mobile sheets | `MobileWebTradesFilterSheet`, `MobileWebGlobalUploadQueueSheet`, `MobileWebObsBroadcastSetupSheet` |
| Dashboard | `DashboardModals.tsx`, `DailyCheckInModal` |

**Follow-up audit:** Modal registry and z-index stacking (`app/components/ui/modalLayout.ts`).

---

## Navigation & layout architecture

### Chrome stack

```
app/layout.tsx
  └─ AppRootLayout (most routes)
       └─ PlatformChrome → WebAppChrome | NativeIosAppChrome
            ├─ PlatformNavbar → WebNavbar → Navbar (desktop header)
            └─ MobileWebTabBar (phone web, < md)
```

**Verified paths:** `app/components/platform/PlatformChrome.tsx`, `app/components/mobile/MobileWebTabBar.tsx`, `app/components/Navbar.tsx`.

### Mobile web tab bar

| Tab | Path anchor | iOS tab |
|-----|-------------|---------|
| Home | `/dashboard` | `home` |
| Feed | `/feed` | `feed` |
| Create | Opens create menu | `create` |
| Messages | `/messages` | `messages` |
| Profile | `/profile` or user profile | `profile` |

**Logic:** `lib/mobileWebTabBar.ts` hides bar on threads, demo, native iOS shell, desktop (**verified**).

### Responsive design system

| Topic | Finding | Status |
|-------|---------|--------|
| CSS framework | Tailwind v4 via `app/globals.css` `@theme inline` | Verified |
| Primary breakpoint | **`md` = 768px** — phone vs desktop split | Verified |
| `useMediaQuery` | Not used repo-wide | Verified |
| Viewport helpers | `MobileWebViewport` / `DesktopViewport` | Verified |
| Content max width | **`max-w-[1600px]`** workspace on dashboard, feed, messages; feed column **`xl:w-[720px]`** | Verified (sample pages) |
| Typography / theme | `authenticatedAppearance.css`, `data-theme`, `WebAppearanceController` | Verified |
| Native shell | `isNativeIosShellRequest()` — separate chrome branch | Verified |

**Assumption:** Design tokens are not centralized in a single design-system package on web (unlike iOS `DesignSystem/`); conventions are Tailwind utility classes.

---

## Authentication, session, and global state

### Auth transport

| Piece | Path | Verified |
|-------|------|----------|
| Browser Supabase | `lib/supabaseClient.ts` | Yes |
| Server Supabase | `lib/supabaseServer.ts` | Yes |
| API route auth | `app/api/_lib/getRouteUser.ts` | Yes |
| Auth route constants | `lib/authRoutes.ts` | Yes |
| Mobile session restore | `lib/auth/mobileWebSessionRestore.ts` | Yes |
| Edge | `proxy.ts` (headers, native redirect); **no** session validation | Yes |

### Global providers (order in `AppRootLayout.tsx`)

`UserProfileProvider` → billing/monetization providers → `GettingStartedProgressProvider` → `VaultProvider` → broker bridges → native bootstrap → gate shells → `AppChrome`.

**Session hub:** `lib/UserProfileProvider.tsx` loads profile, optional `loadSessionBootstrapForUser` when `backendV2.session` ON, auth state listener, cache invalidation on sign-out (**verified** in prior exploration).

### Caching layers (web)

| Cache | Path pattern | iOS analogue |
|-------|--------------|--------------|
| Session caches | `lib/*SessionCache.ts` (feed, room, profile, inbox, …) | SwiftData + memory tiers |
| Backend V2 bootstrap caches | `lib/backendV2/*BootstrapCache.ts` | `BackendV2BootstrapDiskCache` |
| App data | `lib/appDataCache.ts` | — |
| Native bridge | `lib/nativeSilentCacheBridge.ts`, `NativeSilentCacheBootstrap` | Disk-first paint |

**Note:** No symbol named `ScreenCache` on web (**verified** grep). Concept maps to bootstrap + session caches.

### Realtime

**No unified `useRealtime` hook** (**verified**). Ad-hoc `supabase.channel` usage in:

- `lib/notificationRealtime.ts`
- `app/(app)/feed/page.tsx`
- `app/(app)/messages/*`
- `app/community/page.tsx`
- `lib/useBrokerImportedTradesRealtime.ts`
- `lib/communityRoomLiveChannel.ts`

**iOS:** Central `RealtimeHub` per `native-ios/ARCHITECTURE.md` §10 — **architectural gap** for parity audit.

### Media loading

| Area | Web mechanism | Notes |
|------|---------------|-------|
| Images | `lib/optimizedStorageImage.ts`, Supabase transforms | Shared storage buckets |
| Reels idle | `ReelIdlePoster`, `ReelThumbnailPreview` | Documented in `docs/backend-v2/README.md` |
| Video detail | `DetailModalVideo`, modals | Intentional playback only |
| Uploads | `UploadProgressProvider`, global mobile upload bar | Parallels iOS `GlobalUpload` |

---

## Data loading & Backend V2

### Shared RPC catalog (web registry)

`lib/backendV2/versioning.ts` → `BackendV2RpcNames` (**verified**), including:

- Session, dashboard, feed (`v1` + `v2` feed), profile tabs, messaging (`v2` + `v1` fallback), conversation thread, room, activity, explore, leaderboard, calendar, trades list, trade/post detail, settings, prop firm, getting started.

Types: `lib/database.types.ts` (generated Supabase types, large `rpc_v1_*` section).

### Web bootstrap repositories (`lib/backendV2/`)

| Module | Screen |
|--------|--------|
| `sessionBootstrapRepository.ts` | Session |
| `dashboardBootstrapRepository.ts` | Dashboard |
| `feedBootstrapRepository.ts` | Feed |
| `messagingBootstrapRepository.ts` | Messages inbox |
| `conversationThreadBootstrapRepository.ts` | DM thread |
| `roomBootstrapRepository.ts` | Trade room |
| `propFirmBootstrapRepository.ts` | Prop firm analytics |

**Pattern:** Flag-gated RPC vs legacy multi-query REST; single-flight; compare telemetry (**verified** architecture in phase docs).

### Feature flag defaults (web)

| Flag | Default |
|------|---------|
| `feed`, `messages` | **ON** |
| All others (`session`, `dashboard`, `profile`, `rooms`, …) | **OFF** |

Source: `lib/backendV2/flags.ts` (**verified**).  
**Note:** `docs/backend-v2/README.md` states all flags default OFF — **doc drift** vs code for feed/messages (**verified** discrepancy).

### iOS alignment

| Layer | Web | iOS |
|-------|-----|-----|
| Contracts | `lib/backendV2/contracts.ts` | `Data/BackendV2/Contracts/` |
| RPC client | `lib/backendV2/rpcClient.ts` | `BackendV2RPCClient.swift` |
| Flags | `lib/backendV2/flags.ts` | `BackendV2FeatureFlags.swift` |
| Repositories | Bootstrap repos in `lib/backendV2/` | `*BootstrapRepository.swift` + `Default*.swift` |

---

## API routes (BFF) — shared dependency map

**Count:** 141 `app/api/**/route.ts` files (**verified**).

| Domain | Examples | iOS consumer? |
|--------|----------|---------------|
| **AI / coaching** | `api/ai/*`, `psychology-coach`, `analyze-trade` | **Assumption:** primarily web; iOS may use BFF for AI |
| **Billing** | `billing/*`, `create-checkout-session`, Stripe webhook | Yes (entitlement); iOS StoreKit + sync |
| **Apple** | `apple/subscription/sync` | Yes |
| **Tradovate / broker** | `integrations/tradovate/*`, `integrations/broker/*`, `integrations/rithmic/*` | Web-heavy; worker shared |
| **LiveKit** | `api/livekit/*` (large surface) | Yes (broadcast/voice) |
| **Push** | `push/register`, `push/badge` | Yes |
| **Cron** | `cron/*` | Server only |
| **Admin** | `admin/*` | Web-primary |
| **Guest explore** | `guest-explore/*` | Web onboarding funnel |
| **Leaderboard** | `leaderboard/trades` | **Assumption:** legacy BFF; RPC cutover pending |

**Protection rule:** Treat any route called from iOS URLSession clients as **immutable** until traced in iOS networking layer (follow-up).

---

## Web-exclusive vs shared vs iOS-primary

| Category | Examples |
|----------|----------|
| **Web-exclusive / web-primary** | Marketing site, `app/marketing/*` ad frames, `/creator/signup`, `/chat` (obsolete candidate), Capacitor `NativeIos*` chrome, Stripe checkout UI, some admin pages |
| **Shared (web + iOS + Supabase)** | RPC bootstraps, feed/messages/rooms, profiles, trades, analytics RPCs, notifications, product events ingest |
| **iOS-primary / richer on iOS** | StoreKit billing UI, LiveKit stage UX, screenshot import, widgets, contextual tour native wiring, retained tab lifecycle |

---

## Legacy, duplication, and inconsistencies

| Finding | Evidence | Status |
|---------|----------|--------|
| **Dual mobile implementations** | 54× `MobileWeb*` + full desktop pages | Verified |
| **Platform adapter duplication** | `web/*` vs `native/NativeIos*` modals/nav | Verified |
| **`AppNavbarShell` unused** | No imports; `(app)/layout` comment stale | Verified |
| **Route split `(app)` vs root** | e.g. `/calendar` outside `(app)` but `/dashboard` inside | Verified |
| **Backend V2 doc vs code flag defaults** | README all OFF vs feed/messages ON | Verified |
| **`/community` vs iOS rooms** | Web community page + `/room/[id]` | Assumption: partial overlap |
| **Deep links** | `/post`, `/reel` → query params on `/feed` | Verified (explore agent) |
| **Marketing homepage variants** | `(marketing)/page` vs landing components | De-prioritized |

---

## iOS feature mapping (summary)

Native uses **5 tabs** (`TabIdentifier`: home, feed, create, messages, profile) with **stack pushes** for journal features (`HomeRoute`, `FeedRoute`, `SettingsRoute` in `Core/Navigation/Destinations/AppRoute.swift`, **verified** path).

| Web surface | iOS feature folder |
|-------------|-------------------|
| Dashboard | `Features/Home/Dashboard/` |
| Trades | `Features/Home/Trades/`, `Features/Trades/` |
| Feed | `Features/Feed/` |
| Messages | `Features/Messages/` |
| Profile | `Features/Profile/` |
| Settings | `Features/Settings/` |
| Calendar | `Features/Calendar/` |
| Explore / Leaderboard | `Features/Explore/`, `Features/Leaderboard/` |
| Trade rooms | `Features/TradeRooms/` (+ `Live/`) |
| Prop firm | `Features/PropFirm/` |
| Psychology | `Features/PsychologyAnalytics/`, `PsychologyCoach/` |
| Vault | `Features/Vault/` |
| CSV / broker | `Features/CSVImport/`, `BrokerImport/` |
| AI | `Features/TradeAI/`, `AIConversation/` |

Full route-by-route matrix: see **Route inventory** tables above.

---

## Protected backend artifacts (regression prevention)

Do not change without coordinated iOS + migration review:

1. **All `rpc_v1_*` / `rpc_v2_*` functions** referenced in `lib/database.types.ts` and iOS `BackendV2Versioning.swift`
2. **Analytics contracts:** `docs/analytics/DASHBOARD_V3_CONTRACT.md`, `CALENDAR_V2_CONTRACT.md`, `PROFILE_ANALYTICS_V2_CONTRACT.md`, `docs/trade/TRADE_SUMMARY_V2_CONTRACT.md`
3. **Migrations** under `supabase/migrations/` and verification SQL under `supabase/verification/`
4. **Feed ranking** verification scripts (e.g. feed rotating rank suite)
5. **Tradovate sync worker** (`services/tradovate-sync-worker/`, `broker-sync-worker` npm script)
6. **LiveKit webhooks and outbox crons** (`app/api/livekit/webhook`, `cron/livekit-disconnect-outbox`)
7. **Stripe / Apple subscription fields** on `profiles` and related tables
8. **RLS policies** (implicit in all client queries)

---

## Architectural overview (diagram)

```mermaid
flowchart TB
  subgraph clients [Clients]
    Web[Next.js Web]
    iOS[Native iOS]
  end

  subgraph edge [Edge]
    Proxy[proxy.ts]
  end

  subgraph web_shell [Web client shell]
    ARL[AppRootLayout providers]
    Gates[Gate shells]
    Chrome[PlatformChrome]
    Pages[app routes pages]
  end

  subgraph data_web [Web data layer]
    B2[lib/backendV2 bootstrap repos]
    Cache[Session + bootstrap caches]
    SBW[supabaseClient]
    BFF[app/api BFF routes]
  end

  subgraph backend [Shared backend]
  RPC[Supabase RPC rpc_v1/v2]
  PG[(Postgres + RLS)]
  RT[Supabase Realtime]
  ST[Storage]
  end

  subgraph data_ios [iOS data layer]
  Repos[Default repositories]
  B2i[BackendV2 RPC client]
  Hub[RealtimeHub]
  end

  Web --> Proxy
  Proxy --> ARL
  ARL --> Gates --> Chrome --> Pages
  Pages --> B2
  Pages --> Cache
  B2 --> SBW
  Pages --> BFF
  SBW --> RPC
  BFF --> PG
  SBW --> RT
  SBW --> ST
  RPC --> PG

  iOS --> Repos
  iOS --> B2i
  Repos --> B2i
  B2i --> RPC
  iOS --> Hub --> RT
  iOS --> BFF
```

---

## Preliminary findings (deeper audits required)

| ID | Finding | Type | Suggested next audit |
|----|---------|------|---------------------|
| F-01 | Client-only auth gating (no server page guard) | Security / UX | Parity + security audit |
| F-02 | Realtime scattered vs iOS `RealtimeHub` | Architecture | Messaging & feed realtime audit |
| F-03 | Settings page monolith | Maintainability | UI decomposition / settings bootstrap |
| F-04 | `(app)` vs flat routes inconsistency | Navigation | Route consolidation plan |
| F-05 | Backend V2 flags ON only for feed/messages on web; iOS flag matrix unknown line-by-line | Data efficiency | Flag parity matrix iOS vs web |
| F-06 | `docs/backend-v2/README` flag default doc drift | Docs | Doc fix (implementation phase) |
| F-07 | `/chat` route purpose vs `/messages` | Legacy | Traffic + code reference audit |
| F-08 | Admin web vs iOS admin feature split | Parity | Admin surface inventory |
| F-09 | Community page + room realtime inline vs room bootstrap RPC | Performance | Phase F / community audit |
| F-10 | Rithmic integration UI on web vs iOS broker flows | Parity | Broker integration audit |
| F-11 | Stripe web billing vs StoreKit — shared entitlement edge cases | Monetization | Subscription parity audit |
| F-12 | 141 BFF routes — which iOS calls | Contract | Network ownership trace (see `docs/backend-v2/NETWORK_OWNERSHIP_AUDIT.md`) |

---

## Key file index

| Concern | Path |
|---------|------|
| Root layout fork | `app/layout.tsx`, `app/AppRootLayout.tsx` |
| Auth routes | `lib/authRoutes.ts` |
| Edge | `proxy.ts` |
| Backend V2 | `lib/backendV2/` |
| RPC names | `lib/backendV2/versioning.ts` |
| DB types / RPC list | `lib/database.types.ts` |
| Session hub | `lib/UserProfileProvider.tsx` |
| Mobile tabs | `app/components/mobile/MobileWebTabBar.tsx`, `lib/mobileWebTabBar.ts` |
| Platform chrome | `app/components/platform/PlatformChrome.tsx` |
| iOS architecture | `native-ios/ARCHITECTURE.md` |
| iOS navigation | `native-ios/TradeTraxs/TradeTraxs/Core/Navigation/` |
| Backend V2 program index | `docs/backend-v2/README.md` |

---

## Audit limitations

- No production traffic, HAR, or Lighthouse runs in this pass
- iOS feature flags and exact RPC call graph not line-traced against web in this pass
- Modal inventory is representative, not exhaustive
- **Assumption** counts may be resolved in Audit 02 (parity) and Audit 03 (performance)

---

## Change log

| Date | Change |
|------|--------|
| 2025-11-30 | Initial inventory (Audit 01) |