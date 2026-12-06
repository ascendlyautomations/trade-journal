# 141 — I2-007 Phase 2 Backend Closure and Phase 3 Handoff

**Date:** 2026-12-06  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase2-integration`  
**Branch:** `phase2/backend-integration`  
**Closure checkpoint:** `1e3570a24fd55ea4d226f1e16f1a251ae1722530` (parent `ea1e5d59`)  
**Supersedes (for exit status):** implementation-era reports where contradicted by I2-003–I2-008 evidence  

**Update (I2-008):** Batch 5 independent audit **[142](./142-batch5-independent-integration-audit.md)**; targeted corrections and acceptance **[143](./143-i2-008-correction-report.md)**. Change Share hotfix merged at **`6cf23ee7`** (`70adea02`). Gates 6–7 remain **PARTIAL** / **NOT VERIFIED** where 143 states gaps.

---

## 1. Executive summary

Phase 2 **backend modernization implementation on the integration branch is complete**. Shared RPC consumers, cache/logout wiring, Batch 3 communication surfaces, extended tools reconciliation, staging corrections (I2-003), expanded fixtures (wp000f), and automated regression suites **pass** on commit `ea1e5d59`.

**Phase 2 backend program closure:** **CONDITIONALLY COMPLETE** — evidence supports beginning **Phase 3 visual refinement** under documented backend protection rules (§19).

**Production deployment readiness:** **NOT READY** — production migration execution, PO browser acceptance, native runtime parity, external integrations, forward migration batch, production flag rollout, and Change Share hotfix reconciliation remain **open**.

---

## 2. Final acceptance verdict (gates)

| # | Gate | Verdict | Remaining action |
|---|------|---------|------------------|
| 1 | Implementation completion | **PASS WITH DOCUMENTED CONDITIONS** | Enable flags in prod only per §13 ordering |
| 2 | Combined code integration | **PASS** | Push/deploy when authorized |
| 3 | Database readiness | **PASS WITH DOCUMENTED CONDITIONS** | Production migration preflight + apply (§7) |
| 4 | Security acceptance | **PASS WITH DOCUMENTED CONDITIONS** | Full browser auth matrix; prod grant parity |
| 5 | Financial consistency | **PASS WITH DOCUMENTED CONDITIONS** | MF-001 client path when analytics flags OFF |
| 6 | Authenticated web functional acceptance | **PARTIAL** | I2-008 16-route matrix **PASS**; full doc **138** RTV still open |
| 7 | Realtime acceptance | **NOT VERIFIED** | Dual-session DM + subscription counts |
| 8 | Cache and state ownership | **PASS** | Automated logout/switch tests |
| 9 | Performance acceptance | **PASS WITH DOCUMENTED CONDITIONS** | Flag ladder HAR; calendar bootstrap size |
| 10 | Native contract compatibility | **PASS** | Web RPC ⊆ iOS registry |
| 11 | Native runtime functional parity | **NOT VERIFIED** | TestFlight staging compare |
| 12 | Cross-platform synchronization | **NOT VERIFIED** | Mutable fixture cross-device RTV |
| 13 | External integration acceptance | **BLOCKED** | LiveKit real env; Stripe; brokers; AI |
| 14 | Readiness to begin Phase 3 | **PASS WITH DOCUMENTED CONDITIONS** | Observe §19 protection rules |
| 15 | Production deployment readiness | **FAIL** | §20 checklist incomplete |

---

## 3. Working-tree integrity (I2-007 §2)

| Artifact | SHA / status |
|----------|----------------|
| Integration branch | `phase2/backend-integration` |
| Integration HEAD (pre-closure doc commit) | `ea1e5d59` |
| I2-001 main checkpoint | `276a744a9abbb3c4bbff840f62fd0ccbebca4fad` (`web-modernization`) |
| I2-001 Batch 3 checkpoint | `bfa038b3e032983683fb6e6210032804a783672a` (`batch3/c2-communication-rooms`) |
| Integration merge commit | `09ec0a2f` (merge phase-2 reconcile) |
| Post-merge corrections | `cd6c81d2` (I2-003–005), `f2c2cc24` (stop tracking wp000f manifest), `ea1e5d59` (I2-006) |
| Diff vs main checkpoint | **92 files**, +7733 / −681 lines (integration scope only) |
| Untracked (expected) | `supabase/staging/fixtures/wp000f/manifest.json` (gitignored generated) |
| Credentials | `fixtures/.credentials.local.json` — **gitignored**, not in index |
| Sensitive captures | No HAR committed; probes output JSON only |

**Checkpoint branches:** Main and Batch 3 SHAs verified at I2-001; integration work does **not** modify those branches.

**Sensitive data containment:** Staging passwords exist only in local gitignored credentials. Removing files from the index does **not** erase git history; if credentials were ever committed historically, rotate staging passwords and use `git filter-repo` only under PO security review (no evidence of tracked credentials in current index).

**Change Share hotfix:** Cherry-picked to integration as **`6cf23ee7`** (source `70adea02` on `hotfix/browser-broadcast-source-switch`) — see **[143](./143-i2-008-correction-report.md)** §4. Production release branch merge still required before deploy.

---

## 4. Implementation package matrix (final)

Legend: **Impl** · **Wire** · **DB** · **Fn** · **Persist** · **RT** · **Auth** · **Perf** · **Native∆** · **Runtime**

### Batch 1 — Journal / analytics (P2-001–005)

| Pkg | Impl | Wire | DB | Fn | Persist | RT | Auth | Perf | Native∆ | Blockers |
|-----|------|------|----|----|---------|----|------|------|---------|----------|
| P2-001 | ✓ | ✓ | staging | auto | RPC | — | ✓ | partial | contract | Prod grants |
| P2-002 | ✓ | ✓ | ✓ | auto | V3 RPC | — | ✓ | **R** | partial | **Flags OFF default** |
| P2-003 | ✓ | ✓ | ✓ | staging | list v2 | — | ✓ | **R** | contract | Flags OFF |
| P2-004 | ✓ | ✓ | — | auto | bounded | — | ✓ | **R** | contract | Legacy cache when flags OFF |
| P2-005 | ✓ | ✓ | ✓ | auto | compare RPC | — | ✓ | partial | contract | Browser RTV |

### Batch 2 — Social (S2-001–005)

| Pkg | Impl | Wire | DB | Fn | Persist | RT | Auth | Perf | Native∆ | Blockers |
|-----|------|------|----|----|---------|----|------|------|---------|----------|
| S2-001 | ✓ | ✓ | partial | auto | feed v2 | — | ✓ | **R** | partial | **feedRotatingRank** forward SQL |
| S2-002 | ✓ | ✓ | ✓ | auto | tab RPCs | — | ✓ | partial | contract | profile flag OFF |
| S2-003 | ✓ | ✓ | partial | auto | stories | — | ✓ | partial | visual | Storage audit migrations |
| S2-004 | ✓ | ✓ | ✓ | auto | explore RPC | — | ✓ | partial | contract | explore flag OFF |
| S2-005 | ✓ | ✓ | ✓ | **12/12** tests | social | partial | ✓ | partial | contract | Browser RTV |

### Batch 3 — Communication (C2 / I2-002)

| Pkg | Impl | Wire | DB | Fn | Persist | RT | Auth | Perf | Native∆ | Blockers |
|-----|------|------|----|----|---------|----|------|------|---------|----------|
| C2-001–009 | ✓ | ✓ | **I2-003** | auto+probe | rooms/activity | partial | **P1-ROOM PASS** | partial | contract | rooms/activity flags OFF |
| Messaging RT reconcile | ✓ | ✓ | A03 | publication | DM prefs | **NOT VERIFIED** | ✓ | — | contract | Dual-browser |

### Batch 4 — Extended tools (E2-001–007)

| Pkg | Impl | Wire | DB | Fn | Persist | RT | Auth | Perf | Native∆ | Blockers |
|-----|------|------|----|----|---------|----|------|------|---------|----------|
| E2-001 | ✓ | ✓ | **I2-003 B02** | staging RPC | prop firm | — | ✓ | **R** | contract | propFirm flag OFF |
| E2-002–006 | ✓ | BFF/mock | partial | auto | AI/settings | — | ✓ | — | partial | OpenAI prod |
| E2-007 | ✓ | ✓ | staging | **25/25** | caches | — | ✓ | partial | contract | Integrated prod DB |

### Batch 5 — Integration acceptance (I2-001–007)

| Pkg | Status | Evidence |
|-----|--------|----------|
| I2-001 | ✓ | Checkpoints preserved |
| I2-002 | ✓ | [135](./135-i2-002-integration-report.md) |
| I2-003 | Applied staging | [136](./136-i2-003-database-correction-preparation.md), `staging:i2-003-verify` |
| I2-004 | Seeded staging | [137](./137-i2-004-staging-fixture-expansion-report.md) |
| I2-005 | Conditional | [139](./139-i2-005-functional-acceptance-report.md) |
| I2-006 | Conditional | [140](./140-i2-006-performance-native-parity-report.md) |
| I2-007 | Closure | This document |

---

## 5. Final backend architecture (implemented)

Authoritative detail remains in domain reports; this table is the **as-built** consumer map.

| Domain | Primary pages | Authoritative loader | Contract | Legacy fallback | Cache owner | RT owner |
|--------|---------------|----------------------|----------|-----------------|-------------|----------|
| Session | Shell / Navbar | `sessionBootstrap*` + `UserProfileProvider` | `rpc_v1_session_bootstrap` | profiles REST | `sessionBootstrapCache` | badges optional |
| Profile | `profile/[id]` | profile bootstrap repo | `rpc_v1_profile_bootstrap` | REST tabs | profile/social caches | — |
| Dashboard | `dashboard` | `useCachedTrades` **or** V3 repos | `analytics_dashboard_bootstrap_v3` | **client aggregation** | `appDataCache` | optional revision |
| Calendar | `calendar` | trade cache / daily range | `analytics_daily_range_bootstrap` | full history scan | `appDataCache` | — |
| Trades | `trades` | `ensureTradesLoaded` / list v2 | `trades_list_bootstrap_v2` | `trades_owner_rows` | `appDataCache` | — |
| Trade detail | `trade/[id]` | owner read RPC | `rpc_v1_trade_owner_read` | REST row | per-trade cache | — |
| Feed | `feed` | feed bootstrap repo | `rpc_v2_feed_bootstrap` / v1 | v1 | feed cache | — |
| Messages | `messages` | messaging v2 | `rpc_v2_messaging_bootstrap` | v1 | messaging caches | `MessagingRealtime` |
| Threads | `messages/[id]` | thread bootstrap | `conversation_thread_bootstrap` | REST | thread cache | conversation ch. |
| Trade Rooms | `community`, `room/[id]` | home + room bootstrap | `trade_rooms_home`, `room_bootstrap` | legacy SELECT guarded | room caches | `communityRoomLiveChannel` hub |
| Activity | `notifications` | activity bootstrap | `activity_bootstrap` | legacy 200 guarded | activity cache | notifications |
| Prop firm | `propfirm` | prop firm repo | `prop_firm_bootstrap` | page REST | financial caches | — |
| Financial tools | withdrawals, expenses | IMP-18 + bootstrap | mixed REST + prop RPC | client sums | financial caches | — |
| AI Analyst/Coach | analyst routes | BFF + guards | external/mock | — | AI caches | — |
| Settings/billing | `settings` | REST + reconcile | settings bootstrap partial | REST | settings caches | — |
| LiveKit | API routes | BFF session | protected routes | — | ephemeral | realtime AV |

**Logout:** `clearAuthState` clears messaging RT, E2 Batch4, activity, trade-rooms, room live hub ([135](./135-i2-002-integration-report.md)) — verified `test:phase2-integration`.

---

## 6. RPC and legacy dependency inventory (closure)

- **Registry:** 35 web `BackendV2RpcNames` ⊆ 51 iOS RPC enum (`staging:i2-006-rpc-parity`).
- **Staging inventory export:** `supabase/staging/artifacts/wp000e-staging-rpc-inventory.txt` (86 overload rows).
- **Legacy still intentional:** `rpc_v1_trades_owner_rows` for analytics history when flags OFF; guarded legacy SELECT fallbacks in rooms/activity **reject auth errors** (`test:batch3-c2-fallback-safety`).
- **Unused wrappers:** None identified for removal in closure — compatibility retained for iOS and rollback.
- **Forward SQL not on staging/prod:** see [98](./98-proposed-staging-forward-migration-manifest.md) (18 repo files after prod ledger max).

Full per-RPC matrix: [03-rpc-inventory](./03-rpc-inventory.md) — **status column superseded by §5–6 here and I2-003 staging apply.**

---

## 7. Database correction register (I2-003)

| ID | Root cause | Correction | Staging | Verified | Prod migration |
|----|------------|------------|---------|----------|----------------|
| P1-ROOM-001 | Message row over-fetch | B01 predicate + definer | **Applied** | `verify:c2-room-message-row` | **Candidate** B01 → `supabase/migrations/` |
| P1-PROP-001 | Prop bootstrap grants | B02 SECURITY DEFINER | **Applied** | `e2-001`, `i2-003-verify` | **Candidate** B02 |
| P1-PROF-001 | trades_public_read | A02 grants | **Applied** | `i2-003-verify` | Staging-only column reconcile review |
| P2-RT-001 | DM prefs realtime | A03 publication | **Applied** | `i2-003-verify` | Safe if missing on prod |
| Table/column grants | Staging drift | A01/A02 | **Applied** | probes | Staging-only |
| EXECUTE hardening | Staging bootstrap 008 | staging bootstrap | Applied earlier | P2-001 | Prod preflight |

**Unresolved security:** None confirmed post-I2-003 on staging probes. **Unverified:** full browser matrix.

**Forward migrations (batch C):** Feed rank, AI coach tables, insights — **[98](./98-proposed-staging-forward-migration-manifest.md)** — **not applied** in Phase 2 closure.

---

## 8. Production migration candidate manifest (preparation only — DO NOT EXECUTE)

| Order | Candidate | Source | Preconditions | Staging result | iOS |
|-------|-----------|--------|---------------|----------------|-----|
| 1 | P1-ROOM-001 | `i2-003/B01-*.sql` | Room RPC deployed | Pass | Compatible |
| 2 | P1-PROP-001 | `i2-003/B02-*.sql` | Prop RPC exists | Pass | Compatible |
| 3 | P2-RT-001 | `i2-003/A03-*.sql` | Realtime enabled | Pass | Compatible |
| 4–21 | Forward features | `supabase/migrations/20261128*`+ | Fresh prod preflight | **Not applied** | Per-file in [98](./98-proposed-staging-forward-migration-manifest.md) |

**Requirement:** Authorized production schema diff before any apply. **No production queries in I2-007.**

---

## 9. Security acceptance (consolidated)

| Area | Status |
|------|--------|
| Staging isolation `vasclfbyzwlhngbiwiaq` | **Resolved** |
| Room private message row | **Resolved** (probe) |
| Prop firm bootstrap scoping | **Resolved** (post B02) |
| Messaging membership / thread gate | **Contract verified** (tests) |
| LiveKit BFF session | **Resolved** (route tests) |
| Cache isolation on logout | **Resolved** (tests) |
| Private media / stories | **Partial** — storage forward migrations |
| Browser end-to-end auth | **Unverified** |
| Production grant parity | **Unverified** |

---

## 10. Financial consistency acceptance

| Surface | Evidence | Status |
|---------|----------|--------|
| WP-000E anchors | 87 / **6769.73** / MF1-01 **250.50** | **PASS** (`staging:wp000e-verify`, I2-006) |
| Dashboard V3 RPC | Matches anchors | **PASS** |
| Calendar / client path | MF-001 risk when flags OFF | **CONDITIONAL** |
| Prop firm / payouts / expenses | RPC + IMP-18 presentation | **CONDITIONAL** — flag OFF default |
| Leaderboard | Server bootstrap | **NOT VERIFIED** browser |

**MF-001:** Server contracts adopted; **client rollups remain** when `dashboardAnalyticsV3` OFF — **release blocker for flag-OFF prod**, not for Phase 2 code completeness.

---

## 11. Native iOS parity (final)

| Class | Count (summary) |
|-------|-----------------|
| Shared contract verified | Journal, messaging, feed, rooms RPCs |
| Partial (flag/default) | Session, dashboard V3, calendar V2, threads, profile |
| Visual deferred Phase 3 | MobileWeb*, chart chrome, IMP pass-1 polish |
| Native runtime verified | **None** in Phase 2 |
| Cross-platform sync verified | **None** |

Detail: [140](./140-i2-006-performance-native-parity-report.md), [02](./02-ios-web-parity.md) (static audit).

---

## 12. Performance baseline (final)

Consolidated in [107](./107-phase-2-performance-baseline.md).

| Evidence | Result |
|----------|--------|
| RPC legacy vs V2 bytes | **~144 KB → ~16.5 KB** dashboard path; trades p1 **~33 KB** |
| Browser prod local headings | Warm **~74–101 ms** medians |
| Calendar RPC payload | **~106 KB** month — bottleneck |
| Realtime subscription counts | **Not measured** |
| Overall % improvement | **Not claimed** (no legacy browser HAR) |

---

## 13. Feature flag rollout matrix (definitive web)

| Flag | Default | Staging RTV | Consumer | Prod proposal | Class |
|------|---------|-------------|----------|---------------|-------|
| `feed` | ON | ON | feed page | ON | Ready |
| `messages` | ON | ON | messages | ON | Ready |
| `session` | OFF | ON* | shell | Wave 1 | Ready w/ deps |
| `dashboardAnalyticsV3` | OFF | ON* | dashboard | Wave 1 | Ready w/ deps |
| `tradesList` | OFF | ON* | trades | Wave 2 | Ready w/ deps |
| `calendarAnalyticsV2` | OFF | ON* | calendar | Wave 2 | Ready w/ deps |
| `messageThreads` | OFF | ON* | threads | Wave 2 | Ready w/ deps |
| `propFirm` | OFF | ON* | propfirm | Wave 2 | Ready post B02 prod |
| `rooms`, `activity` | OFF | ON* | community/notifications | Wave 3 | RTV pending |
| `feedRotatingRank` | OFF | OFF | feed v2 rank | Retain OFF | **Blocked** — forward SQL |
| `profile`, `explore`, `leaderboard` | OFF | partial | respective routes | Wave 3 | RTV pending |

\*Recommended local overrides for PO RTV ([139](./139-i2-005-functional-acceptance-report.md)); **not** committed.

**iOS:** ~20 flags ON in Release — web defaults **intentionally conservative** until PD-FLAGS-PROD rollout ([08-product-decisions](./08-product-decisions.md)).

---

## 14. External integrations

| Integration | Automated | Live | Prod block |
|-------------|-----------|------|------------|
| LiveKit voice/broadcast/OBS | **153** tests | No | Yes |
| Change Share hotfix | Separate worktree | No | **Merge decision** |
| Tradovate/Rithmic | Unit tests | No | Yes |
| Stripe/Apple | Entitlement tests | No | Yes |
| OpenAI | Mock/BFF | No | Yes |
| Email/push | — | No | Yes |

---

## 15. Product decisions (unchanged register)

Reconcile [08-product-decisions](./08-product-decisions.md). **PD-FLAGS-PROD** blocks production Backend V2 rollout ordering. **PD-RITHMIC** blocks prod broker UI. Free/expired historical access, export/delete, AI history entitlement — **still PO decisions**; not auto-resolved in I2-007.

---

## 16. Actionable findings closed in Phase 2

All independently actionable items in scope were addressed in P2–I2-006 (logout caches, flag test isolation, room probe, prop definer, wp000f seeds, performance harness). **No additional web-only defect required code change in I2-007.**

---

## 17. Regression results (I2-007 run)

| Command | Result |
|---------|--------|
| `TRADETRAXS_ENV=staging npm run staging:wp000e-verify` | **PASS** |
| `staging:i2-003-verify` | **PASS** |
| `staging:i2-004-verify` | **PASS** |
| `staging:i2-006-probes` / `staging:i2-007-closure` | **PASS** |
| `test:backend-v2` | **379/379** |
| `test:phase2-integration` | **6/6** |
| `test:batch3-c2` | **35/35** |
| `test:batch3-c2-security` | **12/12** |
| `test:wp000d-isolation` | **23/23** |
| `test:e2-007-batch4` | **25/25** |
| `test:s2-005-integrated` | **12/12** |
| `test:s2-003-stories` | **7/7** |
| `test:analytics-phase1b` | **43/43** |
| `test:livekit-phase0` | **153/153** |
| `npx tsc --noEmit` | **PASS** |
| `TRADETRAXS_ENV=staging npm run build` | **PASS** |

**Not run / not available:** cross-device messaging RTV, dedicated conversation-thread browser E2E, production smoke.

---

## 18. Phase 3 presentation backlog (excerpt)

Organize full Pass 1 IMP checklists under each route — **do not implement in Phase 2.**

| Route | Presentation / interaction | Priority | Blocks release? |
|-------|---------------------------|----------|-----------------|
| Global shell | Sidebar collapse, light/dark/OG contrast (IMP-01.x) | P1 | No |
| `/dashboard` | Chart sizing, toolbar (IMP-02*) | P2 | No |
| `/trades`, `/trade/[id]` | MobileWeb parity, detail layout (IMP-03*) | P2 | No |
| `/calendar` | Year view, contrast (IMP-03E*) | P2 | No |
| `/messages` | Column layout PD-MSG-COLS | P3 | No |
| `/feed` | Width PD-FEED-WIDTH, clip cards | P2 | No |
| `/community` | Room workspace polish (IMP-10*) | P2 | No |
| Settings | Membership/billing presentation (IMP-12*) | P2 | No |

**Category F (prod acceptance):** migrations §8, flags §13, browser RTV, native runtime, external integrations.

---

## 19. Phase 3 backend protection rules

Phase 3 **must preserve:**

1. RPC names and payloads in `lib/backendV2/versioning.ts` / shared migrations.  
2. Financial semantics — consume V3 / daily-range / trade summary RPCs; no new client rollups for dashboard KPIs.  
3. Authorization — no widening legacy fallbacks on auth errors.  
4. Entitlement gates (`requireProEntitlement`, billing matrices).  
5. Cache ownership per [06-state-ownership](./06-state-ownership.md) — update §4 here on conflict.  
6. Targeted mutation invalidation ([06-mutation-impact-matrix](./06-mutation-impact-matrix.md)).  
7. Realtime hub refcount patterns for rooms/messaging.  
8. Logout + account-switch cleanup (`clearAuthState` union).  
9. Staging isolation guards (`tradetraxsRuntimeIsolation`).  
10. Native read-only reference — no `native-ios/` edits.

**Forbidden in Phase 3:** full-history downloads for dashboard/calendar; duplicate session stores; global cache nukes on single-field edits; production Supabase URL without guards.

---

## 20. Production release checklist (preparation — not executed)

1. Phase 3 visual sign-off on critical routes.  
2. PO decisions PD-FLAGS-PROD + entitlements.  
3. Fresh **production** schema/migration preflight (no replay of 512 migrations — baseline diff).  
4. Apply §8 candidates in order with rollback SQL ready.  
5. Merge **Change Share hotfix** (`6cf23ee7`) to **release** branch (integrated on `phase2/backend-integration`) or document waiver.  
6. Native TestFlight against prod-bound RPCs post-migration.  
7. Staged Vercel env flag rollout per §13.  
8. External integration enablement per §14.  
9. Post-deploy smoke: login, dashboard, trades, messages, room join.  
10. Monitoring + rollback triggers (flag OFF + migration containment).

**Backend readiness ≠ deploy authorization.**

---

## 21. State ownership and mutations (final pointer)

Reconcile at implementation level via tests: `phase2Integration.logout`, `e2Batch4Wiring`, `socialCacheInvalidation`, `progressionMutationReconciliation`. **Authoritative registries:** [06-state-ownership](./06-state-ownership.md), [06-mutation-impact-matrix](./06-mutation-impact-matrix.md) — treat Batch 4 + I2-002 logout union as **final Phase 2 state** unless a later defect amends them.

---

## 22. Final checkpoint

| Field | Value |
|-------|-------|
| Branch | `phase2/backend-integration` |
| Parent (I2-006) | `ea1e5d59` |
| **Closure commit** | **`1e3570a2`** |
| Push | **Not performed** |
| Remaining untracked | `wp000f/manifest.json` (ignored) |

Suggested message: `feat(phase-2): finalize integrated backend modernization and acceptance`

---

## 23. Next recommended action

**Authorize Phase 3 visual implementation** on the integration branch (or a Phase 3 branch cut from closure SHA) **with §19 protection rules enforced.**

In parallel (PO): execute doc **138** browser Pass 1, decide **Change Share hotfix** merge, approve **production migration preflight**, and schedule **PD-FLAGS-PROD** rollout — required before production deployment readiness can move from **FAIL** to **PASS**.

**Stop — Phase 2 backend closure complete (superseded for acceptance status by I2-008 [143]). Await authorization before Phase 3 implementation.**