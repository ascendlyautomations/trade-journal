# Audit 07 — Protected Dependency Registry

**Date:** 2025-11-30  
**Extends:** [03-data-architecture.md](./03-data-architecture.md) § protected BFF · [03-rpc-inventory.md](./03-rpc-inventory.md)

**Verification:** **S** source trace · **D** deployed DB (migrations) · **M** manual · **A** assumption

---

## Protection classes (summary)

| Class | Rule |
|-------|------|
| **A** | No touch: `native-ios/`, committed migrations, production RLS/storage, prod secrets |
| **B** | Shared BFF + server libs + RPC SQL — change only with iOS review + migration program |
| **C** | Web repos, flags, caches, RT ownership — OK in implementation if **contracts unchanged** |
| **D** | Web presentation only — lowest iOS risk after dependency scan |

Full path registry: [07-implementation-guardrails.md](./07-implementation-guardrails.md#path-registry).

---

## 1. Shared RPCs (modernization-critical)

Consuming both clients (**S** grep native-ios + `lib/backendV2/`). **Classification: B** for SQL/definition; **C** for `lib/backendV2/*` wiring.

| RPC / function | Purpose | iOS | Web | Notes |
|----------------|---------|-----|-----|-------|
| `rpc_v1_session_bootstrap` | Shell badges, profile slice, admin | ✅ shipped flags | Flag `session` | INVOKER enforced **D** `20261126170000` |
| `rpc_v1_analytics_dashboard_bootstrap_v3` | Dashboard metrics | ✅ | Flag `dashboard` | TraxPro gates in SQL **D** |
| `rpc_v1_analytics_dashboard_*_charts_v3` | Chart series | ✅ | Partial | Server authoritative |
| `rpc_v1_analytics_calendar_*` (V2 family) | Calendar | ✅ | Flag `calendar` | |
| `rpc_v1_trades_list_v2` / owner reads | Trades | ✅ | Legacy REST | Trade list modernization |
| `rpc_v1_trade_owner_read` | Trade detail | ✅ | ✅ | |
| `rpc_v1_trade_summary_*` (V2) | Cards, profile | ✅ | Gap | Privacy via definer/RLS |
| `rpc_v1_feed_bootstrap` | Feed page 1 | ✅ | Default ON | |
| `rpc_v1_feed_record_impressions` | Impressions | ✅ | Web tracker | |
| `rpc_v2_messaging_bootstrap` | Inbox | ✅ | Default ON | |
| `rpc_v1_conversation_thread_bootstrap` | DM thread | ✅ | Flag `messageThreads` | |
| `rpc_v1_room_bootstrap` | Rooms | ✅ | Flag `rooms` | |
| `rpc_v1_explore_bootstrap` | Explore | ✅ | Flag unused | |
| `rpc_v1_leaderboard_bootstrap` | Leaderboard | ✅ | Ungated call | |
| `rpc_v1_profile_bootstrap` / insights | Profile | ✅ | Flags | |
| `rpc_v1_viewer_active_stories` / story_* | Stories | ✅ | REST + hooks | Stories not on RT publication |
| `rpc_v1_analytics_revision` | Invalidation | ✅ | Not wired | Audit 06 target |
| `rpc_v1_profile_account_insights` | Public account cards | ✅ | Partial | SECURITY DEFINER **D** |
| `select_free_plan_trade_accounts` | Free tier slots | BFF only | BFF | |

**Additive web-only alternative:** Client-side filtering of RPC responses — **not** a substitute for authorization (**SEC-015**).

---

## 2. BFF API registry (Class B)

**Auth pattern:** Most routes use `getRouteUser` / `getRouteUserAuth` (`app/api/_lib/getRouteUser.ts`) — Bearer JWT (iOS) or cookies (web) **S**. Service role used server-side only **S**.

### 2.1 iOS-verified BFF paths

| Prefix / route | Methods | iOS client **S** | Shared server deps | Modify? |
|----------------|---------|------------------|--------------------|---------|
| `/api/integrations/tradovate/*` | GET/POST | `DefaultBrokerIntegrationRepository` | Tradovate OAuth, import workers | **B** |
| `/api/integrations/rithmic/*` | GET/POST | Same | Rithmic protocol, env gates | **B** |
| `/api/integrations/broker/import/*` | POST | Import flows | Broker workers | **B** |
| `/api/livekit/token` | POST | `LiveKitTokenClient` | LiveKit server SDK | **B** |
| `/api/livekit/voice/*` | POST/GET | Voice clients | Room auth | **B** |
| `/api/livekit/broadcast/*` | POST | `LiveKitBroadcastClient` | OBS creds, sessions | **B** |
| `/api/livekit/webhook` | POST | — (server) | Webhook verify | **B** |
| `/api/livekit/stage/*`, `disconnect-member`, `moderate` | POST | Moderation | Service role | **B** |
| `/api/ai/*`, `/api/analyze-trade` | POST/PATCH/DELETE | `DefaultAIRepository` | OpenAI, persist SQL | **B** |
| `/api/psychology-coach` | POST | DefaultAIRepository | AI + facts | **B** |
| `/api/trade-import/screenshot-extract` | POST | DefaultAIRepository | Vision API | **B** |
| `/api/push/register`, `unregister`, `badge` | POST | Push clients | APNs, device tokens | **B** |
| `/api/push/performance-report-local-reminders` | POST | PerformanceReportReminderServerSync | | **B** |
| `/api/notifications/follow`, `like`, `comment`, `follow-request` | POST | ActivityNotificationClient | Notification emit | **B** |
| `/api/notifications/trade-room-join-request` | POST | TradeRoomJoinRequestNotificationClient | | **B** |
| `/api/messaging/notify-dm` | POST | DirectMessagePushClient | | **B** |
| `/api/trade-room-join-requests/*` | POST | iOS rooms | | **B** |
| `/api/accounts/select-free-slots` | POST | TradeRepository | RPC + slots | **B** |
| `/api/delete-account` | POST | DefaultAccountRepository | Deletion pipeline | **B** |
| `/api/export-data` | POST | DefaultAccountRepository | | **B** |
| `/api/apple/subscription/sync` | POST | AppleSubscriptionSyncClient | StoreKit → profile | **B** |
| `/api/billing/ios-config`, `/api/billing/entitlement` | GET | Billing clients | Stripe + Apple | **B** |
| `/api/create-checkout-session` | POST | Web-primary | Stripe | **B** (web checkout) |
| `/api/stripe/webhook` | POST | Server | Signature verify **S** | **B** |
| `/api/auth/apple/revocation-credentials` | POST | AppleSignInRevocationCredentialClient | | **B** |
| `/api/follow-requests/approve`, `decline` | POST | DefaultFollowRequestRepository | | **B** |
| `/api/content-reports` | POST | DefaultContentReportRepository | | **B** |
| `/api/admin/users/*/delete*` | POST | DefaultAdminUsersRepository | Service role | **B** |
| `/api/admin/platform-updates/*` | CRUD | AdminPlatformUpdatesClient | | **B** |
| `/api/admin/demo/*` | POST | DemoAdminClient (iOS) | | **B** |
| `/api/platform-updates` | GET | PlatformWhatsNewClient | | **B** |
| `/api/creator/redeem` | POST | Billing | | **B** |

### 2.2 Web-primary / partial iOS BFF (still Class B if shared behavior)

| Route | Notes |
|-------|-------|
| `/api/billing/prices`, `/api/billing/config` | Web Stripe UI |
| `/api/guest-explore/*` | Guest viewer — harden RLS **D** guest migrations |
| `/api/cron/*` | `CRON_SECRET` **S** |
| `/api/internal/*` | Probe routes; service bearer **S** |
| `/api/leaderboard/trades` | Verify consumer **M** |
| `/api/explore/live-traders` | BFF aggregate **M** |

### 2.3 Indirect shared TypeScript (Class B when editing)

| Path | Risk |
|------|------|
| `lib/livekit/**` | Token grants, room names |
| `lib/integrations/tradovate/**`, `rithmic/**` | Broker credentials |
| `lib/server/notifications/**` | Push fan-out |
| `lib/server/ai/**` | AI persistence |
| `lib/billingEntitlementClient.ts` | Entitlements |
| `lib/subscription.ts`, `freePlanAccountSlots.ts` | Pro + slot gates |
| `lib/publicAccountPrivacy.ts` | Field allowlists — must match RLS/views |

---

## 3. Database objects (Class A/B)

| Domain | Policies **D** | RPC gateways |
|--------|----------------|--------------|
| `trades` | `20260609120000_trades_secure_rls.sql` + public read view | Owner reads, definer feed/profile |
| `messages`, `conversations` | `messaging_secure_rls` | Thread bootstrap |
| `rooms`, `room_messages` | Multiple room migrations | Bootstrap |
| `stories` | `stories.sql`, private storage audit | `rpc_v1_story_for_viewer` |
| `profiles`, `followers`, blocks | Phase1/feed block peers | Bootstrap |
| Storage buckets | avatars, reels, stories, voice, AI attachments | Signed URL helpers **C** |

**Do not** treat migration file list as proof of **production** deployment — verify via Supabase advisors **M**.

---

## 4. Realtime (Class B publications / Class C web subscriptions)

| Contract | Class | Notes |
|----------|-------|-------|
| `supabase_realtime` publication membership | **A/B** | `realtimePublicationPolicy.ts` |
| Channel topic names `feed-*`, `room-live-*`, `notif-shared-*` | **C** | Stable names |
| `lib/communityRoomLiveChannel.ts` | **C** | |

---

## 5. Environment & secrets (names only — Class A)

| Variable class | Exposure | Purpose |
|----------------|----------|---------|
| `NEXT_PUBLIC_SUPABASE_URL`, `ANON_KEY` | Browser | Expected |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only **S** `getRouteUser` | BFF |
| `STRIPE_*`, webhook secret | Server | Billing |
| `LIVEKIT_*` | Server | Streaming |
| `CRON_SECRET` | Cron routes | Jobs |
| `RITHMIC_*`, Tradovate secrets | Server | Broker |
| AI provider keys | Server | `/api/ai/*` |
| `NEXT_PUBLIC_BACKEND_V2_*` | Build-time embed | Flags |

**Staging isolation:** Not verified in repo — **SEC-ENV-001** **M** (preview → prod Supabase risk).

---

## 6. Feature flags (Class C)

See [03-flag-readiness.md](./03-flag-readiness.md). **localStorage** override documented in `flags.ts` — can change **browser-only** behavior without redeploy (**SEC-FLAG-002**).

---

## 7. Background jobs / webhooks

| Entry | Protection |
|-------|------------|
| `app/api/stripe/webhook/route.ts` | Stripe signature **S** |
| `app/api/livekit/webhook/route.ts` | LiveKit verify **M** read file |
| Vercel crons | `CRON_SECRET` |
| Broker import workers | Triggered via BFF/cron — **B** |

---

## 8. Regression test mapping

| Dependency change | Minimum test |
|-------------------|--------------|
| BFF broker | iOS broker smoke + web settings import |
| LiveKit route | iOS broadcast join + web room |
| RPC SQL | Contract tests + iOS analytics numbers |
| RLS migration | pgTAP / policy tests in repo **M** |
| Web CSS only | Web visual RTV |