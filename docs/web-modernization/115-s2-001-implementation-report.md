# S2-001 — Social backend foundation implementation report

**Date:** 2026-12-04  
**Staging:** `vasclfbyzwlhngbiwiaq` (production blocked; closure verify **pass**)  
**Scope:** Feed V2 hardening, rotating-rank readiness, messaging V2 reconciliation, engagement/realtime audit, security probes — **no** presentation changes, **no** migrations applied, **no** production/Vercel/native changes.

---

## 1. Architecture — before → after

| Layer | Before (audit baseline) | After S2-001 |
|-------|-------------------------|--------------|
| Feed hydrate | `backendV2.feed` ON → `loadFeedBootstrapForUser` → `rpc_v1_feed_bootstrap` (or `rpc_v2_feed_bootstrap` when `feedRotatingRank` + rank session); engagement from bootstrap on RPC path | Unchanged contract; **V2 pagination now matches legacy** `dedupeFeedItems` + `excludeViewerOwnFeedItems` so appended pages cannot duplicate cards |
| Feed engagement (RPC) | `feedBootstrapEngagementMaps` — no `loadEngagementForPosts` on V2 return | Confirmed + regression tests |
| Feed engagement (legacy) | Per-page `fetchFeedEngagementMaps` REST fan-out | Unchanged (flag OFF / demo only) |
| Rotating rank | Web session in `feedRotatingSession.ts`; impressions via `useFeedImpressionTracker` + `rpc_v1_feed_record_impressions`; v2→v1 fallback clears cursor/posts | Staging proves **7-arg** `rpc_v2_feed_bootstrap` + ranking tables; flag remains **default OFF** until fixture-backed RTV |
| Messaging inbox | `backendV2.messages` ON → `loadMessagingBootstrapForUser` → `rpc_v2_messaging_bootstrap` (+ v1 fallback); summaries only | Confirmed; inbox walks cursor via `collectMessagingInboxConversations` (summaries, not message bodies) |
| Thread history | `messageThreads` **default OFF** → legacy chain; optional `loadConversationThreadBootstrap` | Unchanged — **S2-002** cutover candidate |
| Realtime / unread | Session bootstrap badges; inbox local patches; notification realtime in `UserProfileProvider` logout cleanup | Audited — no new global subscription layer |
| Cache | Feed/messaging bootstrap TTL caches; logout clears via `clearFeedBootstrapCache` / `clearMessagingBootstrapCache` | No parallel engagement store added; post-create feed cache invalidation still **event/realtime/pull-to-refresh** driven (S2-002 hub) |

---

## 2. RPCs reused (exact)

| RPC | Args (web) | Flag |
|-----|------------|------|
| `rpc_v1_feed_bootstrap` | `p_scope`, `p_content_filter`, `p_limit`, `p_cursor?` | `backendV2.feed` |
| `rpc_v2_feed_bootstrap` | above + `p_session_seed`, `p_rank_frozen_at`, `p_scan_cursor` | `backendV2.feedRotatingRank` |
| `rpc_v1_feed_record_impressions` | `p_items` jsonb batch | `feedRotatingRank` or `profileInsights` |
| `rpc_v2_messaging_bootstrap` | `p_limit`, `p_cursor`, `p_mark_message_notifications_read` | `backendV2.messages` |
| `rpc_v1_messaging_bootstrap` | fallback cursor (timestamp) | messages fallback |
| `rpc_v1_conversation_thread_bootstrap` | `p_conversation_id`, `p_message_limit`, `p_cursor`, `p_mark_read` | `backendV2.messageThreads` (OFF default) |

Models: `FeedBootstrapV1` / `MessagesBootstrapV1` in `lib/backendV2/contracts.ts`; decoders unchanged.

---

## 3. Feed & rotating rank readiness

**Staging (verified `npm run staging:s2-001-verify`):**

- `rpc_v2_feed_bootstrap` **7-arg** overload present; **VOLATILE** ranking tables `feed_content_impressions`, `feed_rank_impression_snapshots` exist.
- `rpc_v1_feed_record_impressions` accepts empty batch (no-op).
- Following feed for WP-000E primary returns **0 items** (fixture gap — see §10).

**Repo forward manifest:** `20261126*` / `20261128120000_profile_insights.sql` are **not** listed in `supabase/staging/forward_migrations.manifest` (production apply gate). Staging already has equivalent DDL — **do not re-apply without PO approval** for production.

**Web integration:** Rotating path is wired in `feed/page.tsx` + `loadFeedBootstrapForUser`; enable locally with:

```bash
NEXT_PUBLIC_BACKEND_V2_FEED_ROTATING_RANK=1
```

Only after feed content fixtures exist for pagination/impression RTV.

**v2→v1 fallback:** On RPC failure, repository calls v1 with `cursor: null`; UI clears `feedV2CursorRef`, posts buffer, and `markFeedRotatingV1Fallback` — no mixed timelines.

---

## 4. Required migrations

**None for staging** — contracts present.

**For production** (approval required, dependency order):

1. `20261126001500_feed_content_impressions.sql`
2. `20261126003000_rpc_v2_feed_bootstrap.sql`
3. `20261126010000_feed_rotating_rank_v2_hardening.sql`
4. `20261128120000_profile_insights.sql` (if insights flag used)

Security: INVOKER/volatile semantics per `lib/privacy/feedRotatingRank.migration.contract.test.ts`. Rollback: restore prior `rpc_v1_feed_bootstrap` body + drop ranking artifacts per `supabase/staging/benchmark/export-feed-bootstrap-pre-migration-rollback.mjs` pattern.

