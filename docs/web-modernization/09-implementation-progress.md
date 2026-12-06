# TradeTraxs Web Modernization — Implementation Progress

**Program baseline commit:** `f6ecada81beabd47547b0abdc81b19d8e669313f` (branch `web-modernization`, recorded IMP-01 preflight)  
**Last updated:** 2025-12-03 (CHECKPOINT-03A/B local commits; CHECKPOINT-02 [89](./89-checkpoint-02-web-modernization-report.md); [91](./91-environment-and-integration-verification-matrix.md))  
**Checkpoint baseline:** [89-checkpoint-02](./89-checkpoint-02-web-modernization-report.md)  
**Authoritative audit:** [74-master-audit-01-pass1-reconciliation-report](./74-master-audit-01-pass1-reconciliation-report.md)  
**Build stabilization:** [75-build-01-stabilization-report](./75-build-01-stabilization-report.md)

**Status legend:** Not started · Blocked · Awaiting product approval · Ready · In progress · Implemented — verification pending · Verified · Approved for deployment · Deployed · Post-deployment verified · Rolled back · Deferred

---

## Revised product order (UI/UX-first — approved 2025-11-30)

Supersedes **implementation sequencing only**; original technical roadmap in [08-implementation-roadmap](./08-implementation-roadmap.md) §4 is retained as **deferred infrastructure-first** critical path.

