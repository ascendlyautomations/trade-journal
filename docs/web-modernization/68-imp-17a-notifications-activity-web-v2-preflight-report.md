# IMP-17A — Notifications & Activity Web V2 Comprehensive Preflight Audit

**Status:** Investigation complete — **awaiting product owner approval before implementation**  
**Date:** 2025-12-01  
**Scope:** Read-only static source analysis + cross-reference of Web Modernization audits (re-verified against current tree). **No authenticated/runtime verification** unless labeled **RTV**.  
**Authority:** Shipping native iOS V1.1 under `native-ios/TradeTraxs/TradeTraxs/Features/Activity/` is the reference for functionality, filters, grouping, navigation, read-state, and badge behavior.

**Preserved constraint:** No implementation, flag changes, notification producer edits, schema/RPC edits, or production mutations during this audit. Documentation-only deliverable.

**Concurrency:** IMP-14 (Profile), IMP-15 (Feed), IMP-16 (Settings) agents may be active — this audit does not modify application code.

---

## 1. Executive summary (for product owner)

| Topic | Finding |
|-------|---------|
| **Route model** | Single authenticated surface: **`/notifications`** (`app/notifications/page.tsx`, ~1,355 LOC). **Activity** and **Notifications** are the same inbox — not separate routes. Desktop title: "Notifications" (`lib/desktopShellPageTitle.ts`); mobile tab label: **Activity** (`lib/mobileWebTabBar.ts`). |
| **Shell entry** | Desktop **IMP-01** top bar bell **navigates to `/notifications`** — **no notification dropdown** (`DesktopAppTopBar.tsx`). Legacy/mobile **`Navbar`** duplicates unread fetch logic; desktop shell **hides** `PlatformNavbar` when sidebar shell active (`PlatformChrome.tsx`). |
| **Data path gap** | **`backendV2.activity` → OFF** on web; **no** `activityBootstrapRepository` caller. Web uses direct `notifications` table SELECT (limit **200**), client grouping (`lib/notificationsDisplay.ts`). iOS uses **`rpc_v1_activity_bootstrap`** when flag ON + `ActivityInboxStore` (page size **40**, cursor pagination). |
| **Highest functional risks** | **Story engagement** rows carry `story_id` but web navigation uses `feedContentHref` **without story deep links** (**IMP-17A-003**, P1). **Comment** taps set `openComments=1` but **no `comment_id`** in feed deep links — parity with native comment highlight deferred to **IMP-15F** (**IMP-17A-004**). Web **200-row cap** truncates history; filters/tabs apply to **loaded slice only** (**IMP-17A-005**). |
| **Unread count** | Authoritative badge: **`fetchSocialNotificationUnreadCount`** (HEAD count on unread inbox types) + optional `session` bootstrap `notifications_unread`. Activity page header shows **grouped-card unread count**, which can **diverge** from row-level badge (**IMP-17A-006**, P1). |
| **Mark all as read** | Web and iOS both issue **bulk UPDATE** on `notifications` for **all** unread inbox types for the user — **not** limited to loaded rows (**verified** `markAllAsRead` in page + `DefaultNotificationRepository.swift`). Optimistic UI on web updates **in-memory rows only** (still capped at 200). |
| **Filters parity** | iOS: **date** (today / 7d / custom) + **type** (mentions, achievements, trade rooms, …) with **server-side** RPC filters. Web: **five client tabs** (All, Trade Rooms, Likes, Comments, Followers) on grouped cards — **no** unread-only, mentions-only, or date filters. |
| **Visual debt** | Page shell **`tt-phase1-dark`**, `text-white`, legacy glass sidebar prefs — same class as pre-V2 Feed/Profile (**MF-008** / **IMP-17A-002**). IMP-16C migrated **Settings** `#notifications` prefs to V2; Activity route **not** scoped. |
| **Recommended layout** | **Option C — Adaptive Activity workspace** (primary timeline + compact filters; retain optional desktop prefs panel where it already exists). **Not approved to implement.** |
| **Recommended package order** | **17B** presentation shell → **17C** navigation + invitation actions → **17D** badge/shell reconciliation (no new dropdown unless PO reverses IMP-01) → **17E** integrated regression. Optional: wire **`activity` bootstrap in Pass 3** only with PO + flag pack approval — **not** default for Pass 1 UI. |

### Documents re-read (accuracy spot-check)

