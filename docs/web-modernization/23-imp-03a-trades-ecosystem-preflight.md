# IMP-03A — Trades Ecosystem Preflight

**Date:** 2025-11-30  
**Branch:** `web-modernization`  
**Status:** Complete — **read-only** (no app/native/backend edits)  
**Next:** Product owner approval → staged IMP-03B+ implementation per §10

**Methodology:** [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) Stage 1 (component-level preflight)  
**Doctrine:** [10-web-v2-product-direction](./10-web-v2-product-direction.md) — iOS V1.1 floor; desktop improvement objective

**Sources inspected (primary):**

| Platform | Key paths |
|----------|-----------|
| **iOS V1.1** | `Features/Home/Trades/*`, `Features/Detail/Trade/*`, `Features/AddTrade/*`, `Features/Calendar/*`, `DashboardDestinationAccountFilterSeed.swift`, `CopyTradeJournalGrouping.swift`, `TradePointsAndRealizedRr.swift` |
| **Web** | `app/(app)/trades/page.tsx`, `TradesPageMainContent.tsx`, `TradeFilterBar.tsx`, `trade/[id]/TradeDetailPageClient.tsx`, `InputTradeForm.tsx`, `QuickTradeModal.tsx`, `app/calendar/page.tsx`, `lib/copyTradePresentation.ts`, `lib/dashboardChartDrilldown*.ts`, mobile `MobileWebTrades*` / `MobileWebCalendar*` / `MobileWebTradeDetailSurface.tsx` |

Cross-check: [02-ios-web-parity](./02-ios-web-parity.md), [20-dashboard-implementation-retrospective](./20-dashboard-implementation-retrospective.md), [19-imp-02g-dashboard-final-audit](./19-imp-02g-dashboard-final-audit.md).

---

## Executive summary

The trades ecosystem on web **shares one data plane** (`useCachedTrades` / `useCachedAccounts`, `groupTradesForTradesPageDisplay`, `TradeAccountPicker`, chart drilldown handoff, `InputTradeForm` / `QuickTradeModal`, delete/save cache propagation) across **Trades list**, **Trade detail**, **Add/Edit**, and **Calendar**. Native iOS uses richer filters, authoritative sort/search over full result sets, comparison analytics on detail, calendar analytics V2 with copy-group dedupe, and dashboard→destination account seeding.

**Recommendation:** Do **not** implement as a single monolithic IMP. Use **four dependent work packages** sharing a **Trades V2 foundation slice** (tokens, scoped page attribute, shared filter primitives). **Calendar** may start in parallel once account filter V2 is extracted, but should not block Trades list/detail Pass 1.

| Work package | Scope | Rationale |
|--------------|-------|-----------|
| **IMP-03B** | Trades list Pass 1 + drilldown scope fix (FIND-02G-009) + optional FIND-02G-007 | Highest traffic; establishes V2 chrome and filter parity |
| **IMP-03C** | Trade detail Pass 1 (journal + social) | Desktop owner-action gap is **Class B** functional |
| **IMP-03D** | Add / Edit trade Pass 1 (presentation unification) | Two overlapping forms; copy-group save bugs |
| **IMP-03E** | Calendar Pass 1 (or retain IMP-04 ID) | Shared account scope; desktop year view + copy groups |

**Dashboard carryover:** Wire **FIND-02G-007** in dashboard files (small, independent); implement **FIND-02G-009** in **IMP-03B** (`trades/page.tsx`).

---

## 1. Native iOS V1.1 component inventories

### 1.1 Trades list (`TradeHistoryView` / `TradeHistoryViewModel`)

| Order | Component | Metrics / fields | Data & scope | Interactions | Gating / conditions |
|-------|-----------|------------------|--------------|--------------|----------------------|
| Nav | Title + **search** + Trade AI + Backtest Lab | — | Profile, entitlements | Open AI hub, backtest lab | Pro/backtest gates |
| 1 | **Browse layout** List vs **Picture Grid** | Thumbnail aspect | `TradeHistoryBrowseLayoutStore` | Toggle persists | Grid = screenshot-bearing rows only |
| 2 | **Filter bar** | Account/copy-group capsule, Filters button (active dot) | `DashboardAccountFilter` incl. copy groups | Opens filter sheet | Copy groups lazy-loaded |
| 3 | **Active filter chips** | All dimensions + dashboard drilldown chips | Local weekday/hour/session from chart tap | Remove chip, Clear All (≥2) | Drilldown chips when `TradeHistoryLaunchSeed` |
| 4 | **Result count** | Filtered count caption | Deduped copy metrics when `shouldDedupeCopyMetrics` | — | Copy-group scope |
| 5 | **Trade rows** | `TradeJournalCard`: ticker, side, P&L, R:R, account/mode, copy context, thumb | `displayItems` copy-group collapse | Tap → detail; swipe Edit/Delete/Share | Pagination 40, hidden-account drain |
| 6 | **Empty** | Add Trade vs Clear Filters vs no screenshots in grid | — | CTA | `isEmptyJournal` vs filtered |