| Step | Scope | Status |
|------|--------|--------|
| **IMP-01** | Global design foundation & application shell (collapsible desktop sidebar) | **Implemented — verification pending** |
| **IMP-01.1** | Unified Web V2 design tokens + shell refinement | **Implemented — verification pending** |
| **IMP-01.1b** | Light mode text hierarchy + appearance selector | **Implemented — verification pending** |
| **IMP-01.1c** | Dark/OG secondary text + chart series tokens | **Implemented — verification pending** |
| **IMP-01.1d** | Light text contrast + chart series tokens | **Implemented — verification pending** |
| IMP-02A | Dashboard preflight | **Complete — awaiting layout selection** |
| IMP-02B | Dashboard V2 build | **Implemented — pending PO visual/functional review & analytics parity RTV** |
| IMP-02D | Dashboard layout stabilization | **Implemented — pending PO review** |
| IMP-02E | Weekday/hour investigation | **Complete** |
| IMP-02F | Weekday/hour native parity charts | **Implemented — PO confirms data visible; iOS RTV pending** |
| IMP-02G | Dashboard Pass 1 audit + playbook | **Complete** |
| IMP-02H | Dashboard toolbar & quick-action cleanup | **Implemented — pending PO visual review** |
| IMP-02I | Dashboard analytics layout & appearance | **Implemented — pending PO visual review** ([27-imp-02i](./27-imp-02i-dashboard-layout-refinement-report.md)) |
| IMP-02J | Chart sizing stability & session/hour refinement | **Implemented — pending PO visual review** ([28-imp-02j](./28-imp-02j-chart-sizing-stability-report.md)) |
| IMP-03A | Trades ecosystem preflight | **Complete — awaiting PO approval** |
| IMP-03B | Trades list Pass 1 | **Implemented — verification pending (PO review)** |
| IMP-03C | Trade detail Pass 1 | **Implemented — verification pending** ([79-imp-03c](./79-imp-03c-trade-detail-implementation-report.md)) |
| BUILD-01 | Production build / TypeScript stabilization | **Complete** — [75-build-01](./75-build-01-stabilization-report.md) |
| IMP-18A | Trading payouts Web V2 (`/withdrawals`) | **Implemented — verification pending** ([78-imp-18a](./78-imp-18a-withdrawals-web-v2-report.md)) |
| IMP-18B | Expense tracker Web V2 (`/prop-firm-expenses`) | **Implemented — verification pending** ([80-imp-18b](./80-imp-18b-expense-tracker-web-v2-report.md)) |
| **CLOSURE-01** | Integrated Pass 1 regression (03C+18A+18B) | **Complete** — [81-closure-01](./81-closure-01-integrated-regression-report.md) |
| **CHECKPOINT-02** | Pass 1 implementation git baseline (5 commits) | **Complete** — [89-checkpoint-02](./89-checkpoint-02-web-modernization-report.md); formal Pass 1 **not** closed |
| HYGIENE-01 | Working tree reconciliation | **Complete** — [76-hygiene-01](./76-hygiene-01-repository-reconciliation-report.md); [CHECKPOINT-01](./77-checkpoint-01-web-modernization-report.md); pending [CHECKPOINT-02](./87-proposed-checkpoint-02-manifest.md) |
| TEST-01 | `test:lib-units` path alias runner | **Complete** — [76-test-01](./76-test-01-automated-test-stabilization-report.md) |
| IMP-03D | Add / Edit trade Pass 1 | **Implemented — verification pending (PO review)** ([39-imp-03d](./39-imp-03d-add-edit-trade-report.md)) |
| IMP-03D.1 | Trade entry appearance cleanup | **Implemented — verification pending (PO review)** ([40-imp-03d1](./40-imp-03d1-trade-entry-appearance-report.md)) |
| IMP-03E | Calendar Pass 1 | **Implemented — verification pending (PO review)** ([29-imp-03e](./29-imp-03e-calendar-implementation-report.md)) |
| IMP-03E.1 | Calendar layout & Light contrast | **Implemented — verification pending** ([30-imp-03e1](./30-imp-03e1-calendar-layout-appearance-report.md)) |
| IMP-03E.2 | Calendar controls & year view | **Implemented — verification pending** ([31-imp-03e2](./31-imp-03e2-calendar-controls-year-view-report.md)) |
| IMP-06A | Messages & Conversations V2 | **Implemented — verification pending** ([35-imp-06a](./35-imp-06a-messages-web-v2-report.md)) |
| IMP-06A.1 | Messages refinement (trade share, previews, workspace) | **Implemented — verification pending** ([36-imp-06a1](./36-imp-06a1-messages-refinement-report.md)) |
| IMP-06A.2 | Composer, shared trade cards, Trade Rooms contrast | **Implemented — verification pending** ([42-imp-06a2](./42-imp-06a2-message-composer-shared-trade-report.md)) |
| IMP-06A.3 | Message visibility & composer contrast (Light) | **Implemented — verification pending** ([43-imp-06a3](./43-imp-06a3-message-visibility-contrast-report.md)) |
| IMP-06A.4 | Message reaction bubble positioning (native parity) | **Implemented — verification pending** ([44-imp-06a4](./44-imp-06a4-message-reaction-positioning-report.md)) |
| IMP-06A.5 | DM Send Trade picker (trades 42501) + room avatar URLs | **Implemented — auth RTV required** ([45-imp-06a5](./45-imp-06a5-dm-trade-picker-permission-report.md)) |
| IMP-06A.6 | Send Trade picker appearance (V2 portaled modal) | **Implemented — PO visual review** ([47-imp-06a6](./47-imp-06a6-send-trade-picker-appearance-report.md)) |
| IMP-06A.7 | Shared trade card native parity (no trade engagement bar) | **Implemented — PO visual review** ([46-imp-06a7](./46-imp-06a7-shared-trade-native-parity-report.md)) |
| IMP-04A | Trading Scorecard Pass 1 | **Implemented — verification pending (PO review)** ([31-imp-04a](./31-imp-04a-trading-scorecard-implementation-report.md)) |
| IMP-04B | Scorecard & Rules page redesign | **Implemented — verification pending (PO review)** ([32-imp-04b](./32-imp-04b-scorecard-rules-page-report.md)) |
| IMP-05A | Psychology Analytics Web V2 | **Implemented — verification pending (PO review)** ([33-imp-05a](./33-imp-05a-psychology-analytics-implementation-report.md)) |
| IMP-05B | Psychology Coach Web V2 | **Implemented — verification pending (PO review)** ([34-imp-05b](./34-imp-05b-psychology-coach-implementation-report.md)) |
| IMP-07A | Prop Firm Analytics Web V2 | **Implemented — verification pending (PO review)** ([35-imp-07a](./35-imp-07a-propfirm-analytics-implementation-report.md)) |
| IMP-07A.1 | Prop Firm hydration / bootstrap fallback | **Implemented — verification pending** ([36-imp-07a1](./36-imp-07a1-propfirm-hydration-fix-report.md)) |
| IMP-08A | Explore Web V2 (Pass 1) | **Implemented — verification pending (PO review)** ([37-imp-08a](./37-imp-08a-explore-web-v2-report.md)) |
| IMP-08B | Leaderboard Web V2 (Pass 1) | **Implemented — verification pending (PO review)** ([38-imp-08b](./38-imp-08b-leaderboard-web-v2-report.md)) |
| IMP-04 | Calendar (optional alias of IMP-03E) | Superseded by split — see 03A |
| IMP-09A | Create ecosystem (Post, Clip, Achievement, Withdrawal) | **Implemented — verification pending (PO review)** ([41-imp-09a](./41-imp-09a-create-ecosystem-report.md)) |
| IMP-05 | Feed, stories, clips | **Superseded** — see IMP-15A–15K |
| IMP-06 | Profiles, Leaderboard (Explore → IMP-08A) | **Superseded** — see IMP-14, IMP-08A/B |
| IMP-07 | Messaging | **Superseded** — see IMP-06A |
| IMP-10A | Trade Rooms preflight (native parity investigation) | **Complete — awaiting PO approval** ([48-imp-10a](./48-imp-10a-trade-rooms-preflight-report.md)) |
| IMP-10B | Trade Rooms workspace, navigation, appearance | **Implemented — awaiting PO visual review** ([49-imp-10b](./49-imp-10b-trade-rooms-workspace-report.md)) |
| IMP-10C | Trade Rooms messaging (+ **10C.1** alignment, **10C.2** overflow/moderation) | **Implemented — awaiting PO visual review** ([51-imp-10c](./51-imp-10c-trade-rooms-messaging-report.md)) |
| IMP-10D | Trade Rooms Room Info, favorites, management polish | **Implemented — awaiting PO visual review** ([52-imp-10d](./52-imp-10d-trade-rooms-room-info-report.md)) |
| IMP-10E | Trade Rooms General Voice (Web V2 parity) | **Implemented — awaiting PO visual/functional review** ([53-imp-10e](./53-imp-10e-trade-rooms-general-voice-report.md)) |
| IMP-10F | Livestream viewer + broadcast chat (Web V2) | **Implemented — awaiting PO visual/functional review** ([54-imp-10f](./54-imp-10f-trade-rooms-livestream-viewer-report.md)) |
| IMP-10G | OBS hosting + host broadcast studio (Web V2) | **Implemented — awaiting PO visual/functional review** ([55-imp-10g](./55-imp-10g-trade-rooms-obs-hosting-report.md)) |
| IMP-10H | Integrated Trade Rooms regression + Pass 1 closure | **Complete — awaiting PO review** ([56-imp-10h](./56-imp-10h-trade-rooms-integrated-regression-report.md)); 2 P1 web fixes; RTV/MEDIA not run |
| IMP-11A | Vault Web V2 (Pass 1) | **Implemented — verification pending (PO review)** ([50-imp-11a](./50-imp-11a-vault-web-v2-report.md); **IMP-11A.1** thumbs, **IMP-11A.2** classification/hydration) |
| IMP-12B | Backtesting Web V2 (Pass 1) | **Implemented — verification pending (PO review)** ([57-imp-12b](./57-imp-12b-backtesting-web-v2-report.md)) |
| IMP-12A | AI Analyst Web V2 (Pass 1) | **Implemented — verification pending (PO review)** ([57-imp-12a](./57-imp-12a-analyst-web-v2-report.md)) |
| IMP-12C | Achievements Web V2 (Pass 1) | **Implemented — verification pending (PO review)** ([58-imp-12c](./58-imp-12c-achievements-web-v2-report.md)) |
| IMP-12D | Streaks Web V2 (Pass 1) | **Implemented — verification pending (PO review)** ([59-imp-12d](./59-imp-12d-streaks-web-v2-report.md)) |
| IMP-12E | Import Trades Web V2 (Pass 1) | **Implemented — verification pending (PO review)** ([60-imp-12e](./60-imp-12e-import-trades-web-v2-report.md)) |
| IMP-13A | Desktop sidebar & navigation audit | **Complete — PO approved structure** ([59-imp-13a](./59-imp-13a-sidebar-navigation-audit-report.md)) |
| IMP-13B | Desktop sidebar navigation reorganization | **Implemented — verification pending (PO visual review)** ([64-imp-13b](./64-imp-13b-sidebar-navigation-reorganization-report.md)) |
| IMP-14A | Profile Web V2 preflight audit | **Complete — awaiting PO approval** ([61-imp-14a](./61-imp-14a-profile-web-v2-preflight-report.md)) |
| IMP-14B | Profile shell, header, statistics, tabs | **Implemented — verification pending (PO review)** ([62-imp-14b](./62-imp-14b-profile-shell-header-stats-tabs-report.md)) |
| IMP-14C | Profile Trades, Clips, Posts galleries | **Implemented — verification pending (PO review)** ([63-imp-14c](./63-imp-14c-profile-trades-clips-posts-report.md)) |
| IMP-14D | Profile Stats & Calendar tabs | **Implemented — verification pending (PO review)** ([65-imp-14d](./65-imp-14d-profile-stats-calendar-report.md)) |
| IMP-14E | Profile Achievements & pinning | **Provisionally approved — carry pin architecture RTV to Pass 3** ([66-imp-14e](./66-imp-14e-profile-achievements-pinning-report.md)) |
| IMP-14F | Profile editing, privacy & social interactions | **Provisionally approved** ([67-imp-14f](./67-imp-14f-profile-interactions-privacy-social-report.md)) |
| IMP-14G | Profile integrated regression & Pass 1 closure | **Pass 1 complete — runtime verification pending** ([70-imp-14g](./70-imp-14g-profile-integrated-regression-report.md)) |
| IMP-15A | Feed & social content Web V2 preflight audit | **Complete** ([62-imp-15a](./62-imp-15a-feed-web-v2-preflight-report.md)) |
| IMP-15B | Feed workspace, filters, responsive shell | **Implemented — verification pending (PO review)** ([63-imp-15b](./63-imp-15b-feed-workspace-implementation-report.md)) |
| IMP-15C | Feed trade cards & linked clip presentation | **Implemented — verification pending (PO review)** ([64-imp-15c](./64-imp-15c-feed-trade-cards-report.md)) |
| IMP-15D | Feed posts, achievements & shared content | **Implemented — verification pending (PO review)** ([65-imp-15d](./65-imp-15d-feed-posts-achievements-report.md)) |
| IMP-15E | Feed clips, reels & playback | **Provisionally approved — browser RTV deferred** ([66-imp-15e](./66-imp-15e-feed-clips-playback-report.md)) |
| IMP-15F | Feed engagement, comments & replies | **Provisionally approved** — preserve mutation ownership ([67-imp-15f](./67-imp-15f-feed-engagement-comments-report.md)) |
| IMP-15G | Feed Stories carousel & viewer | **Provisionally approved** — `storiesByUser` strip wiring verified ([69-imp-15g](./69-imp-15g-feed-stories-carousel-viewer-report.md)) |
| IMP-15H | Feed Story creation & editing | **Provisionally approved** ([70-imp-15h](./70-imp-15h-feed-story-creation-editing-report.md)) |
| IMP-15I | Feed discovery & livestreams | **Pass 1 approved** ([71-imp-15i](./71-imp-15i-feed-discovery-livestreams-report.md)) |
| IMP-15J | Feed lifecycle & rotating ranking readiness | **Complete — Pass 3 readiness (PO approved)** ([72-imp-15j](./72-imp-15j-feed-lifecycle-ranking-readiness-report.md)) |
| IMP-15K | Feed integrated regression & Pass 1 closure | **Pass 1 closed — runtime verification pending** ([73-imp-15k](./73-imp-15k-feed-integrated-regression-report.md)) |
| IMP-16A | Settings Web V2 preflight audit | **Complete — awaiting PO approval** ([63-imp-16a](./63-imp-16a-settings-web-v2-preflight-report.md)) |
| IMP-16B | Settings workspace & navigation (Web V2 Pass 1) | **Implemented — awaiting PO visual/functional review** ([64-imp-16b](./64-imp-16b-settings-web-v2-workspace-report.md)) |
| IMP-16C | Settings account, privacy & preferences (Web V2) | **Implemented — awaiting PO visual/functional review** ([65-imp-16c](./65-imp-16c-settings-web-v2-account-privacy-report.md)) |
| IMP-16D | Settings trading accounts & copy trading (Web V2) | **Implemented — awaiting PO visual/functional review** ([66-imp-16d](./66-imp-16d-settings-web-v2-trading-accounts-report.md)) |
| IMP-16E | Settings broker integrations (Web V2) | **Implemented — awaiting PO visual/functional review** ([67-imp-16e](./67-imp-16e-settings-web-v2-broker-integrations-report.md)) |
| IMP-16F | Settings trading rules (Web V2) | **Implemented — awaiting PO visual/functional review** ([68-imp-16f](./68-imp-16f-settings-web-v2-trading-rules-report.md)) |
| IMP-16G | Settings billing & affiliate (Web V2) | **Implemented — awaiting PO visual/functional review** ([69-imp-16g](./69-imp-16g-settings-web-v2-billing-affiliate-report.md)) |
| IMP-16H | Settings support, legal & destructive UX (Web V2) | **Implemented — awaiting PO review** ([70-imp-16h](./70-imp-16h-settings-web-v2-support-legal-destructive-report.md)) |
| IMP-16I | Settings integrated regression & Pass 1 sign-off | **Complete — Pass 1 with outstanding RTV** ([71-imp-16i](./71-imp-16i-settings-web-v2-integrated-regression-report.md)) |
| IMP-17A | Notifications & Activity Web V2 preflight audit | **Complete** ([68-imp-17a](./68-imp-17a-notifications-activity-web-v2-preflight-report.md)) |
| IMP-17B | Activity workspace & notification presentation (Web V2) | **Implemented — verification pending (PO review)** ([69-imp-17b](./69-imp-17b-activity-workspace-web-v2-report.md)) |
| IMP-17C | Activity notification navigation & actions | **Implemented — verification pending (PO review)** ([70-imp-17c](./70-imp-17c-activity-notification-navigation-report.md)) |
| IMP-17D | Activity unread badge & read-state reconciliation | **Implemented — verification pending (PO review)** ([71-imp-17d](./71-imp-17d-activity-unread-badge-reconciliation-report.md)) |
| IMP-17E | Activity integrated regression & Pass 1 sign-off | **Complete — PO verification pending** ([72-imp-17e](./72-imp-17e-activity-integrated-regression-report.md)) |
| IMP-08 | Trade Rooms (legacy WP id) | Superseded by IMP-10A–10H |
| IMP-09 | Extended journal & analytics | Not started |
| IMP-10 | Settings, integrations, remaining pages | Not started |
| IMP-11 | Comprehensive visual & functional verification | Not started |
| IMP-12 | Deferred performance & data architecture | Deferred |

