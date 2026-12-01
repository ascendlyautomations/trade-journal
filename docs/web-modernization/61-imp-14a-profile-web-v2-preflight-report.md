# IMP-14A — Profile Web V2 Comprehensive Preflight Audit

**Status:** Investigation complete — **awaiting product owner approval before implementation**  
**Date:** 2025-12-01  
**Scope:** Read-only static source analysis + cross-reference of modernization audits (re-verified against current tree). **No authenticated/runtime verification** unless labeled **RTV**.  
**Authority:** Shipping native iOS V1.1 under `native-ios/TradeTraxs/TradeTraxs/Features/Profile/` is the reference for functionality, permissions, and information hierarchy.

**Preserved constraint:** Do not implement changes, enable feature flags, or modify RPCs/RLS during this audit. Documentation-only deliverable.

---

## Executive summary (for PO)

| Topic | Finding |
|-------|---------|
| **Largest functional gaps** | Web profile **trades tab** uses paginated **`trades_public_read` REST** instead of iOS **`rpc_v1_profile_tab_trades_v2`** / TradeSummary V2 cards (**MF-012**, **P1**). **`backendV2.profile` default OFF** — bootstrap RPC exists but production path is mostly REST + direct `profiles` SELECT (**P1** architecture readiness). **Pinned content strip** + pin/unpin/reorder RPCs used on iOS — **no web consumer** (**P2** parity). |
| **Largest visual gaps (Light desktop)** | Profile root uses class **`tt-phase1-dark`** with pervasive **`text-white` / `text-gray-*` / `bg-white/5`** utilities. **`socialDesktopTheme.css`** remaps those utilities **only under `html[data-tt-appearance="dark"]`** — **no light-mode semantic remap** for Profile (**CONFIRMED** contrast failure root cause; extends **MF-008**). Selected tab uses **`text-white`** on likely light canvas (**P1** appearance). |
| **Statistics risk** | Header overview metrics mix **bootstrap `public_stats`**, **client aggregation** over `fetchSummaryTrades` (all public rows, unbounded `.range` loop), and **analytics rows** from **`fetchAllTradesForAnalytics`** (1000-row pages until exhaustion). **`rpc_v1_profile_statistics_bootstrap` fires on profile load** when `canViewTrades` — **not gated on Stats tab** (**P2** performance; **P1** numeric parity vs iOS Analytics V2 path **RTV**). Streak label uses **`computeTradeOutcomeStreaks`** — same family as **MF-029** Dashboard/`/streaks` divergence. |
| **Monolith concentration** | **`app/profile/[id]/page.tsx` — 4,997 lines** — header, all tabs, modals, engagement, stories, deep links, mutations (**MF-023**). Owner and visitor share **one** component with branch flags — no separate route trees. |
| **Reuse opportunities** | **Dashboard V2** chart primitives (`ProfileEquityLineChart`), **Calendar V2** patterns (`ProfileCalendarTab`), **Achievements IMP-12C** gallery/cards, **Trades** `TradeSocialLayer` / `ContentMediaPreview`, **Explore** follower sets — mostly already wired but need V2 appearance pass. |
| **Recommended layout direction** | **Option C — Balanced TradeTraxs profile** (compact header + bounded statistics band + tab-specific layouts + `max-w` content canvas ~1200–1280px on desktop). |
| **Recommended package order** | **14B** shell/header/stats/tabs appearance → **14C** trades/clips/posts content → **14D** stats tab + calendar → **14E** achievements + social (followers/stories entry) → **14F** editing/privacy → **14G** regression. **14B** blocks all others; **14C** ∥ **14D** partial after 14B. Flag cutover (`profile`, `profileTabTradesV2`) = **separate Pass 3** after UI Pass 1. |
| **Protected dependencies** | `rpc_v1_profile_*`, `trades_public_read`, `profileBootstrapRepository.ts`, `publicAccountPrivacy.ts`, `UserProfileProvider` profile RT, engagement contracts. |
| **PO decisions** | Layout option A/B/C; desktop **max-width** strategy; remove vs retain **Profile Create** on desktop; when to enable **`backendV2.profile`** / **`profileTabTradesV2`**; pinned content parity scope; Profile Insights (`profileInsights` flag) in header for TraxPro. |

