# Pre–Batch 5 Integration Readiness Audit

**Date:** 2026-12-06  
**Type:** Read-only evidence audit (no implementation, no Git mutations, no database changes)  
**Audience:** Product owner authorization gate before Batch 5 execution

---

## 1. Executive readiness verdict

| Gate | Verdict |
|------|---------|
| Preserve local checkpoints (both worktrees) | **READY WITH CONDITIONS** — large uncommitted scope is intact; checkpoints must capture **both** trees and must **exclude** secrets (see §2). |
| Begin branch integration (merge Batch 3 → main) | **READY WITH CONDITIONS** — shared ancestor `c368caba` enables clean mechanical merge of **disjoint** paths; **seven overlapping paths** require manual union (§4). **P1-ROOM-001** does not block starting integration but **blocks production**. |
| Database correction review | **READY** — consolidated register complete in [128](./128-e2-007-batch4-closure-report.md) §10 + Batch 3 [119](./119-batch-3-c2-009-closure.md) §4; no production queries performed. |
| Staging fixture expansion | **READY WITH CONDITIONS** — WP-000E anchors verified; executable seed on main (`wp000e/`); C2 plan JSON on Batch 3 only — **no unified apply script** yet. |
| Integrated authenticated runtime acceptance | **NOT READY** — requires merged tree + several DB corrections + room/activity fixtures + cross-tree logout proof. |
| Production deployment | **NOT READY** — **Critical:** `rpc_v1_room_bootstrap_message_row` authorization gap; prop firm / profile RPC grant debt; realtime publication gaps; integrated RTV incomplete. |

**Bottom line:** Batch 5 may begin with **preservation + integration + DB review** while treating **runtime acceptance and production** as downstream gates.

---

## 2. Working-tree integrity

### 2.1 Main modernization tree

| Field | Value |
|-------|--------|
| Path | `/Users/TradeTraxs/Developer/trade-journal` |
| Branch | `web-modernization` |
| HEAD | `c368caba099a243dcc77091381dcdcce1c669147` |
| Worktree | Primary (linked) |
| Staged changes | **0** |
| Modified tracked | **91** files |
| Untracked | **148** paths (new modules, docs 99–128, staging scripts, wp000e fixtures) |
| Deleted / renamed (tracked) | **0** |
| Lockfiles | Unchanged (`package-lock.json` clean) |

**Uncommitted scope (summary):** Phase 2 Batches 1–4 (P2, S2, E2), C2-003/005 messaging on main ([120](./120-c2-003-messaging-completion.md), [121](./121-c2-003-dm-read-realtime-parity.md)), analytics/trades V2, extended-tools reconciliation (E2-007), staging verification harness, wp000e fixture tooling.

**Unexpected / hygiene notes:**

- `supabase/.temp/cli-latest` modified (generated CLI artifact — do not commit).
- Local `.env.local` present (gitignored) with staging flags and integration keys — **must never enter Git** (see §2.3).
- Some automated tests assert on `.env.local` **contents**; local flag set causes **2** `test:backend-v2` failures (§11) without dumping secrets in pass path.

### 2.2 Batch 3 tree

| Field | Value |
|-------|--------|
| Path | `/Users/TradeTraxs/Developer/trade-journal-batch3-c2` |
| Branch | `batch3/c2-communication-rooms` |
| HEAD | `c368caba099a243dcc77091381dcdcce1c669147` (identical to main) |
| Staged changes | **0** |
| Modified tracked | **12** files |
| Untracked | **36** paths (activity/room bootstrap stack, C2 tests, docs 115–119, C2 staging scripts) |
| Deleted / renamed | **0** |

**Uncommitted scope:** C2 Trade Rooms home bootstrap, activity bootstrap, room message pagination, live channel hub, community/activity pages, security contracts, C2 staging probes ([115–119](./119-batch-3-c2-009-closure.md) in **this** tree only — **doc number collision** with main’s S2/E2 115–119).

