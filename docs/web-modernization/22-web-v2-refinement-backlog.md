# Web V2 Refinement Backlog

**Maintained across all modernized pages.** Add entries per IMP; do not duplicate full audit text — link to IMP reports.

**Legend:** P2 = Pass 2 (visual/consistency) · P3 = Pass 3 (data/perf/release)

---

## Desktop sidebar (IMP-13B)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-NAV-001 | Shell | Browser RTV: 21 nav rows + footer at 1366×768 / 1440×900; scroll + fixed footer; collapsed tooltips | IMP-13B |
| P2-NAV-002 | Shell | Light/Dark/OG footer avatar ring contrast | IMP-13B |
| P2-NAV-003 | Shell | Distinct Lucide icons where Wallet/Trophy repeat (Prop Firm vs Payouts vs Vault) — optional polish | IMP-13A |

### Pass 3 — Cross-platform

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-NAV-001 | Shell | Expand `resolveDesktopShellPageTitle` for all sidebar routes | IMP-13A |
| P3-NAV-002 | Settings | Affiliate payout entry consistency (IMP-16) | **Addressed IMP-16G** — copy labels; RTV browser |

---

## Settings (IMP-16B)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-SET-001 | Settings | Portaled modals (delete account, broker link, image crop) → token surfaces via `body:has([data-tt-settings-v2])` | IMP-16B |
| P2-SET-002 | Settings | Domain panels replace inner glass with `.tt-settings-v2-card` | **Done** IMP-16C–16H (Vault/Story inner chrome **open** P2-SET-005) |
| P2-SET-003 | Settings | Browser RTV Light/Dark/OG on all hash tabs + sidebar expanded/collapsed | **Mandatory pre-release** IMP-16I |
| P2-SET-004 | Settings | Trading Rules unsaved dialog V2 skin | IMP-16F |
| P2-SET-005 | Settings | Vault / Story Archive inner V2 chrome | IMP-16I |
| P2-SET-006 | Settings | Standalone `/help` hub legacy glass | IMP-16H |
| P2-SET-007 | Settings | CreateAccountModal / CopyTradingGroupEditor glass | IMP-16D |
| P2-SET-008 | Settings | Rithmic nested panels polish | IMP-16E |
| P2-SET-009 | Settings | Portaled dropdown alignment + minor spacing | IMP-16I |

### Pass 3 — Data / release

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-SET-001 | Settings | `backendV2.settings` bootstrap cutover (when approved) | IMP-16A |
| P3-SET-002 | Settings | OAuth callback → `#broker-integrations` (IMP-16A-003) | **Partial 16E** — client redirect; optional server hash redirect PO |
| P3-SET-003 | Settings | HAR baseline for tab-scoped loads (MF-022) | IMP-16I |

---

## Profile (IMP-14B)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-PR-001 | `/profile/[id]` | Browser RTV: light/dark/OG header, stats band, tabs; sidebar expanded/collapsed | IMP-14B |
| P2-PR-002 | `/profile/[id]` | Portaled `ProfileCreateMenu` dropdown contrast in Light | IMP-14B |
| P2-PR-003 | `/profile/[id]` | Tab browse gallery contrast / empty trade media (IMP-14A-F008) | **Done IMP-14C (browse)** |
| P2-PR-004 | `/profile/[id]` | Trade/post detail modals + portaled menus contrast | IMP-14C |
| P2-PR-005 | `/profile/[id]` | Stats/Calendar browser RTV — light/dark/OG, equity resize, calendar selection | IMP-14D |

### Pass 3 — Data & cross-platform

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-PR-001 | `/profile/[id]` | Eager stats RPC + unbounded summary/analytics fetch gating | IMP-14A-F004/F005 |
| P3-PR-002 | `/profile/[id]` | `rpc_v1_profile_tab_trades_v2` cutover | IMP-14A-F002 |
| P3-PR-003 | `/profile/[id]` | Unify column `is_pinned` vs `profile_pinned_content`; wire reorder RPC | PO + IMP-14E |
| P3-PR-006 | `/profile/[id]` | Trades pin order across paginated pages | IMP-14E |
| P2-PR-006 | `/profile/[id]` | Achievements gallery RTV + showcase pin limit UX | IMP-14E |
| P2-PR-007 | `/profile/[id]` | Social interaction RTV: follow/request, DM, share, moderation menus, all themes | IMP-14F |
| P2-PR-008 | `/profile/[id]` | Trade/clip card contextual menus V2 parity with posts | IMP-14F |
| P2-PR-009 | `/profile/[id]` | Desktop tab strip vs `PROFILE_TAB_STRIP_ORDER` swipe order mismatch (stats/calendar) | **Open** IMP-14G source audit |
| P2-PR-010 | `/profile/[id]` | Integrated Profile browser RTV matrix (all themes, viewports, sidebar modes) | **Open** IMP-14G |

