# S2-005 / Batch 2 — Integrated social architecture completion report

**Date:** 2026-12-04  
**Staging:** `vasclfbyzwlhngbiwiaq` (production blocked; closure **pass**)  
**Scope:** State ownership consolidation, mutation/cache propagation, relationship invalidation — **final Batch 2 package**. No Batch 3 merge, no production/Vercel/native changes, no migrations/fixtures applied.

---

## 1. S2-001 → S2-005 implementation status

| Package | Status | Report |
|---------|--------|--------|
| **S2-001** | **Complete** | [115](./115-s2-001-implementation-report.md) — Feed V2 pagination, messaging reconcile, rotating-rank staging |
| **S2-002** | **Complete** | [116](./116-s2-batch2-implementation-report.md) + profile tab depth in 116 |
| **S2-003** | **Complete** | [117](./117-s2-003-implementation-report.md) — Stories/clips backend |
| **S2-004** | **Complete** | [118](./118-s2-004-implementation-report.md) — Explore/leaderboard/search |
| **S2-005** | **Complete** | This document — integrated hub, block/follow propagation, engagement guards |

---

## 2. RPCs adopted (Batch 2 collective)

| RPC | Surfaces |
|-----|----------|
| `rpc_v1_feed_bootstrap` / `rpc_v2_feed_bootstrap` | Feed |
| `rpc_v1_feed_record_impressions` | Feed rank (flagged) |
| `rpc_v2_messaging_bootstrap` / v1 fallback | Inbox |
| `rpc_v1_profile_bootstrap` + `rpc_v1_profile_tab_*` | Profile tabs |
| `rpc_v1_profile_statistics_bootstrap` | Profile stats |
| `rpc_v1_viewer_active_stories` + story RPC family | Stories |
| `rpc_v1_profile_tab_reels` | Clips |
| `rpc_v1_explore_bootstrap` | Explore |
| `rpc_v1_leaderboard_bootstrap` | Leaderboard rankings |
| `rpc_v1_search_trade_rooms` | Explore/DM room search |

No new RPCs introduced in S2-005.

---

## 3. Social architecture — before → after (Batch 2)

| Layer | Before | After |
|-------|--------|-------|
| Feed engagement | Mixed bootstrap + REST fan-out | V2: bootstrap `engagement` → page refs; legacy when flag OFF |
| Profile engagement | REST batch maps | Tab/bootstrap → **`tradeSocialCache`** shared with trade detail |
| Stories/clips | Ad hoc fetches | Bounded story paths + signed URL cache + tab reel likes |
| Explore | Profile scan + meta aggregate | Bootstrap envelope + cursor pagination |
| Mutations | Per-surface local state | **`socialMutationEpoch`** + domain-prefixed keys |
| Relationship changes | Partial session stale (block noted in 15A) | **`applySocialRelationshipCacheInvalidation`** on follow/block/unblock |
| Logout | Many clears in `UserProfileProvider` | + **`clearAllTradeSocialCache`** |

---

## 4. Authoritative state and cache ownership

| Domain | Authoritative source | Cache owner |
|--------|---------------------|-------------|
| Feed timeline (V2) | `rpc_v1/v2_feed_bootstrap` | `feedBootstrapCache` + `feedSessionCache` (UI buffer) |
| Feed likes/comments (V2) | Bootstrap `engagement` | `likesByPost` refs on feed page |
| Trade/post/reel likes (profile) | Tab/bootstrap engagement | **`tradeSocialCache`** + `likesByPost` UI |
| Trade detail social | Trade id | **`tradeSocialCache`** (`TradeSocialLayer`) |
| Story likes/views | Story RPCs + session | `storiesByUser` / viewer session |
| Explore traders | Explore bootstrap | `exploreSessionCache` |
| Leaderboard rows | `rpc_v1_leaderboard_bootstrap` | `leaderboardSessionCache` |
| Following graph (client) | Bootstrap `following_ids` / followers tables | Per-page `Set`s + invalidation hub |

**No second global engagement store added.** UI maps (`likesByPost`) are projections; durable cross-route reuse for trades/reels is **`tradeSocialCache`**.

