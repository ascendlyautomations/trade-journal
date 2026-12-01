# IMP-02A — Dashboard Redesign Preflight

**Date:** 2025-11-30  
**Branch:** `web-modernization`  
**Status:** Complete — **read-only** (no app/native/backend edits)  
**Next:** Product layout selection → **IMP-02B** implementation

**Sources inspected (primary):**

| Platform | Key paths |
|----------|-----------|
| **iOS V1.1** | `native-ios/TradeTraxs/TradeTraxs/Features/Home/Dashboard/Views/DashboardHomeView.swift`, `…/Components/DashboardChartsSection.swift`, `…/Components/DashboardFilterBar.swift`, `…/ViewModels/DashboardViewModel.swift`, `…/Components/DashboardEquityHero.swift`, `…/Components/DashboardTradingScorecardSection.swift`, `…/Components/DashboardTradingRulesComplianceSection.swift`, `…/Components/DashboardInsightsSection.swift`, `…/Components/DashboardScopeFilterSheet.swift` |
| **Web V1** | `app/(app)/dashboard/page.tsx`, `useDashboardAnalytics.ts`, `DashboardFilters.tsx`, `DashboardDesktopTerminal.tsx`, `DashboardCharts.tsx`, `DashboardMobileProTabs.tsx`, `app/components/mobile/dashboard/MobileWebDashboard*.tsx` |

Historical audits (`02-ios-web-parity.md`, `03-data-architecture.md`) were cross-checked; **this preflight prioritizes current source**.

---

## A. Native iOS V1.1 dashboard hierarchy

### Chrome (outside vertical scroll)

| Control | Placement | Action | Visibility |
|---------|-----------|--------|------------|
| **Calendar** | Nav leading | `viewModel.openCalendar()` | Production (not TraxPro preview embed) |
| **Activity** | Nav trailing | Push Home → Activity; badge from `ActivityInboxStore` | Production |

### Scroll order (`productionDashboardSections` in `DashboardHomeView.swift`)

| # | Section | Primary / secondary | Metrics & visuals | Interactions | Gating / conditions |
|---|---------|-------------------|-------------------|--------------|---------------------|
| **0** | **Filter bar** (`DashboardFilterBar`) | **Primary** — scope | Account/copy-group picker; **Scope filters** button → sheet; tool icons: **Trades**, **Reports**, **Withdrawals** | Sheet: time period, custom dates, account type, visibility | Hidden in TraxPro preview embed; shown when loading/loaded/failed |
| **1** | **Onboarding quick actions** | Supporting | **Getting Started** card; **Trading preference discovery**; **Daily check-in**; **Broker import** (`DashboardImportTradesSection`) | Navigation sheets / import flows | Getting Started: `gettingStartedStore.shouldShowDashboardCard`; import: broker eligibility store |
| **2a** | **Equity hero** (`DashboardEquityHero`) | **Primary** | Hero title (account value vs net P&L semantics), **period title**, equity curve, optional withdrawal summary, personal drawdown settings | Tap withdrawals → history; gear → drawdown settings sheet | Live account value path when single funded account selected; chart overlay loading states |
| **2b** | **Metric strip** (`DashboardMetricStrip`) | **Primary** glance KPIs | **Win Rate**, **Profit Factor**, **Expectancy**, **Avg Target RR** | — | Empty-scope placeholders when filter has zero trades in scope |
| **2c** | **Performance cards grid** (2-col) | **Secondary** | **Avg Win**, **Avg Loss**, **Best Trade**, **Biggest Loss**, **Max Drawdown**, **Payouts** | Payouts card uses live `WithdrawalsHistoryStore` | Payouts chip appended in view |
| **3** | **Prop firm status** (`PropFirmStatusCard`) | **Primary** when applicable | Prop firm snapshot for selected account | Open prop firm details | Single **prop firm account** filter; hidden when `restrictsPropFirmMode` |
| **4** | **Trading scorecard** | **Primary** discipline | Ring score + compliance lines (plan adherence, post-loss, check-in days) | Open scorecard detail | Section info popover |
| **5** | **Trading rules compliance** | **Primary** Pro discipline | Rules adherence presentation from `TradingRulesComplianceSessionStore` | Analytics detail; settings | TraxPro presentation gating (`premiumAnalyticsPresentation`) |
| **6** | **Charts** (`DashboardChartsSection`) | **Primary** analytics | See chart table below | Browse handlers → filtered trades lists | **Free** vs **TraxPro** order |
| **7** | **Psychology guardrails** | **Supporting** | Banners from `psychologyGuardrailNotices` | Dismiss | Non-empty only |
| **8** | **Insights** (`DashboardInsightsSection`) | **Secondary** | Collapsible: Performance, Advanced Edge, Risk & Behavior text insights | Expand/collapse groups | Client-derived from scoped trades |
| **9** | **Psychology insights** | **Secondary** Pro | Cards vs daily check-in correlation; unlock progress | Open psychology analytics (highlight section) | `premiumAnalyticsPresentation == .unrestricted` |
| **10** | **TraxPro upsell** | Supporting | Entitlement verification CTA | Retry verify | When premium presentation restricted |

