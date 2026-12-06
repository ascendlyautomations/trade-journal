# Audit 06 — State Ownership Inventory

**Date:** 2025-11-30  
**Phase 2 exit:** As-built ownership + logout union — [141-i2-007](./141-i2-007-phase-2-closure-report.md) §4–5, §19, §21 (supersedes pre-integration assumptions).  
**Verification:** **S** source · **M** manual RTV · **A** assumption

Companion: [06-state-realtime.md](./06-state-realtime.md)

---

## 1. Global provider tree (`app/AppRootLayout.tsx`) — **S**

Outermost → innermost relevant stacks:

| Owner | Path | Data owned | Init | Lifetime | Persistence |
|-------|------|------------|------|----------|-------------|
| Toast | `ToastProvider` via `ToastRoot` | Toasts | Mount | Session | None |
| Upload progress | `UploadProgressProvider` | Active uploads | Mount | Session | None |
| **Auth + profile** | `UserProfileProvider` | Session, profile slice, demo bridge | Client mount | Until sign-out | localStorage session (Supabase) |
| Billing | `BillingEntitlementProvider` | Entitlements, Stripe sync | User id known | Session | Memory |
| Price catalog | `TraxProPriceCatalogProvider` | SKU metadata | Mount | Session | Memory |
| Pro upgrade UI | `ProUpgradeProvider` | Modal/gate state | Mount | Session | None |
| Getting started | `GettingStartedProgressProvider` | Checklist progress | User id | Session | RPC + cache |
| Vault | `VaultProvider` | Save state per content key | User id | Session | Memory optimistic |
| Broker RT bridge | `BrokerImportedTradesRealtimeBridge` | Subscribes trades RT | User id | While mounted | N/A |
| Broker enrichment | `BrokerEnrichmentBridge` | Queue enrichment | User id | Session | N/A |
| Demo | `DemoAppShell` / `DemoModeContext` | Demo fixtures | Route | Demo session | sessionStorage |
| Subscription gates | `SubscriptionGateShell`, `FreePlanAccountSlotShell` | Gating | Profile | Session | None |
| Appearance | `WebAppearanceController` | `data-tt-appearance` | Boot script | localStorage | **S** `lib/webAppearance.ts` |
| Content moderation | `ContentModerationProvider` (feed layout) | Moderation scope | Feed routes | Route | None |
| Contextual tour | `ContextualTourProvider` | Tour state | Auth | Session | localStorage |
| Native | `NativeAppShell`, `NativeSilentCacheBootstrap` | Capacitor caches | Native shell | Session | Native bridge |

**Duplication risk:** Profile subscription fields exist in both `UserProfileProvider` and `BillingEntitlementProvider` — coordinated via Stripe reconciliation events **S**; must stay single writer for badges when `session` flag ON (**ST-015**).

---

## 2. Session & identity owners — **S**

| Owner | Files | Owns | Consumers | Sign-out cleanup |
|-------|-------|------|-----------|------------------|
| **UserProfileProvider** | `lib/UserProfileProvider.tsx` | Auth session, profile, pro flags, bootstrap orchestration | Entire app | Clears 20+ caches **S** L429+ |
| **Session bootstrap (V2)** | `sessionBootstrapRepository.ts`, `sessionBootstrapCache.ts` | Badges, nav slice, admin flag | Navbar, gates | `clearSessionBootstrapCache` |
| **User bootstrap** | `userBootstrapCache.ts` | Profile + entitlement snapshot | Settings, warm paths | `clearAllSessionUserDataCaches` |
| **Settings profile** | `settingsProfileCache.ts` | Extended profile row | Settings forms | Per-user clear |
| **Native session** | `NativeSessionPersistence.tsx` | Capacitor session refresh | Native only | visibility handler |

**iOS parallel:** Session bootstrap RPC + single `BadgeStore` writer (ARCHITECTURE §10).

---

## 3. Journal / trades cache owners — **S**