---

## Preparation — documents re-read & reverified

| Document | Used for | Still accurate? |
|----------|----------|-----------------|
| [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) | Pass 1 scope, appearance rules | Yes |
| [11-web-v2-design-system](./11-web-v2-design-system.md) | Semantic tokens, light/dark/OG | Yes — Profile not yet migrated |
| [01-application-inventory](./01-application-inventory.md) | Route map | Yes (`/profile`, `/profile/[id]`, `/profile/insights`) |
| [02-ios-web-parity](./02-ios-web-parity.md) | Profile trades V2, analytics V2 | Yes — **P0/P1** rows still open |
| [03-data-architecture](./03-data-architecture.md), [03-rpc-inventory](./03-rpc-inventory.md), [03-flag-readiness](./03-flag-readiness.md) | RPC + flags | Yes — `profile` OFF |
| [06-state-ownership](./06-state-ownership.md), [06-mutation-impact-matrix](./06-mutation-impact-matrix.md), [06-realtime-inventory](./06-realtime-inventory.md) | Stores, SM-020–027 | Yes |
| [07-protected-dependency-registry](./07-protected-dependency-registry.md), [07-ios-regression-checklist](./07-ios-regression-checklist.md) | Blockers | Yes |
| [08-master-findings-register](./08-master-findings-register.md) | MF-008, MF-012, MF-023, MF-029 | Yes |
| [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md) | Prior themes | Cross-check only |
| [09-implementation-progress](./09-implementation-progress.md) | Completed IMPs | Yes |
| IMP-01 (shell), IMP-02 (dashboard), IMP-03A–E (trades/calendar), IMP-06A (messages), IMP-08A/B, IMP-09A (create), IMP-10A–H, IMP-11A (vault), IMP-12A–E, IMP-13A (sidebar) | Reuse patterns | Referenced |

**Feature flags (verified `lib/backendV2/flags.ts`):** `backendV2.profile` **OFF**, `backendV2.profileInsights` **OFF**. iOS ships profile bootstrap ON in production paths.

---

## 1. Complete route inventory

| Route | Entry points | Auth | Ownership | Primary UI | Data sources | Flags | Native equivalent | Navigation / back |
|-------|--------------|------|-----------|------------|--------------|-------|-------------------|-------------------|
| `/profile` | Mobile tab, sidebar “Profile”, bookmarks | Redirect to login if no session | Owner only (redirect) | `SkeletonProfilePage` → replace | `UserProfileProvider` + `signedInProfileHref` | — | Profile tab root | → `/profile/{username\|uuid}` |
| `/profile/[id]` | Sidebar, feed/explore/leaderboard links, `profilePath()`, DMs, SEO | Optional (public metadata) | Owner vs visitor in-page | **`page.tsx` monolith** + `PlatformProfileHeader` / `MobileWebProfileHeader` | REST `profiles`, optional `rpc_v1_profile_bootstrap`, tab REST/RPC mix | `profile` OFF | `ProfileView` + `ProfileScreenViewModel` | UUID → username canonicalize; browser back = history |
| `/profile/insights` | Header link when `profileInsights` ON | **Authenticated owner** | Owner | `ProfileInsightsPageClient` | `rpc_v1_profile_insights_bootstrap` | `profileInsights` OFF | Toolbar insights + `ProfileInsightsView` | Back to profile |
| `/settings#profile` | Edit Profile header action | Auth | Owner | Settings hash tab | `settingsProfileCache`, direct `profiles` UPDATE | `settings` OFF | Settings profile section | Settings shell |
| **Query deep links** on `/profile/[id]` | Share URLs | Varies | — | Tab switch + modals | Per tab | — | iOS deep links | Cleared via `clearProfileQueryParams` |
| `?tab=stats\|calendar\|…` | — | — | — | `ProfileTabs` | — | — | Section picker | Restores from `profileSessionCache` |
| `?trade=` | Trade share | Viewer must `canViewTrades` | — | Trade detail modal | `tradeListRelationForProfileViewer` | — | Trade detail push | — |
| `?post=` | Wall post | — | — | `FeedProfilePostDetailModal` | `profile_posts` | — | Post detail | — |
| `?reel=` | Clip | — | — | `ReelViewer` | `reels` | — | Reel detail | — |
| `?achievement=` | Achievement post | — | — | Achievement modal | `achievement_posts` | — | Achievement detail | — |
| `?followers=1` / `?following=1` | — | — | — | `FollowListModal` | `followers` table | — | Follow lists | Modal dismiss |
| `/trade/[id]` | From profile trade cards | Optional | — | Trade detail page | trade detail loaders | `tradeDetail` OFF | `HomeRoute.tradeDetail` | Standard |
| `/reel/[id]`, `/story/[id]` | External | Varies | — | Global viewers | — | — | Story/reel routes | — |
| `/demo/profile` | Demo shell | Guest | Demo user | Demo profile segment | `lib/demo/demoProfile` | — | Partial | — |