### Chart order (`DashboardChartsSection.swift`)

**Free (`standardChartsContent`):**

1. Win / Loss  
2. Trading Sessions  
3. Weekdays  
4. Long vs Short  
5. Symbol Performance  

**TraxPro (`traxsProChartsContent` + `showsStandardCharts`):**

1. Win / Loss  
2. Trading Sessions  
3. **Trading Hours** (Pro)  
4. **Hold Time** (Pro)  
5. Weekdays  
6. Long vs Short  
7. Symbol Performance  
8. **R:R Targeting** (Pro)  
9. **Setup Performance** (Pro)  
10. **Underwater Drawdown** (Pro)  

### States

| State | Behavior |
|-------|----------|
| **Loading** | Skeleton below filter bar; retains summary if present |
| **Failed (no summary)** | Error + retry; filter bar remains |
| **Loaded, no summary** | “Couldn't load analytics” if scope metrics not loading |
| **Empty journal** | Handled upstream (no trades at all — not fully traced in this view; onboarding surfaces dominate) |
| **Pull to refresh** | `viewModel.refresh()` + broker import refresh |

### Feature gates (iOS)

- **`usesDashboardAnalyticsV3`** + `BackendV2FeatureFlags` (`.dashboardAnalyticsGRDB`, `.dashboard`) — authoritative analytics bootstrap / RPC path on iOS (see `DashboardViewModel.swift`).
- **TraxPro** — premium chart blocks, psychology insights, rules compliance presentation, preview upsell.
- **Prop firm mode** — may restrict prop firm status card.

---

## B. Web vs iOS parity matrix

| Feature / section | iOS V1.1 | Web V1 | Parity class | Notes |
|-------------------|----------|--------|--------------|-------|
| Account + copy-group filter | ✓ header dropdown | ✓ `DashboardFilters` | Match | Web toolbar overcrowded at 1440px |
| Scope filters (period, type, visibility) | ✓ sheet | ✓ inline in filters | Match | Different UX |
| Trades / Reports / Withdrawals shortcuts | ✓ filter bar icons | Partial / reports ref / sidebar | **Differ** | Web: reports via hidden ref; withdrawals via nav |
| Calendar | ✓ toolbar | Shell/sidebar + mobile header | Match | |
| Activity / notifications | ✓ Activity nav | Top bar bell / notifications route | Match | Not labeled “Activity” on web |
| Getting Started | ✓ card | ✓ checklist sections | Match | |
| Preference discovery | ✓ slot | ✓ `TradingPreferenceDiscovery` | Match | |
| Daily check-in | ✓ card | ✓ `DailyCheckInDashboardSlot` | Match | |
| Broker import CTA | ✓ section | ✓ `DashboardBrokerIntegrationCard` | Match | |
| Equity hero + curve | ✓ | ✓ `DashboardDesktopTerminal` + mobile equity in `DashboardCharts` | **Differ** | Web splits desktop terminal vs mobile; hardcoded Tailwind colors |
| Metric strip (WR, PF, Exp, Avg RR) | ✓ | ✓ terminal + `MobileWebDashboardMetricStrip` | Match semantics | |
| Performance detail grid | ✓ 2-col chips | ✓ terminal grid / `MobileWebDashboardPerformanceGrid` | Match | Web adds extra desktop metrics (streak, consistency, etc.) |
| Payouts card | ✓ | ✓ via withdrawals total in terminal/mobile | Match | |
| Prop firm status card | ✓ | ✓ `DashboardPropFirmDetails` (Pro, prop account) | Match | Placement differs |
| Trading scorecard | ✓ | ✓ `DashboardTradingScorecard` | Match | |
| **Trading rules compliance (dashboard section)** | ✓ | **✗ on dashboard** | **iOS only on dashboard** | Web: rules in Settings; scorecard overlap — **needs IMP-02 decision** |
| Charts (core 5) | ✓ | ✓ `DashboardCharts` / mobile blocks | Match order (mobile Pro) | |
| Pro charts (hours, hold, RR, setup, drawdown) | ✓ | ✓ Pro paths | Match | |
| Insights (collapsible groups) | ✓ structured | ✓ `DashboardInsights` | **Partial** | Web grouping flatter |
| Psychology insights | ✓ Pro | ✓ `DashboardPsychologyInsights` | Match | |
| Psychology guardrails | ✓ banners | Unclear on dashboard | **Investigate IMP-02B** | |
| TraxPro upsell / preview | ✓ | ✓ `DashboardPremiumPreviewSection` (free) | Match intent | |
| Performance share / public filter | Via visibility in scope | ✓ `showPublicOnly` + share | Web-explicit | |
| Gear / chart visibility toggles | Equity drawdown settings | ✓ `DashboardGearSettings` in filter bar | **Web-only density** | iOS: fewer dashboard chrome toggles |
| `DesktopTerminal` mega-layout | ✗ | ✓ | **Web-only presentation** | Replace in V2 |
| Analytics data path | V3 RPC + GRDB when flagged | Client `useDashboardAnalytics` on **cached trades** | **Correctness risk** | `dashboard` flag **false** on web (`lib/backendV2/flags.ts`) |
| Empty / filtered empty | iOS empty-scope placeholders | ✓ empty states | Match | |
| Demo / explore | Separate flows | Demo paths in page | Match | |