**Filter sheet dimensions (native):** Sort (8 keys), Date presets + custom, **Session**, **Symbol**, **Setup**, **Hold duration**, **Account mode**, **Result**, **Direction**, **Visibility**, **Pictures only**. Apply/Cancel/Reset semantics.

**Launch seeds:** `TradeHistoryLaunchSeed` (dashboard chart browse), `DashboardDestinationAccountFilterSeed` (account picker handoff; skipped when chart seed authoritative).

**States:** Skeleton (4 trade cards), failed + retry, pull-to-refresh, load-more spinner, pagination error.

---

### 1.2 Trade detail — Journal (`TradeDetailView` experience `.journal`)

| Order | Section | Content | Owner-only | Pro / gate |
|-------|---------|---------|------------|------------|
| 0 | Identity header | Author (non-owner only) | — | — |
| 1 | **Headline card** | Ticker, side, execution text, P&L, realized R:R, visibility, copy context or account line | Public visibility label | Copy trade context |
| 2 | **Quick stats** | P&L, Target R:R, Max R:R, Contracts; Points targeted/actual, Realized R:R, Planned risk; Entry/Exit/Duration | Max R:R when set | — |
| 3 | **Journal** | Notes; Setup (session, timeframe, market, news); Psychology (plan, conviction, execution rating, emotions, notes) | Setup + psychology | — |
| 4 | **Screenshot** | `TradeDetailMediaView` | — | — |
| 5 | **Comparison** | Cohort filters; THIS vs AVG; percentiles; ticker history | Yes | **TraxPro** — upsell sample when locked |
| 6 | **Trade AI** | Individual coach entry | Yes | TraxPro presentation |

**Overflow (owner):** Share, Copy link (private → make public), Vault, Edit, Delete.

**R:R semantics:** `TradePointsAndRealizedRr` — Full TP, Early Exit, Max R:R reached, realized cap at targeted.

---

### 1.3 Trade detail — Social (`TradeDetailView` experience `.social`)

| Order | Section | Notes |
|-------|---------|-------|
| 1 | Identity + overflow + vault | Public-safe account badge; no account number |
| 2 | Media + linked clip overlay / embed | Double-tap like |
| 3 | Engagement bar | Like, comment scroll, share, vault |
| 4 | Headline + **2-row execution metrics** (no points on social) | Copy mode summary when applicable |
| 5 | Public caption only | Never private notes |
| 6 | Comments | `CommentsSectionView` |

---

### 1.4 Add trade (`TradeEntryHubView` → `AddTradeView`)

| Section order | Fields / controls | Entitlements |
|---------------|-------------------|--------------|
| Hub mode picker | Manual \| CSV | — |
| Pre-trade psychology notice | Coach/check-in driven | — |
| Broker connect card | When 0 connections | — |
| Trade | Copy group (Pro) OR account; instrument picker; setup (backtest); direction | Copy trading Pro; free account slots |
| Risk & result | P&L, Target R:R, Full TP / Early Exit (mutex), Max R:R, Exit R:R | Validation via `TradePointsAndRealizedRr` |
| Execution | Entry/exit price, contracts, points, planned risk | — |
| Timing | Entry/exit pickers, duration, auto session | Entry not >60s future |
| Trade review (disclosure) | Strategy, notes, timeframe, plan, market, news, **Psychology sheet** | — |
| Media | Screenshot crop; create/link clip (create mode) | Reel pipeline |
| Sharing | Share to profile, caption | Visibility |
| Sticky CTA | Save / background upload job | `GlobalUploadCoordinator` |

**Draft:** Save Draft toolbar + `ContentDraft` restore (create mode).

---