| Owner | Key scoping | TTL / freshness | Mutations | Realtime |
|-------|-------------|-----------------|-----------|----------|
| **`appDataCache`** | `userId` | `DEFAULT_STALE_MS` 5m; native dashboard 45s soft | prepend/upsert/remove/invalidate | `useBrokerImportedTradesRealtime` |
| **`useAppDataCache`** | Hook wrapper | `useSyncExternalStore` | same | — |
| **Dashboard bootstrap** | `dashboardBootstrapCache` + key | RPC snapshot | flag-gated | — |
| **Trading reports** | `tradingReportCache.ts` | Invalidated on trade cache mark | trade mutations | — |
| **User streaks** | `userStreaksCache.ts` | Trade cache hooks | trade changes | — |
| **Trading prefs + revisions** | `tradingPreferenceBundleCache.ts` | Bumped on settings save | rules changes | — |
| **Daily check-in** | `dailyCheckIn/sessionCache.ts` | visibility refresh | check-in RPC | — |
| **Trade detail** | `tradeDetailCache.ts` | Per trade id | delete/edit | — |
| **Trade social** | `tradeSocialCache.ts` | Per trade id | delete | — |
| **Prop firm bootstrap** | `propFirmBootstrapCache.ts` | V2 RPC | trades/payouts | — |
| **Broker enrichment pending** | `brokerEnrichmentPendingCount.ts` | Count | import RT | RT insert |

**Duplicate sources of truth:** Dashboard/trades/calendar still compute from **`appDataCache` trades array** when V2 dashboard flag OFF; when ON, `dashboardBootstrapCache` should own metrics — **two paths** (**ST-001**, Audit 03).

**Account scoping:** Trades cache is user-global; account filter applied in UI — filter change does not invalidate cache (**S**); risk if stale account rows cached in component state (**ST-002** **M**).

---

## 4. Social / feed owners — **S**

| Owner | Scoping | Notes |
|-------|---------|-------|
| **Feed bootstrap (V2)** | `userId|scope|filter|rank|cursor` | globalThis Map; realtime patches UI not bootstrap **S** comment |
| **Feed session** | `feedSessionCache.ts` | Page-local posts, engagement maps | Patched on like/delete |
| **Feed page state** | `feed/page.tsx` | `likesByPost`, reels maps, 5 RT channels | Heavy local state **ST-003** |
| **Stories** | `storiesSessionCache.ts`, `useActiveStories.ts` | **No** stories postgres_changes **S** policy |
| **Reels engagement** | `reelEngagement.ts`, caches | Optimistic like |
| **Profile session** | `profileSessionCache.ts` | Wall posts | |
| **Profile bootstrap** | `profileBootstrapCache.ts` | Public profile RPC | |
| **Profile preview** | `profilePreviewCache.ts` | Cards | |
| **Explore / leaderboard** | `exploreSessionCache.ts`, `leaderboardSessionCache.ts` | Session TTL | |
| **Vault** | `VaultProvider.tsx` | Per-item save optimistic | |
| **Comment likes** | `useCommentLikes.ts` | RT channel per mount | |

**iOS parallel:** `EngagementStore` centralizes like/save — web spreads across feed session + page state + RT handlers (**ST-004**).

---

## 5. Messaging owners — **S**

| Owner | Scoping | Notes |
|-------|---------|-------|
| **Messaging bootstrap** | `messagingBootstrapCache.ts` | Inbox summaries + unread totals | Flag `messageThreads` |
| **Messages inbox session** | `messagesInboxSessionCache.ts` | Legacy/rest path | Patched via `messagingInboxLocalPatch` |
| **Conversation thread bootstrap** | `conversationThreadBootstrapCache.ts` | Per conversation | Single-flight |
| **Thread read lifecycle** | `conversationThreadReadLifecycle.ts` | Mark-read sequencing | |
| **Thread scroll** | `conversationThreadScroll.ts` | Scroll restoration | |
| **Optimistic messages** | `optimisticMessage.ts` | Dedupe with RT | |
| **DM local patch** | `messagingInboxLocalPatch.ts` | Badge + inbox after read | Dispatches window events |
| **Navbar unread** | `sessionBootstrapCache.patchSessionBadges`, `fetchTotalUnreadMessageCount` | Badge | |