---

## 5. Mutation propagation (S2-005 changes)

| Event | Action |
|-------|--------|
| Follow / unfollow | `applySocialRelationshipCacheInvalidation(viewerId)` — feed bootstrap, messaging, profile bootstrap, explore session, **feed session** |
| Block / unblock | Same + feed client filter via `subscribeBlockedPeerList` |
| Story delete (feed) | `invalidateBackendV2SocialCaches` |
| Trade delete | `feedSessionCache` patch helpers (existing) |
| Logout | Full auth clear incl. trade social + story signed media |

Engagement toggles: **`socialMutationKey(domain, …)`** with domains in `socialEngagementIdentity.ts`; rollbacks gated by epoch.

---

## 6. Remaining legacy paths

| Path | Trigger | Replacement | Blocked? |
|------|---------|-------------|----------|
| Feed merged REST | `backendV2.feed` OFF / demo | Feed bootstrap | Flag |
| Profile REST tabs | `backendV2.profile` OFF | Tab RPCs | Staging grant debt on some overloads |
| Explore profile scan | `explore` OFF / RPC fail | `rpc_v1_explore_bootstrap` | Flag |
| Explore trade meta aggregate | Legacy init / filters needing symbols | Bootstrap `activity_meta` only partial | Product |
| Leaderboard `/api/leaderboard/trades` | 90D/Custom, account ≠ all | Bootstrap windows | By design |
| Message threads history | `messageThreads` OFF | `rpc_v1_conversation_thread_bootstrap` | Batch 3 |
| Feed rotating rank v2 | `feedRotatingRank` OFF | v1 bootstrap + fallback | Fixtures / PO |

---

## 7. Security and permission debt

- **Staging verified:** closure + social RPC probes (`staging:s2-005-verify` chains S2-001/003/004 + P2-001 closure).
- **RLS:** No service-role bypass added in Batch 2.
- **Known debt:** broad `authenticated` DML grants on many public tables (documented in P2-001 closure); profile bootstrap execute grants on staging (S2-002).
- **Block peers:** Server-side in feed bootstrap SQL; client invalidates caches on block (S2-005).

Browser matrix for private linked trades / blocked story rings: **not run** (fixture gap).

---

## 8. Performance

| Area | Batch 2 improvement | Measurement |
|------|---------------------|-------------|
| Feed V2 pages | Deduped pagination | Unit tests; no HAR |
| Profile reels | Skip duplicate like REST when tab RPC | Code path |
| Explore init | Bootstrap vs meta aggregate | RPC bytes in staging probes |
| Stories DM | Single-story RPC vs catalog | Code path |

**No fabricated percentages.** Browser cold/warm not captured in CI.

---

## 9. Required migrations (consolidated)

| Migration cluster | Staging | Production gate |
|-------------------|---------|-----------------|
| Feed rotating rank `20261126*` | Present | Not in forward manifest — PO approval |
| Profile insights `20261128*` | Partial | Forward manifest |
| Explore/leaderboard bootstrap | Present | Compatible |

**S2-005 applied none.**

---

## 10. Consolidated fixture expansion (proposal — not applied)

Single idempotent WP-000E expansion should add: multi-author feed pages, following/block edges, stories (incl. expired), clips + private linked trades, explore pagination rows, leaderboard eligibility ties, engagement snapshots. **Coordinate messaging/room fixtures with Batch 3.** Preserve financial anchors (87 trades, P&L 6769.73, MF1-01 250.50).

---

## 11. Feature flag matrix (recommended staging preview)