**Shared implementation:** Owner and visitor use **identical** `app/profile/[id]/page.tsx` with `isOwnProfile` / `canViewTrades` / `PlatformProfileHeader` branches. **No** separate owner repository — session cache + bootstrap cache keyed by `profileBootstrapViewerKey(viewerId)`.

**Duplication risks:** Desktop `ProfileHeader` vs mobile `MobileWebProfileHeader` (parallel props). Global **Create** menu (`IMP-09A`) vs **`ProfileCreateMenu`** (story/post/reel/quick trade duplicate labels).

---

## 2. Native / web functionality parity matrix (confirmed rows)

| Feature | Native (confirmed) | Web | Parity |
|---------|-------------------|-----|--------|
| Unified owner/visitor UI | `ProfileView` | `page.tsx` | Equivalent structure |
| Profile bootstrap RPC | `ProfileBootstrapRepository` | `loadProfileBootstrapWithResilience` when flag ON | **Partial** — flag OFF default |
| Trades tab V2 cards | `rpc_v1_profile_tab_trades_v2`, copy grouping | `trades_public_read` SELECT pages | **Missing** |
| Stats tab analytics V2 | Flags + `profileAnalyticsBootstrapV2` | `rpc_v1_profile_statistics_bootstrap` + client trades | **Partial** |
| Pinned content strip | `pinnedContent`, pin RPCs | `is_pinned` sort only on trades/posts | **Missing** strip UX |
| Trades filter/sort (iOS) | `ProfileTradesFilter`, sort | Outcome filter + grid/list toggle | **Partial** |
| Insights | `ProfileInsightsView` | `/profile/insights` gated | **Partial** (flag OFF) |
| Block/report visitor | `ProfileHeaderViewModel` | `ProfileVisitorModerationMenu` | **RTV** depth |
| Private profile | RLS + bootstrap gates | `canViewPrivateProfileContent` | **Verified** client mirror |
| Stories from avatar | `ViewerActiveStoryStore` | `useActiveStories` + `StoryViewer` | **RTV** collection scope |
| Trade Room on profile | Room row in header | `ProfileTradeRoomSection` | **Substantial** |
| Account cards dropdown | `rpc_v1_profile_account_insights` | Not in profile header (elsewhere) | **Partial** |
| Profile realtime trades/posts | `profileTradesRealtimeTask` | Mostly **none** (reel likes only) | **Gap** |
| Avatar upload / crop | Settings + onboarding | `/settings#profile` | **Partial** **RTV** |

**Highest-priority missing native capability on web:** **TradeSummary V2 profile trades transport** (card fields, copy-traded grouping, linked clip indicators at list layer).

---

## 3. Current visual baseline & root causes

**PO screenshot symptoms — source causes:**