---

## IMP-01.1 — Design system & shell refinement

| Field | Value |
|-------|--------|
| Status | **Implemented — verification pending** |
| Canonical doc | [11-web-v2-design-system.md](./11-web-v2-design-system.md) |
| Dev preview | `/dev/web-v2-design-system` (local, not production) |
| Build | `npm run build` pass (2025-11-30) |

**Deliverables:** `web-v2-appearance.css` (dark/light/og + Tailwind bridge), sidebar/topbar refinements, account dropdown, responsive sidebar 768–1023px, notifications removed from sidebar nav.

---

## IMP-01 — Global shell (maps to WP-040 family)

| Field | Value |
|-------|--------|
| Branch | `web-modernization` |
| Baseline | `f6ecada8` |
| Status | **Implemented — verification pending** |
| PD-NAV | **Approved** — collapsible left desktop sidebar |
| Protected-path diff | **Pass** — no `native-ios/`, `supabase/migrations`, BFF, or flag changes in IMP-01 scope |
| Build | `npm run build` — **pass** (2025-11-30) |
| Browser RTV | **Not run** — manual checklist below |
| Staging isolation | **Hosting wired (WP-000D.2)** — authenticated RTV still **BLK-ENV** (`92` fixtures) |

**Note:** IMP-01 reused Web V1 **route inventory** for navigation completeness. **IMP-02+** follow [10-web-v2-product-direction](./10-web-v2-product-direction.md) — full page redesigns aligned to **iOS V1.1**, not incremental Web V1 layout preservation.