**Web-exclusive (preserve unless product says otherwise):** performance share modal, gear panel chart toggles, `DashboardDesktopLower` / recent trades column layouts, founding challenge card (`TraxsProForLifeCard`), free-tier premium preview section.

---

## C. Data readiness (IMP-02B)

| Metric / section | iOS authority | Web today | Readiness for V2 UI |
|------------------|---------------|-----------|---------------------|
| Scoped trade list / filters | V3 bootstrap + local GRDB fallback | `filteredTrades` from `page.tsx` + cache | **Available** — reuse filters; verify parity with iOS scope rules |
| Summary KPIs (WR, PF, expectancy, RR, PnL, etc.) | `DashboardChartMetrics.Summary` / V3 applier | `useDashboardAnalytics` computes from trades | **Available** with **numeric parity risk** vs iOS V3 |
| Equity curve / account value | `DashboardAccountEquityChartEngine`, overlay RPC | `equityChartData`, live account bundle hooks | **Available** — complex; reuse hooks, redesign presentation |
| Session / weekday / hour charts | Summary fields | Same hook outputs | **Available** |
| Long/short, symbols, hold, RR, setup, drawdown | Summary + Pro coordinators | Hook + some duplicated in `DashboardAnalytics` | **Available**; consolidate presenters in IMP-02B |
| Scorecard | Session store + filtered trades | `DashboardTradingScorecard` + analytics prop | **Available** |
| Rules compliance dashboard block | `TradingRulesComplianceSessionStore` | Not on dashboard; logic exists in analytics libs / settings | **Integration gap** — needs UI wiring, not new RPC (verify) |
| Insights text | `DashboardClientInsights` / presentation model | `DashboardInsights` inputs from hook | **Available** |
| Psychology insights | VM + check-in correlation | `DashboardPsychologyInsights` | **Available** |
| Prop firm snapshot | `propFirmStatus` VM | `DashboardPropFirmDetails` data | **Available** when prop account selected |
| Payouts | `WithdrawalsHistoryStore` | `useWithdrawalsHistory` | **Available** |
| Authoritative Analytics V3 bootstrap | On when flags enabled | `readDashboardBootstrapCache` exists; **flag off** | **Deferred** (IMP-12) unless PO mandates parity gate before ship |

**Classification legend:** *Available* = build V2 UI now with existing hooks; *Parity risk* = UI can ship but numbers must be RTV’d against iOS; *Deferred* = data program, not IMP-02B blocker for layout.

**Do not** enable `dashboard` / V3 flags or new RPCs in IMP-02B without separate approval.

---

## D. Three desktop layout concepts (1440×900 content width ≈ shell sidebar expanded)

Content width after shell ≈ **1180–1200px** (sidebar ~248px). Wireframes are schematic.

### Concept 1 — **Executive cockpit (recommended)**

