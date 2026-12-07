# Audit 08 — Master Findings Register

**Update (2026-12-07, P3-000):** Phase 3 worktree `trade-journal-phase3` @ **`b7452ac8`**; visual baseline + roadmap — [144-p3-000-phase-3-preparation-report.md](./144-p3-000-phase-3-preparation-report.md). **Stop before Batch 1** until PO approves baseline.

**Update (2026-12-06, I2-008):** Batch 5 audit **142**; corrections **143** — hotfix **`6cf23ee7`**, Phase 3 staging flag ladder, 16-route authenticated browser matrix **PASS**, MF-001 **mitigated under ladder**; dual-session realtime and full **138** matrix **open** — [143-i2-008-correction-report.md](./143-i2-008-correction-report.md).

**Update (2026-12-06, I2-007):** Phase 2 **backend program conditionally complete** — integration branch closure doc **141**; production deployment **FAIL** until migrations, browser RTV, native runtime, external integrations, and PD-FLAGS-PROD; Phase 3 visual work **authorized** under backend protection rules §141-19.

**Update (2026-12-06, I2-006):** Repeatable RPC performance probes + prod-local browser heading timings; primary financial anchors **PASS**; legacy owner-rows **~144 KB** vs V3 dashboard path **~16.5 KB**; calendar bootstrap **~106 KB** remains hotspot; native runtime **not executed** — [140-i2-006-performance-native-parity-report.md](./140-i2-006-performance-native-parity-report.md). Performance baseline updated [107](./107-phase-2-performance-baseline.md).

**Update (2026-12-06, I2-005):** Staging I2-003 applied; wp000f seeded; P1-ROOM-001 **PASS** on authenticated probes; combined regression **PASS**; browser E2E **not verified** — [139-i2-005-functional-acceptance-report.md](./139-i2-005-functional-acceptance-report.md).

**Update (2026-12-06, I2-004):** Consolidated staging fixture expansion package `wp000f:v1` (SQL build + preflight pass; **apply gated** on `WP000F_EXPAND_CONFIRM=yes`) — [137-i2-004-staging-fixture-expansion-report.md](./137-i2-004-staging-fixture-expansion-report.md). I2-005 runtime guide [138](./138-i2-005-runtime-fixture-guide.md). **I2-003 DB corrections prepared [136] but not yet applied on staging** — RTV still blocked on PO apply.

**Update (2026-12-06, I2-002):** Combined `phase2/backend-integration` worktree — Batch 3 C2 merged into main checkpoint; logout union, flag test isolation, fixture layout consolidated — [135-i2-002-integration-report.md](./135-i2-002-integration-report.md). Original checkpoint branches unchanged.

**Update (2026-12-04, E2-007):** Batch 4 integrated acceptance — `e2Batch4CacheInvalidation`, `staging:e2-007-verify`, prop firm H1 test import fix, phase-H1 trades ownership assertion; consolidated DB register P1-PROP-001 / P1-PROF-001 / P1-ROOM-001 — [128-e2-007-batch4-closure-report.md](./128-e2-007-batch4-closure-report.md). **Batch 4 client complete; integrated prod rollout blocked on §10 DB plan.**

**Update (2026-12-04, E2-006):** User progression mutation reconciliation (achievements, streaks, getting-started refresh, profile tab cache) wired to trade/import/settings mutations; `useUserAchievements` duplicate-fetch fix — [127-e2-006-implementation-report.md](./127-e2-006-implementation-report.md).

**Update (2026-12-04, E2-005):** Settings profile/privacy/subscription mutation reconciliation, profile save guard, billing client logout cleanup, affiliate repository on settings tab — [126-e2-005-implementation-report.md](./126-e2-005-implementation-report.md). Guest-visible profile billing columns on staging flagged for RLS/PO review (no DB change in package).

**Update (2026-12-04, E2-004):** Broker integrations session cache, link-eligible account loader, import stale-guard, and unified import reconciliation (broker + CSV + dashboard batch) — [125-e2-004-implementation-report.md](./125-e2-004-implementation-report.md). Tradovate preview/confirm and broker OAuth fixtures remain **PO**; Rithmic web prod gate unchanged (**MF-019**).

**Update (2026-12-04, E2-001):** Prop firm V2 client wiring + financial invalidation complete — [122-e2-001-implementation-report.md](./122-e2-001-implementation-report.md). Staging `rpc_v1_prop_firm_bootstrap` still **permission denied for table trades** (MF / P1-PROP-001 class); legacy fallback required on staging until DB grant/definer fix (PO).