**MessagesShell** + **thread page** each open postgres_changes — cleanup on unmount with stale channel sweep **S** `messages/realtimeChannelTopic.ts`.

---

## 6. Trade rooms owners — **S**

| Owner | Scoping | Notes |
|-------|---------|-------|
| **Room bootstrap** | `roomBootstrapCache.ts` | Discovery lists | V2 |
| **Room session** | `roomSessionCache.ts` | Per-room UI cache | |
| **Community page** | `community/page.tsx` | Typing channel + list state | Monolith |
| **Room live channel** | `communityRoomLiveChannel.ts` | messages + reactions + optional presence | Dedupes same topic |
| **Room unread** | `communityRoomUnread.ts` | Shared module + visibility poll | |
| **LiveKit broadcast** | `tradeRoomBroadcastStore.ts` | WebRTC state, RoomEvent listeners | Not Supabase RT |
| **Voice presence** | `tradeRoomLiveVoiceStore.ts`, `generalVoicePresenceCache.ts` | LiveKit | |

---

## 7. Notifications & activity — **S**

| Owner | Notes |
|-------|-------|
| `notificationRealtime.ts` | **Ref-counted** shared channel per user — exemplar pattern |
| `notificationsSessionCache.ts` | Inbox page cache |
| `notificationPreferencesCache.ts` | Settings |

---

## 8. UI / chrome state (non-data)

| Owner | Purpose |
|-------|---------|
| `mobileWebTabBar.ts` | Route chrome visibility |
| `demoMode.ts` | Demo bypass |
| `guestExplore.ts` | Guest viewer |
| `uploadProgress/*` | Global upload bar |
| `GettingStartedProgressProvider` | Checklist UI |
| LiveKit stores | Ephemeral media session |

**Desktop/mobile:** Same providers; `MobileWeb*` reads parent hooks — Audit 03 confirmed **S**.

---

## 9. Overlap & consolidation candidates

| ID | Issue | Recommendation |
|----|-------|----------------|
| **ST-001** | Trades REST cache vs dashboard RPC bootstrap | Single journal data owner per flag matrix |
| **ST-003** | Feed likes in page state + session + 5 RT channels | Engagement patch layer (iOS EngagementStore shape) |
| **ST-004** | No web engagement store | Domain module, not global provider necessarily |
| **ST-005** | Many `*SessionCache.ts` files with ad-hoc TTL | Document TTL policy table (iOS §11) |
| **ST-006** | `clearAppDataCache` on sign-out but feed bootstrap separate | Already cleared in UserProfileProvider — verify order **S** |
| **ST-007** | Profile realtime in UserProfileProvider + feed profile posts RT | Acceptable split; profile entitlements must match session cache |

---

## 10. Sign-out cascade (source-verified)

`UserProfileProvider` on `SIGNED_OUT` calls (**S** imports L39–97):

`clearAppDataCache`, feed/messages/room/conversation sessions, backend V2 bootstrap caches, session bootstrap, image URL cache, notification realtime reset, native silent cache, daily check-in, thread scroll, etc.

**Risk **ST-008**:** Multi-tab — sign-out in tab A does not clear tab B memory until auth event propagates; **no BroadcastChannel** found **S** — **M** multi-tab RTV.

---

## 11. Persistence mechanisms

| Mechanism | Used for |
|-----------|----------|
| `globalThis` / `Symbol.for` | backendV2 bootstrap caches (HMR-safe) |
| Module-level `Map` | `appDataCache`, notification realtime |
| `localStorage` | Auth, appearance, some tour state |
| `sessionStorage` | Ephemeral UX |
| Native bridge | `nativeSilentCacheBridge` trades/accounts |
| None (memory only) | Most session caches |

**No IndexedDB** trade store on web **S** (contrast iOS SwiftData).