```
┌──────────────────────────────────────────────────────────────────┐
│ STICKY: Account ▾ │ Scope filters… │ Period ▾     │ ⚙ │ Trades│Reports│Payouts │
├───────────────────────────────┬──────────────────────────────────┤
│ EQUITY HERO + CURVE (~58%)    │ KPI STRIP (4) + PERF GRID 2×3    │
│ Net P&L / account value       │ (~42%)                           │
│                               │                                  │
├───────────────────────────────┴──────────────────────────────────┤
│ PROP FIRM CARD (full width, conditional)                         │
├───────────────────────────────┬──────────────────────────────────┤
│ SCORECARD (~50%)              │ RULES COMPLIANCE (~50%)            │
├───────────────────────────────┴──────────────────────────────────┤
│ CHARTS: 2×2 mosaic (Win/Loss, Sessions | Hours, Hold)              │
│         full-width Weekdays → Long/Short → Symbols               │
│         Pro row: RR | Setup | Drawdown                           │
├──────────────────────────────────────────────────────────────────┤
│ INSIGHTS (collapsible) │ PSYCHOLOGY INSIGHTS (Pro)               │
└──────────────────────────────────────────────────────────────────┘
```

**Above fold (~900px):** Filter bar + hero curve + KPI strip + top performance cards + start of scorecard/rules.

| Pros | Cons |
|------|------|
| Mirrors iOS priority (hero → KPIs → performance → discipline → charts) | Two-column top needs careful min-heights |
| Uses width without duplicating Web V1 terminal | Prop firm + scorecard may push charts down on short viewports |
| Scorecard/rules side-by-side saves vertical scroll | |

**Responsive:** &lt;1200px stack hero above KPI column; charts 1-col.

---

### Concept 2 — **Analytics bands**

```
┌──────────────────────────────────────────────────────────────────┐
│ COMPACT FILTER ROW (single line + overflow ⋯)                    │
├──────────────────────────────────────────────────────────────────┤
│ BAND A: Hero value + equity sparkline/full curve (full width)    │
├──────────────────────────────────────────────────────────────────┤
│ BAND B: [WR][PF][Expectancy][Avg RR]  horizontal metric strip     │
├──────────────────────────────────────────────────────────────────┤
│ BAND C: 3×2 performance micro-cards                              │
├──────────────────────────────────────────────────────────────────┤
│ BAND D: Scorecard | Rules (50/50)                                │
├──────────────────────────────────────────────────────────────────┤
│ BAND E: Chart gallery — CSS grid auto-fit minmax(340px, 1fr)    │
├──────────────────────────────────────────────────────────────────┤
│ BAND F: Insights accordion                                       │
└──────────────────────────────────────────────────────────────────┘
```

| Pros | Cons |
|------|------|
| Very scannable; strong hierarchy bands | More vertical sections; charts start lower |
| Easy token-based styling | Less “terminal” density some traders expect |
| Grid gallery scales to ultrawide | |

---

### Concept 3 — **Split journal / analytics**

```
┌──────────────────────────────────────────────────────────────────┐
│ Filters │ Quick actions: Check-in · Import · Getting started     │
├───────────────────────────────┬──────────────────────────────────┤
│ LEFT (~65%)                   │ RIGHT RAIL (~35%, sticky)         │
│ Hero + equity curve           │ Onboarding & check-in cards       │
│ Metric strip                  │ Prop firm (cond.)                 │
│ Charts (scroll)               │ Payouts + withdrawals summary     │
│                               │ Tool links                        │
├───────────────────────────────┴──────────────────────────────────┤
│ Full width: Scorecard → Rules → Insights → Psychology              │
└──────────────────────────────────────────────────────────────────┘
```

| Pros | Cons |
|------|------|
| Keeps charts dominant left | Right rail duplicates sidebar nav partially |
| Sticky actions visible | **De-prioritizes** scorecard vs iOS (below fold) — needs PO approval |
| Good for ultrawide | |

---

## E. Recommended desktop layout

**Recommend Concept 1 — Executive cockpit.**

**Rationale:** Closest to iOS **cognitive order** while using desktop width for **hero + performance column** and **scorecard | rules** pairing. Avoids Web V1 `DashboardDesktopTerminal` monolith and toolbar overlap. Chart mosaic preserves Pro interleave without one oversized equity chart consuming the entire viewport.

**Above-the-fold target (1440×900):** Filters → equity hero (moderate height, not full-viewport chart) → four KPI chips → first row of performance cards → beginning of scorecard/rules.

**Controls (replace Web V1 toolbar):**

| Control | Placement |
|---------|-----------|
| Account + copy groups | Primary row left |
| Scope filters (period, type, visibility, custom dates) | Primary row — single **Filters** button → sheet/dialog (iOS pattern) |
| Period quick label | Chip next to filters |
| Trades / Reports / Withdrawals | Icon group right (or overflow **⋯** below 1200px) |
| Performance share | Overflow menu (not primary row) |
| Quick add trade | **Omit** (sidebar Create) |
| Gear / chart toggles | **Dashboard settings** submenu (drawdown limit, optional chart visibility) — not full-width gear panel |
| Calendar / Activity | Shell (sidebar + top bar) — not duplicated on dashboard |