**Date:** 2025-11-30

**Consolidated ID:** `MF-###` maps one or more original IDs to a single implementation theme.

**Evidence:** Runtime verified · Source verified · Contract verified · Historical measurement · Partially verified · Suspected · Blocked · Product decision required

---

## Consolidated finding index

| MF ID | Title | Orig IDs | Sev | Evidence | Work package | Status |
|-------|-------|----------|-----|----------|--------------|--------|
| MF-001 | Journal analytics not server-authoritative | P-01, P-02, RF-002, RF-005, RTV-05, RTV-06 | P0 | Source verified | WP-030–032 | Open |
| MF-002 | Unbounded trades journal load | P-04, RF-001, RTV-11 | P0 | Source verified | WP-033 | Open |
| MF-003 | Dual journal data ownership | ST-001, SM-001, F-05 | P0 | Source verified | WP-030, SR-B2 | Open |
| MF-004 | Session/bootstrap duplication | P-10, RF-008, F-05 | P1 | Source verified | WP-020 | Open |
| MF-005 | DM thread legacy path | P-05, RTV-08 | P1 | Partially verified | WP-051 | Open |
| MF-006 | Community/rooms scale | P-06, RF-010, RTV-13, F-09 | P1 | Source verified | WP-080–082 | Open |
| MF-007 | Feed engagement fragmentation | ST-003, ST-011, SM-020 | P0 | Source verified | WP-061, WP-063 | Open |
| MF-008 | Design token / light mode debt | UX-011–016, UX-030 | P1 | Source verified | WP-010 | Open |
| MF-009 | Responsive dual-breakpoint cliff | UX-020, UX-021 | P2 | Partially verified | WP-042, RTV | Open |
| MF-010 | Realtime scatter | F-02, ST-014, P-17, RT-004–008 | P2 | Source verified | WP-022, WP-063 | Open |
| MF-011 | Settings monolith | P-14, F-03 | P2 | Source verified | WP-100 | Open |
| MF-012 | Profile/summary parity | P-03, P-18, RTV-07 | P1 | Partially verified | WP-071 | Open |
| MF-013 | Explore/activity/leaderboard gaps | P-07, P-08, RF-012, RTV-10 | P2 | Source verified | WP-072, WP-110 | Open |
| MF-014 | Feed rank v2 OFF | P-09, RTV-09 | P2 | Suspected | WP-060 | Open |
| MF-015 | Messaging unread sync | SM-031, ST-031 | P0 | Source verified | WP-052 | Open |
| MF-016 | Staging/prod isolation unknown | SEC-ENV-001 | P1 | Partially verified | WP-000B/C/D | **Partial** — DB baseline verified [96](./96-staging-schema-parity-verification.md); Vercel branch env + guards **uncommitted** [91](./91-environment-and-integration-verification-matrix.md); live preview **not** staging-connected until redeploy |
| MF-017 | Admin UI client gate | SEC-002 | P1 | Suspected | WP-110, RTV | Open |
| MF-018 | Multi-tab cache | ST-008, SEC-081 | P1 | Suspected | WP-021 | Open |
| MF-019 | Rithmic web readiness | P-11, SEC-060 | P1 | Product decision | PD-RITHMIC, WP-102 | Open |
| MF-020 | iOS-only flags on web | dashboardAnalyticsV3, calendarAnalyticsV2 (03-flag) | P0 | Contract verified | WP-030 (web flags TBD) | Open |
| MF-021 | Client auth gates only | F-01, SEC-001 | P2 | Source verified | Document | Accepted risk |
| MF-022 | Performance unmeasured | RF-004, RTV-03, no HAR | P1 | Blocked | WP-000, WP-002 | Open |
| MF-023 | Monolith page files | RF-003, RF-010, F-03 | P1 | Source verified | WP-033+, WP-082 | Open |
| MF-024 | Trade mutation propagation gaps | SM-001, SM-010 | P1 | Partially verified | WP-034 | **Partial** — broker/CSV import + trade invalidation → achievements (E2-004/006/007 [128](./128-e2-007-batch4-closure-report.md)); payout/settings paths documented |
| MF-025 | Stories cross-device | SM-025 | P2 | Source verified | WP-062 | Open |
| MF-026 | Backtest web chart depth vs native | — | P2 | Source verified | IMP-12B | Open (Pass 3) |
| MF-027 | Web AI Analyst lacks `trade_ai_messages` history | IMP-12A parity | P1 | Mitigated (E2-002) | [123](./123-e2-002-implementation-report.md) | **Mitigated** — BFF trade messages + `persist-turn` reconcile; `trade_ai_messages` not read directly on web |
| MF-028 | Achievements page owner actions (inline vs iOS overflow) | IMP-12C | P2 | Source verified | IMP-12C P2 | Open |
| MF-029 | Dashboard/iOS win-loss streak semantics vs `/streaks` winning streak (break-even) | IMP-12D | P1 | Source verified | IMP-12D P3 | Open |
| MF-030 | iOS CSV manual mapping phase vs web auto-map only | IMP-12E | P2 | Source verified | IMP-12E P3 | Open |
| MF-031 | Desktop sidebar Payouts href → affiliate `/payouts` + active-state trap on `/withdrawals` | IMP-13A | P0 | Source verified | IMP-13B | **Fixed** — PO RTV pending |