### Pass 3 — Profile interactions

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-PR-004 | `/profile/[id]` | Mobile `ProfileCreateMenu` sheet V2 tokens | IMP-14F |

---

## Feed (IMP-15B)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-Feed-001 | `/feed` | Social cards — semantic tokens | **Partial** IMP-15C–15E (all card types); engagement chrome IMP-15F |
| P2-Feed-005 | `/feed` | `PostInteractionsEngagement` Light contrast on feed row | **Mitigated** IMP-15F — portaled menus RTV |
| P2-Feed-002 | `/feed` | `EmptyState` default styling inside `[data-tt-feed-v2]` | IMP-15B |
| P2-Feed-003 | `/feed` | Native filter bar scroll-collapsible parity | IMP-15A-015 |
| P2-Feed-004 | `/feed` | Browser RTV: light/dark/OG, sidebar expanded/collapsed, rail at 66rem column | IMP-15B |
| P2-Activity-001 | `/notifications` | Browser RTV: light/dark/OG, sidebar collapsed/expanded, prefs rail at 66rem column | **Required for Pass 1 sign-off** (IMP-17E) |
| P2-Activity-002 | `/notifications` | Clear/join modals V2 (IMP-17D) | **Done** — RTV in P2-Activity-001 |
| P2-Activity-003 | `/notifications` → Feed | `comment=` highlight consumption | IMP-17E-002 / Feed |
| P2-Activity-004 | `/notifications` → Feed | Story deep link off-catalog | IMP-17E-003 / IMP-15G |
| P2-Activity-005 | Shell | Consolidate social unread hook listeners | IMP-17E-001 optional |
| P3-Activity-001 | `/notifications` | `rpc_v1_activity_bootstrap` + pagination (200-row cap) | Pass 3 |

### Pass 3 — Data & cross-platform

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-Feed-001 | `/feed` | `feedRotatingRank` staging + impression RTV | IMP-15J — readiness doc complete; activation not authorized |
| P3-Feed-002 | `/feed` | Engagement patch layer (MF-007) | IMP-15F |
| P3-Feed-003 | `/feed` | DM-referenced story viewer (`/story/[id]`) | **Partial** IMP-15G — likes + owner insights on web; DM entry deferred Pass 3 |
| P3-Feed-004 | `/create/story` | Server-side story `ContentDraft` parity (iOS) | IMP-15H deferred |
| P2-Feed-006 | Story photo bake font metrics vs native | IMP-15H RTV |
| P3-Feed-005 | Live Now / Explore broadcast list freshness | IMP-15I — shared Explore API |
| P3-Feed-006 | Dedicated `/suggested-traders` web route vs Explore | IMP-15I deferred |
| P3-Feed-007 | `/feed` | Persist `feedV2Cursor` + rank session in `feedSessionCache` on remount | IMP-15J-01 |
| P3-Feed-008 | `/feed` | Story video viewer duration vs 10s create cap (`STORY_SLIDE_MS`) | **Functional** — IMP-15K-01 |

---

## Backtesting (IMP-12B)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-BT-001 | `/backtest` | Browser RTV: Overview split, tabs, 3 appearances, sidebar expanded/collapsed | IMP-12B report |
| P2-BT-002 | `/backtest` | Strategies / review / calendar card token pass (legacy section titles) | IMP-12B |
| P2-BT-003 | `/backtest` | Portaled filter dialog + `InputTradeForm` modal contrast in Light | IMP-12B |
| P2-BT-004 | `/backtest` | iOS time preset menu parity vs date fields (optional unified picker) | Parity inventory |