| Document | Used for |
|----------|----------|
| [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) | Pass 1 scope, protected paths |
| [11-web-v2-design-system](./11-web-v2-design-system.md) | Semantic tokens |
| [01-application-inventory](./01-application-inventory.md) | `/notifications` route |
| [02-ios-web-parity](./02-ios-web-parity.md) | Activity bootstrap gap (**P-07**) |
| [03-rpc-inventory](./03-rpc-inventory.md) | `rpc_v1_activity_bootstrap` |
| [03-flag-readiness](./03-flag-readiness.md), `lib/backendV2/flags.ts` | `activity` OFF |
| [06-state-ownership](./06-state-ownership.md), [06-realtime-inventory](./06-realtime-inventory.md) | `notificationRealtime`, session cache |
| [07-protected-dependency-registry](./07-protected-dependency-registry.md) | BFF `app/api/notifications/**` |
| [08-master-findings-register](./08-master-findings-register.md) | MF-008, MF-010, MF-013 |
| [59-imp-13a-sidebar-navigation-audit-report](./59-imp-13a-sidebar-navigation-audit-report.md) | Bell vs sidebar |
| [63-imp-16a-settings-web-v2-preflight-report](./63-imp-16a-settings-web-v2-preflight-report.md) | Notification prefs §14 |
| [65-imp-16c-settings-web-v2-account-privacy-report](./65-imp-16c-settings-web-v2-account-privacy-report.md) | Settings notifications V2 |
| [62-imp-15a-feed-web-v2-preflight-report](./62-imp-15a-feed-web-v2-preflight-report.md) | Feed deep links, IMP-15F boundary |

**Feature flag:** `backendV2.activity` → **OFF** (web default). iOS: **ON** in production flag set per parity doc.

---

## 2. Web route and component inventory

| Path | Role | Primary files |
|------|------|---------------|
| **`/notifications`** | Full Activity inbox + desktop prefs sidebar | `app/notifications/page.tsx`, `socialDesktopTheme.css` |
| **`/settings#notifications`** | Full notification preference matrix | `NotificationPreferencesSettingsSection.tsx` (IMP-16C V2) |
| **Desktop bell** | Navigate only — badge via `useAppNavBadges` | `DesktopAppTopBar.tsx` |
| **Mobile / legacy top bar** | Bell → `/notifications` | `Navbar.tsx`, `PlatformNavbar.tsx` |
| **Mobile web** | No bottom-tab Activity root; backHref dashboard | `lib/mobileWebTabBar.ts` |
| **`/admin/activity`** | Admin ops — **out of product IMP-17 scope** | `app/admin/activity/page.tsx` |

**Supporting libraries (web):**

| Module | Responsibility |
|--------|----------------|
| `lib/notificationsDisplay.ts` | Grouping, tab filter, href matrix, time sections |
| `lib/notificationEngagementTypes.ts` | `NOTIFICATION_INBOX_TYPES` (mirrored in iOS `NotificationInboxType`) |
| `lib/socialNotificationUnreadCount.ts` | Badge HEAD count |
| `lib/notificationRealtime.ts` | Shared Supabase channel `notif-shared-${userId}` |
| `lib/notificationsSessionCache.ts` | Session paint cache for inbox page |
| `lib/useAppNavBadges.ts` | Desktop badge owner (messages + notifications) |
| `lib/notificationReadSync.ts` | Targeted mark-read from feed/rooms/messages |
| `lib/followNotifications.ts` | Dismiss / clear-all helpers |
| `app/components/mobile/activity/MobileWebActivityRow.tsx` | Mobile row chrome |
| `app/components/FollowRequestsPanel.tsx` | Private account follow requests (parallel to iOS banner) |

**Activity vs Notifications:** **One experience**, two labels (shell title vs mobile copy). **Do not** add a second route.

**No dropdown:** IMP-01 desktop shell intentionally removed sidebar Activity link; bell is full-page entry (**IMP-13A**). `PlatformNotifications.tsx` notes future extraction — **not implemented**.

---

## 3. Native Activity inventory (iOS V1.1 — verified in tree)