### 1.5 Calendar (`CalendarHomeView` / `TradingDayDetailView`)

| Scope | Components | Data path |
|-------|------------|-----------|
| **Month** | Account dropdown (copy groups), month grid, `CalendarMonthSummaryBar`, day tap → day detail | Analytics V2 when flagged; **copy-group dedupe** falls back to trade-level aggregation |
| **Year** | Year grid → jump to month | Same pipeline |
| **Day detail** | Net P&L hero, wins/losses/gross/win rate/avg R:R grid, `ProfileTradeCard` list | `loadDayTrades` RPC (V2) or legacy aggregator |

**Semantics:** Legacy trading-day **18:00 ET rollover** vs Analytics V2 **civil ET** (documented split on iOS). Web calendar currently uses client trade-cache bucketing via `getTradingDayKey` — aligns closer to legacy path than V2 RPC.

**Dashboard handoff:** `DashboardDestinationAccountFilterSeed` → calendar account filter.

---

## 2. Current web implementation assessment

### 2.1 Trades list (`/trades`)

| Area | Implementation | Legacy / constraints |
|------|----------------|----------------------|
| Layout | `trade-page-native-theme`, `max-w-[1600px]`, desktop `TradeFilterBar` + KPI strip + list/photos; mobile `MobileWebTradesSurface` | `tradesNativeTheme.css`; mixed token + legacy white text |
| Data | `useCachedTrades({ fullHistory: true })`, `excludeBacktestTrades` | REST cache; not `tradesList` V2 RPC |
| Grouping | `groupTradesForTradesPageDisplay` | KPI strip **does not** `dedupeCopyTradedTradesForMetrics` |
| Filters | Account + copy groups (lazy), mode, timeframe, single day, result, public-only | Missing session/symbol/setup/hold/direction/visibility/pictures |
| Sort | `sortTradesForDisplay` **disabled on web** (`!nativeIos` guard) | Desktop: no sort UI |
| Search | Mobile web only; runs on **paginated slice** | Bug: sort/search after slice |
| Drilldown | `consumeDashboardChartDrilldown` on mount; banner clear only | **FIND-02G-009** scope drift |
| Mutations | Edit overlay / `?edit=`, delete RPC, QuickTrade, performance share | Desktop empty state has no Add Trade |
| Detail nav | Desktop: `DetailModalShell`; mobile: `/trade/[id]` + cache | Differs from native push-only |

### 2.2 Trade detail (`/trade/[id]`)

| Viewport | Presentation | Gap severity |
|----------|----------------|--------------|
| Mobile web | `MobileWebTradeDetailSurface` — full stats, owner menu, vault, AI link | Missing psychology/setup sections; no comparison analytics; owner comments hidden |
| Desktop | Narrow `max-w-xl` social-style card | **No owner Edit/Delete/Share/Vault**; sparse metrics |

**Data:** `tradeDetailCache` → `rpcTradeOwnerReadResult` / shared viewer path — contract aligned with iOS owner read.

**No web usage** of `tradeDetailOwnerComparison` RPC (native comparison section).

### 2.3 Add / Edit trade

| Surface | Role |
|---------|------|
| `QuickTradeModal` | Compact create from trades/dashboard/create hub |
| `InputTradeForm` | Full create (`/app`), edit modal, CSV/broker review |
| `PostTradeReflectionSheet` | Wired in `InputTradeForm` only |

**Known correctness risks (Pass 1):** `QuickTradeModal` copy-group path hardcodes session, drops screenshot/reel/realized R:R (subagent-verified).

### 2.4 Calendar (`/calendar`)

| Desktop | Mobile web |
|---------|------------|
| Month grid + right panel stats/day trades | Month **and** year scope |
| No year view, no Today jump | `MobileWebCalendarYearView` |
| `CustomSelect` accounts — **no copy groups** | Same filters in header |
| Day trades: `TradesPageTradeCard` | No navigation to `/trade/[id]` on tap |

**No** dashboard account filter seed. Data from same trade cache as trades list, not calendar V2 RPC (`calendar` flag OFF on web).

---

## 3. Component-level parity matrices

**Legend:** ✅ Match · ⚠️ Partial · ❌ Missing · 🔧 Correctness issue · 🖥️ Web-only preserve

### 3.1 Trades list