### Pass 3 — Data & cross-platform

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-BT-001 | `/backtest` | Dashboard mosaic charts + drill-down for backtest scope | Native `BacktestLabView` |
| P3-BT-002 | `/backtest` | Setup tag leaderboard | Native `setupTagLeaderboard` |
| P3-BT-003 | `/backtest` | Numeric RTV: same account/filters vs iOS metrics | IMP-12B §8 |
| P3-BT-004 | `/backtest` | Equity drawdown settings for backtest accounts | Native drawdown sheet |

---

## Import Trades (IMP-12E)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-IMP-001 | `/import` | Browser RTV: methods, platforms, dropzone, diagnostics, 3 appearances | IMP-12E report |
| P2-IMP-002 | `/import` | Account picker portaled menu tokens | IMP-12E |
| P2-IMP-003 | `/import` | Post-import next-action links | IMP-12E |

### Pass 3

| ID | Page | Description |
|----|------|-------------|
| P3-IMP-001 | `/import` | Manual column mapping parity (iOS) | MF-030 |
| P3-IMP-002 | `/import` | Numeric RTV vs iOS on fixtures | IMP-12E §6 |
| P3-IMP-003 | Nav | Sidebar placement audit (Import vs Integrations) | IMP-12E §1 |

---

## Streaks (IMP-12D)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-STR-001 | `/streaks` | Browser RTV: overview + cards, loading/empty, 3 appearances, sidebar | IMP-12D report |
| P2-STR-002 | `/streaks` | Optional max loss streak card vs iOS profile stats | MF-029 / product |
| P2-STR-003 | `/streaks` | Achievements milestones cross-link (no duplicate grid) | IMP-12D |

### Pass 3 — Data & cross-platform

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-STR-001 | Dashboard + `/streaks` | Unify or document dashboard `calculateStreaks` vs `useUserStreaks` | MF-029 |
| P3-STR-002 | `/streaks` | Activity calendar only with approved data contract | IMP-12D §1 |
| P3-STR-003 | `/streaks` | Numeric RTV: habit + winning vs iOS on shared account | IMP-12D §10 |

---

## Achievements (IMP-12C)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-ACH-001 | `/achievements` | Browser RTV: filters, featured, milestones tab, 3 appearances | IMP-12C report |
| P2-ACH-002 | `/achievements` | Owner overflow menu vs inline Edit/Delete | iOS profile cards |
| P2-ACH-003 | `/achievements` | Create/detail modal V2 portaled tokens | IMP-12C |
| P2-ACH-004 | `/achievements` | Mobile `MobileWebProfileAchievementGrid` semantic pass | IMP-12C |

### Pass 3

| ID | Page | Description |
|----|------|-------------|
| P3-ACH-001 | Profile + `/achievements` | Paginated owner list if journal scale requires (native cursor parity) |

---

## AI Analyst (IMP-12A)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-ANALYST-001 | `/analyst` | Browser RTV: sidebar + workspace, mobile sheet, 3 appearances, sidebar expanded/collapsed | IMP-12A report |
| P2-ANALYST-002 | `/analyst` | Scoped trade picker (account / period) native parity | Parity inventory |
| P2-ANALYST-003 | `/analyst` | Suggested analysis prompt chips | iOS `TradeAISuggestedPrompts` |
| P2-ANALYST-004 | `/analyst` | Progress modal Light/Dark token pass | IMP-12A |

### Pass 3 — Data & cross-platform

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-ANALYST-001 | `/analyst` | Wire `trade_ai_messages` read path for full web history (BFF approval) | iOS `DefaultAIRepository` |
| P3-ANALYST-002 | `/analyst` | Cross-platform reopen: iOS analyze → web history display | PO RTV |

---

## Dashboard (IMP-02 family)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-DASH-001 | Dashboard | Mosaic card spacing, chart heights, section title rhythm | PO review post IMP-02F |
| P1-MSG-001 | Messages | `messageThreads` flag ON + SM-031 unread single-writer | Backend PO + staging |
| P1-MSG-002 | Messages / Stories | DM story open via `dmReferencedStory` viewer context | Stories IMP |
| ~~P1-MSG-003~~ | Messages | ~~Trade share local state + JSON inbox previews~~ | **Addressed IMP-06A.1** — `conversationListPreview` / `conversationInboxSync.preview` tests |
| P2-MSG-003 | Messages | Extract thread bubbles from `[id]/page.tsx` monolith | After Pass 1 RTV |
| P2-DASH-002 | Dashboard | Replace legacy `Panel` hardcoded `border-white/10 bg-white/10` in chart mosaic with full V2 card tokens | `DashboardDesktopTerminal.tsx` |
| P2-DASH-003 | Dashboard | Scorecard / rules column height balance under variable content | IMP-02D report |
| P2-DASH-004 | Dashboard | Mobile filter UX still on legacy `DashboardFilters` paths | IMP-02D §8 |
| P2-DASH-005 | Dashboard | Insights accordion grouping to match iOS collapsible sections | IMP-02A parity |
| P2-DASH-006 | Dashboard | Filter bar visual parity with iOS icon shortcuts (Reports/Payouts placement) | IMP-02A |
| P2-DASH-007 | Dashboard | Authenticated toolbar matrix: sidebar expanded/collapsed × 3 appearances | IMP-02D browser gap |