| Symptom | Root cause (verified) | Scope |
|---------|----------------------|-------|
| White/faint text on light background | `ProfileHeader.tsx` L172–180 `text-white`/`text-gray-400`; page wrapper L4277 `text-gray-100`; `ProfileOverviewStats` / `ProfileTabs` hardcoded light-on-dark palette. **`socialDesktopTheme.css` has zero `data-tt-appearance="light"` rules** for `.tt-phase1-dark`. | Page + shared profile components |
| Poor bio/follower readability | Same + `metaLoading` skeleton paths | Header |
| Excessive header whitespace | `ProfileHeader` `p-6`, centered flex, `PlatformProfileHeader` stacks stats below on desktop separately | Header layout |
| Statistics stretched full width | `ProfileOverviewStats` `xl:grid-cols-7` inside `max-w-[1600px]` canvas L4287 | Statistics row |
| Unreadable selected tab | `ProfileTabs` active: `text-white` + `border-blue-400` without light foreground token | Tabs |
| Faint engagement / badges | `ProfileTradeCard` account badges `text-yellow-300` on `bg-yellow-500/20`; engagement `TradeSocialEngagementBar` legacy glass | Shared trade card |
| Oversized empty trade media | `profileDesktopDensity.css` L32–38 forces **`aspect-ratio: 1`** on `.tt-profile-trade-media`; placeholder L383 still uses full square cell | Desktop grid + `ProfileTradeCard` |
| Inefficient desktop grid | `tt-profile-browse-grid` 3–4 columns at 1200–1440px but cards are feed-style tall shells | `profileDesktopDensity.css` |
| Create duplication | `ProfileCreateMenu` mirrors global Create (`IMP-09A`) | Owner header |

**Fix scoping:** Appearance Pass 1 can scope **Profile-local token classes** (`data-tt-profile-v2`) without changing global feed cards **only if** profile cards fork wrappers; shared `ProfileTradeCard` changes affect Vault/feed-adjacent surfaces — **separate approval** per playbook.

---

## 4. Profile header audit