| Component | iOS | Web | Class | Notes |
|-----------|-----|-----|-------|-------|
| Account + copy-group filter | ✅ | ⚠️ | B | Web has picker; calendar lacks groups |
| Filter dimensions (full sheet) | ✅ | ❌ | B | 6+ dimensions missing web |
| Search (full list) | ✅ | ⚠️ | **A/B** | Mobile only; wrong slice scope |
| Sort (8 keys) | ✅ | ⚠️ | **A/B** | Desktop none; web sort gated off |
| List vs photos grid | ✅ persisted | ⚠️ | B | Desktop only; mobile list-only |
| Copy-group card grouping | ✅ | ✅ | — | Shared `copyTradePresentation` |
| Copy metrics dedupe in summary | ✅ | ❌ | B | KPI strip over-counts copy siblings |
| Dashboard chart drilldown chips | ✅ | ⚠️ | B | Bucket works; scope drift **FIND-02G-009** |
| Dashboard account seed | ✅ | ❌ | B | Only chart drilldown seeds scope |
| Pagination | ✅ cursor pages | ⚠️ | C | Load-more 10; acceptable Pass 1 |
| Trade AI / Backtest shortcuts | ✅ toolbar | ❌ | B | Defer or Pass 1 toolbar row |
| Performance share | — | 🖥️ | D | Preserve |
| Pull to refresh | ✅ | ✅ | — | `NativeIosPullToRefresh` |

### 3.2 Trade detail

| Component | iOS Journal | iOS Social | Web mobile | Web desktop |
|-----------|-------------|------------|------------|-------------|
| Quick stats (R:R stack) | ✅ | ⚠️ reduced | ✅ | ⚠️ partial |
| Psychology / setup journal | ✅ | hidden | ❌ | ❌ |
| Comparison analytics | ✅ Pro | hidden | ❌ | ❌ |
| Ticker history | ✅ Pro | hidden | ❌ | ❌ |
| Inline Trade AI | ✅ | — | Link out | ❌ |
| Linked clip on media | ✅ | ✅ | ✅ | ⚠️ |
| Owner overflow actions | ✅ | — | ✅ | ❌ |
| Social comments | — | ✅ | ✅ viewer | ✅ |
| Owner sees own comments | — | — | ❌ | N/A |
| Private copy-link guard | ✅ | — | ❌ | ❌ |

### 3.3 Add / Edit trade

| Component | iOS | Web | Class |
|-----------|-----|-----|-------|
| Manual form fields (core) | ✅ | ✅ `InputTradeForm` | — |
| Quick add compact | ✅ | ✅ `QuickTradeModal` | — |
| Copy group save fidelity | ✅ | 🔧 QuickTrade | **A** copy-group path |
| Draft save/restore | ✅ | ❌ | B |
| Instrument picker UX | ✅ structured | ⚠️ free text | B |
| Psychology sheet | ✅ | ✅ in full form | — |
| Clip create/link on save | ✅ | ⚠️ partial | B |
| CSV hub | ✅ | ✅ `/import` | — |
| Screenshot crop | ✅ | ✅ | — |
| Full TP / Early Exit / Max R:R | ✅ | ✅ in `InputTradeForm` | — |

### 3.4 Calendar

| Component | iOS | Web | Class |
|-----------|-----|-----|-------|
| Month grid + P&L cells | ✅ | ✅ | — |
| Year scope | ✅ | ⚠️ mobile only | B |
| Copy-group account filter | ✅ | ❌ | B |
| Dashboard account seed | ✅ | ❌ | B |
| Day detail metrics hero | ✅ | ✅ stats panel | — |
| Day trade list | ✅ compact cards | ⚠️ heavy cards | B |
| Analytics V2 / bootstrap | ✅ when flagged | ❌ trade cache | **D** Pass 3 |
| Copy dedupe on day totals | ✅ | ❌ | B |

---

## 4. Confirmed functionality gaps (classified)

### Class A — Blocking Pass 1 (correctness / broken workflow)

| ID | Gap | Evidence | Target IMP |
|----|-----|----------|------------|
| **FIND-03A-001** | Web trades list **sort disabled** on non-native web | `trades/page.tsx` L516-518 | IMP-03B |
| **FIND-03A-002** | Mobile search/sort applies to **first N paginated rows** only | `MobileWebTradesSurface` + `displayedTrades` slice | IMP-03B |
| **FIND-03A-003** | Desktop trade detail **no owner mutations** | `TradeDetailPageClient.tsx` desktop branch | IMP-03C |
| **FIND-03A-004** | `QuickTradeModal` copy-group save omits session/image/reel/R:R | `QuickTradeModal.tsx` copy path | IMP-03D |
| **FIND-03A-005** | Chart drilldown **stale bucket** after scope change | `trades/page.tsx`; **FIND-02G-009** | IMP-03B |