---

## F. Mobile web proposal (390×844)

**Follow iOS scroll order**, implemented via refreshed `MobileWebDashboard*` composition (not desktop stack):

1. Optional **page header** (`MobileWebDashboardHeader`) — Calendar | Dashboard | Activity — only when **not** using desktop shell top bar (already partially redundant; **IMP-02B:** hide duplicate when shell provides notifications).  
2. **Sticky compact filter** row (account + filters sheet).  
3. **Quick actions** (getting started, check-in, import) — single column.  
4. **Hero** (`MobileWebDashboardHero`) + **metric strip**.  
5. **Performance grid**.  
6. **Prop firm** (conditional).  
7. **Scorecard** → **Rules compliance** (new mobile block).  
8. **Charts** in iOS order (`DashboardMobileProTabs` sequence).  
9. **Insights** → **Psychology** (Pro).  
10. **Upsell** if free.

**Shared with desktop:** filter state, `useDashboardAnalytics` outputs, modals, scorecard/psychology data hooks. **Separate:** layout components under `app/components/dashboard/v2/` (proposed) and `mobile/dashboard/v2/`.

---

## G. Implementation plan (IMP-02B preview)

| Action | Target |
|--------|--------|
| **Create** | `app/components/dashboard/v2/DashboardV2Page.tsx` (composition only) |
| **Create** | `v2/DashboardV2FilterBar.tsx`, `DashboardV2Hero.tsx`, `DashboardV2MetricStrip.tsx`, `DashboardV2PerformanceGrid.tsx`, `DashboardV2ChartsGrid.tsx`, `DashboardV2Insights.tsx` |
| **Create** | `v2/DashboardV2ScopeFilterSheet.tsx` (presentation; reuse filter handlers from page) |
| **Create** | `mobile/dashboard/v2/*` thin wrappers reusing same data props |
| **Refactor** | `page.tsx` → slim orchestrator calling V2 layout when feature flag / gradual cutover |
| **Reuse** | `useDashboardAnalytics.ts`, `useDashboardModals.ts`, cache loaders, `DashboardTradingScorecard`, psychology components (restyle wrappers), chart data adapters |
| **Replace** | `DashboardDesktopTerminal.tsx`, `DashboardFilters.tsx` layout (keep filter logic), `dashboardCanvas.css` glass patterns |
| **Do not touch** | `lib/backendV2/flags.ts`, RPCs, `useDashboardAnalytics` math (unless separate correctness IMP) |

---

## H. Decisions requiring product owner approval

1. **Trading rules compliance on dashboard** — Add iOS-parity section vs keep settings-only on web.  
2. **Psychology guardrail banners** — Add to web dashboard if iOS has active notices.  
3. **Activity vs Notifications** naming on web mobile header.  
4. **Concept 2 or 3** instead of Concept 1 if preferred.  
5. **Numeric parity gate** — Ship V2 UI with client analytics first vs block on V3 bootstrap program.  
6. **Web-exclusive sections** — `DashboardDesktopLower`, duplicate recent trades, founding challenge placement in V2.  
7. **Concept 3**-style scorecard below fold — only if explicitly approved.

---

## I. Blockers and limitations

| Item | Status |
|------|--------|
| Browser RTV / screenshots | **Not performed** — manual checklist in IMP-02B |
| Full `DashboardViewModel.swift` read (5800+ lines) | **Partial** — hierarchy confirmed via `DashboardHomeView` + charts; edge mutations assumed from grep |
| iOS empty journal first-load | **Not fully traced** — onboarding cards confirmed |
| Web `TradingRulesCompliance` dashboard parity | **Confirmed missing** on dashboard |
| Analytics V3 numeric equivalence | **Unverified** — flag off on web |
| Staging DB isolation | Still **SEC-ENV-001** open |

---

## J. Protection verification

| Check | Result |
|-------|--------|
| `native-ios/` modified | **No** |
| `supabase/` / RPC / migrations | **No** |
| Application code modified in IMP-02A | **No** |
| Only docs updated | **Yes** — this file + progress tracker |
| Commit / push / deploy | **No** |

---

## References

- Product direction: [10-web-v2-product-direction.md](./10-web-v2-product-direction.md)  
- Design system: [11-web-v2-design-system.md](./11-web-v2-design-system.md)  
- Historical parity: [02-ios-web-parity.md](./02-ios-web-parity.md) (P-01 dashboard analytics)