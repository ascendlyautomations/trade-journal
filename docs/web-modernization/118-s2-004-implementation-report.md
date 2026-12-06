# S2-004 — Explore, discovery and leaderboard backend implementation report

**Date:** 2026-12-04  
**Staging:** `vasclfbyzwlhngbiwiaq` (production blocked; closure verify **pass**)  
**Scope:** Explore bootstrap hydration parity, trader pagination, search hardening, room search RPC, leaderboard contract alignment — **no** Phase 1 presentation changes, **no** migrations, **no** protected RPC edits.

---

## 1. Explore architecture — before → after

| Layer | Before (S2-002 batch) | After S2-004 |
|-------|----------------------|--------------|
| Initial load | `rpc_v1_explore_bootstrap` wired but partial apply | **`applyExploreBootstrapV1`** — traders, suggested, social counts, following ids, **activity_meta**, **rooms**, cursor |
| Trade meta | Deferred `fetchExploreTradeMetaAggregates` (~3k row path) on RPC init | **`tradeMetaPayloadFromActivityMeta`** on bootstrap (ranking summaries only) |
| Rooms rail | Always `rpc_v1_trade_room_discovery` fan-out | **Bootstrap `rooms` seed** → `ExploreSuggestedRoomsSection.seedRooms` (skip discovery when non-empty) |
| Trader pagination | Legacy `profiles` range + social/post fan-out | **`p_trader_offset`** via `exploreTradersNextCursor` + `applyExploreBootstrapTraderPage` |
| Search (people) | Raw ILIKE string | **`buildExploreProfileSearchFilter`** + exclude viewer id |
| Search (rooms) | `search_public_trade_rooms` first | **`rpc_v1_search_trade_rooms`** first (iOS parity), legacy fallback |

## 2. Leaderboard architecture — before → after

| Layer | Before | After S2-004 |
|-------|--------|--------------|
| Rankings | `rpc_v1_leaderboard_bootstrap` for RPC timeframes + account `all` | Unchanged — documented via `leaderboardBootstrapFlagEnabled()` |
| Legacy windows | `/api/leaderboard/trades` for 90D/Custom and non-`all` accounts | Unchanged (product scope) |

## 3. RPCs and contracts reused

| RPC | Web consumer | Flag |
|-----|--------------|------|
| `rpc_v1_explore_bootstrap` | `loadExploreBootstrap` / Explore `init()` + load-more | `backendV2.explore` |
| `rpc_v1_leaderboard_bootstrap` | `fetchLeaderboardBootstrapPage` | implicit for standard timeframes |
| `rpc_v1_search_trade_rooms` | `searchPublicTradeRooms` | none (authenticated) |
| `rpc_v1_trade_room_discovery` | Fallback when bootstrap rooms empty | none |

Models: `ExploreBootstrapV1` (+ `traders_next_cursor`, typed `activity_meta`) in `lib/backendV2/contracts.ts`.

## 4. Trader discovery

- Eligibility and ordering remain **server-defined** in explore bootstrap SQL (exclude self, exclude already-following, private discoverability per migration).
- Web applies **`rankExploreDiscoverList`** / filters on hydrated profiles — no client-side recommendation rewrite.
- Follow state: **`following_ids`** from bootstrap; **pending requests** and **follows-you** still REST on bootstrap path (RPC does not envelope them — same gap as pre-S2-004 legacy).

## 5. Search architecture

- **Username + display name:** `or(username.ilike…,name.ilike…)` with wildcard sanitization (`exploreSearchQuery.ts`).
- **Trade rooms:** v1 search RPC envelope `data.rooms`.
- **`/search` page:** aligned filter (username + name); still a lightweight legacy route.

## 6. Cache and mutation propagation

- Explore session cache unchanged (`exploreSessionCache`).
- Follow/unfollow → **`invalidateBackendV2SocialCaches`** (S2-005) clears explore session; init re-runs bootstrap when flag ON.

## 7. Security verification

**Staging (`npm run staging:s2-004-verify`):** explore bootstrap pages 0/16, leaderboard month/pnl, `rpc_v1_search_trade_rooms`, trade room discovery — all **ok** on `vasclfbyzwlhngbiwiaq`.

**Not fixture-backed:** blocked-user discovery boundaries, private-profile card fields — RTV after WP-000E explore expansion.

## 8. Performance expectations

| Path | Before | After |
|------|--------|-------|
| Explore init (flag ON) | Bootstrap + `explore_trade_meta_aggregates` client RPC | Bootstrap only for ranking summaries |
| Rooms section | +1 discovery RPC | 0 extra when bootstrap returns rooms |
| Load more traders | Full profile scan fan-out | Single bootstrap page |

Browser HAR not captured in CI.

## 9. Feature flags

```bash
NEXT_PUBLIC_BACKEND_V2_EXPLORE=1   # required for bootstrap path
NEXT_PUBLIC_BACKEND_V2_LEADERBOARD=1  # optional; rankings RPC already used for standard windows
```

## 10. Migrations / fixtures

**None required.** Optional WP-000E expansion: multiple discoverable traders, rooms, leaderboard rows for privacy RTV.

## 11. Automated verification

| Check | Result |
|-------|--------|
| `npm run test:s2-004-explore` | **Pass** (4) |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| `npm run staging:p2-001-closure` | **Pass** |
| `npm run staging:s2-004-verify` | **Pass** |

## 12. Remaining runtime verification

- Browser: explore load-more cursor, search stale-generation, room seed vs empty bootstrap, follow state refresh after follow.
- Leaderboard: friends/following audiences, legacy 90D/custom chart path.
- Live Now / weekly top performers — still independent sections (by design).

## 13. S2-005 readiness

Integrated social state package can treat explore bootstrap as authoritative for initial trader pool when `explore` flag ON.

---

*End of S2-004*