### Class B — Meaningful Pass 1 (native parity / workflow)

| ID | Gap | Defer? |
|----|-----|--------|
| FIND-03A-006 | Missing filters: session, symbol, setup, hold, direction, visibility, pictures-only | Pass 1 subset: direction + visibility + pictures |
| FIND-03A-007 | Desktop trades: no search, no Add Trade entry in filter bar | IMP-03B |
| FIND-03A-008 | Mobile: no photos grid toggle | IMP-03B or P2 |
| FIND-03A-009 | Trade detail psychology/setup fields not shown | IMP-03C |
| FIND-03A-010 | Trade detail comparison + ticker history (Pro) | IMP-03C (read RPC if exists) or document defer |
| FIND-03A-011 | Calendar: no copy groups, no dashboard seed, desktop year | IMP-03E |
| FIND-03A-012 | KPI dedupe for copy-traded metrics on trades page | IMP-03B |
| FIND-03A-013 | Private trade copy link without make-public prompt | IMP-03C |
| **FIND-02G-007** | Mobile dashboard hour chart no drilldown | Dashboard + IMP-03B verify |

### Class C — Pass 2 visual / consistency

| ID | Gap |
|----|-----|
| FIND-03A-020 | `tradesNativeTheme.css` legacy colors vs `--tt-*` only |
| FIND-03A-021 | Calendar mobile hardcoded light fallbacks |
| FIND-03A-022 | Trades KPI strip vs iOS (no native KPI row — web enhancement; tune spacing Pass 2) |
| FIND-03A-023 | Unify `TradeFilterBar` vs mobile filter sheet visual parity with dashboard V2 bar |

### Class D — Pass 3 data / performance / flags

| ID | Gap | Source |
|----|-----|--------|
| FIND-03A-030 | Trade list not on `tradesList` / summary V2 RPC | `02-ios-web-parity`, flags OFF |
| FIND-03A-031 | Calendar not on `calendarAnalyticsV2` bootstrap | Same |
| FIND-03A-032 | Numeric RTV: R:R, session buckets, futures weekday drilldown vs iOS | Requires staged auth RTV |
| FIND-03A-033 | Pagination at 40 vs web load-more 10 | Performance Pass 3 |

---

## 5. Desktop and mobile layout proposals

**Content width assumptions** (per playbook): viewport minus sidebar — expanded **15.5rem**, collapsed **4.25rem**, top bar **3.5rem**. Trades page already uses `max-w-[1600px]` with horizontal padding; V2 should add **`data-tt-trades-v2`** (or shared journal scope) for scoped CSS like dashboard.

### 5.1 Trades list

**Desktop (≥1024px)**

```
┌─────────────────────────────────────────────────────────────┐
│ Page title (shell top bar) · optional Trade AI / Add Trade    │
├─────────────────────────────────────────────────────────────┤
│ V2 filter row: [Account/Copy ▼] [Filters ▼] [Search────────] │
│                [List|Photos]                    [Performance] │
├─────────────────────────────────────────────────────────────┤
│ Optional drilldown banner (dashboard bucket)                  │
├──────────┬──────────┬──────────┬──────────┐                     │
│ KPI strip (4) — use deduped scope metrics                   │
├─────────────────────────────────────────────────────────────┤
│ Main: 2-col card grid (list) OR 3–4 col photos grid           │
│       min-w-0; card min ~280px                                │
└─────────────────────────────────────────────────────────────┘
```

- Reuse `DashboardV2FilterBar` patterns: `TradeAccountPicker` `filterLayout="v2"`, semantic slots in scoped CSS.
- Preserve performance share (web enhancement) as secondary action, not iOS-blocking.

**Mobile (<768px)**

- Match iOS order: **search** → account capsule + Filters sheet → chips → count → cards.
- Add **layout toggle** in filter sheet or header (list/photos).
- Full-list search/sort **before** pagination slice (fix FIND-03A-002).
- Tap → `/trade/[id]` (keep); consider sheet only for quick peek if product prefers (default: full page like iOS).