### Pass 3 — Data, performance, release

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-DASH-001 | Dashboard | Numeric RTV: KPIs + all chart buckets vs iOS V1.1 (same scope) | [13-dashboard-analytics-parity-checklist](./13-dashboard-analytics-parity-checklist.md) |
| P3-DASH-002 | Dashboard | Enable/wire Dashboard V3 bootstrap when program approves (`dashboard` flag) | [03-flag-readiness](./03-flag-readiness.md) |
| P3-DASH-003 | Dashboard | Client `useDashboardAnalytics` vs `DashboardChartMetrics` applier equivalence | Data architecture audit |
| P3-DASH-004 | Dashboard | Equity curve / account-value overlay RPC parity | Parity checklist |
| P3-DASH-005 | Dashboard | Full cross-platform regression (entitlements, drilldown, filters) | Release plan RTV |

### Pass 1 follow-ups (meaningful — not deferred to P2)

| ID | Class | Description | Source |
|----|-------|-------------|--------|
| P1-DASH-001 | B | ~~Mobile hour drilldown~~ | **Fixed IMP-03B** ([24-imp-03b](./24-imp-03b-trades-list-implementation-report.md)) |
| P1-DASH-002 | B | Chart browse/drilldown for session, win/loss, long/short, symbol, hold, setup (iOS `onBrowse*`) | FIND-02G-008 |
| P1-DASH-003 | B | ~~Trades chart bucket scope drift~~ | **Fixed IMP-03B** |

---

## Create (IMP-09 family)

| ID | Class | Page | Description | Source |
|----|-------|------|-------------|--------|
| P1-CRT-001 | B | Create Post | Trade link picker on wall post composer (native parity) | IMP-09A inventory |
| P1-CRT-002 | B | Create | Content draft save/restore (post/clip) | Native ContentDraft |
| P1-CRT-003 | B | Create Clip | Standalone clip page trade-link picker when no `tradeId` seed | IMP-09A inventory |
| P2-CRT-001 | Create | Retire legacy `addTradeContrast` on create routes if redundant with `createV2Canvas` | IMP-09A |

## Trades (IMP-03 family)

**Preflight:** [23-imp-03a-trades-ecosystem-preflight](./23-imp-03a-trades-ecosystem-preflight.md)

### Pass 1 — Meaningful (from IMP-03A)