### 2.3 Common ancestor

`git merge-base` = **`c368caba099a243dcc77091381dcdcce1c669147`** (both worktrees share history; diverge only in working tree).

### 2.4 Must preserve for integration

**From main:** All E2/S2/P2 lib and app wiring; `messagingRealtimeSession`; `e2Batch4CacheInvalidation`; `socialCacheInvalidation`; conversation thread bootstrap (C2-003); wp000e `manifest.json` anchors; full `staging:e2-*` / `staging:p2-*` script set.

**From Batch 3:** Entire `activityBootstrap*` and `tradeRoomsHome*` repositories; `roomMessagesPage*` / `roomLiveChannelHub`; `roomCommunityCacheInvalidation`; `batch3-c2*.test.ts`; C2 verify scripts; `c2-communication-plan.json`.

### 2.5 Must never enter Git (paths only — no values)

| Class | Locations |
|-------|-----------|
| Environment | `.env.local`, `supabase/staging/.env.local`, production backup files (e.g. `*.production-backup-*`) |
| Staging credentials | `supabase/staging/fixtures/**/.credentials.local`, `.credentials.local.json` (gitignored templates OK) |
| Service role / API keys | Any file under env locals or credential JSON |
| Build output | `.next/`, `node_modules/` |
| Sensitive verification dumps | Test assertions that echo full `.env.local` on failure (harden in Batch 5 — risk of secret leakage in CI logs) |

Batch 3 has **untracked** `supabase/staging/fixtures/.credentials.local.json` — treat as **protected**, same as main wp000e credentials pattern.

---

## 3. Batch 1–4 implementation completion matrix

Statuses used per package dimension (abbreviated in table as single primary status; see legend).

**Legend:** ✓ Complete and verified · **IU** Implemented, runtime unverified · **PI** Partially implemented · **LR** Legacy retained · **DB** Database blocked · **FX** Fixture blocked · **EXT** External integration blocked · **PO** Product decision · **NI** Not implemented

### Batch 1 (main tree)

| Pkg | Impl | Wiring | Auto tests | Auth runtime | iOS parity | DB | Security | Perf |
|-----|------|--------|------------|--------------|------------|-----|----------|------|
| P2-001 | ✓ | ✓ | ✓ staging scripts | ✓ `staging:p2-001-*` | Contract | **PI** grants hygiene | Staging guards ✓ | Source |
| P2-002 | ✓ | ✓ | ✓ | ✓ flags + RPC probes | Contract | DB | Auth boundaries | Source |
| P2-003 | ✓ | ✓ | ✓ | ✓ `staging:p2-003` | Parity when flags ON | DB | — | IU |
| P2-004 | ✓ | ✓ | ✓ | ✓ anchors | Parity | DB | — | IU |
| P2-005 | ✓ | ✓ | ✓ | ✓ comparison RPC | Parity | DB | — | IU browser PO |

### Batch 2 (main tree)

| Pkg | Impl | Wiring | Auto tests | Auth runtime | iOS parity | DB | Security | Perf |
|-----|------|--------|------------|--------------|------------|-----|----------|------|
| S2-001 | ✓ | ✓ | ✓ `test:backend-v2` etc. | ✓ messaging verify | Feed/DM | **DB** profile bootstrap | Inbox RLS ✓ | IU |
| S2-002 | ✓ | ✓ | ✓ batch2 verify | **DB** `trades_public_read` | Tab RPCs | **DB** | Cross-view probe fail | — |
| S2-003 | ✓ | ✓ | ✓ | ✓ `staging:s2-003` | Stories/clips | — | Signed media | IU |
| S2-004 | ✓ | ✓ | ✓ | ✓ explore/leaderboard | Parity | — | — | IU |
| S2-005 | ✓ | ✓ | ✓ `test:s2-005-integrated` | ✓ closure verify | Social | Partial grants | Block/follow | IU |

### Batch 3