### Deliverables

- Desktop collapsible sidebar (`md+`, non–native-iOS, authenticated global-navbar routes)
- Compact desktop top bar (page title, notifications, profile)
- Sidebar preference: `localStorage` key `tt-desktop-sidebar-collapsed` (not Supabase)
- Shell tokens: `--tt-sidebar-bg` (dark/light), sidebar width 15.5rem / 4.25rem (~248px / 68px), top bar 3.5rem (~56px)
- Mobile: existing bottom tab bar + top `Navbar` unchanged (`<768px`)

---

## Phase 0 (original technical track)

| WP ID | Title | Phase | Status | Start | End | Commit | Notes |
|-------|-------|-------|--------|-------|-----|--------|-------|
| WP-000 | Staging isolation & baseline | 0 | **Complete (docs)** — [90-wp-000](./90-wp-000-staging-isolation-report.md) | 2025-11-30 | 2025-12-02 | 0ea1a414 | Isolation **not verified** — authenticated RTV **not ready** |
| WP-000A | Staging branch recovery investigation | 0 | **Complete** — [94](./94-wp-000a-staging-branch-schema-recovery-investigation.md) | 2025-12-02 | 2025-12-02 | — | No restore |
| WP-000B | Controlled staging schema restore | 0 | **Committed (CHECKPOINT-03A)** — [95](./95-wp-000b-staging-schema-restoration-report.md) | 2025-12-02 | 2025-12-03 | CHECKPOINT-03A | Baseline on `vasclfbyzwlhngbiwiaq`; destructive restore gated |
| WP-000C | Staging platform alignment | 0 | **Committed (CHECKPOINT-03A)** — [96](./96-staging-schema-parity-verification.md) | 2025-12-02 | 2025-12-03 | CHECKPOINT-03A | Buckets/policies/realtime; baseline verify PASS |
| WP-000D / D.1 / D.2 | Vercel preview env + hardening | 0 | **Committed (CHECKPOINT-03B)** — [91](./91-environment-and-integration-verification-matrix.md) | 2025-12-02 | 2025-12-03 | CHECKPOINT-03B | Vercel branch env applied on host; runtime guards + tests; **no push/deploy** |
| WP-001 | CI protection | 0 | Not started | | | | |
| WP-002 | Perf/RPC baseline | 0 | Deferred (UI-first) | | | | |