**Appearances:** All tokens from `web-v2-appearance.css`; retire `text-white` page default under V2 scope.

---

### 5.2 Trade detail

**Desktop**

```
┌──────────────────────────────────────────────────────────────┐
│ ← Back    Trade · TICKER              [Overflow ⋮] (owner)     │
├──────────────────────────────┬───────────────────────────────┤
│ Primary column (~60%)        │ Secondary column (~40%)       │
│ · Headline + quick stats     │ · Screenshot / linked clip      │
│ · Journal sections           │ · Comparison (Pro) OR upsell  │
│ · Notes / psychology         │ · Ticker history (Pro)        │
│ · Social engagement (public) │ · Trade AI CTA                │
├──────────────────────────────┴───────────────────────────────┤
│ Comments (full width when public)                             │
└──────────────────────────────────────────────────────────────┘
```

- Use **extra width** for side-by-side media + stats (iOS is single column; desktop improvement allowed).
- **Require** owner overflow on desktop (parity fix).

**Mobile**

- Keep single-column iOS order: headline → stats → media → journal → Pro sections → AI → comments.
- Show owner comments on public own trades.

---

### 5.3 Add / Edit trade

**Desktop:** Centered modal **or** dedicated `/app` full-page with **two-column** form (Trade+Risk left, Timing+Review+Media right); max-width ~960px; sticky footer Save.

**Mobile:** Full-screen sheet / page; sticky bottom CTA (match iOS); psychology as sub-sheet.

**Unification:** Single field model shared by Quick Trade (simplified) and full form — avoid divergent save pipelines.

---

### 5.4 Calendar

**Desktop**

```
┌─────────────────────────────────────────────────────────────┐
│ Calendar · [Account ▼ incl. copy groups]  [Month | Year]     │
│ ◀ Month Year ▶  [Today]                                      │
├───────────────────────────────┬─────────────────────────────┤
│ Calendar grid (7-col)         │ Month summary OR day panel     │
│ weekly totals                 │ Selected day stats + trades    │
└───────────────────────────────┴─────────────────────────────┘
```

- Add **Year** scope on desktop (port `MobileWebCalendarYearView`).
- Day trades: compact mobile card component + link to `/trade/[id]`.

**Mobile:** Retain current month/year toggle; align header filters with trades V2 account picker.

---

## 6. Reusable Web V2 components

| Asset | Use in trades ecosystem |
|-------|-------------------------|
| `web-v2-appearance.css` `--tt-*` | All surfaces |
| `.tt-v2-title`, `.tt-v2-metric`, `.tt-v2-card` | KPI, cards, forms |
| `TradeAccountPicker` `filterLayout="v2"` | Trades, calendar, drilldown banner |
| `DashboardV2FilterBar` slot pattern | Adapt → `TradesV2FilterBar` (new presenter, same primitives) |
| `dashboardV2Canvas.css` scoping pattern | `data-tt-trades-v2` scoped overrides |
| `groupTradesForTradesPageDisplay`, `dedupeCopyTradedTradesForMetrics` | List + stats |
| `dashboardChartDrilldownStore` + `tradeMatchesDashboardChartDrilldown` | Drilldown (fix scope) |
| `writeTradeDetail` / `tradeDetailCache` | List → detail |
| `ChartWhenSized` | If calendar year chart migrated |
| `EmptyState`, skeleton components | Loading parity |
| `ConfirmModal`, `useDeleteTradeConfirmation` | Keep behavior |

**Refine before reuse:** `TradeFilterBar` (legacy layout), `tradesNativeTheme.css`, desktop `DetailModalShell` vs route detail (product decision in IMP-03B).

---

## 7. Data and mutation dependencies

**Read path (preserve contracts):**

| Consumer | Source | Invalidation |
|----------|--------|--------------|
| Trades list | `useCachedTrades`, accounts cache | `refreshTrades`, RT optional |
| Trade detail | `rpcTradeOwnerReadResult`, viewer sanitize | Cache + refetch on edit |
| Calendar | Same trade cache + `ensureRichTradeRowsByIds` for day panel | Trade refresh |
| Dashboard | Same cache (drilldown writes sessionStorage) | — |
| Scorecard / psychology / rules | Scoped trades from cache / separate loaders | Trade mutate events |