| ID | Class | Page | Description | Source |
|----|-------|------|-------------|--------|
| P1-TRD-001 | A | Trades | ~~Web list sort guard~~ | **Fixed IMP-03B** |
| P1-TRD-002 | A | Trades | ~~Mobile search/sort on slice~~ | **Fixed IMP-03B** |
| ~~P1-TRD-003~~ | A | Trade detail | ~~Desktop owner Edit/Delete/Share/Vault missing~~ | **Fixed IMP-03C** — PO RTV pending ([79-imp-03c](./79-imp-03c-trade-detail-implementation-report.md)) |
| ~~P1-TRD-004~~ | A | Add trade | ~~`QuickTradeModal` copy-group save loses session/image/reel/R:R~~ | **Fixed IMP-03D** — auth RTV pending ([39-imp-03d](./39-imp-03d-add-edit-trade-report.md)) |
| P1-TRD-005 | A | Trades | ~~Chart drilldown scope drift~~ (P1-DASH-003) | **Fixed IMP-03B** |
| P1-TRD-006 | B | Trades | Filter parity: session, symbol, setup, hold, direction, visibility, pictures | FIND-03A-006 |
| P1-TRD-007 | B | Trades | Desktop search + Add Trade entry | FIND-03A-007 |
| P1-TRD-008 | B | Trade detail | Journal psychology/setup sections on detail route | FIND-03A-009 |
| P1-TRD-009 | B | Trade detail | Pro comparison + ticker history sections | FIND-03A-010 |
| P1-TRD-010 | B | Calendar | ~~Copy groups, dashboard account seed, desktop year scope~~ | **Fixed IMP-03E** ([29-imp-03e](./29-imp-03e-calendar-implementation-report.md)) |
| P1-TRD-011 | B | Trades | Copy-trade dedupe in KPI strip | FIND-03A-012 |
| P1-TRD-012 | B | Trade detail | Private copy-link → make public prompt | FIND-03A-013 |

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-TRD-005 | Add trade | Retire `addTradeContrast.css` / legacy gradient once PO signs off IMP-03D | IMP-03D |
| P2-TRD-006 | Add trade | Structured instrument picker (native catalog) | FIND-03A parity |
| P2-TRD-007 | Add trade | Draft save/restore (`ContentDraft` parity) | Native Add Trade |
| P2-TRD-001 | Trades | Retire `tradesNativeTheme.css` under `data-tt-trades-v2` | FIND-03A-020 |
| P2-TRD-002 | Calendar | Mobile calendar token fallbacks | FIND-03A-021 |
| P2-TRD-003 | Trades | Filter bar V2 parity with dashboard toolbar slots | FIND-03A-023 |
| P2-TRD-004 | Trades | Toolbar shortcuts (Trade AI, Backtest) placement | Native parity |

### Pass 3 — Data, performance, release

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-TRD-001 | Trades | Wire `tradesList` / summary V2 when program approves | FIND-03A-030 |
| P3-TRD-002 | Calendar | `calendarAnalyticsV2` bootstrap cutover | FIND-03A-031 |
| P3-TRD-003 | Trades ecosystem | Numeric RTV vs iOS (R:R, drilldown, day keys) | FIND-03A-032 |

---

## Scorecard (IMP-04A)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-SCR-001 | Scorecard | Collapsible category sections if native detail wires `TradingScorecardCategorySection` | IMP-04A report |
| P2-SCR-002 | Scorecard | Building gate chips under ring | Native `overallBuildingGateChips` |
| P2-SCR-003 | Scorecard | Toolbar Psychology Coach icon parity with iOS | IMP-04A |
| P2-SCR-004 | Scorecard & Rules | Custom date range on scope toolbar | IMP-04B |
| P2-SCR-005 | Scorecard & Rules | Token-native `TradingRulesCompliancePanel` (retire inner glass) | IMP-04B |

### Pass 3 — Data, performance, release

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-SCR-001 | Scorecard | Numeric RTV vs iOS (composite + adherence %) | IMP-04A |
| P3-SCR-002 | Scorecard | Psychology insight cards in category breakdown | Native category section |

### Pass 2 — Psychology Analytics (IMP-05A)

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-PSY-001 | Psychology Analytics | Free signed-in sample preview (`PsychologyAnalyticsFreePreviewView` parity) | IMP-05A |
| P2-PSY-002 | Psychology Analytics | Toolbar brain icon (coach) parity with iOS nav | IMP-05A |
| P2-PSY-003 | Psychology Analytics | Token-native `TradingPreferenceDiscovery` on analytics surface | IMP-05A |

### Pass 3 — Psychology Analytics

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-PSY-001 | Psychology Analytics | Numeric RTV vs iOS comparison thresholds & ranking | IMP-05A |
| P3-PSY-002 | Psychology Analytics | Journal RPC fallback vs full dataset (C7 audit) | SILENT_FAILURE audit |

### Pass 2 — Psychology Coach (IMP-05B)

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-COACH-001 | Psychology Coach | Conversation inbox + switcher (iOS `PsychologyCoachConversationsListView`) | IMP-05B |
| P2-COACH-002 | Psychology Coach | Scope lock after first assistant turn | Native `AICoachScopeLockIndicator` |
| P2-COACH-003 | Psychology Coach | Independent coach scope persistence vs analytics | Native `AICoachScopeController` |

### Pass 3 — Psychology Coach

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-COACH-001 | Psychology Coach | Persist/retry parity (conversation turns, inbox) | IMP-05B |

---

## Prop Firm Analytics (IMP-07A)