## Phase 1

| WP ID | Title | Phase | Status |
|-------|-------|-------|--------|
| WP-010 | Design tokens | 1 | Partial (shell tokens in IMP-01) |
| WP-020 | Session bootstrap | 1 | Deferred |
| WP-021 | Sign-out / multi-tab | 1 | Deferred |
| WP-022 | RT coordinator skeleton | 1 | Deferred |

## Phase 2 — Shell

| WP ID | Title | Phase | Status |
|-------|-------|-------|--------|
| WP-040 | Desktop app shell / sidebar | 2 | **Implemented — verification pending** (IMP-01) |
| WP-041 | Shell RTV | 2 | Not started |
| WP-042 | Shell a11y / polish | 2 | Not started |

## Phase 3 — Journal

| WP ID | Title | Phase | Status |
|-------|-------|-------|--------|
| WP-030 | Analytics loader | 3 | Deferred |
| WP-031 | Dashboard V3 UI | 3 | Blocked (data path) · **After IMP-02** |
| WP-032 | Calendar V2 | 3 | Deferred |
| WP-033 | Trades list V2 | 3 | Deferred |
| WP-034 | Trade mutation propagation | 3 | Deferred |
| WP-035 | Dashboard UX | 3 | Deferred |

## Phase 4–11

| WP ID | Title | Phase | Status |
|-------|-------|-------|--------|
| WP-050–052 | Messaging | 4 | Not started |
| WP-060–064 | Feed/social | 5 | Not started |
| WP-070–072 | Profiles/discovery | 6 | Not started |
| WP-080–082 | Trade Rooms | 7 | Not started |
| WP-090 | Extended analytics | 8 | Not started |
| WP-100, WP-102 | Settings/brokers | 9 | Not started |
| WP-110 | Remaining parity | 10 | Not started |
| WP-120 | Release | 11 | Not started |