**Mutations (do not change RPC/signatures in Pass 1):**

| Action | Entry | Cache / side effects |
|--------|-------|----------------------|
| Create manual | `saveManualTrade`, `insertCopyTradedTrades` | `prependTradeInCache`, posts, reels |
| Edit | `InputTradeForm` update paths | `upsertTradeInCache`, reel visibility sync |
| Delete | `deleteUserTrade` → `delete_own_trade` RPC | `removeTradeFromCache`, `notifyTradeDeleted`, reel unlink |
| Visibility | Share toggles | `notifyTradeVisibilityChanged`, feed patches |

**Downstream pages affected by trade CRUD:** Dashboard analytics (client recompute), Calendar day cells, Trading Scorecard (rules compliance stores), Psychology analytics, Profile trades tab, Feed linked trades, Leaderboard (indirect).

**Pass 3 only:** Enable `calendar` / `tradesList` flags, wire RPC bootstraps — **out of scope** for IMP-03 Pass 1 per guardrails.

---

## 8. Dashboard carryover fixes

### FIND-02G-007 — Mobile hourly performance drilldown

| Field | Detail |
|-------|--------|
| Symptom | Pro mobile **Trading Hours** chart does not navigate to trades |
| Root cause | `DashboardMobileProTabs.tsx` renders `MobileWebDashboardHourTimeline` **without** `onSelectBar`; weekday path wired in `DashboardCharts.tsx` |
| **Implementation point** | `app/components/dashboard/DashboardMobileProTabs.tsx` (~L156); pass `onSelectBar` from `app/(app)/dashboard/page.tsx` `onChartDrilldown` (same as desktop/weekday) |
| Owner | Can ship **before IMP-03B** (dashboard-only diff) or as first commit in IMP-03B |
| Verify | Tap hour on mobile Pro → `/trades` with bucket banner + hour filter |

### FIND-02G-009 — Chart bucket persistence after scope change

| Field | Detail |
|-------|--------|
| Symptom | User changes account/date on Trades after drilldown; **chart bucket filter remains** |
| Evidence | `chartDrilldown` state set once from `consumeDashboardChartDrilldown`; scope setters do not clear it; `filteredTrades` still applies `tradeMatchesDashboardChartDrilldown` |
| **Implementation point** | `app/(app)/trades/page.tsx`: on `accountFilter`, `timeframe`, `selectedDate`, `customRange*`, `accountTypeFilter`, `showPublicOnly` change — **clear** `chartDrilldown` + `clearDashboardChartDrilldown()` **or** re-validate seed.scope vs active filters and auto-clear with toast |
| Recommended UX | Auto-clear bucket when any scope dimension diverges from `seed.scope`; keep banner only while scopes match |
| Also consider | `tradesPageFiltersToRevealTrade` should clear chart drilldown when widening filters for `?trade=` deep link |
| Verify | Drilldown → change account → list matches new account without weekday/hour constraint |

**Do not reopen** dashboard mosaic redesign; FIND-02G-008 (other chart browse) stays in backlog P1-DASH-002.

---

## 9. Recommended implementation sequence

```mermaid
flowchart LR
  subgraph foundation [Shared foundation]
    F1[V2 page scope + tokens]
    F2[Account picker v2 reuse]
    F3[Drilldown scope fix]
  end
  subgraph parallel [Parallel after F1]
    B[IMP-03B Trades list]
    C[IMP-03C Trade detail]
    D[IMP-03D Add/Edit]
  end
  E[IMP-03E Calendar]
  F1 --> B
  F1 --> C
  F1 --> D
  F2 --> B
  F2 --> E
  F3 --> B
  B --> E
```

| Phase | Work | Files (primary) | Parallel? |
|-------|------|-----------------|-----------|
| 0 | FIND-02G-007 hour drilldown | `DashboardMobileProTabs.tsx`, `dashboard/page.tsx` | Independent |
| 1 | IMP-03B foundation + list | `trades/page.tsx`, `TradesPageMainContent.tsx`, new `trades/v2/*`, scoped CSS | — |
| 1b | FIND-02G-009 in 03B | `trades/page.tsx` | With 03B |
| 2 | IMP-03C detail | `TradeDetailPageClient.tsx`, `MobileWebTradeDetailSurface.tsx`, new desktop layout | **Parallel** with 03D after 03B started |
| 2 | IMP-03D add/edit | `InputTradeForm.tsx`, `QuickTradeModal.tsx` presentation only | **Parallel** |
| 3 | IMP-03E calendar | `calendar/page.tsx`, mobile year port to desktop | After account filter extract |
| 4 | Cross-verify drilldown | Dashboard → trades → detail → back | Sequential QA |