### Pass 2

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-PROP-001 | Prop Firm | Mobile `MobileWebPropFirmSurface` full V2 token pass (still uses glass CARD constants) | IMP-07A |
| P2-PROP-002 | Prop Firm | iOS expandable rule info bodies (consistency formula, winning-day threshold) on web detail | Native `PropFirmDetailContentPlan` |
| P2-PROP-003 | Prop Firm | Portfolio financial charts (monthly payout/expense) — defer to Expense Tracker IMP | IMP-07A |
| P2-PROP-004 | Prop Firm | Toolbar action buttons semantic V2 (replace Tailwind glass payout/pass buttons) | IMP-07A |
| P2-PROP-005 | Prop Firm | Authenticated RTV: 3 appearances × sidebar states | IMP-07A |

### Pass 3

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P1-PROP-001 | Prop Firm | Backend: `rpc_v1_prop_firm_bootstrap` `permission denied for table trades` under INVOKER | IMP-07A.1 |
| P3-PROP-001 | Prop Firm | Enable `propFirm` bootstrap flag when PO approves | [03-flag-readiness](./03-flag-readiness.md) |
| P3-PROP-002 | Prop Firm | Numeric RTV: portfolio KPIs vs iOS Expense Tracker year scope | IMP-07A |
| P3-PROP-003 | Prop Firm | Cross-page invalidation: expense CRUD → portfolio strip without manual refresh | [06-mutation-impact-matrix](./06-mutation-impact-matrix.md) |

---

## Expense Tracker (IMP-18B)

### Pass 1 product / entitlement (CLOSURE-01)

| ID | Class | Description | Source |
|----|-------|-------------|--------|
| P1-ETRK-003 | B | PO: free/expired users — read-only historical expenses + CSV policy vs IMP-18B gate | [83-entitlement-sample-preview-assessment](./83-entitlement-sample-preview-assessment.md) |

### Pass 2

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-ETRK-001 | Expense Tracker | Portaled editor modals — V2 form field tokens | IMP-18B |
| P2-ETRK-002 | Expense Tracker | Optional desktop table layout for wide histories | IMP-18B |

### Pass 3

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-ETRK-001 | Expense Tracker | Further component split of `PropFirmExpensesPageContent` | IMP-18B |
| P3-ETRK-002 | Expense Tracker | Single-flight reload + Prop Firm portfolio strip invalidation | IMP-18B |

---

## Explore (IMP-08A)

### Pass 1 follow-ups

| ID | Class | Description | Source |
|----|-------|-------------|--------|
| P1-EXP-001 | B | Wire `explore` Backend V2 bootstrap when PO approves (`rpc_v1_explore_bootstrap`) | [03-flag-readiness](./03-flag-readiness.md) |
| P1-EXP-002 | C | Dedicated `/explore/suggested` browse (native `openSuggestedTraders`) — web uses inline Load More | IMP-08A |

### Pass 2

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-EXP-001 | Explore | Search results list row V2 tokens + portaled join menus | IMP-08A |
| P2-EXP-002 | Explore | Weekly top performer cards Light Mode gradient cleanup | IMP-08A |
| P2-EXP-003 | Explore | Authenticated RTV: 3 appearances × sidebar × search/discovery toggle | IMP-08A |

---

## Leaderboard (IMP-08B)

### Pass 1 follow-ups

| ID | Class | Description | Source |
|----|-------|-------------|--------|
| P1-LB-001 | C | `rpc_v1_leaderboard_curve` + curve/rankings toggle (native `LeaderboardDisplayMode`) | IMP-08B, RF-012 |
| P1-LB-002 | C | Row follow + verified badges on bootstrap rows | IMP-08B |
| P1-LB-003 | C | Payouts category when web RPC decode supports it | Native enum |

### Pass 2

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-LB-001 | Leaderboard | Mobile filter chips → full V2 token classes (remove hardcoded fallbacks) | IMP-08B |
| P2-LB-002 | Leaderboard | Chart tooltip/legend full `--tt-chart-*` migration | IMP-08B |
| P2-LB-003 | Leaderboard | Authenticated RTV: 3 appearances × sidebar × filter churn | IMP-08B |

### Pass 3

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-LB-001 | Leaderboard | Numeric RTV: bootstrap ranks vs iOS for fixed fixtures | IMP-08B |

---