---

## Product decisions

| PD ID | Status |
|-------|--------|
| PD-NAV | **Approved** (collapsible sidebar — IMP-01) |
| PD-WEB-V2 | **Approved** (full UX redesign — iOS V1.1 reference) |
| PD-FEED-WIDTH | Open |
| PD-MSG-COLS | Open |
| PD-RITHMIC | Open |
| PD-FLAGS-PROD | Open |

---

## Phase 2 integration tracker (`phase2/backend-integration`)

| Step | Status | Doc |
|------|--------|-----|
| I2-002 merge + tests | Complete | [135](./135-i2-002-integration-report.md) |
| I2-003 DB correction package | **Prepared — apply gated** | [136](./136-i2-003-database-correction-preparation.md) |
| I2-004 wp000f fixture expansion | **Prepared — seed gated** (`WP000F_EXPAND_CONFIRM`) | [137](./137-i2-004-staging-fixture-expansion-report.md) |
| I2-005 integrated runtime acceptance | **Conditional** — security/RPC/automation pass; browser RTV open | [139](./139-i2-005-functional-acceptance-report.md) |
| I2-006 performance + native parity | **Conditional** — RPC legacy/V2 bytes + financial anchors; browser heading timings; native runtime open | [140](./140-i2-006-performance-native-parity-report.md) |
| I2-007 Phase 2 closure | **Complete (conditional)** — backend program closed; Phase 3 authorized with protection rules; prod deploy **not ready** | [141](./141-i2-007-phase-2-closure-report.md) |