```bash
# Journal (verified P2)
NEXT_PUBLIC_BACKEND_V2_SESSION=1
NEXT_PUBLIC_BACKEND_V2_DASHBOARD_ANALYTICS_V3=1
NEXT_PUBLIC_BACKEND_V2_CALENDAR_ANALYTICS_V2=1
NEXT_PUBLIC_BACKEND_V2_TRADES_LIST=1
NEXT_PUBLIC_BACKEND_V2_TRADE_JOURNAL_SUMMARY_V2=1

# Social (Batch 2)
NEXT_PUBLIC_BACKEND_V2_FEED=1          # default ON in code
NEXT_PUBLIC_BACKEND_V2_MESSAGES=1      # default ON
NEXT_PUBLIC_BACKEND_V2_PROFILE=1
NEXT_PUBLIC_BACKEND_V2_EXPLORE=1

# Blocked / default OFF until fixture RTV
NEXT_PUBLIC_BACKEND_V2_FEED_ROTATING_RANK=0
NEXT_PUBLIC_BACKEND_V2_MESSAGE_THREADS=0
NEXT_PUBLIC_BACKEND_V2_LEADERBOARD=0
NEXT_PUBLIC_BACKEND_V2_ACTIVITY=0
```

Rollback: per-flag `0` or localStorage `backendV2.<flag>=0`.

---

## 12. Automated test and build results

| Check | Result |
|-------|--------|
| `npm run test:s2-005-integrated` | **Pass** (12) |
| `npm run test:s2-003-stories` / `test:s2-004-explore` | **Pass** (prior) |
| `npm run staging:s2-005-verify` | **Pass** (chained) |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| Journal `staging:p2-003-verify` | **Pass** (spot) |

Full P2-001–005 browser/journal matrix: run per-package reports; not all re-run in S2-005 turn.

---

## 13. Browser / native runtime verification

**Browser integrated checklist (manual — not claimed pass):**

Login → Feed hydrate/paginate/refresh/Following → Profile tabs/stats → Story carousel/viewer/analytics → Clips → Explore/search → Leaderboard periods → Linked trade/clip navigation → Route revisit → Logout.

**Native:** parity contracts referenced from iOS `BackendV2Versioning`; no native code changes in Batch 2.

---

## 14. Batch 3 integration handoffs

| Topic | Batch 2 owner | Batch 3 owner |
|-------|---------------|---------------|
| Story DM viewer overlay | Done ([117](./117-s2-003-implementation-report.md)) | Thread payloads, push, reply insert |
| Messaging bootstrap | Read-only reconcile (S2-001) | Thread history, notifications |
| Global realtime / unread | Session badges + inbox patches | Communication-wide RTV |
| Room discovery search | `rpc_v1_search_trade_rooms` consumer | Room BFF / presence |
| Profile identity cache | `tradeSocialCache`, profile bootstrap | Participant preview refresh |

**Do not modify** protected messaging BFF in Batch 2 worktrees.

---

## 15. Blockers and product decisions

- Feed rotating rank production enablement (fixtures + PO).
- `feedRotatingRank` / `messageThreads` / `activity` flags.
- Video story duration timer (IMP-15G-05).
- MF-001 full browser sign-off (anchors verified separately).
- Staging profile RPC grants (S2-002).

---

## 16. Batch 2 readiness matrix

| Domain | Impl | Source | Auto tests | Staging RPC | Browser | Native RTV |
|--------|------|--------|------------|-------------|---------|------------|
| Feed V2 | ✓ | ✓ | ✓ | ✓ | Open | Open |
| Profiles | ✓ | ✓ | Partial | ✓* | Open | Open |
| Stories | ✓ | ✓ | ✓ | Partial | Open | Open |
| Clips | ✓ | ✓ | Partial | ✓ | Open | Open |
| Explore | ✓ | ✓ | ✓ | ✓ | Open | Open |
| Leaderboard | ✓ | ✓ | Partial | ✓ | Open | Open |
| Shared engagement | ✓ | ✓ | ✓ | — | Open | Open |
| Social caching | ✓ | ✓ | ✓ | — | Open | — |
| Rotating rank | Partial | ✓ | ✓ | ✓ | Blocked | Deferred |

\*Profile bootstrap grant caveats on staging.

---

## 17. Batch 4 readiness

Batch 2 social backend implementation is **code-complete** for scoped packages; production readiness requires fixture-backed browser RTV, migration/flag PO approvals, and Batch 3 messaging integration. **Do not start Batch 4 automatically.**

---

*End of Batch 2 / S2-005*