**File ownership notes:** Avoid simultaneous heavy edits to `InputTradeForm.tsx` and `QuickTradeModal.tsx` without coordination (03D single owner). `trades/page.tsx` owned by 03B until list stable.

---

## 10. Pass 1 completion criteria (trades ecosystem)

Per page, **substantially improved** layout + **no open Class A** without PO acceptance:

| Page | Pass 1 done when |
|------|------------------|
| **Trades list** | V2 tokens; sort/search on full filtered set; core filters OR documented subset; drilldown scope safe; desktop Add Trade; copy dedupe in KPIs; mobile layout aligned to iOS order |
| **Trade detail** | Desktop owner actions; journal fields visible (stats + psychology/setup); social unchanged; three appearances |
| **Add/Edit** | Copy-group quick save fixed; unified visual system; psychology sheet reachable |
| **Calendar** | Copy-group filter + dashboard seed; desktop year; day trade navigation |

**Not required Pass 1:** Pixel-perfect spacing, comparison RPC UI (may defer with PO), tradesList V2 RPC, calendar analytics V2 RPC, draft save, screenshot AI prefill.

---

## 11. Deferred Pass 2 and Pass 3 findings

| Pass | Items |
|------|-------|
| **P2** | Filter bar icon shortcuts (Trade AI, Backtest); photos grid on mobile polish; calendar theme tokens; trades modal vs route unification; `TradeFilterBar` retirement |
| **P3** | `tradesList` / `calendarAnalyticsV2` flags; numeric RTV; pagination scale; server-side search |

Backlog IDs: added to [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md) §Trades.

---

## 12. Protected dependency assessment

| Dependency | Class | Trades IMP rule |
|------------|-------|-----------------|
| `native-ios/**` | A | Read-only reference |
| `supabase/migrations/**` | A | No changes |
| `delete_own_trade` RPC, `rpcTradeOwnerReadResult` | B | Call only; no contract change |
| `lib/saveManualTrade.ts`, `lib/deleteTrade.ts`, `lib/tradeCopyTrading.ts` | C | Presentation callers only; copy-group **bugfix** in QuickTrade allowed if behavior matches iOS |
| `lib/appDataCache.ts` | C | No cache key semantic change |
| `lib/subscription.ts`, `useProGate` | B | UI gating only |
| `app/api/trade-import/*`, AI routes | B | No changes |
| Comparison RPC SQL | B | **Do not add** new RPCs; optional **read** existing if client already generated |

**Shell:** No sidebar/header IMP in trades scope.

---

## 13. Verification limitations

| Limitation | Impact |
|------------|--------|
| No authenticated browser session in IMP-03A | Layout proposals source-only |
| No iOS runtime RTV | R:R and calendar rollover numeric parity unproven |
| Git history not mapped to IMPs | Evidence = current tree + docs |
| Comparison RPC | Not grep-matched in web `app/` — native uses iOS repository; web may need new **presentation** wiring to existing contract (investigate in IMP-03C, flags unchanged) |

**Required before IMP-03B Verified:** `npm run build`, lint touched files, authenticated drilldown matrix (weekday/hour), free vs Pro trades filters, three appearances on trades list.

---

## 14. Work package split decision

| Question | Answer |
|----------|--------|
| One IMP for all? | **No** — file contention and different parity classes |
| Minimum viable sequence? | **03B → (03C ∥ 03D) → 03E** |
| Calendar separate IMP-04? | Acceptable to keep **IMP-04** label for calendar if program table prefers; technical dependency is **03B filter primitives** |
| Dashboard fixes in 03A? | **No code** in 03A; 007 optional pre-03B; 009 in **03B** |

---

## Cross-links

- Playbook: [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md)  
- Design system: [11-web-v2-design-system](./11-web-v2-design-system.md)  
- Progress: [09-implementation-progress](./09-implementation-progress.md)  
- Backlog: [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md)  
- Protection: [00-protection-rules](./00-protection-rules.md), [07-protected-dependency-registry](./07-protected-dependency-registry.md)