---

## Milestones

| ID | Name | Status |
|----|------|--------|
| M0 | Protected environment | In progress (baseline only) |
| M1 | Foundation | Partial (shell tokens) |
| M2 | Shell | **Implemented — verification pending** |
| M3 | Journal | Not started |
| M4–M11 | See roadmap | Not started |

---

## Verification evidence log

| WP | Test / RTV | Result | Date | Link |
|----|------------|--------|------|------|
| IMP-01 | `npm run build` | Pass | 2025-11-30 | local |
| MASTER-AUDIT-01 | `npm run build` | Fail | 2025-12-01 | pre-BUILD-01 |
| BUILD-01 | `npm run build` | **Pass** | 2025-12-01 | [75-build-01](./75-build-01-stabilization-report.md) |
| BUILD-01 | `npx tsc --noEmit` | **Pass** | 2025-12-01 | 0 errors |
| TEST-01 | `npm run test:lib-units` | **241 pass** | 2025-12-01 | `tsx --test` |
| TEST-01 | `npm run build` | **Pass** | 2025-12-01 | post TEST-01 |
| IMP-01 | Browser matrix | **Pending** | | |
| IMP-01 | Protected-path grep | Pass | 2025-11-30 | no protected dirs in app diff |

---

## IMP-01 manual browser checklist (priority)

1. **1440×900** — Light / Dark / OG — sidebar expanded & collapsed — Dashboard, Trades, Feed, Messages, Settings  
2. **390×844** — confirm **no** desktop sidebar; bottom tabs + mobile header  
3. Keyboard: Tab through sidebar links, collapse control, top-bar notifications  
4. Deep links: `/settings#…`, trade detail, DM thread  
5. Demo mode / guest explore: shell **off** (top nav)  
6. Create hub from sidebar triggers existing create menu  