---

## Detail records (representative)

### MF-001 — Journal analytics not server-authoritative

| Field | Value |
|-------|-------|
| Original | P-01, P-02, RF-002, RF-005, RTV-05/06 |
| Root cause | Web derives dashboard/calendar from `appDataCache` trades; V3/V2 RPCs unused |
| Current | Client aggregation; semantics drift vs iOS |
| Desired | RPC-first metrics; revision invalidation |
| Files | `dashboard/page.tsx`, `DashboardCharts.tsx`, `calendar/page.tsx`, `appDataCache.ts` |
| Deps | WP-030 loader; deployed RPCs RTV-02 |
| iOS risk | Low if SQL unchanged |
| Verify | Analytics parity matrix before prod |

### MF-002 — Unbounded trades journal load

| Field | Value |
|-------|-------|
| Original | P-04, RF-001, RTV-11 |
| Root cause | `useCachedTrades({ fullHistory: true })` on trades page |
| Desired | `rpc_v1_trades_list_bootstrap_v2` pagination |
| Files | `trades/page.tsx`, `appDataCache.ts` |
| Deps | MF-001 coord; consumers audit for raw trades |
| Verify | T2/T3 dataset RTV; request count |
| **P2-003 (2026-12-04)** | **Mitigated on `/trades`** when `tradesList` + `tradeJournalSummaryV2` ON — see [111](./111-p2-003-implementation-report.md). |
| **P2-004 (2026-12-04)** | Dashboard/calendar/scorecard/analyst/withdrawals retire automatic full-history where flags ON — see [112](./112-p2-004-implementation-report.md) §4 for justified remainder. |
| **P2-005 (2026-12-04)** | Owner comparison RPC wired; psychology V2 scope; analyst on-demand pagination — [113](./113-p2-005-implementation-report.md). FIND-03A-010 comparison placeholder **closed** for owner trades. |

### MF-007 / MF-014 / MF-015 — S2-001 (2026-12-04)

| MF | S2-001 outcome |
|----|----------------|
| MF-007 | Feed RPC path hydrates engagement from bootstrap (no per-page `fetchFeedEngagementMaps` when `feed` ON). Profile/detail parallel stores remain. |
| MF-014 | `rpc_v2_feed_bootstrap` + impression tables on staging; web integration behind `feedRotatingRank` (default OFF). |
| MF-015 | `rpc_v2_messaging_bootstrap` inbox + `dm_unread_total` badge patch verified; `messageThreads` still OFF. |
| **S2-002–005 (2026-12-04)** | Profile tab RPC pagination, explore bootstrap wiring, social cache invalidation on follow — [116](./116-s2-batch2-implementation-report.md). Staging `rpc_v1_profile_bootstrap` blocked by `trades_public_read` grant debt (tab posts RPC OK). |

### MF-016 — Staging isolation (BLOCKER)

| Field | Value |
|-------|-------|
| Original | SEC-ENV-001 |
| Status | **Partially verified (2025-12-02)** — authorized staging branch `vasclfbyzwlhngbiwiaq` confirmed empty; schema restore **blocked on local DB URLs**; Vercel Preview → prod Supabase still **unverified** |
| WP | WP-000, WP-000A, WP-000B — [95](./95-wp-000b-staging-schema-restoration-report.md) |

---

## Deferred / explicit non-action

| Original | Reason |
|----------|--------|
| P-13 `/chat` legacy | WP-110 low priority |
| F-06 doc drift | Doc fix only |
| UX-021 ultrawide rails | PD-FEED-WIDTH |
| BLK-* items | Separate migration program |