| Pkg | Tree | Impl | Wiring | Auto tests | Auth runtime | iOS parity | DB | Security | Perf |
|-----|------|------|--------|------------|--------------|------------|-----|----------|------|
| C2-001–002 | B3 | ✓ | ✓ pages + repos | ✓ `test:batch3-c2` | ✓ `verify:c2-staging-auth` | Rooms/activity RPCs | Home RPC anon contract | Probes ✓ | IU |
| C2-003 DM completion | **Main** | ✓ | ✓ thread/inbox | ✓ backend-v2 phase6 | ✓ S2-001 + main docs | DM read **IU** (RT pub) | **DB** member_prefs RT | Auth rethrow ✓ | IU |
| C2-004–007 | B3 | ✓ | ✓ | ✓ integration tests | **FX** room bootstrap skipped | Pagination wired | **FX** | Hub/registry ✓ | Browser partial |
| C2-008 | B3 | ✓ | ✓ | ✓ security 12 tests | ✓ staging auth | — | Documented | — |
| C2-009 | B3 | ✓ | ✓ | ✓ 35+12 | Browser partial localhost | Gaps listed | **P1-ROOM-001** | — | Local browser only |

**Disconnected consumers (confirmed):** None critical on main for Batch 4 — adoption checks in [128](./128-e2-007-batch4-closure-report.md). Batch 3 **room bootstrap UI** cannot RTV on wp000e primary (**no room membership**). `backendV2.profile` consumer wiring exists but flag typically OFF locally.

**Scheduled for Batch 5 (not “missing impl”):** Unified logout union; `tradeRoomsHome` versioning entry on main; activity/room flags with fixtures; integrated perf HAR.

### Batch 4 (main tree)

| Pkg | Impl | Wiring | Auto tests | Auth runtime | iOS parity | DB | Security | Perf |
|-----|------|------|--------|------------|--------------|------------|-----|----------|------|
| E2-001 | ✓ | ✓ | ✓ H1/financial | **DB** prop firm RPC | Metrics ✓ | **DB** P1-PROP-001 | Guest empty OK | RPC fail |
| E2-002 | ✓ | ✓ | ✓ | ✓ e2-002 verify | BFF path | BFF | BFF auth | IU |
| E2-003 | ✓ | ✓ | ✓ | ✓ e2-003 | Isolation ✓ | — | Owner scope | IU |
| E2-004 | ✓ | ✓ | ✓ | ✓ e2-004 | **EXT** brokers off | — | Synthetic | IU |
| E2-005 | ✓ | ✓ | ✓ | ✓ e2-005 | Matrix ✓ | **PO** guest billing cols | RLS PO | IU |
| E2-006 | ✓ | ✓ | ✓ 42 tests | ✓ e2-006 | Checklist ✓ | FX depth | — | IU |
| E2-007 | ✓ | ✓ | ✓ batch4 wiring | ✓ e2-007 orchestrator | Matrix in 128 | Register | Consolidated | IU |

---

## 4. Integration conflict inventory

**Method:** Compare uncommitted path sets from `c368caba`; intersect modified paths; `diff` working files.

### 4.1 Path overlap (both trees touched)

