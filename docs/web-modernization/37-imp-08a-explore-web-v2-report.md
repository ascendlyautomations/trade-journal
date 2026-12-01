# IMP-08A — Explore Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual review)  
**Date:** 2025-12-01  
**Authority:** Native iOS Explore V1.1 (`ExploreHomeView`, `ExploreViewModel` — read-only)

---

## 1. Native functionality inventory (shipped V1.1)

| Section / flow | Native | Notes |
|----------------|--------|-------|
| Leaderboards entry | `LeaderboardExploreCard` | First discovery block |
| Live Traders Now | Horizontal rail, visit-scoped fetch | BFF `explore.liveTradersNow` |
| Suggested Traders | Home preview rail + View More → suggested traders | Ranking via bootstrap / directory |
| Suggested Trade Rooms | Horizontal rail + View More → rooms | Excludes joined rooms |
| Search (≥2 chars) | Replaces discovery; People + Trade Rooms | 300ms debounce, generation guard |
| Search empty | "No matches" | |
| Follow / unfollow | Suggested: confirm unfollow; search: optimistic | `FollowMutationCoordinator` |
| Room join / leave | Search rooms only | Join coordinator |
| Pull to refresh | `refreshable` | |
| Blocked users | `FeedBlockedAuthorsFilter` + discovery observer | |
| Pagination | `loadMoreTraders` (bootstrap cursor) | |
| Content posts / reels in Explore home | **Not on home** | Search/discovery is traders + rooms |

---

## 2. Existing web gaps (pre-IMP)

| Gap | Severity |
|-----|----------|
| Legacy glass (`socialDesktopTheme`, `border-white/10`) | Presentation |
| Duplicate page H1 vs shell title | Layout |
| Discovery visible during active search | Parity |
| No auth-loading gate before `init()` | Hydration risk |
| No stale-search generation guard | State |
| Desktop: stretched mobile density | Product |
| `explore` bootstrap flag unwired (REST profile paging) | Data (documented) |

---

## 3. Functionality parity achieved (Pass 1)

| Area | Result |
|------|--------|
| Section order (discovery) | Leaderboard/top performers → live → traders → rooms |
| Search threshold & categories | People + Trade Rooms; username + display name |
| Search hides discovery (desktop) | **Yes** (mobile already did) |
| Live traders BFF | Unchanged `/api/explore/live-traders` |
| Follow state | Existing `FollowButton` + page-level sets |
| Room discovery | `exploreCommunityTradeRooms` + search join |
| Web-only filters | Preserved (category/session/style/market) |
| Weekly top performers desktop | Preserved (leaderboard-adjacent enhancement) |

**Deferred (documented):** iOS `rpc_v1_explore_bootstrap` home pool + cursor pagination parity (flag OFF). Native dedicated suggested-traders push destination (web: Load More).

---

## 4. Desktop layout

- `[data-tt-explore-v2]` canvas; max-width 1600px content column.
- Search toolbar: icon field, clear, filter (discovery only).
- `1024px+`: weekly top performers | live traders two-column split.
- Suggested traders: responsive grid up to **4 columns** at `1280px+`.
- Shell sidebar/header unchanged; no duplicate global nav.

---

## 5. Mobile presentation

- `MobileWebExploreHome` unchanged in structure; inherits parent `data-tt-explore-v2` for token overrides.
- Native-aligned discovery order in `MobileWebExploreDiscovery`.
- Sticky search + filters sheet preserved.

---

## 6. Search functionality

- 2-character minimum, 300ms debounce (unchanged).
- Clear control on desktop field.
- `lib/exploreSearchGeneration.ts` drops stale async responses.
- Tests: `lib/exploreSearchGeneration.test.ts` (**2 passed**).

---

## 7. Trader discovery

- Ranking/filters: existing `rankExploreDiscoverList`, `filterExploreProfiles`, `orderExploreSuggestedTraders`.
- Cards: `ExploreTraderCard` + `tt-explore-v2-trader-card`.
- Load more: client batch + visible count (unchanged contracts).