---

## Traceability matrix (original → MF)

| Audit | IDs | MF |
|-------|-----|-----|
| 01 F-01–F-09 | various | MF-003–007, 011, 021, 023 |
| 02 P-01–P-18 | all mapped in table | MF-001–015, 012–014 |
| 03 RTV-01–15 | | MF-001–002, 004–006, 012–014, 022 |
| 04 RF-001–012 | | MF-001–002, 004, 006, 013, 022–023 |
| 05 UX-* | | MF-008–009 |
| 06 ST-*, SM-* | | MF-003, 007, 010, 015, 018, 024–025 |
| 07 SEC-*, BLK-*, MOD-* | | MF-016–021; BLK stays blocked |

**Count:** 25 consolidated themes covering **all actionable** audit IDs; remaining UX/ST sub-IDs roll into parent MF or WP acceptance checklists.

---

## IMP-14 Profile implementation notes (2025-12-01)

| Ref | Theme | Evidence | Status |
|-----|-------|----------|--------|
| IMP-14C-01 | Desktop empty trade screenshot square (IMP-14A-F008 / MF-008) | Source + browse UI | **Mitigated** IMP-14C — compact no-media cards under `[data-tt-profile-v2]` |
| IMP-14C-02 | Profile tab browse light contrast (IMP-14A-F001) | Scoped V2 tokens | **Partial** — gallery cards; detail modals/menus still legacy |
| IMP-14D-01 | Profile Stats/Calendar legacy glass | Source + V2 CSS | **Mitigated** — stats + calendar under `[data-tt-profile-v2]` |
| IMP-14D-02 | Eager stats bootstrap (IMP-14A-F004) | Unchanged load path | **Open Pass 3** — presentation only in 14D |
| IMP-14E-01 | Profile pinned strip / iOS RPC vs web column pins (IMP-14A-F006) | Source verified | **Mitigated UI** — in-tab pins; **Open** unified persistence Pass 3 |
| IMP-14E-02 | Achievements Featured section vs PO in-tab pins | Removed strip 14E | **Mitigated** |
| IMP-14F-01 | Profile social chrome legacy glass (header, follow modal, overflow) | V2 `profileV2Interactions.css` | **Partial** — trades/clip overflow + detail modals legacy |
| IMP-14F-02 | Interaction RTV (follow, block, share, menus, themes) | Not executed 14F | **Open** — P2-PR-007/010 |
| IMP-14G-01 | Mobile Calendar tab visible then redirected | Fixed 14G picker | **Mitigated** |
| IMP-14G-02 | Profile Pass 1 “verified” without browser matrix | 14G honesty | **Open** — Pass 2 RTV |
| IMP-14G-03 | `PROFILE_TAB_STRIP_ORDER` vs `ProfileTabs` DOM order | Source audit | **Open** P2-PR-009 |

---

## IMP-15 Feed implementation notes (2025-12-01)