## Trade Rooms (IMP-10B+)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-TR-001 | Trade Rooms | Portaled modals (send trade, create channel, manage room) → V2 tokens + `body:has([data-tt-trade-rooms-v2])` | **Partial IMP-10C** — send trade + dropdowns; manage/create channel modals remain |
| P2-TR-002 | Trade Rooms | Message bubble / mobile channel strip legacy blue glass cleanup | **Partial IMP-10C** — desktop message card tokens; mobile strip deferred |
| P2-TR-003 | Trade Rooms | Authenticated matrix: 3 appearances × sidebar expanded/collapsed × room switch | IMP-10B |

### Pass 1 follow-ups (functional — delegated)

| ID | Class | Description | Package |
|----|-------|-------------|---------|
| ~~P1-TR-001~~ | A | Room send-trade picker → `rpcTradesOwnerRows` (42501) | **Fixed IMP-10C** — auth RTV pending |
| P1-TR-002 | B | Room Info right drawer (desktop) | **Fixed IMP-10D** ([52-imp-10d](./52-imp-10d-trade-rooms-room-info-report.md)) |
| P1-TR-003 | B | Favorite rooms persistence | **Fixed IMP-10D** (`room_members.is_favorited`) |
| P3-TR-001 | D | `backendV2.rooms` staging cutover + RTV | Pass 3 |
| P1-TR-004 | G | OBS host RTV: credentials reuse, regenerate, encoder, Go live to room, discovery | [55-imp-10g](./55-imp-10g-trade-rooms-obs-hosting-report.md) |
| P1-TR-005 | G | Cross-platform OBS web host ↔ iOS/web viewer + GV isolation during prep/live | IMP-10G §17 |
| P2-TR-006 | G | ESLint + `npm run build` for broadcast/OBS touched paths post PO sign-off | IMP-10G |
| ~~P1-TR-007~~ | H | Stale channels when switching rooms | **Fixed IMP-10H** ([56-imp-10h](./56-imp-10h-trade-rooms-integrated-regression-report.md)) |
| P2-TR-008 | H | Sidebar favorite order vs owner-first re-sort | IMP-10H TR-10H-004 |
| P2-TR-009 | H | Mobile sidebar favorite star | IMP-10H TR-10H-005 |
| P3-TR-010 | H | Align `tradeRoomConfiguration` test with `preservesLegacyPrivate` draft model | TR-10H-003 |

---

## Vault (IMP-11A)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-VAULT-001 | Vault | Authenticated matrix: populated cards × 3 appearances × sidebar | IMP-11A |
| P2-VAULT-002 | Vault | Return navigation: restore filter/folder + scroll from detail | IMP-11A report |

### Pass 3 — Data & performance

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-VAULT-001 | Vault | Preview batch cache / reduce N hydration calls on large libraries | IMP-11A |
| P3-VAULT-002 | Vault | Cross-platform save sync RTV (iOS ↔ web) | IMP-11A |

---

## Trading payouts — `/withdrawals` (IMP-18A)

### Pass 2 — Visual & consistency

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P2-WDL-001 | Withdrawals | Authenticated matrix: list + detail × 3 appearances × sidebar expanded/collapsed | IMP-18A |
| P2-WDL-002 | Withdrawals | Calendar day cell contrast (Light) + selected-date chip typography | IMP-18A |
| P2-WDL-003 | Withdrawals | Equity curve height polish vs Prop Firm analytics | IMP-18A |

### Pass 3 — Data & performance

| ID | Page | Description | Source |
|----|------|-------------|--------|
| P3-WDL-001 | Withdrawals | Native copy-trading account scope on list (`PayoutsScreenView` dashboard scope) — web omits copy-group filter | Scope [75-imp-18a](./75-imp-18a-withdrawals-proposed-scope.md) |
| P3-WDL-002 | Withdrawals | Inherit dashboard account filter seed on navigation (native `applyInheritedDashboardAccountFilterIfNeeded`) | IMP-18A |
| P3-WDL-003 | Withdrawals | Achievement payout revalidation parity with native cycle reload hooks | IMP-18A |

---

## Global / shell

| ID | Pass | Description |
|----|------|-------------|
| P2-SHELL-001 | P2 | IMP-01 browser matrix (1440×900, 390×844, 3 appearances) |
| P3-ENV-001 | P3 | SEC-ENV-001 staging isolation |
| P3-RTV-001 | P3 | Effective prod feature flags RTV-01 |