| Path | Main change (responsibility) | Batch 3 change | Conflict type | Preserve | Reconciliation |
|------|------------------------------|----------------|---------------|----------|----------------|
| `lib/UserProfileProvider.tsx` | Messaging RT reset, session bootstrap refresh, `e2Batch4` logout, story/social clears | Activity + trade-rooms home + `clearRoomCommunityCachesOnLogout` | **Semantic** | Both clearing sets | Single `clearAuthState`: **union** imports and calls; keep `loadGeneration`; order: RT teardown → user caches → V2 bootstraps → Batch4 → **room/activity** (B3) |
| `lib/backendV2/roomRpcCompat.ts` | `not_participant` auth string | `room_access_denied` string | **Semantic** | Match SQL error texts + tests | Union predicates; run `test:batch3-c2-fallback-safety` + room regression |
| `lib/backendV2/versioning.ts` | Analytics + tradesListV2 RPC names | `tradeRoomsHome`, `activity` names | **Additive** | Full RPC map | Merge keys; no duplicates |
| `lib/backendV2/flags.ts` | `dashboardAnalyticsV3`, `tradesList`, etc. | `rooms`, `activity` (already on main defaults) | **Additive** | All flags | Union `BackendV2FlagKeys` + env switches |
| `package.json` | P2/S2/E2 staging scripts, extended tests | `test:batch3-c2*`, `verify:c2-*` | **Additive** | All scripts | Merge scripts; Batch 3 fixed `test:livekit-phase0` → **tsx** — prefer Batch 3 runner if main still `node` (main currently `node` — re-validate livekit count after merge) |
| `supabase/staging/scripts/lib/project-guard.sh` | wp000e allowlist | Same pattern | Likely identical | Staging lock | Diff and take superset |
| `supabase/staging/scripts/lib/load-staging-env.mjs` | wp000e paths | May point fixtures root | **Structural** | Single loader | Normalize on `fixtures/wp000e/` + C2 plan path |
| `supabase/staging/fixtures/` | `wp000e/` subtree + gitignore | Root-level generators + plan + credentials | **Structural** | wp000e anchors | **Do not** duplicate manifests; nest C2 plan under wp000e or reference extends manifest |

### 4.2 Batch 3–only paths (merge = add)

~30 `lib/backendV2/*` modules (activity, trade rooms home, room messages), `app/community/page.tsx`, `app/notifications/page.tsx`, activity UI, C2 tests/scripts, docs 115–119 (rename on merge to **13x** series to avoid collision).

### 4.3 Main-only paths (must not lose)

~200+ paths: P2 analytics, trades V2, E2 integrations/settings/progression, messaging completion, most staging `e2-*`/`p2-*` scripts, docs 99–128.

### 4.4 Semantic risks after auto-merge

| Risk | Mitigation |
|------|------------|
| Duplicate messaging unread RPC | Main already suppressed when flags ON ([120](./120-c2-003-messaging-completion.md)) — do not reintroduce Batch 3 sidebar polls |
| Parallel room live subscriptions | Use Batch 3 `roomLiveSubscriptionRegistry`; teardown on logout (B3) + main `clearAllRoomSessions` |
| Activity 200-cap vs RPC pagination | Keep B3 repository branch on `backendV2.activity` |
| `room_access_denied` vs `not_participant` | Align with production RPC error strings (grep migrations) |

### 4.5 Regression tests post-merge (minimum)

`test:batch3-c2`, `test:batch3-c2-security`, `test:backend-v2`, `test:s2-005-integrated`, `test:e2-007-batch4`, `test:phase-h1`, `verify:c2-staging-auth`, `staging:wp000e-verify`, `staging:e2-007-verify`, `verify:c2-staging-rpc`, `npx tsc --noEmit`, `npm run build`.

---

## 5. Authoritative state ownership (post-integration intent)

| Domain | Intended owner | Duplicate risk after merge |
|--------|----------------|----------------------------|
| Session profile | `sessionBootstrap` cache + `UserProfileProvider` | Low if session flag ON |
| Trading accounts | `appDataCache` accounts | Low |
| Entitlements | `billingEntitlementClient` + profile slice | Low |
| AI credits | Server/BFF + profile fields | Medium — ensure no client write |
| Journal analytics | V3 RPC + caches when flagged | Legacy client aggregate when OFF |
| Financial summaries | V3 + financial invalidation hub | Prop firm legacy when RPC DB-blocked |
| Feed / profile | `feedBootstrap` + profile bootstrap repos | Profile REST trades tab parallel |
| Social engagement | Feed cache patches + `socialCacheInvalidation` | — |
| Messaging inbox | `messagingBootstrap` (default ON) | **Duplicate unread** if badge path restored |
| Conversation history | Thread bootstrap when `messageThreads` ON | Legacy REST when OFF |
| Global unread | Bootstrap `dm_unread_total` + local patch | Competing `get_conversation_unread_counts` |
| Messaging realtime | `messagingRealtimeSession` (main) | Must remain single subscription |
| Trade Room data | B3 home + room bootstrap caches | Main lacks B3 repos until merge |
| Room messages | B3 `roomMessagesPageRepository` | — |
| Room realtime | B3 `roomLiveChannelHub` | Logout must call B3 viewer teardown |
| Activity | B3 `activityBootstrapRepository` | Legacy 200-row SELECT when flag OFF |
| Extended tools | E2 caches + invalidation modules | Cleared via `e2Batch4` + `clearAppDataCache` |
| Settings | settings reconcile + session patch | — |
| Achievements / onboarding | progression reconcile | — |