| Area | Location | Behavior |
|------|----------|----------|
| Screen | `ActivityHomeView.swift` | Filters bar, sections, pull-to-refresh, mark-all menu, settings deep link |
| View model | `ActivityHomeViewModel.swift` | Filtered vs unfiltered loads, mark read/unread, delete, join-request flows |
| Session store | `ActivityInboxStore.swift` | Authoritative list, unread count, pagination cursor, disk snapshot, realtime merge |
| Row UI | `ActivityRowView.swift` | Actor avatar / brand avatar, unread dot, relative time |
| Filters | `ActivityNotificationFilterBar.swift`, `ActivityNotificationFilterModels.swift` | Date + type categories; custom range sheet |
| Grouping | `ActivityNotificationGrouping.swift` | Like/comment buckets; passthrough for follow, rooms, mentions |
| Formatting | `ActivityNotificationFormatting.swift` | Copy, engagement target nouns |
| Routing | `ActivityNotificationRouting.swift`, `NotificationRouting.swift` | Row tap → Profile stack destinations; push types include `room_live` |
| Models | `NotificationModels.swift` | `ActivityNotificationKind`, inbox type list |
| Repository | `DefaultNotificationRepository.swift` | REST mark/read/delete; bootstrap when flag ON |
| Bootstrap | `ActivityBootstrapRepository.swift`, `ActivityBootstrapApplier.swift` | `rpc_v1_activity_bootstrap` + filter args |
| Client | `ActivityNotificationClient.swift` | Thin API wrapper |
| Push | `PushNotificationCenter.swift`, `PushNotificationPayloadParser.swift` | APNs; types beyond inbox (e.g. `room_live`, `like_milestone`) |
| Prefs | `SettingsNotificationsView.swift`, `NotificationPreferencesSessionStore.swift` | Nested settings routes |
| Join request UI | `TradeRoomJoinRequestDetailView.swift` | Dedicated detail surface |

**Native-only (Activity UI):** Mark as **unread** row action; overflow delete; server-backed filter pagination; app icon badge sync (`AppIconBadgeController`).

---

## 4. Notification type parity matrix

**Inbox types (stored `notifications.type` shown in Activity on both platforms when listed):**

| Type | Native inbox | Web inbox | Producer (sample) | Navigation (web) | Navigation (native) | Parity gap |
|------|--------------|-----------|-------------------|------------------|---------------------|------------|
| `like` | Yes | Yes | `likeNotify.ts`, RLS insert | `/feed?…` grouped | Feed / detail stack | Story likes: **web href ignores `story_id`** |
| `comment` | Yes | Yes | `commentNotify.ts` | `/feed?…&comments=1` | Detail + comment id | **No comment_id in web URL** |
| `follow` | Yes | Yes | `NotificationService` follow | Profile `?followers=1` | Actor profile | — |
| `follow_request` | Yes | Yes | API / service | Actor profile / panel | Profile | Web uses `FollowRequestsPanel` |
| `follow_request_accepted` | Yes | Yes | Service | Actor profile | Actor profile | — |
| `room_join` | Yes | Yes | `room-join` API | Trade room slug | Room | — |
| `trade_room_join_request` | Yes | Yes | `tradeRoomJoinRequestNotify.ts` | In-page modal + API | Detail view | Web has approve/decline |
| `trade_room_join_accepted` | Yes | Yes | Same | Room href | Room | — |
| `trade_room_join_declined` | Yes | Yes | Same | Room href | Room | — |
| `room_mention` | Yes | Yes | Room handlers | `buildTradeRoomHref` | Room message | Ordinary `room_message` **excluded** from Activity (both) |
| `affiliate_referral` | Yes | Yes | `NotificationService` | Affiliate href | Settings/affiliate | — |
| `affiliate_commission_earned` | Yes | Yes | Service | Affiliate href | Affiliate | — |
| `trading_report` | Yes | Yes | Service | Report route | Report detail | — |

**Persisted but excluded from Activity inbox (push and/or read-sync only):**

| Type | Native Activity | Web Activity | Notes |
|------|-----------------|--------------|-------|
| `message` | No (DM) | No | Messaging unread separate |
| `room_message` | No | No | Chat-only; `room_mention` in Activity |
| `room_live` | No (push route) | No | `tradeRoomBroadcastLiveNotify.ts`; pref `room_live_streams_enabled` |
| `like_milestone` | No | No | `likeMilestones.ts` — deduped push |
| `like_batch` | Push parser | No | Push grouping |
| `system` / product reminders | Parsed as system | No | iOS maps legacy strings to `.system` |

