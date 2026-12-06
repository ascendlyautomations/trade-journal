# Batch 2 — S2-002 through S2-005 implementation report

**Date:** 2026-12-04  
**Staging:** `vasclfbyzwlhngbiwiaq` (production blocked)  
**Packages:** S2-002 Profiles · S2-003 Stories/Clips · S2-004 Explore/Leaderboard · S2-005 Integrated social state

---

## 1. Package status

| Package | Status | Summary |
|---------|--------|---------|
| **S2-002** | **Implemented** | Profile bootstrap + tab RPC pagination when `backendV2.profile` ON; trade cursor load-more; posts/reels tab RPC; bootstrap engagement → `tradeSocialCache` |
| **S2-003** | **Superseded by [117](./117-s2-003-implementation-report.md)** | Deep stories/clips backend pass landed separately after this batch summary |
| **S2-004** | **Superseded by [118](./118-s2-004-implementation-report.md)** | Deep explore/discovery pass landed after this batch summary |
| **S2-005** | **Superseded by [119](./119-s2-005-batch2-completion-report.md)** | Integrated social hub, block/follow propagation, Batch 2 closure |

---

## 2. RPCs adopted

| RPC | Consumer | Flag |
|-----|----------|------|
| `rpc_v1_profile_bootstrap` | Profile page | `profile` |
| `rpc_v1_profile_tab_trades` / `rpc_v1_profile_tab_trades_v2` | Tab pagination | `profile` + `tradeJournalSummaryV2` (trades) |
| `rpc_v1_profile_tab_posts` | Profile wall | `profile` |
| `rpc_v1_profile_tab_reels` | Profile reels tab | `profile` |
| `rpc_v1_profile_tab_achievements` | Available in repository (achievements tab still legacy load) | `profile` |
| `rpc_v1_profile_statistics_bootstrap` | Stats tab (existing) | — |
| `rpc_v1_explore_bootstrap` | Explore home | `explore` |
| `rpc_v1_leaderboard_bootstrap` | Leaderboard (existing) | implicit RPC windows |
| S2-001 feed/messaging RPCs | Unchanged | `feed`, `messages` |

---

## 3. Feature flags (local integrated testing)

```bash
# Journal (unchanged)
NEXT_PUBLIC_BACKEND_V2_SESSION=1
NEXT_PUBLIC_BACKEND_V2_DASHBOARD_ANALYTICS_V3=1
NEXT_PUBLIC_BACKEND_V2_CALENDAR_ANALYTICS_V2=1
NEXT_PUBLIC_BACKEND_V2_TRADES_LIST=1
NEXT_PUBLIC_BACKEND_V2_TRADE_JOURNAL_SUMMARY_V2=1
# Social (enable for Batch 2 RTV)
NEXT_PUBLIC_BACKEND_V2_FEED=1
NEXT_PUBLIC_BACKEND_V2_MESSAGES=1
NEXT_PUBLIC_BACKEND_V2_PROFILE=1          # S2-002
NEXT_PUBLIC_BACKEND_V2_EXPLORE=1            # S2-004
# Still default OFF until fixture RTV
NEXT_PUBLIC_BACKEND_V2_FEED_ROTATING_RANK=0
NEXT_PUBLIC_BACKEND_V2_MESSAGE_THREADS=0
```

---

## 4. Remaining legacy paths

- Profile: legacy REST when `profile` OFF or bootstrap fallback; achievements tab fetch; analytics calendar fetch-all; owner trade cache shortcut.
- Explore: legacy profile scan + social count fan-out when `explore` OFF or RPC failure; search still REST.
- Leaderboard: legacy chart/custom windows when not RPC timeframe + `accountType !== all`.
- Feed: legacy merged REST when `feed` OFF (unchanged).
- Stories: DM-referenced viewer — see [117](./117-s2-003-implementation-report.md) (IMP-15G-04 mitigated).

---

## 5. Cache & engagement ownership

| Domain | Authoritative |
|--------|----------------|
| Feed likes/comments (V2) | Bootstrap `engagement` |
| Profile trade cards (V2) | Bootstrap + tab RPC `engagement` → `tradeSocialCache` |
| Follow graph side effects | `invalidateBackendV2SocialCaches` |
| Explore session | `exploreSessionCache` + bootstrap seed when flag ON |

No parallel engagement store introduced.

---

## 6. Mutation propagation

- **Follow / unfollow / cancel request:** `invalidateBackendV2SocialCaches({ userId })`.
- **Logout:** existing clears (feed, messaging, profile bootstrap) in `UserProfileProvider`.
- **Post/trade create:** still realtime/session/PTR driven — Batch 3 hook for explicit feed invalidation on compose success.

---

## 7. Security verification

`npm run staging:s2-batch2-verify`:

- Primary: profile bootstrap, statistics, tab posts, explore, leaderboard — **OK**.
- `private_trader` viewing primary bootstrap: **`permission denied for view trades_public_read`** — staging **grant debt** (not client bypass). Document for PO; no broad grants applied.

S2-001 verify + closure + wp000e + journal regressions: run in CI/local before merge.

---

## 8. Performance (RPC probes, staging)

| Probe | ms | bytes |
|-------|-----|-------|
| profile_bootstrap | ~200 | variable |
| explore_bootstrap | ~130 | ~2.3 KB |
| leaderboard_bootstrap | ~206 | ~200 B |

Browser HAR not captured this session.

---

## 9. Migrations

**None applied.** Rotating-rank production forward entries remain unlisted in `forward_migrations.manifest` (unchanged from S2-001).

---

## 10. Fixture expansion (still required)

- Public feed rows for rotating rank RTV.
- Multi-author profile tab diversity.
- Explore search fixtures (RPC search not wired).

---

## 11. Tests & build

| Check | Result |
|-------|--------|
| `tsc --noEmit` | Pass |
| `npm run build` | Pass |
| `socialCacheInvalidation.test.ts` | Pass |
| `staging:s2-batch2-verify` | Pass (core probes) |
| `staging:s2-001-verify` | Pass |

---

## 12. Browser verification limitations

No manual browser matrix this session; profile/explore flag ON requires local `.env.local` flags above.

---

## 13. Blockers

1. Staging `trades_public_read` grant for private fixture cross-view (batch2 private probe).
2. WP-000E feed content density (pagination/rank).
3. `messageThreads` / `feedRotatingRank` OFF until fixtures + browser RTV.

---

## 14. Batch 3 integration hints

- Enable `messageThreads` with thread stale-request guards.
- Wire compose/delete hooks to `invalidateBackendV2SocialCaches`.
- Profile achievements tab → `loadProfileTabPage('achievements')`.
- Explore search RPC if/when shared contract stabilizes.
- Profile mobile calendar parity doc → Phase 3 presentation.

---

## Code touchpoints

- `lib/profileBootstrap/profileTabRepository.ts`
- `lib/backendV2/exploreBootstrapRepository.ts`
- `lib/backendV2/socialCacheInvalidation.ts`
- `lib/followActions.ts`
- `app/profile/[id]/page.tsx`
- `app/explore/page.tsx`
- `supabase/staging/scripts/s2-batch2-verify.mjs`