**Required logout union (exact):** Keep main list ([128](./128-e2-007-batch4-closure-report.md) §6) **plus** Batch 3 `clearRoomCommunityCachesOnLogout`, `clearActivityBootstrapCache`, `clearTradeRoomsHomeBootstrapCache`; retain `resetMessagingRealtimeSession` and `loadGeneration` increment.

---

## 6. Consolidated database correction register

(Extends [128](./128-e2-007-batch4-closure-report.md) §10; production not queried.)

| ID | Object | Staging (confirmed) | Prod status | Staging-only vs shared | Min correction | iOS | Verify | Order |
|----|--------|---------------------|-------------|------------------------|----------------|-----|--------|-------|
| **P1-ROOM-001** | `rpc_v1_room_bootstrap_message_row` | Direct RPC callable; leak scenario **skipped** (no anchor row) | Shared migration definer | **Shared contract** | Add room membership/read predicate to WHERE | Compatible | Adversarial + fixture probe | **Before prod**; before room RTV |
| **P1-PROP-001** | `rpc_v1_prop_firm_bootstrap` → `trades` | permission denied | Unknown w/o prod auth | Likely shared function body | INVOKER-safe owner trade access | Same RPC | `staging:e2-001-verify` ok | Before prop flag RTV |
| **P1-PROF-001** | Profile bootstrap / `trades_public_read` | private cross-view denied | Unknown | Grant drift suspected | Least-privilege grant or RPC-only path | Uses RPCs | `staging:s2-batch2-verify` | Before profile flag ON |
| **P2-RT-001** | `conversation_member_preferences` publication | Not on `supabase_realtime` | Unknown | Forward migration | `alter publication ... add table` | dm-read channel | Cross-device RTV | After merge C2-003 |
| **P2-GRANT-001** | Broad table grants | Advisors / batch2 notes | Unknown | Staging drift risk | Trim authenticated grants | Both | Negative probes | Batch 5 hygiene |
| **P2-GRANT-002** | Broad RPC EXECUTE | 86 RPC inventory | Unknown | Staging drift | Explicit EXECUTE audit | Both | RPC matrix | With grants |
| **P2-COL-001** | Profile billing columns visible to guest | e2-005 verify noted | Unknown | RLS/policy | Column GRANT or view tighten | Review | Guest probe | PO security |
| **P2-FEED-001** | Feed rotating rank | Migrations not applied | Unknown | Shared | Apply forward migrations | Optional flag | feed bootstrap | Before `feedRotatingRank` |
| **P2-AI-001** | AI persistence / credits | BFF-mediated | Shared | RLS on privileged fields | No client UPDATE on credits | BFF | Negative tests | Ongoing |
| **P2-TOOLS-001** | Prop firm + analytics dependencies | As above | — | — | Ordered with P1-* | — | e2-007 orchestrator | — |

**Before integrated runtime acceptance (minimum):** P1-PROP-001, P1-PROF-001 (for flagged surfaces), P2-RT-001 (for DM read parity), fixture-backed **P1-ROOM-001** verification.

**Explicitly excluded as fix strategy:** blanket grants, unrestricted table access, SECURITY DEFINER widening without predicates.