**Fields shown (web):** Avatar + story ring, name, username, bio (implicit in header data), trading style/model, trader type, primary market, experience (`started_trading`), followers/following counts, verification/**TraxPro** (via profile row — **RTV** badge wiring), overview stats (mobile header subset), Trade Room section, story plus badge (owner).

**Owner actions:** Edit → `/settings#profile`, Insights link (flag), Create menu (story/post/reel/quick trade), room create/view, story upload input, overflow (platform adapters).

**Visitor actions:** Follow / requested / follows-you, Message (`ensureDmConversation`), Share (**RTV**), View Trade Room (if `show_on_profile`), moderation menu (block/report).

**Primary vs secondary (recommended desktop):** **Primary:** Follow/Message or Edit; **Secondary:** Share, Trade Room, Create (collapse to overflow on desktop if global Create retained).

**Profile Create button:** `ProfileCreateMenu.tsx` — **duplicates** global Create entries; provides **same routes/modals** with profile-local modal hosts in `page.tsx`. **Required for mobile** tab UX; **can hide on desktop ≥1200px** if global Create is visible in shell (**PO decision**).

**Compact desktop header (recommendation):** Horizontal band: avatar (lg) + identity column + action cluster right; stats as **second row** `max-w-5xl` centered band, not full 1600px.

---

## 5. Statistics & metric definitions

| Metric | Web source | Calculation | Scope | Visibility | Native parity |
|--------|------------|-------------|-------|------------|---------------|
| Trades (header) | `useProfileStatistics` | Count analytics trades excl. backtest OR bootstrap `total_trades` when locked/private header | Public trades; modes via chips on stats tab | Hidden → `—`; private locked → bootstrap public_stats only | iOS header metrics from bootstrap store **RTV** |
| Win % | Client | `computeProfileOverviewWinRate` on analytics set | Same | Same | **RTV** |
| Net P&L | Client sum `pnl` | Excl. backtest | `canViewTrades` | Hidden when !visible | **RTV** |
| Profit factor | Client or bootstrap | Wins/losses gross | Same | `showSummary` when locked header | Bootstrap field when present |
| Avg R:R | `averageRrFromTrades` | Realized RR on trades | Same | — | Contract: realized not target **RTV** |
| Streak | `computeTradeOutcomeStreaks` / equity | W/L streak label | Public trades chronology | Colored W/L | **MF-029** vs `/streaks` winning streak |
| Payouts | `payout_total` bootstrap OR `fetchProfilePayoutTotal` OR achievement sums | Account payout entries aggregate — **not** trade P&L | Public | Always shown in header row | iOS uses bootstrap **RTV** |
| Stats tab modes | `rpc_v1_profile_statistics_bootstrap` | Server `modes` object | Per analytics mode | Tab gated UI | iOS migrating to analytics V2 |
| Calendar tab | `fetchAllTradesForAnalytics` when `activeTab === "calendar"` | Client calendar aggregation | Public trades | `analyticsRequested` | Calendar V2 RPC not used |

**Privacy:** `canViewTrades` from bootstrap/RLS (`lib/profileVisibility.ts`). Overview client recompute uses **`is_public === true`** filter for analytics rows. **Suspected risk (RTV):** stats RPC invoked before tab visit — verify server enforces viewer gates on all mode payloads.

**Owner vs visitor:** Owner may use dashboard cache for summary trades (`resolveOwnSummaryTradesFromCache`). Visitor always REST public reads.

---

## 6. Profile tabs architecture

| Tab | Owner | Visitor (can view) | Visitor (locked private) | Native | Web lazy load |
|-----|-------|--------------------|---------------------------|--------|---------------|
| Trades | Yes | Yes | `ProfilePrivateTabMessage` | Yes | On tab + URL default |
| Clips (reels) | Yes | Yes | Blocked | Yes | `reelsRequested` |
| Posts | Yes | Yes | Blocked | Yes | `postsRequested` |
| Stats | Yes | Yes | Blocked | Yes | Stats RPC **eager** ⚠ |
| Calendar | Yes | Yes | Blocked | Yes | `analyticsRequested` = calendar tab |
| Achievements | Yes | Yes | Partial | Yes | `achievementsRequested` |

**Scroll preservation:** `profileSessionCache.ts` stores `scrollY`, `activeTab`, trades arrays — restored on remount.

**Cache competition:** `profileBootstrapCache`, `profileSessionCache`, `appDataCache` (owner trades), `tradeSocialCache` engagement.

**Recommendation:** Desktop tabs underline row inside content `max-w`; mobile retain icon picker.

---

## 7–12. Tab audits (summary)

### Trades
- **Data:** `fetchTradesForProfile` → `trades_public_read`, `is_public=true`, page size desktop/mobile constants.
- **Cards:** `ProfileTradeCard` (list) / `ProfileTradeGridTile` (grid); shares `TradeSocialLayer`, `TradeDetailMediaWithClipOverlay`.
- **Linked clips:** `fetchReelsByTradeIds` when trades tab active.
- **Copy traded:** `CopyTradedBadge` / `isCopyTradedMode` — iOS groups copies in V2 journal.
- **Owner actions:** pin trade (direct `trades` update), edit via modals, delete sync events.
- **Empty screenshot:** square media slot — see §3.
- **Recommendation:** bounded grid; compact list row when no media; wire V2 RPC before card field parity.

### Clips
- **Data:** `fetchUserProfileReels`, engagement maps, realtime `profile-reel-likes-{id}`.
- **Playback:** `ReelViewer` modal; no multi-autoplay confirmed.
- **Privacy:** tied to `canViewTrades` / public reels **RTV**.

### Posts
- **Data:** `profileWallPosts` lib — distinct from feed `posts` table for trade shares.
- **Classification:** Wall posts vs feed posts — same Vault lesson: use `contentType` refs (`profile_posts`).

### Stats
- **Charts:** `ProfileEquityLineChart`, session breakdown from client-filtered trades + RPC modes.
- **Reuse:** Dashboard chart sizing patterns (IMP-02J).

### Calendar
- **`ProfileCalendarTab`** client P&L by day from analytics trade set — not Calendar V2 RPC.
- **Public calendar:** must not expose private trade detail — **RTV** with locked viewer.

### Achievements
- **`ProfileAchievementsTab`** + `fetchVisibleProfileAchievements`; compare IMP-12C media resolution.
- **Payout achievements:** sync with payout entries **RTV**.

---

## 13. Stories

- Owner: compose modal + file input; `getActiveStoriesForUser`.
- Viewer: open from avatar ring; `preferredStoryEntryIndex`.
- **Gap (native):** story viewer should scope to **profile author's deque** — verify web `handleOpenProfileStory` limits collection (**RTV**).
- Replies → DM contracts from feed story viewer (**RTV**).

---

## 14. Followers / following

- Counts: bootstrap or `applyProfileMetadata` REST counts.
- UI: `FollowListModal` from header taps.
- Actions: `loadFollowUiSnapshot` / `handleProfileFollowingChange` — optimistic with invalidation `invalidateFollowListCache`.
- **Cross-surface:** Explore following set independent — may lag profile header (**ST-018** class).

---

## 15. Profile editing

- **Route:** `/settings#profile` only (no inline profile route editor).
- **Fields:** Avatar, name, username, bio, trading metadata — settings forms (**RTV** full inventory).
- **Distinction:** Account/billing remains Settings other tabs.

---

## 16. Owner / visitor / public permission matrix

| Capability | Owner | Auth follower | Auth non-follower (public) | Auth (private, not following) | Blocked | Unauthenticated |
|------------|-------|---------------|----------------------------|------------------------------|---------|-----------------|
| Header identity | Yes | Yes | Yes | Yes (limited) | **RTV** | Yes |
| Overview stats full | Yes | If `canViewTrades` | If public | Public header only | — | Public header only |
| Tabs content | Yes | If `canViewTrades` | If public | Locked message | **RTV** | Public rules |
| Follow | — | Yes | Yes | Yes (request if private) | No | Login gate |
| Message | — | If allowed | If allowed | **RTV** | No | Login |
| Edit | Yes | No | No | No | No | No |
| Vault save on cards | Yes | If authenticated | If authenticated | — | — | Guest/demo rules |

**Server authority:** `trades_public_read`, bootstrap RPC viewer object, RLS on `profile_posts`/`reels`.

---

## 17. Data architecture & RPC inventory

| RPC / path | Web consumer | iOS | Flag | Status |
|------------|--------------|-----|------|--------|
| `rpc_v1_profile_bootstrap` | `profileBootstrapRepository.ts`, `page.tsx` when ON | Yes | `profile` OFF | Available |
| `rpc_v1_profile_tab_trades_v2` | **None** | Yes | — | **Gap** |
| `rpc_v1_profile_statistics_bootstrap` | `page.tsx` L1410 | Yes | Ungated RPC | Active |
| `rpc_v1_profile_analytics_bootstrap_v2` | None | Partial | — | Not wired |
| `rpc_v1_profile_tab_posts/reels/achievements` | Not wired (REST) | Yes | — | Gap |
| `rpc_v1_profile_pin_content` / unpin / reorder | **None** | Yes | — | Gap |
| `rpc_v1_profile_insights_bootstrap` | `profileInsights/` | Yes | `profileInsights` OFF | Partial |
| `rpc_v1_profile_account_insights` | Partial elsewhere | Yes | — | Partial |
| Direct `profiles` SELECT | Always fallback | — | — | Active |
| Direct `trades_public_read` | Trades, analytics, summary | — | — | Active |

**Protected:** All `rpc_v1_profile_*` signatures in `lib/backendV2/versioning.ts` — **do not alter** in IMP-14 without registry approval.

---

## 18. State ownership & mutation impact

| State | Owner | Notes |
|-------|-------|-------|
| Profile identity row | `page.tsx` local state + `profileSessionCache` | Stale on rapid switch if abort races — abort controller present |
| Bootstrap envelope | `profileBootstrapCache` | Invalidated on follow (SM-023) |
| Trades lists | Page state + session patch | Trade delete/visibility events patched |
| Engagement maps | Local maps + `tradeSocialCache` | SM-020 |
| Stories | `useActiveStories` | SM-025 cross-device |
| Follow UI | `followActions` snapshots | Header counts |

**Mutations (profile page inline):** edit profile (settings), follow, pin trade/post, like/comment, delete post/reel, story upload, room navigation — see mutation matrix SM-020–027.

---

## 19. Realtime & performance

| Topic | Finding |
|-------|---------|
| Realtime | Only `profile-reel-likes-{profileId}` channel confirmed (**RT-009**). No profile trades/posts RT on web vs iOS tasks. |
| Eager fetch | Statistics RPC on load; summary trades loop until exhausted when no bootstrap stats. |
| Tab gating | Good: posts/reels/achievements/calendar analytics; Bad: stats bootstrap. |
| Monolith | Single page bundle weight **RTV** |
| Measurements | **No HAR captured** this audit (**MF-022**) — mark runtime items **RTV**. |

---

## 20. Appearance & responsive assessment

| Mode | Status |
|------|--------|
| Light desktop | **Broken contrast** — confirmed |
| Dark desktop | `socialDesktopTheme` remap — **acceptable** **RTV** |
| TradeTraxs OG | **RTV** — likely inherits dark remap |
| Mobile | `max-md:` token overrides on some controls; header separate component |

**Breakpoints PO listed:** Implementation should test 360–2560 widths; sidebar expanded/collapsed per IMP-13A.

**Layout:** Current `max-w-[1600px]` full-bleed stats — recommend **inner `max-w-6xl`** for header+tabs content.

---

## 21. Classified findings

| ID | Sev | Summary | MF link | Package |
|----|-----|---------|---------|---------|
| IMP-14A-F001 | **P1** | Light mode: hardcoded dark-surface text utilities without light remap | MF-008 | 14B |
| IMP-14A-F002 | **P1** | Profile trades REST vs `rpc_v1_profile_tab_trades_v2` | MF-012 | 14C + Pass 3 flag |
| IMP-14A-F003 | **P2** | `backendV2.profile` OFF — dual load paths | MF-004 | Pass 3 |
| IMP-14A-F004 | **P2** | Stats bootstrap eager fetch | MF-022 | 14D |
| IMP-14A-F005 | **P2** | Unbounded `fetchSummaryTrades` / analytics pagination | MF-022 | 14D |
| IMP-14A-F006 | **P2** | No pinned content strip / pin RPCs on web | — | **14E — in-tab + achievement RPC; unify Pass 3** |
| IMP-14A-F007 | **P2** | 4,997-line profile page | MF-023 | 14G refactor |
| IMP-14A-F008 | **P2** | Desktop square empty trade media | MF-008 | **14C — resolved (tab browse)** |
| IMP-14A-F009 | **P1** | Streak label semantics vs `/streaks` | MF-029 | 14D investigate |
| IMP-14A-F010 | **P2** | Profile Create duplicates global Create | — | 14B PO |
| IMP-14A-F011 | **P2** | Limited profile realtime vs iOS | MF-010 | Post-Pass 3 |
| IMP-14A-F012 | **P3** | Analytics V2 / calendar V2 RPCs unused | MF-001 class | 14D deferred |
| IMP-14A-F013 | **P2** | Achievements tab vs IMP-12C classification drift risk | MF-028 | 14E |
| IMP-14A-F014 | **RTV** | Story viewer profile-scoped collection | MF-025 | 14E |
| IMP-14A-F015 | **RTV** | Private stats leakage via RPC modes | SEC | 14G verify |

---

## 22. Desktop layout alternatives

### Option A — Professional trader profile

```
┌──────────────────────────────────────────────────────────────┐
│ [Avatar] Name @user · meta          [Edit|Follow] [Message]   │
│ Bio (2 lines max)                                              │
│ ┌────────┬────────┬────────┬────────┬────────┬────────┐       │
│ │ Trades │ Win%   │ Net P&L│ PF     │ AvgRR  │ Streak │       │
│ └────────┴────────┴────────┴────────┴────────┴────────┘       │
│ Tabs ─────────────────────────────────────────────────────     │
│ ┌────┐┌────┐┌────┐  compact trade grid / list                  │
│ └────┘└────┘└────┘                                            │
└──────────────────────────────────────────────────────────────┘
```
- **Width:** `max-w-6xl` centered. **Pros:** Track record first. **Cons:** Less social emphasis.

### Option B — Social-first profile

```
┌──────────────────────────────────────────────────────────────┐
│        [Avatar ring]                                           │
│        Name · @user · Follows you                              │
│        Bio · Stories highlight row                             │
│ [Follow][Message][Share]                                       │
│ slim stats row (4 metrics)                                     │
│ Tabs → Posts/Clips prominent grid                              │
└──────────────────────────────────────────────────────────────┘
```
- **Pros:** Engagement. **Cons:** Traders may bury P&L.

### Option C — Balanced (recommended)

```
┌──────────────────────────────────────────────────────────────┐
│ [Avatar] Identity block          Actions (primary/overflow)    │
│ Bio + metadata single line desktop                             │
│ Stats band (bounded 6-col, not full 1600)                      │
│ Tabs sticky under stats                                        │
│ Tab content: trades grid 4-col / stats charts dashboard-style  │
└──────────────────────────────────────────────────────────────┘
```
- **Mobile:** Keep current header density improvements from `MobileWebProfileHeader`.
- **Pros:** Matches TradeTraxs dual identity. **Cons:** Requires disciplined token pass.

---

## 23. Recommended direction

**Option C** with **`max-w-[1280px]`** content canvas (stats + tabs), shell remains full width. Retain all six tabs order. Adopt Dashboard V2 chart bounds for Stats tab.

---

## 24. Proposed implementation packages

| Package | Scope | Deps | Parallel? |
|---------|-------|------|-----------|
| **IMP-14B** | Shell, header, stats band, tabs, semantic appearance (light/dark/OG), desktop width, Create duplication PO | IMP-01 tokens | **First** |
| **IMP-14C** | Trades/Clips/Posts galleries, media layouts, V2 card wiring behind flag, engagement | 14B, shared trade cards approval | After 14B |
| **IMP-14D** | Stats tab charts, calendar, RPC gating, streak parity investigation | 14B | ∥ 14C partial |
| **IMP-14E** | Achievements tab parity w/ IMP-12C, followers modal polish, story entry scope | 14B | ∥ 14C |
| **IMP-14F** | Editing flows, privacy, moderation | 14B | After 14B |
| **IMP-14G** | Matrix regression, appearance, perf RTV, iOS checklist | 14B–F | Last |

**Pass 3 (separate):** Enable `backendV2.profile`, cut over `rpc_v1_profile_tab_trades_v2`, shadow compare, iOS regression.

---

## 25. Verification matrix (future)

| Scenario | Source | Auth test | Public test | iOS RTV |
|----------|--------|-----------|-------------|---------|
| Owner populated profile | Required | Yes | — | Yes |
| Visitor public / private / follower | Required | Yes | Partial | Yes |
| Locked private header-only stats | Required | Yes | — | Yes |
| Blocked relationship | Required | Yes | — | Yes |
| Empty tabs / missing media | Required | Yes | Yes | Yes |
| Deep links all query params | Required | Yes | Yes | Yes |
| Rapid profile switching | Required | Yes | — | Yes |
| Tab switch + scroll restore | Required | Yes | — | Optional |
| Follow/unfollow reconciliation | Required | Yes | — | Yes |
| Mutations (trade/post/reel) | Required | Yes | — | Yes |
| Light / dark / OG desktop+mobile | Required | Visual | Visual | Spot |
| Statistics numeric parity | Required | Yes | — | **Required** |

**Test accounts:** Owner, second follower, non-follower, private profile, blocked pair, TraxPro, free tier, large history user — **disposable fixtures only**.

---

## 26. Protected dependency blockers

- Altering `rpc_v1_profile_bootstrap` viewer gates (**registry D**).
- `trades_public_read` column set (**Class A**).
- `tradeSocialCache` engagement contract (**SM-020**).
- Shared `ProfileTradeCard` changes without Vault/feed impact review.
- Enabling `profile` flag without shadow compare in staging (**MF-016** staging blocker may apply).

---

## 27. Decisions requiring product owner approval

1. Layout **A / B / C** (default **C**).  
2. Desktop **Profile Create** — hide, merge, or keep.  
3. **max-width** policy (1280 vs 1440 vs full bleed stats).  
4. **Pinned content** — parity in Pass 1 or defer.  
5. **Profile Insights** link visibility rules (TraxPro only?).  
6. **Flag cutover** timing for `profile` + trades V2.  
7. **Stats tab** — defer analytics V2 to Pass 3 or intermediate bootstrap only.

---

## 28. Method & limitations

- **Verified:** File paths, line references, RPC names, flag defaults, CSS selectors, route table.  
- **RTV:** Runtime contrast screenshots, network waterfall, numeric parity, story scope, blocked-user flows, OG appearance.  
- **Not performed:** Browser automation, HAR, production data mutation, feature flag toggles, Psychology Coach build blocker (per instructions).

---

**Stop here for product owner approval** before IMP-14B or any Profile implementation.

*End of IMP-14A*