| Ref | Theme | Evidence | Status |
|-----|-------|----------|--------|
| IMP-15B-01 | Feed shell `tt-phase1-dark` on web (MF-008) | Source verified | **Mitigated** IMP-15B–15E — canvas + all feed card types V2 on web |
| IMP-15B-02 | Viewport-only 1280px rail | Source verified | **Mitigated** — container query + `useFeedDiscoveryRailEligible` |
| IMP-15C-01 | Feed trade card light contrast / glass (MF-008 subset) | Source verified | **Mitigated** IMP-15C — scoped card; engagement icons open |
| IMP-15C-02 | Empty screenshot media reserved space | Source verified | **Mitigated** — no media node without `image_url` |
| IMP-15C-03 | Linked clip only in footer (not on-image) | Source verified | **Mitigated** — overlay when screenshot present |
| IMP-15D-01 | Post/achievement cards legacy glass on web feed | Source verified | **Mitigated** IMP-15D — `tt-feed-v2-social-card` shell |
| IMP-15D-02 | Text post empty media frame risk | Source verified | **Mitigated** — `feedProfilePostHasVisualBody` gating |
| IMP-15D-03 | Achievement double-chrome (nested glass card) | Source verified | **Mitigated** — `AchievementCard` `feedV2` nested surface |
| IMP-15E-01 | Desktop clips filter used timeline cards not pager | Source verified | **Mitigated** — desktop `MobileWebClipsPager` variant |
| IMP-15E-02 | Feed reel cards legacy glass | Source verified | **Mitigated** — V2 `FeedReelCard` shell |
| IMP-15E-03 | Stale pager `play()` after fast scroll | Source verified | **Mitigated** — `playbackGeneration` guard |
| IMP-15F-01 | Engagement bar Light contrast (P2-Feed-005) | Source verified | **Mitigated** — `surface="feed-v2"` Lucide + tokens |
| IMP-15F-02 | MF-007 engagement store fragmentation | Source verified | **Mitigated (Batch 2)** — Feed V2 bootstrap + `tradeSocialCache` hub for profile/reels/trade detail; UI `likesByPost` as projection — [119](./119-s2-005-batch2-completion-report.md) |
| IMP-15F-03 | Comment composer legacy slate on feed modals | Source verified | **Mitigated** — `tt-feed-v2-comments-section` |
| IMP-15G-01 | Story like button missing on web | Source verified | **Mitigated** — `toggleStoryLike` + reply row heart |
| IMP-15G-02 | Owner story analytics missing on web | Source verified | **Mitigated** — `StoryAnalyticsSheet` + `rpc_v1_story_insights` on demand |
| IMP-15G-03 | Unviewed vs viewed story rings | Source verified | **Mitigated** — `authorHasUnviewedStories` on carousel |
| IMP-15G-04 | DM-referenced story viewer | Source verified | **Mitigated (S2-003)** — `DmReferencedStoryViewer` + `loadDmReferencedStory`; `/story/[id]` route retained for deep links — [117](./117-s2-003-implementation-report.md) |
| IMP-15G-05 | Video story timer uses fixed 7s | Source verified | **Open** — Pass 3 duration from metadata |
| IMP-15H-01 | Web story editor chrome / compose parity | Source verified | **Mitigated** — `StoryCreateWorkspace` + unified publish path |
| IMP-15H-02 | Video overlays not persisted on web | Source verified | **Mitigated** — `serializeStoryTextOverlays` + `publishStory` |
| IMP-15H-03 | iOS ContentDraft story saves | Source verified | **Open** — Pass 3 (P3-Feed-004) |
| IMP-15H-04 | Photo overlay font metrics RTV | Source verified | **Open** — P2 |
| IMP-15I-01 | Feed rail missing Live Now | Source verified | **Mitigated** — `FeedLiveNow` + Explore API |
| IMP-15I-02 | Live discovery freshness (Explore parity) | Source verified | **Open** — P3-Feed-005 |
| IMP-15I-03 | Mobile feed discovery rail | Source verified | **By design** — Explore/Community; document only |
| IMP-15J-01 | Session cache omits bootstrap pagination cursor | Source verified | **Open** — Pass 3 rank activation (P3-Feed-007) |
| IMP-15J-02 | Web `feedRotatingRank` OFF vs iOS ON (MF-014) | Source verified | **Partial (S2-001)** — staging 7-arg RPC + tables verified; flag default OFF until fixture RTV — [115](./115-s2-001-implementation-report.md) |
| IMP-15J-03 | Deployed `rpc_v2_feed_bootstrap` not re-verified in IMP-15J | Staging verify | **Closed (S2-001)** — `staging:s2-001-verify` |
| IMP-15J-04 | Feed lifecycle browser RTV | Not run | **Open** — Pass 2 matrix |
| IMP-15K-01 | Story 10s create vs 7s viewer timer | Source verified | **Open** — P3-Feed-008 functional gap |
| IMP-15K-02 | Integrated Feed browser RTV matrix | Not run 15K | **Open** — P2-Feed-004 |
| IMP-15K-03 | Full `next build` (Import tsc) | Failed 15K | **Open** — outside Feed scope |
| IMP-15K-04 | Feed Pass 1 closure | 15K audit | **Closed** — implementation complete |

---

## IMP-16 Settings Web V2 implementation notes (2025-12-01)