**Story engagement:** RPC/bootstrap projects `story_id` (migration `20261125140000_activity_bootstrap_story_id.sql`). Web SELECT includes `story_id`; grouping keys include story — **navigation not wired**.

---

## 5. Notification production inventory

| Origin | Mechanism | Web vs native emit |
|--------|-----------|-------------------|
| Likes | `lib/server/notifications/handlers/likeNotify.ts` → `emitActivityNotification` | Shared service role insert + iOS push |
| Comments | `commentNotify.ts` | Shared |
| Follow / requests | `NotificationService.ts`, `/api/notifications/follow` | Shared |
| Trade room join | `tradeRoomJoinRequestNotify.ts`, join APIs | Shared |
| Room live | `tradeRoomBroadcastLiveNotify.ts` | **Not inbox** |
| DM | `dmNotify.ts` | Messaging; not Activity list |
| DB triggers | Various migrations for like/comment RLS insert policies | Client insert allowed for some types per `20260609210000_notifications_secure_rls.sql` |

**Duplicate creation:** `emitActivityNotification` handles `23505` dedupe. Web grouping can collapse multiple like rows — **does not** delete DB rows.

**Audit constraint:** Producers **not modified** in IMP-17A.

---

## 6. Notification row presentation audit

| Element | Web (`GroupedNotificationCardView`) | Native (`ActivityRowView`) |
|---------|-------------------------------------|----------------------------|
| Actor avatar | `ProfileAvatarImg` / links | `FollowListAvatarView` or brand avatar |
| Message | Formatted group strings in page | `ActivityNotificationFormatting` + `ActivityRowModel` |
| Thumbnail | **No** content preview image | **No** |
| Type icon | Tab context only | Implicit in copy |
| Timestamp | `formatSocialTimestamp` | Relative in row model |
| Unread | Row styling in card view | Dot + semibold + background |
| Actions | Dismiss (delete rows), expand group | Context menu: mark unread, delete |
| Join request | Inline modal on `?joinRequest=` | Dedicated detail |

**Verbosity:** Web expandable like/comment groups show actor lists — aligned with iOS grouped copy.

---

## 7. Aggregation and filtering audit

**Aggregation (web):** `buildGroupedNotificationCards` — likes/comments by target key; room mentions grouped; follows/requests passthrough or grouped per kind.

**Aggregation (native):** `ActivityNotificationGrouping` + presentation layer; comment replies and mentions **not** merged with ordinary comments (`ActivityNotification.isReply`, `isMention`).

**Web filters:** Client-side `filterGroupedCardsByTab` on **all loaded cards** (max 200 rows pre-group).

**Native filters:** When active, `ActivityNotificationListFilter` → **RPC** `rpc_v1_activity_bootstrap` with `p_types`, date bounds, achievement filters — **full history pagination**, not just first page.

**Risk:** Web tabs imply complete category history; users with >200 rows see **partial** filtered sets (**IMP-17A-005**).

---

## 8. Notification navigation matrix (selected)

| Kind | Web destination | Native destination | Gap |
|------|-----------------|-------------------|-----|
| Trade like/comment | `buildFeedDeepLinkHref` trade | Trade detail on stack | Feed modal vs IMP-15 workspace **RTV** |
| Reel | `/feed?reel=` | Reel detail | — |
| Achievement | `/feed?achievement=` | Achievement | — |
| Profile post | `/feed?post=` | Post detail | — |
| Story like/comment | **Falls through to `/feed`** without story param | Story viewer **RTV** | **IMP-17A-003** |
| Comment highlight | `comments=1` only | `commentID` in destination | **IMP-17A-004** / IMP-15F |
| Room mention | `buildTradeRoomHref` + section/message | Room conversation | IMP-10C messaging alignment |
| Trading report | `tradingReportNotificationHref` | Report ID route | — |
| Affiliate | Parsed href from content | Affiliate dashboard | — |

**Deleted / private content:** No server-side strip in web client — navigation may 404 or gate in destination surfaces (**RTV**). `notificationReadSync` marks read on view; does not validate content.

---

## 9. Interactive notification action matrix