---

## 7. Security release blockers

| Finding | Classification | Evidence |
|---------|----------------|----------|
| `rpc_v1_room_bootstrap_message_row` missing room membership in SQL predicate | **Critical release blocker** | Batch 3 [119](./119-batch-3-c2-009-closure.md) §4 migration analysis + adversarial contract tests |
| Cross-user notifications SELECT | Resolved on staging | `verify:c2-staging-auth` peerCount 0 |
| Anon room/activity bootstrap denied | Resolved | `42501` probes |
| Anon trade rooms home bootstrap allowed (empty members) | Staging contract | Documented discovery RPC — **not** treated as vuln |
| Guest billing columns on public profile | **High-priority / PO** | E2-005 staging note; not client-fixable |
| Prop firm RPC fail-closed to legacy | Staging config | No cross-user leak evidenced |
| Cross-user cache contamination | **Unverified** at browser | Source logout unions incomplete until merge |
| Previous-user realtime | **Unverified** browser | Main has teardown hooks; Batch 3 hub — merge RTV required |
| Staging-to-production isolation | **Partial** | `test:wp000d-isolation` pass; Vercel preview ↔ prod Supabase **MF-016** still PO |
| Broker/OAI/Stripe on staging | Mitigated when `TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS=disabled` | `stagingIntegrationEnv.ts` + tests |

---

## 8. Feature flag readiness (both trees @ `c368caba` + local)

Defaults from `lib/backendV2/flags.ts`: **feed + messages ON**; all others **OFF**.

| Flag | Main local typical (.env.local) | Batch 3 local typical | Consumer | DB ready? | Fallback | Runtime verify | Batch 5 staging proposal |
|------|--------------------------------|------------------------|----------|-----------|----------|----------------|---------------------------|
| `session` | ON | unchanged | Shell | Partial | REST profile | Main verified | ON |
| `dashboardAnalyticsV3` | ON | — | Dashboard | Partial grants | Client trades | Anchors OK | ON |
| `calendarAnalyticsV2` | ON | — | Calendar | Partial | Client | IU | ON |
| `tradesList` / `tradeJournalSummaryV2` | ON | — | Trades | RPC deployed | fullHistory | IU | ON |
| `messages` | ON (default) | ON | Inbox | OK | Legacy inbox | Verified | ON |
| `messageThreads` | ON (main .env.local) | — | DM thread | OK | REST | Main wired | ON after merge |
| `feedRotatingRank` | OFF | OFF | Feed rank | **P2-FEED-001** | v1 | OFF | OFF until migration |
| `profile` | OFF (tests expect OFF) | OFF | Profile tabs | **P1-PROF-001** | REST | DB-blocked bootstrap | OFF until grant |
| `propFirm` | ON | — | Prop firm | **P1-PROP-001** | Legacy fan-out | **Silent fallback** on staging | ON after DB fix |
| `rooms` | OFF | ON for browser RTV | Community | **FX** | Legacy sidebar | B3 partial browser | ON after fixtures |
| `activity` | OFF | ON for browser RTV | Notifications | OK RPC | 200 REST cap | B3 partial | ON |
| `roomPresence` / `explore` / `leaderboard` | OFF | OFF | Various | Mixed | Legacy | S2 partial | Selective ON |

**Flags silently falling back:** `propFirm` ON locally but RPC fails → legacy (documented).  
**Duplicate/conflicting:** None in flag keys; **doc number** collision 115–119 between trees.  
**No consumer:** `feedRotatingRank` without migration.

---

## 9. Staging isolation verification

| Check | Main | Batch 3 |
|-------|------|---------|
| Expected staging ref `vasclfbyzwlhngbiwiaq` | `project-guard.sh`, scripts, manifest | Same probes in verify scripts |
| Production `fobudrkniacatvilbofw` blocked | BLOCKED_REF in verify scripts | Same |
| External integrations disabled | Code + `test:wp000d-isolation` **23/23 pass** | Relies on same env pattern (not re-run wp000d on B3) |
| WP-000E anchors | `staging:wp000e-verify` **pass** (87 / 6769.73) | Uses same credentials file pattern |
| Broker/Stripe/OAI/LiveKit | Neutralized when staging disable flag set | PO: confirm B3 `.env.local` parity manually |