| Ref | Theme | Evidence | Status |
|-----|-------|----------|--------|
| IMP-16B-01 | Settings shell `tt-phase4-dark` / glass contrast (IMP-16A-002 / MF-008) | Source verified | **Mitigated** IMP-16B — `[data-tt-settings-v2]` + legacy utility neutralization in shell |
| IMP-16B-02 | Legacy `#rules` → trading-accounts mismatch (IMP-16A-020) | Source + unit tests | **Fixed** IMP-16B — `#rules` → `#trading-analytics` tab |
| IMP-16B-03 | `#copy-trading-*` deep links ignored on web (IMP-16A-005) | Source + tests | **Mitigated** IMP-16B — opens Trading Accounts + scroll to copy section |
| IMP-16B-04 | Settings monolith extraction (MF-011) | Source verified | **Partial** IMP-16B — nav/config/hash extracted; page still owns mutations |
| IMP-16B-05 | Domain section glass (broker, rules, account) | Source verified | **Partial** — Trading Rules **16F**; membership **open** 16G–16I |
| IMP-16C-01 | Account category legacy glass | Source + component extraction | **Mitigated** IMP-16C — V2 cards for profile, account, privacy, notifications, appearance |
| IMP-16C-02 | Duplicate private-profile toggles (IMP-16A) | Source trace + unit doc test | **Closed** — single UI control; save carries state only |
| IMP-16C-03 | Settings profile JSX monolith | Source verified | **Partial** — `SettingsProfileEditor` extracted; `saveProfileTab` remains in page |
| IMP-16D-01 | Trading account delete parity (IMP-16A-019) | Source trace | **Open (documented)** — web has no delete; hide-from-filters only; PO decision |
| IMP-16D-02 | Trading accounts glass panels | Source + extraction | **Mitigated** IMP-16D — V2 rows + workspace; modals legacy styling |
| IMP-16D-03 | Copy-trading deep link focus | Unit tests | **Verified** — `#settings-copy-trading-section` preserved |
| IMP-16B-06 | Broker OAuth return UX (IMP-16A-003) | Source + redirect | **Partial** IMP-16E — success redirect `#broker-integrations`; callback URL unchanged |
| IMP-16E-01 | Broker integrations glass / hierarchy | Source + workspace | **Mitigated** IMP-16E — disclaimer, collapsible cards, login nesting (Tradovate) |
| IMP-16E-02 | Link existing empty select (IMP-16A-010) | Source | **Partial** — eligible filter + empty copy; full native parity RTV |
| IMP-16E-03 | Rithmic showConnectUi gate (MF-019) | Source | **Open (documented)** — no flag change |
| IMP-16F-01 | Trading rules glass / no field info (IMP-16A) | Source + extraction | **Mitigated** IMP-16F — V2 workspace, native-aligned info copy, cards |
| IMP-16F-02 | Trading rules manual save / nav guard | Source + doc tests | **Verified** — behavior unchanged; contract tests added |
| IMP-16F-03 | Rules compliance participation clarity | Native `TradingRulesFieldInfo` | **Mitigated** — info bodies state compliance vs storage-only |
| IMP-16F-04 | Account override eligibility vs native categories | Source | **Open** — web lists all accounts; category gates RTV |
| IMP-16G-01 | Membership / affiliate glass in Settings | Source + workspace | **Mitigated** IMP-16G — V2 workspaces + cards |
| IMP-16G-02 | Affiliate “Payouts” vs journal withdrawals (IMP-13A) | Unit tests | **Verified** — `/payouts` labels; `/withdrawals` protected |
| IMP-16G-03 | Apple vs Stripe management routing | Unit tests | **Verified** — visibility helper matches page contract |
| IMP-16G-04 | Unknown entitlement shown as Free | Source | **Mitigated** — “Checking plan…” headline when `access === "unknown"` |
| IMP-16H-01 | Support/legal nav as external-only links | Nav + workspaces | **Mitigated** — `#support` / `#legal` panels + destination inventory |
| IMP-16H-02 | Account delete modals legacy chrome | Extraction | **Mitigated** — `SettingsAccountDeletionDialogs` V2 cards |
| IMP-16H-03 | Bug report only via `/help` | Source | **Mitigated** — Settings Support opens `BugReportModal` |
| IMP-16H-04 | Delete + subscription cancellation clarity | Copy | **Partial 16I** — Stripe cancel in `deleteUserAdmin`; Apple user-managed; RTV copy |
| IMP-16I-001 | Profile save vs privacy `is_private` | Source + fix | **Fixed** — sync on refresh; save prefers `profile.is_private` |
| IMP-16I-002 | Settings Pass 1 RTV | Process | **Open** — P2-SET-003 mandatory pre-release |
| IMP-16I-003 | Full `tsc` / production build | CI | **Open** — unrelated blockers; settings has pre-existing TS on page |

## IMP-17 Notifications & Activity preflight (2025-12-01)