| Action | Web | Native | Handler |
|--------|-----|--------|---------|
| Approve join request | Yes — modal + `POST /api/trade-room-join-requests/approve` | Yes | BFF + room policy |
| Decline join request | Yes — same API | Yes | Same |
| Follow back | **No** inline on Activity row | **RTV** profile actions | Profile route |
| Accept follow request | Via `FollowRequestsPanel` | `FollowRequestsView` | `follow_requests` table |
| Dismiss notification | `dismissNotifications` delete rows | `delete(ids:)` | User-owned RLS delete |
| Clear all | Modal + `clearAllNotifications` | **RTV** native equivalent | Destructive |

**Expired join request:** Web shows status from `content` JSON `request_status`; actions hidden when not pending (**verified** in page logic).

---

## 10. Unavailable content behavior

| Scenario | Web behavior | Native behavior |
|----------|--------------|-----------------|
| Deleted trade/post | Navigate to feed/deep link; empty/error at destination | Same pattern |
| Private profile | Profile gate at destination | Same |
| Blocked user | Sender profile may still show in list until refresh | Realtime patch **RTV** |
| Resolved join request | UI shows approved/rejected | Detail view state |

Stale interactive buttons: join request guarded by `request_status === "pending"`.

---

## 11. Read-state architecture

| Event | Web | Native |
|-------|-----|--------|
| Tap row | `markIdsRead` for all IDs in group | `markRead` for grouped IDs |
| Open join request deep link | Auto mark single id | **RTV** |
| Mark all read | Bulk UPDATE inbox types | `markAllRead()` same contract |
| Open Activity page | **Does not** auto mark all | **Does not** auto mark all |
| Open dropdown | N/A — no dropdown | N/A |
| View feed/room | `notificationReadSync.markNotificationsReadForTarget` | **RTV** parity |
| Realtime UPDATE | Merges `read` flag in list | `ActivityInboxStore` patch |

**Authoritative field:** `notifications.read` (boolean).

---

## 12. Unread count ownership

| Consumer | Source |
|----------|--------|
| Desktop bell | `useAppNavBadges` → `fetchSocialNotificationUnreadCount` or `session` badges |
| Mobile Navbar | Duplicate fetch in `Navbar.tsx` (same HEAD query) |
| Activity page header | **Grouped** unread cards (`groupedCardIsUnread`) |
| iOS bell / tab | `ActivityInboxStore.unreadCount` + app icon badge |
| Session bootstrap | `notifications_unread` when `backendV2.session` ON |

**Realtime:** `subscribeNotificationChanges` → refetch badge (not incremental count).

**Do not add** a second notification store — extend `useAppNavBadges` / shared cache pattern (**06-state-ownership**).

---

## 13. Mark-all-as-read parity

| Dimension | Web | Native |
|-----------|-----|--------|
| DB scope | All unread rows matching `INBOX_TYPES` | `NotificationInboxType.all` + `read=false` |
| Loaded page scope | Optimistic: in-memory rows only | `markAllReadLocally` on store items |
| During operation | No lock; new INSERTs may stay unread | `isMarkingAllRead` + reconcile fetch |
| Badge reconcile | `tj-unread-notifications-refresh` event | `confirmMarkAllRead(unreadCount:)` |

Both platforms mark **global inbox unread**, not “visible page only” — **verified**.

---

## 14. Cross-platform reconciliation

| Scenario | Mechanism |
|----------|-----------|
| Read on web → iOS | Postgres `read` column; iOS realtime/store refresh |
| Read on iOS → web | Supabase realtime on `notifications` |
| Mark all on one device | Bulk update visible on other after RT/refetch |
| Preference change | `notification_preferences` row — separate from inbox |

**Not verified in runtime:** Multi-tab web, simultaneous mark-all race (**RTV**).

---

## 15. Realtime inventory

| Owner | Channel | Table | Lifecycle |
|-------|---------|-------|-----------|
| `lib/notificationRealtime.ts` | `notif-shared-${userId}` | `notifications` | Ref-count; teardown when listeners = 0 |
| Activity page | Subscribes as listener | Same | INSERT/UPDATE/DELETE patch list |
| `useAppNavBadges` | Subscribes as listener | Same | Refetch count on any event |
| `Navbar` | Subscribes as listener | Same | Refetch count |

**Duplicate subscriptions:** Same channel, multiple listeners — **by design** (06-realtime **RT-001**). **Not** duplicate channels.

**iOS:** `ActivityInboxStore` uses `RealtimeHub` route consumer — separate implementation, same table.

---

## 16. Backend V2 and RPC readiness