**Discrepancy:** Main `test:livekit-phase0` uses `node --test`; Batch 3 switched to `tsx --test` — merge may restore Batch 3 runner for alias resolution.

**Credentials:** Present only in gitignored fixture paths — **not** in Git index (verified via status).

---

## 10. Fixture readiness

| Asset | Status |
|-------|--------|
| WP-000E manifest + seed tooling (main) | **Executable** — `staging:wp000e-seed/verify`; anchors verified |
| Financial anchors | **87** trades, **6769.73** P&L, MF1-01 **250.50** — confirmed 2026-12-06 |
| C2 communication plan (Batch 3) | **Plan only** (`c2-communication-plan.json`) — rooms, notifications, conversations specified; **not applied** |
| Unified expansion implementation | **NOT READY** — two fixture directory layouts; merge required |
| `manifest.json` unsupported surfaces | Backtesting runs, live broker OAuth, billing webhooks, etc. — mocks or PO |

**Batch 5 needs persisted fixtures for:** Trade room membership + private room message anchor (**P1-ROOM-001** probe), moderation/revoke, activity pagination volume, cross-device unread (**P2-RT-001**), optional entitlement personas.

**Mocks sufficient for:** Broker import guards, backtest isolation, entitlement matrix unit tests, CSV parser units.

**Ordering:** Apply wp000e preserve anchors → add C2 room/notification rows per plan → run cleanup scripts → re-verify anchors.

---

## 11. Test and build results (this audit)

### Main (`/Users/TradeTraxs/Developer/trade-journal`)

| Command | Result |
|---------|--------|
| `npm run test:wp000d-isolation` | **23 pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| `npm run test:phase-h1` | **39 pass** |
| `npm run test:e2-007-batch4` | **25 pass** |
| `npm run test:s2-005-integrated` | **12 pass** |
| `npm run test:backend-v2` | **377 pass, 2 fail** — `profileBootstrap.profile.test.ts` expects `.env.local` **not** to hardcode `NEXT_PUBLIC_BACKEND_V2_PROFILE`; local dev file enables other flags (pre-existing **env fixture** mismatch, not merge blocker) |
| `npm run staging:wp000e-verify` | **Pass** |
| `npm run staging:e2-007-verify` | **Pass** (e2-001 **db_blocked** prop firm) |

### Batch 3 (`/Users/TradeTraxs/Developer/trade-journal-batch3-c2`)

| Command | Result |
|---------|--------|
| `npm run test:batch3-c2` | **35 pass** |
| `npm run test:batch3-c2-security` | **12 pass** |
| `npx tsc --noEmit` | **Pass** |
| `PORT=3001 npm run build` | **Pass** |
| `npm run verify:c2-staging-auth` | **Pass** (failed: 0) |
| `npm run verify:c2-staging-rpc` | **Pass**; `rpc_v1_room_bootstrap` **skipped** (no room id) |

**Integration safety:** No failing compile/build in either tree. `test:backend-v2` env assertion failures do **not** block merge but should be fixed or isolated before CI Batch 5 gate. **No test fixes applied** (audit constraint).

---

## 12. Outstanding runtime acceptance

| Area | After merge | Blocker |
|------|-------------|---------|
| Journal financial parity | Partial | Prop RPC DB |
| Dashboard / calendar V3 | Partial | Flags + grants |
| Trades list V2 pagination | Ready path | Browser HAR |
| Messaging send/read | Main complete source | DM read RT DB |
| Cross-device unread | **Blocked** | P2-RT-001 |
| Trade Rooms / activity | **Blocked** | Merge + fixtures |
| Financial tools E2 | Partial | Prop RPC |
| AI tools | Staging scripts pass | Browser |
| Logout / account switch | **Blocked** | Union RTV |