| Ref | Theme | Evidence | Status |
|-----|-------|----------|--------|
| IMP-17A-001 | Web `backendV2.activity` OFF; no bootstrap repository | Source + [03-rpc-inventory](./03-rpc-inventory.md) | **Open** — Pass 3 / PO flag decision |
| IMP-17A-002 | Activity page `tt-phase1-dark` / legacy glass (MF-008) | Source verified | **Mitigated** IMP-17B — `[data-tt-activity-v2]` + `activityV2Canvas.css` |
| IMP-17A-003 | Story `story_id` rows without story deep link | `notificationsDisplay.ts` / page SELECT | **Mitigated** IMP-17C — `/feed?story=` + viewer index |
| IMP-17A-004 | Comment navigation lacks `comment_id` in feed URL | `feedDeepLink.ts` | **Partial** IMP-17C — `comment=` query; highlight IMP-15F |
| IMP-17A-005 | 200-row fetch; client filters on partial history | `app/notifications/page.tsx` | **Open** — pagination or copy |
| IMP-17A-006 | Page unread uses grouped cards vs row HEAD badge | Page vs `socialNotificationUnreadCount` | **Mitigated** IMP-17D — shell uses HEAD; mark-all uses authoritative count; no header badge |
| IMP-17A-007 | No desktop notification dropdown (bell navigates) | IMP-01 `DesktopAppTopBar` | **Documented** — PO confirm intentional |
| IMP-17A-008 | iOS date/type RPC filters vs web tabs only | Native filter models | **Open** — PO filter scope |
| IMP-17A-009 | No web mark-as-unread row action | iOS `ActivityHomeView` menu | **Open** — PO optional |
| IMP-17A-010 | Mobile Navbar duplicate notification badge fetch | `Navbar.tsx` + `useAppNavBadges` | **Partial** IMP-17D — shared `useSocialNotificationUnreadCount`; shared RT listeners when multi-mount |

## IMP-17B Activity implementation notes (2025-12-01)

| Ref | Theme | Evidence | Status |
|-----|-------|----------|--------|
| IMP-17B-01 | Activity V2 shell + workspace (Option C) | Source + [69-imp-17b](./69-imp-17b-activity-workspace-web-v2-report.md) | **Mitigated** IMP-17A-002 |
| IMP-17B-02 | 200-row filter disclosure in UI | `ActivityV2Filters` | **Documented** — Pass 3 pagination |
| IMP-17B-03 | Join/clear modals legacy styling | Source | **Mitigated** IMP-17D — join + clear V2 modals |
| IMP-17B-04 | Browser RTV Activity appearances | Not run | **Open** — P2-Activity-001 (IMP-17E) |

## IMP-17E Activity regression (2025-12-01)

| ID | Sev | Finding | Evidence | Status |
|----|-----|---------|----------|--------|
| IMP-17E-001 | P2 | Multi-mount `useSocialNotificationUnreadCount` duplicates listeners | Source §12 72-imp-17e | **Open** — optional coordinator |
| IMP-17E-002 | P1 | Feed ignores `comment=` highlight | feed/page vs feedDeepLink | **Open** — Feed IMP-15F |
| IMP-17E-003 | P1 | Story deep link requires catalog presence | feed story effect | **Open** — IMP-15G Pass 3 |
| IMP-17E-004 | Infra | Production build fails unrelated TS | ImportPageContent | **Open** — non-Activity |

## IMP-10 Trade Rooms implementation notes (2025-12-01)

| Ref | Theme | Evidence | Status |
|-----|-------|----------|--------|
| TR-IMP-10E-01 | Web General Voice sidebar was join-only vs native roster/controls | Source verified (48 preflight, native `RoomLiveVoiceMembersView`) | **Mitigated** IMP-10E |
| TR-IMP-10E-02 | Voice UI hardcoded emerald/zinc (MF-008 debt) | Source verified | **Mitigated** IMP-10E semantic tokens |
| TR-IMP-10E-03 | Browser background audio / output device — not iOS parity | Product decision | **Accepted** — document in RTV |
| TR-IMP-10F-01 | Broadcast chat glass / channel bleed risk | Source verified | **Mitigated** IMP-10F V2 chat + separate store |
| TR-IMP-10F-02 | Light mode broadcast bar illegible | Source verified | **Mitigated** `broadcastV2Canvas.css` |
| TR-IMP-10F-03 | Web PiP vs native | Product decision | **Accepted** — mini player + browser limits |
| TR-IMP-10G-01 | OBS setup legacy violet glass / unclear prep vs live | Source verified | **Mitigated** IMP-10G `broadcastV2Canvas.css` + phase labels |
| TR-IMP-10G-02 | Regenerate stream key without confirm | Source verified | **Mitigated** IMP-10G confirm before `forceRecreate` |
| TR-IMP-10G-03 | Host mic vs OBS audio confusion | UX risk | **Mitigated** IMP-10G — control title + tooltip; RTV still required |
| TR-IMP-10H-01 | Stale room channels/messages on fast room switch | Source verified | **Fixed** IMP-10H bootstrap + `loadSections` guards |
| TR-IMP-10H-02 | Desktop sidebar `router.push` on every room click | Source verified | **Fixed** IMP-10H `selectTradeRoom` |
| TR-IMP-10H-03 | Favorite order lost in sidebar (owner-first re-sort) | Source verified | **Open P2** — Pass 2 |
| TR-IMP-10H-04 | `effectiveJoinPolicy` unit test vs draft model | Test drift | **Open P3** — runtime `roomRequiresJoinApproval` still correct |