---

## 5. Messaging V2

- Inbox: single-flight + cache in `messagingBootstrapRepository.ts`; Maps to existing `DmConversationRow` UI.
- **No** full history on inbox load; thread page loads history when `messageThreads` ON.
- Staging: **2** conversations in bootstrap, `has_more: false`, ~1.9 KB payload.
- Unread: `dm_unread_total` patched into session badges; local unread patch events preserved.

---

## 6. Engagement & realtime ownership

| Surface | Owner |
|---------|--------|
| Feed likes/comments counts (V2) | Bootstrap `data.engagement` → `likesByPost` / `commentCountsByPost` refs |
| Feed likes/comments (legacy) | `loadEngagementForPosts` → `fetchFeedEngagementMaps` |
| Optimistic mutations | `socialMutationEpoch` keys per domain |
| Impressions | `useFeedImpressionTracker` — 50% visible ≥2s; not on prefetch |
| DM unread | Inbox bootstrap + `messageUnread` helpers + session badge patch |
| Logout | Clears feed/messaging/thread caches (`UserProfileProvider`) |

**Not in S2-001:** Profile tab engagement store merge, stories architecture.

---

## 7. Cache & mutation propagation

- Journal invalidation from P2-001–P2-005 **preserved** (`invalidateBackendV2AnalyticsCaches` on trade mutations).
- Feed bootstrap cache: invalidates on `force` refresh / logout; not on every post create (realtime + PTR). **S2-002:** central `invalidateBackendV2SocialCaches` on create/delete/follow.

---

## 8. Security verification (staging fixtures)

| Check | Result |
|-------|--------|
| Participant thread bootstrap | OK — primary on WP-000E DM |
| Non-participant (`free_trader`) | **Denied** — `conversation_access_denied` |
| Service-role bypass | Not used in app paths |
| Admin RPC EXECUTE | Empty for `authenticated` (closure verify) |

---

## 9. Performance (automated RPC probes, 2026-12-04)

| Flow | RPC count | Bytes (approx) | ms (staging) |
|------|-----------|----------------|--------------|
| Feed following p0 (v1) | 1 | 385 | 190 |
| Feed following p0 (v2 rank) | 1 | 385 | 467 |
| Inbox bootstrap | 1 | 1924 | 118 |
| Thread open (participant) | 1 | 980 | 201 |

Legacy REST feed fan-out: **not measured** (disabled when `feed` ON). Browser HAR not captured this session.

---

## 10. Fixture coverage limitations (WP-000E)

Present: followers (3), 2 conversations (DM + group), unread DM, blocked/private user roles.  
**Missing for full S2 RTV:** multiple feed authors with public posts/trades/reels/achievements, following-scoped feed rows, pagination diversity, rotating-rank impression diversity.

**Do not claim** pagination/ranking fully verified until fixture expansion approved.

---

## 11. Automated verification

| Command | Result |
|---------|--------|
| `staging:p2-001-closure` | **Pass** |
| `staging:wp000e-verify` | **Pass** (journal anchors) |
| `staging:p2-003-verify` | **Pass** |
| `staging:s2-001-verify` | **Pass** |
| `test:backend-v2` (feed phase5 + S2-001 tests) | **Pass** (5/5 targeted); 4 suite failures tied to `.env.local` explicitly setting `FEED`/`MESSAGES` (profile/propFirm env contract tests) — not introduced by this diff |
| `tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |

---

## 12. Local social feature flags

| Flag | Default | Recommended local (integrated) |
|------|---------|------------------------------|
| `NEXT_PUBLIC_BACKEND_V2_FEED` | ON (code default) | ON (already on staging stack) |
| `NEXT_PUBLIC_BACKEND_V2_MESSAGES` | ON | ON |
| `NEXT_PUBLIC_BACKEND_V2_FEED_ROTATING_RANK` | OFF | OFF until feed fixtures + browser RTV |
| `NEXT_PUBLIC_BACKEND_V2_MESSAGE_THREADS` | OFF | OFF until S2-002 |

**Journal flags (unchanged):** session, dashboardAnalyticsV3, calendarAnalyticsV2, tradesList, tradeJournalSummaryV2 = `1`.

---

## 13. Code changes (this package)

- `app/(app)/feed/page.tsx` — V2 pagination dedupe + viewer-owned filter parity with legacy.
- `supabase/staging/scripts/s2-001-verify.mjs` + `npm run staging:s2-001-verify`.
- `lib/backendV2/feedBootstrap.phase5.test.ts`, `lib/backendV2/s2-001.rotatingRankFallback.test.ts`.

---

## 14. Recommended S2-002 package

1. **WP-000E feed fixture expansion** (multi-type authors, following feed rows, rank impressions).
2. Enable **`feedRotatingRank`** + browser checklist (pagination, PTR, filter change, route revisit).
3. **`messageThreads`** cutover on `/messages/[id]` with stale-request guards.
4. **`invalidateBackendV2SocialCaches`** wired to post/trade visibility/follow/message mutations.
5. Profile ↔ feed engagement reconciliation (MF-007 remainder).
6. Automated browser request-count harness for feed vs legacy (optional dual-run).

---

## Tracker updates

- Phase 2 progress: **S2-001 complete** (this report).
- MF-007: Feed RPC path avoids redundant engagement fetch when `feed` ON; legacy/profile fragmentation **open**.
- MF-014: Staging contracts **ready**; web flag **OFF** pending fixtures.
- MF-015: Messaging V2 inbox + badge patch **partially mitigated**; thread flag still OFF.