| Item | Web | Native |
|------|-----|--------|
| RPC | `rpc_v1_activity_bootstrap` in `database.types.ts` | `ActivityBootstrapRepository` |
| Flag | `backendV2.activity` **OFF** | **ON** (per parity) |
| Decoder | `decodeActivityBootstrapV1` in contract tests | Swift `ActivityBootstrapV1` |
| Repository file | **Missing** under `lib/backendV2/` | Present |
| Fallback | Direct Supabase queries | REST + RPC |

**Pagination contract:** RPC accepts `p_limit`, `p_cursor`, filter args (`20261116180000_activity_bootstrap_list_filters.sql`).

**Readiness gap:** Web modernization Pass 1 can ship UI on legacy path; **flag cutover is Pass 3 / separate PO decision** — do not enable in IMP-17B without approval.

---

## 17. Pagination and refresh

| Aspect | Web | Native |
|--------|-----|--------|
| Initial load | `.limit(200)` DESC | Bootstrap limit **40** |
| Load more | **None** | `loadMore` + cursor |
| Pull refresh | `NativeIosPullToRefresh` + refetch | `.refreshable` |
| Realtime cap | INSERT slices list to 200 | Store merge + disk cap |
| Ordering | `created_at` DESC | Same |

**Unbounded query risk:** Web single 200-row query — bounded but **not cursor-paginated**.

---

## 18. Notification preferences (IMP-16C coordination)

| Surface | Location | Enforcement |
|---------|----------|-------------|
| In-app Activity rows | Always fetched if row exists | Preferences gate **creation/push** server-side — **not** client inbox filter |
| Settings matrix | `/settings#notifications` | IMP-16C V2 presentation |
| Activity sidebar panel | Desktop lg column on `/notifications` | `NotificationPreferencesSettingsSection` `layout="sidebar"` |
| iOS | Nested settings screens | Same columns via `notification_preferences` |

**Labels:** Web groups differ slightly from iOS menu hierarchy — documented IMP-16A §14.

**Do not** assume disabling push toggles removes in-app Activity history.

---

## 19. Push compatibility

- **iOS:** Full APNs pipeline; inbox types + extended push-only types (`room_live`, milestones).
- **Web:** **No** browser push for Activity verified in tree; badge is in-app only.
- **Shared contract:** `emitActivityNotification` + `deliverIosPushNotification`.

**No changes** to APNs, token registration, or native handlers in IMP-17 scope.

---

## 20. Security and privacy findings

| Check | Result |
|-------|--------|
| Select own notifications | RLS `notifications_select_own` (**migration verified**) |
| Update own read state | Client update with `user_id` eq |
| Join request actions | BFF with session user — **Class B** |
| Service role emit | Server-only insert |
| Guest showcase | `guest_readonly_no_notifications_select` lock |

**P0 defects confirmed in static review:** **None.**

**P2 accepted:** Client-side gating only for admin routes elsewhere (**MF-021**); inbox itself relies on RLS.

---

## 21. Performance audit (source-level)

| Issue | Evidence | Severity |
|-------|----------|----------|
| Dual badge fetch paths | `Navbar` + `useAppNavBadges` on mobile only — desktop single path | P3 |
| HEAD count on every RT event | `fetchSocialNotificationUnreadCount` | P2 |
| Per-page sender hydration | `profiles` IN query per fetch + per INSERT | P2 |
| 200-row SELECT + client grouping | Main thread grouping in `useMemo` | P2 **RTV** |
| No activity bootstrap batching | iOS RPC hydrates actors in bootstrap — web N+1 profiles | P2 |
| Full refetch on `tj-unread-notifications-refresh` | Activity page listener | P2 |

**No HAR captured** — **MF-022** still applies.

---

## 22. Appearance audit (source-level — not RTV screenshot)

| Issue | Location |
|-------|----------|
| `tt-phase1-dark`, `text-white` shell | `app/notifications/page.tsx` |
| Glass prefs skeleton `border-white/10 bg-white/5` | Same |
| Blue/gray header accents | Desktop header block |
| Unread contrast | Card-level — **RTV** Light/OG |
| Settings sidebar prefs | IMP-16C semantic tokens inside panel — **partial** contrast with legacy shell |

Target: scoped `[data-tt-activity-v2]` per playbook — **do not** change global tokens in IMP-17B.

---

## 23. Responsive audit (source-level layout)