---

## MASTER-AUDIT-01 consolidated findings (2025-12-01)

**Authority:** [74-master-audit-01](./74-master-audit-01-pass1-reconciliation-report.md)

| ID | Title | Sev | Evidence | Pass | Status |
|----|-------|-----|----------|------|--------|
| MA-AUDIT-001 | Production build / `tsc` gate failure | **P1** | Resolved BUILD-01 2025-12-01 | BUILD-01 | **Resolved** — [75-build-01](./75-build-01-stabilization-report.md) |
| MA-AUDIT-002 | IMP-03C Trade detail Pass 1 not started | **P1** | No `data-tt-*-v2` on `/trade/[id]`; 09-progress | IMP-03C | **Mitigated** — [79-imp-03c](./79-imp-03c-trade-detail-implementation-report.md); PO RTV pending |
| MA-AUDIT-003 | Withdrawals + expense tracker legacy V2 | **P2** | IMP-18A + IMP-18B V2 canvases | IMP-18A/B | **Resolved** — [78-imp-18a](./78-imp-18a-withdrawals-web-v2-report.md), [80-imp-18b](./80-imp-18b-expense-tracker-web-v2-report.md); PO RTV pending |
| MA-AUDIT-004 | Tracker stale rows IMP-05/06/07 vs IMP-15/06A | **P3** | Doc drift | HYGIENE | **Open** |
| MA-AUDIT-005 | Authenticated RTV not executed program-wide | **P1** | All IMP closure reports | IMP-11 / PO checklist | **Open** |
| MA-AUDIT-006 | Uncommitted WIP overlaps IMP-15/17 sign-off | **P2** | [76-hygiene-01](./76-hygiene-01-repository-reconciliation-report.md) | HYGIENE-01 | **Resolved** CHECKPOINT-01; new WIP = IMP-03C/18A/18B per [81-closure-01](./81-closure-01-integrated-regression-report.md) |
| TEST-01-001 | lib-units `@/` resolution under strip-types | **P2** | 5 ERR_MODULE_NOT_FOUND | TEST-01 | **Resolved** — `tsx --test` |
| MA-AUDIT-007 | README claims build success | **P3** | README §Audit 04 vs build fail | Doc fix | **Open** |
| MA-AUDIT-008 | iOS marketing test scheme in web branch diff | **P2** | `f6ecada..HEAD` native-ios | PO merge scope | **Review** |

**Revalidated (unchanged):** MF-001, MF-002, MF-007, MF-016, MF-031 (fixed), IMP-17E-002/003 (open), P3-Feed-008 story duration.

---

## CLOSURE-01 reconciliation (2025-12-02)

**Authority:** [81-closure-01-integrated-regression-report](./81-closure-01-integrated-regression-report.md)

| ID | Title | Sev | Status |
|----|-------|-----|--------|
| CLOSURE-001 | Pass 1 source baseline at `7a8b1a9b` (CHECKPOINT-02) | P1 | **Mitigated** — RTV / formal closure still open |
| CLOSURE-002 | FIND-03A-010 comparison remains placeholder (not analytics) | P2 | **Open** — Pass 2/3 |
| CLOSURE-003 | FIND-03A-013 copy-link does not change private visibility | P2 | **Open** — product decision |
| CLOSURE-004 | IMP-18B free-tier expense workspace gating vs prior full UI | P2 | **Open** — [83](./83-entitlement-sample-preview-assessment.md) |
| CLOSURE-005 | Formal Pass 1 sign-off blocked on WP-000 + integrated RTV | P1 | **Open** — [88](./88-final-remaining-closure-requirements.md) |