**Performance:** No authoritative cold/warm HAR for combined app; Batch 3 noted duplicate sidebar unread polls (pre-existing).

**Native iOS:** Regression required after DB contract changes affecting shared RPCs; no native changes in either tree.

---

## 13. Product decision register (consolidated)

| Topic | Web | Native | Blocks integration? | Blocks RTV? | Blocks prod? |
|-------|-----|--------|---------------------|-------------|--------------|
| Expired/free historical data access | Gates via `useProGate` | StoreKit rules | No | Partial | PO |
| Export/delete for expired tiers | BFF gated | Account repository | No | Partial | PO |
| Guest-visible billing columns | Readable on staging | N/A | No | No | **Yes** (security PO) |
| AI history via BFF vs `trade_ai_messages` | BFF path (E2-002) | Direct table read | No | No | No |
| CSV manual mapping phase | Auto-map | Manual phase | No | No | No |
| Backtests in achievements | Excluded in checklist query | PO | No | Partial | PO |
| Tradovate/Rithmic prod enable | **EXT off** | Flags | No | Yes | **Yes** |
| Room message row predicate | N/A | Uses bootstrap envelope | No | Yes | **Yes** |

---

## 14. Recommended Batch 5 execution sequence

1. **Preserve checkpoints (PO)** — Export patches or local commits on **both** branches; verify secrets excluded.  
   *Out:* Immutable snapshots. *Rollback:* Restore worktrees.

2. **Create integration branch (PO)** — From `web-modernization` at preserved state.  
   *Accept:* Branch builds.

3. **Merge Batch 3 worktree** — File-add for B3-only; manual merge on §4.1 overlap.  
   *Accept:* `tsc` + `test:batch3-c2` + `test:backend-v2` (env tests isolated).

4. **Resolve conflicts + combined regressions** — Script union; doc renumber Batch 3 reports to 13x.  
   *Accept:* Table in §4.5 green.

5. **DB correction review (PO + DBA)** — Approve P1/P2 register; no prod apply yet.

6. **Apply approved migrations/grants on staging only** — Including P1-ROOM-001, P1-PROP-001, P1-PROF-001, P2-RT-001.

7. **Security reverification** — `verify:c2-staging-auth`, room message leak probe with fixture anchor, guest billing probe.

8. **Fixture expansion (PO)** — Execute C2 plan preserving wp000e anchors.

9. **Staging flag matrix** — Enable rooms/activity/messageThreads/profile/propFirm per DB readiness.

10. **Integrated authenticated RTV** — Browser matrix §12.

11. **iOS compatibility sign-off** — Shared RPC contract review.

12. **Performance measurements** — HAR + realtime subscription counts.

13. **Backend regression burn-down** — Fix env-coupled tests; remaining MF items.

14. **Phase 2 closure + Phase 3 handoff** — After RTV gates.

**Dependency note:** Steps 6–8 may run in parallel after 5; step 10 requires 3+6+8 minimum.

---

## 15. Actions requiring product-owner approval

1. Authorize **local checkpoints** (both worktrees) before any merge.  
2. Authorize **Batch 3 → main integration** and doc renumbering policy.  
3. Authorize **staging-only database corrections** (especially **P1-ROOM-001**).  
4. Authorize **fixture expansion** (`c2-communication-plan.json` apply + anchor preservation).  
5. Decide **guest billing column** exposure (RLS).  
6. Approve **staging flag activation matrix** for integrated RTV.  
7. Confirm **production Supabase / Vercel** isolation audit (MF-016).  
8. Explicit **go / no-go** for integrated runtime acceptance and production release.

---

**Stop:** Await explicit authorization before Batch 5 implementation.

**Reference closure:** [128-e2-007-batch4-closure-report.md](./128-e2-007-batch4-closure-report.md) (Batch 4 integrated acceptance baseline).