---

## 8. Content discovery

- Explore home does not surface post/trade/reel grids (native-aligned).
- Weekly top performers link to `/leaderboard` and public profiles.

---

## 9. Follow and engagement state

- Page-level `followingIds` / `requestedIds` / `followsYouIds`; session cache write-through.
- No Explore-specific follow store added.

---

## 10. Ranking and recommendation behavior

- Web ranking helpers unchanged; no client-side re-sort of server room lists.
- iOS bootstrap ranking may differ when `explore` flag enabled — **not changed** (P1-EXP-001 backlog).

---

## 11. Backend V2 limitations

| Item | Web |
|------|-----|
| `explore` flag | OFF (default + IMP did not enable) |
| `rpc_v1_explore_bootstrap` | No web consumer |
| Data path | `profiles` paging + `exploreDiscover` RPCs + room discovery RPCs |
| Live traders | BFF route (protected **M**) |

---

## 12. Initial hydration and navigation

- `init()` / session restore gated on `!authLoading` from `useUserProfile`.
- Session cache restore path unchanged.
- Direct `/explore`, sidebar nav, warm cache: logic unchanged; auth gate prevents premature empty init.

**Authenticated RTV:** **Not run** in agent environment.

---

## 13. Privacy verification

- Search + discovery use existing Supabase queries and room visibility helpers.
- No change to blocking, RLS, or private-trade exposure rules.
- **RTV:** **Not run** (blocked/private scenarios).

---

## 14. Shared components reused

- `FollowButton`, `ExploreSearchResultsPanel`, `ExploreSuggestedRoomsSection`, `ExploreLiveTradersNowSection`, `ExploreTopPerformersSection`, `EmptyState`, skeletons, `MobileWebExploreHome`, `NativeIosPullToRefresh`.

---

## 15. Appearance corrections

- New `app/explore/exploreV2Canvas.css` — semantic surfaces, search control, neutralize `text-white` / glass utilities under scope.
- Light Mode: white card surfaces via scoped rules (see canvas).
- Removed `socialDesktopTheme.css` import from explore page.

---

## 16. Tests and production build

| Check | Result |
|-------|--------|
| `lib/exploreSearchGeneration.test.ts` | **Pass** (2) |
| ESLint (explore `page.tsx`) | **No issues reported** |
| `npm run build` | **Fail** — unrelated TS in `PsychologyCoachChat.tsx:274` (pre-existing) |

---

## 17. Authenticated runtime verification

**Not performed** — no PO browser session in agent run. Required for **Verified** status: Light/Dark/OG, sidebar expanded/collapsed, search vs discovery, follow, room join, live traders rail.

---

## 18. Remaining limitations

- Explore bootstrap flag / iOS ranking parity (P1-EXP-001).
- Search list / room row full V2 polish (P2-EXP-001).
- Suggested traders full-screen browse (P1-EXP-002).
- Post/reel discovery on Explore home — **out of native scope**.

---

## 19. Lessons learned

- Auth-loading gate is required before any social page `init()` that keys off `user?.id`.
- Search mode must hide discovery on desktop as well as mobile for iOS parity.
- Canvas neutralization required when retaining legacy Tailwind class strings on child components.

Playbook updated: **Explore lessons (IMP-08A)** in [21-web-v2-implementation-playbook.md](./21-web-v2-implementation-playbook.md).

---

## 20. Protected-path confirmation

- No changes to `native-ios/`, `supabase/`, feature flags, recommendation algorithms, follow/engagement mutation contracts, global shell, or unrelated routes.
- No commit, push, or deploy (per IMP instructions).

---

## Primary files

- `app/explore/page.tsx`
- `app/explore/exploreV2Canvas.css`
- `app/explore/loading.tsx`
- `lib/exploreSearchGeneration.ts`
- `app/components/explore/*` (panel/card class hooks)