| Viewport | Observation |
|----------|-------------|
| Desktop 1440+ | Two-column lg: main + 280–340px prefs |
| 1024–1280 | Grid collapses; prefs below main |
| Mobile 390 | `MobileWebActivityRow`, `MOBILE_WEB_SOCIAL_PAGE_SHELL` |
| Sidebar expanded/collapsed | Content width follows shell — **RTV** |

**Browser verification not performed** for listed breakpoints.

---

## 24. Three layout options

### Option A — Centered Activity timeline

```
Desktop wireframe (ASCII):
┌─────────────────────────────────────────┐
│ [≡] Activity          [🔔] [Account]    │
├─────────────────────────────────────────┤
│        ┌──────────────────────┐         │
│        │ Filters (tabs)       │         │
│        │ Today / Yesterday    │         │
│        │ ┌──────────────────┐  │         │
│        │ │ notification row │  │         │
│        │ └──────────────────┘  │         │
│        └──────────────────────┘         │
└─────────────────────────────────────────┘
Mobile: single column, full width rows.
```

| | |
|--|--|
| Benefits | Clear focus; matches Feed V2 max-width pattern |
| Drawbacks | Removes existing prefs sidebar unless linked out |
| Native parity | Medium — iOS has no prefs on Activity screen |
| Complexity | M |
| Performance | Neutral |
| Protected deps | None |

### Option B — Categorized notification workspace

Internal nav rail (Likes / Comments / …) + list.

| | |
|--|--|
| Benefits | Strong desktop category affordance |
| Drawbacks | Duplicates tab bar; may imply false completeness on 200-row cap |
| Native parity | Low — iOS uses compact filter menus not rail |
| Complexity | L |
| Performance | Extra rerenders on category switch |
| Protected deps | None |

### Option C — Adaptive Activity workspace (recommended)

Bounded primary timeline + **compact top filters** (existing tabs) + **optional** desktop prefs column (preserve IMP-16C sidebar panel).

| | |
|--|--|
| Benefits | Minimal route change; uses width; keeps prefs discoverability |
| Drawbacks | Two-column ultrawide may feel sparse |
| Native parity | High on mobile; desktop prefs column is web advantage |
| Complexity | M |
| Performance | Neutral |
| Protected deps | None |

---

## 25. Recommended layout

**Option C** — Align mobile to native single-column Activity; desktop bounded list (`max-w` ~720–800) with semantic V2 shell; retain notification prefs sidebar on `lg+` linking to full Settings.

---

## 26. Proposed notification row wireframes (conceptual)

**Standard social (read):**
```
[avatar]  @user liked your trade          2h
```

**Unread:**
```
[avatar]  @user commented on your post    5m  ●
          (semibold + subtle row bg)
```

**Grouped likes:**
```
[avatar]  @a, @b and 3 others liked …     1d
          [v] expand actor list
```

**Join request (interactive):**
```
[avatar]  @user requested to join Room X    now
          [Approve] [Decline]
```

**Brand / system:**
```
[TT logo] Your weekly trading report       3d
```

**Unavailable (destination dead):**
```
[avatar]  @user liked your trade (deleted)  ●  → safe empty at target
```

---

## 27. Classified findings

| ID | Severity | Title | Evidence | Proposed resolution | PO approval |
|----|----------|-------|----------|---------------------|-------------|
| **IMP-17A-001** | P1 | `activity` bootstrap unwired on web | `03-rpc-inventory`, no web repository | Pass 3 flag pack OR incremental repo in 17D **only with approval** | Yes for flag |
| **IMP-17A-002** | P1 | Legacy Activity shell (`tt-phase1-dark`) | `page.tsx` shell classes | IMP-17B scoped V2 canvas | No |
| **IMP-17A-003** | P1 | Story notification navigation missing | `story_id` in SELECT; `feedContentHref` no story | Add story deep link contract **with IMP-15 stories** | Yes |
| **IMP-17A-004** | P1 | Comment deep link lacks `comment_id` | `buildFeedDeepLinkHref` | Coordinate **IMP-15F** — no competing ownership | Yes |
| **IMP-17A-005** | P1 | 200-row cap + client-only filters | `.limit(200)` | Pagination UI + honest filter scope copy; bootstrap later | Partial |
| **IMP-17A-006** | P1 | Grouped vs row unread mismatch on page | `unreadCount` useMemo vs badge | Header uses `fetchSocialNotificationUnreadCount` | No |
| **IMP-17A-007** | P2 | No desktop notification dropdown | IMP-01 bell navigates only | 17D: document as intentional unless PO reverses | Yes |
| **IMP-17A-008** | P2 | Missing iOS date/type filters | Filter models vs web tabs | Pass 2 filter RPC or honest “loaded only” labels | Yes |
| **IMP-17A-009** | P2 | No mark-as-unread on web | iOS context menu | Defer or Pass 2 | Yes |
| **IMP-17A-010** | P2 | Duplicate mobile badge logic | Navbar + hooks | Consolidate to `useAppNavBadges` in Navbar | No |
| **IMP-17A-011** | P3 | RT triggers full inbox refetch | event listeners | Incremental merge only | No |
| **IMP-17A-012** | P3 | `MF-013` activity bootstrap parity | Master register | Close via IMP-17E + flag RTV | Yes |

---

## 28. Proposed IMP-17B through IMP-17E packages

### IMP-17B — Activity workspace and notification presentation

- Option C layout and `[data-tt-activity-v2]` semantic shell
- Notification rows (desktop + `MobileWebActivityRow` alignment)
- Existing five tabs + date grouping (`groupCardsByTimeSection`)
- Loading / empty / error states
- Light / dark / OG scoped styles
- **No** RPC migration

### IMP-17C — Notification navigation and interactive actions

- Navigation matrix implementation (story pending PO)
- Join request flows polish
- Unavailable content messaging at destinations
- **Coordinate IMP-15F** for comment highlight — no duplicate comment stores

### IMP-17D — Shell entry and unread reconciliation

- Topbar bell + mobile entry consistency
- Unify badge fetching (`useAppNavBadges` single path)
- Mark read / mark all / realtime reconcile with badge
- **Optional PO scope:** preview dropdown — **not** default (contradicts IMP-01 unless approved)
- Investigate shared session cache with inbox page — **no new global store**

### IMP-17E — Integrated regression

- Full type matrix RTV
- Cross-device read-state
- Privacy / responsive / appearance modes
- Performance HAR (MF-022)
- iOS parity sign-off

**Sequence revision:** Keep **17B before 17C** (rows before href fixes). **17D** can parallel **17B** for badge-only if files do not conflict (`useAppNavBadges`, `Navbar`). Defer **activity flag** to end of **17E** or Pass 3.

---

## 29. Product owner decisions

1. **Layout:** Option A / B / **C (recommended)**.  
2. **Desktop bell:** Keep navigate-only vs add dropdown preview panel.  
3. **Story notifications:** In-scope for IMP-17C or wait for stories IMP package.  
4. **Comment highlight:** Confirm IMP-15F owns `comment_id` deep links.  
5. **Filter parity:** Ship web tabs only Pass 1 vs add iOS-style date/type filters (RPC).  
6. **200-row cap:** Pagination in Pass 1 vs honest “recent activity” copy.  
7. **Mark as unread:** Ship on web or native-only.  
8. **`backendV2.activity`:** Pass 1 UI on legacy path vs bundled flag enablement.  
9. **Notification prefs on Activity:** Keep sidebar panel vs Settings-only.  
10. **Unread header semantics:** Row count vs grouped count vs badge.

---

## 30. Verification gaps (RTV)

- Light / dark / OG screenshots all breakpoints  
- Story like → story viewer  
- Comment tap → highlighted comment (IMP-15F dependency)  
- Mark all read during concurrent INSERT  
- Cross-device read sync  
- Private/deleted content navigation  
- Performance: initial load query count, RT storm  
- Guest / demo notification paths  

---

## 31. Protected dependency confirmation

**Not modified in IMP-17A:**

- `native-ios/**`, `supabase/migrations/**`, RLS, RPC definitions  
- `app/api/notifications/**`, `lib/server/notifications/**`, push pipeline  
- `lib/notificationRealtime.ts` contracts (extend only with approval)  
- `lib/backendV2/flags.ts` — **activity remains OFF**  
- Feed ranking, profile architecture, messages, trade rooms core  
- IMP-14 / IMP-15 / IMP-16 in-flight files (read-only inspection only)  
- Global appearance palettes  

**Class B awareness:** Join request APIs, notification emit paths — changes require separate approval.

---

**Stop here for product owner review** before IMP-17B or any Activity Web V2 implementation.

*End of IMP-17A*