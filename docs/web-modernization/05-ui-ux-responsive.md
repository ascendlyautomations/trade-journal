# Audit 05 — UI/UX, Responsive Design & Visual Direction

**Date:** 2025-11-30  
**Status:** Complete (investigation-only)  
**Companion docs:** [05-design-system](./05-design-system.md) · [05-component-inventory](./05-component-inventory.md)

**Verification legend:** **V** visual (browser/screenshot) · **S** source · **M** manual RTV required

No screenshots were captured in this audit (same constraints as [04-runtime-verification](./04-runtime-verification.md#manual-playbook)). Use the [manual verification checklist](#manual-verification-checklist) at 1440×900 and 390×844.

---

## Executive summary

Audit 05 maps the authenticated TradeTraxs web app against native iOS experience conventions and a nine-viewport responsive matrix. Findings are **predominantly source-verified**; visual confirmation is deferred to staging with an authenticated session.

### Headlines

1. **Theme debt is the highest-leverage visual fix:** Authenticated pages already ship semantic tokens (`authenticatedAppearance.css`), but **dashboard**, **trades**, **social**, and **prop firm** layers still use hardcoded dark-glass RGBA (`UX-011`, `UX-016`) that likely **break light appearance** and diverge from iOS Experience surfaces.
2. **Two desktop breakpoints** (`md` 768px for chrome, **1200px** for journal/social density — `UX-020`) create a tablet “in-between” zone that manual RTV should validate on 1024×768 and 1366×768.
3. **Shell navigation** is top **Navbar** + mobile **tab bar** + hamburger; iOS uses tab bar + stack. A **persistent or collapsible sidebar** is viable for journal/social depth but is a **product decision** (see [§ Navigation alternatives](#6-global-application-shell-and-navigation)).
4. **Dashboard** is the strongest desktop-first opportunity: large `page.tsx`, parallel `MobileWebDashboard*` widgets, and `dashboardCanvas.css` at 1200px+ — tie visual refresh to Audit 03 **Analytics V3** bundle (data + layout together).
5. **Largest UX surface area:** `community/page.tsx`, `feed/page.tsx`, `messages/[id]/page.tsx`, `settings/page.tsx` — layout consistency and multi-column desktop patterns matter more than new primitives.
6. **Preserve** `modalLayout.ts`, `uiPrimitiveStyles.ts`, `MobileWebTabBar`, and platform chrome adapters; **consolidate** duplicate dashboard metrics and button APIs during implementation.

### Cross-audit dependencies

| Audit 05 concern | Tie to |
|------------------|--------|
| Dashboard metrics / charts | [03-data-architecture](./03-data-architecture.md) Analytics V3, `session` bootstrap |
| Trades list density | [04-performance](./04-performance.md) **RF-001**, trades V2 RPC |
| Feed/messages slow paint | [04-performance](./04-performance.md); skeleton vs cache-first |
| Backend V2 UI gating | [03-flag-readiness](./03-flag-readiness.md) — unfinished nav items may reflect flags, not design |

---

## 1. Native iOS design reference (summary)

Full mapping: [05-design-system.md §1](./05-design-system.md#1-native-ios-reference-read-only).

**Carry to web:** Accent cyan, semantic profit/loss, grouped settings, experience button roles, dashboard metric strips, consistent empty/loading tone.  
**Stay native:** Sheet detents, SF Pro, symbol sizing, haptics, swipe-back.

---

## 2. Responsive viewport matrix

### Investigation method

| Viewport | Method | Result |
|----------|--------|--------|
| All nine sizes | **S** CSS/media queries, shell layout constants | See table below |
| Overflow / sticky / keyboard | **S** + **M** | `overflow-x: clip` on dashboard canvas; tab bar safe-area **S**; DM keyboard **M** |

### Findings by viewport

| Viewport | **S**-verified mechanisms | Issues / RTV |
|----------|---------------------------|--------------|
| 2560×1440 | `max-w-[1600px]` center column | Excess horizontal margin; no secondary rails on dashboard (**UX-021**) **M** |
| 1920×1080 | Same | |
| **1440×900** | Primary reference; 1200px dashboard rules active | Equity strip horizontal scroll container **M** |
| 1366×768 | 1200px desktop dashboard still applies | Metric strip cramming **M** |
| 1024×768 | Between mobile chrome (<768) and full desktop journal | **UX-020** cliff **M** |
| 768×1024 | `md:` mobile tab bar, hidden desktop nav clusters | |
| 390×844 | `MobileWebViewport`, tab bar 49px + safe area | Composer + keyboard **M** |
| 360×800 | Same | Touch targets **M** |

### Breakpoint sufficiency

| Breakpoint | Role | Verdict |
|------------|------|---------|
| `md` (768px) | Mobile vs desktop chrome (`MobileWebViewport`) | **Keep** |
| `min-width: 1200px` | Dashboard canvas, trades/social desktop themes | **Document** as first-class **UX-020**; add intermediate layout **only if** tablet landscape RTV shows broken grids (not assumed) |
| `xl` (1280) | Feed `max-w-[720px]` center, padding steps | **S** |

### Responsive risk register

| ID | Issue | Verification |
|----|-------|----------------|
| UX-001 | Horizontal metric strip scroll on dashboard (`tt-dash-strip` overflow-x) | **S**; nested scroll **M** |
| UX-002 | `100dvh` / header offset assumptions in dashboard canvas | **S** |
| UX-003 | Fixed feed column may feel narrow on ultrawide vs iOS full-bleed feed | **M** |
| UX-004 | Large tables on trades — horizontal scroll vs card list on mobile | **S** / **M** |
| UX-005 | Community/room layouts — multi-panel scroll ownership | **S** (large page) **M** |
| UX-006 | Chart aspect ratios not tokenized | **S** |
| UX-007 | Modal `max-height` safe-area (`modalLayout.ts`) | **S** |
| UX-008 | Sticky navbar auto-hide on mobile (`useMobileAutoHideNavbar`) | **S** **M** |
| UX-009 | Browser zoom 125%+ — desktop nav overflow menu (`useDesktopNavOverflow`) | **S** **M** |

---

## 3. Global design system (summary)

See [05-design-system.md](./05-design-system.md). Key IDs: **UX-011–UX-016**.

---

## 4. Global application shell and navigation

### Current shell (**S**)

| Piece | File(s) | Behavior |
|-------|---------|----------|
| Desktop top nav | `Navbar.tsx`, `navbarDesktopTheme.css` | Brand, primary links, create hub, profile, notifications, overflow “More” |
| Mobile tab bar | `MobileWebTabBar.tsx`, `lib/mobileWebTabBar.ts` | 5 tabs; hides on thread/detail routes |
| Hamburger | `MobileWebHamburgerMenu.tsx` | Secondary destinations |
| App chrome wrapper | `WebAppChrome.tsx` | Upload bar, quick trade host, padding for tab bar |
| Page container | `lib/authenticatedPageShell.ts` | `AUTH_PAGE_CONTAINER_CLASS` |

### Evaluation vs product complexity

Journal + social + rooms + settings exceed typical top-nav link budget; desktop **More** overflow is already required (**S** `useDesktopNavOverflow`).

### Navigation alternatives (no final selection)

| Option | Pros | Cons | Complexity |
|--------|------|------|------------|
| **A. Status quo** (top nav + mobile tabs) | Shipped; works with marketing split; minimal shell change | Poor discoverability for journal sub-routes; ultrawide under-utilized | Low |
| **B. Persistent left sidebar** (journal + social sections) | Faster hops dashboard→trades→calendar; matches many SaaS analytics products | Competes with feed center column; Capacitor width; demo/public routes | Medium |
| **C. Collapsible sidebar** | Best of B on large screens; icon rail at 1024 | State persistence, animation, a11y focus trap on toggle | Medium–high |
| **D. Hybrid** (top bar + contextual secondary nav per domain) | Settings already uses section nav pattern | Inconsistent unless standardized | Medium |
| **E. Contextual only** (tabs within page, e.g. profile) | Localized change | Does not solve global IA | Low–medium |

**Product approval required:** Choose A–E (or hybrid) before implementation bundle **UX-B2**.

**Constraints:** Must not break `demo/*`, guest explore, billing routes, Capacitor (`isNativeIos` branches in Navbar **S**), or marketing homepage scope.

---

## 5. Modals, sheets, overlays

**Policy source:** `app/components/ui/modalLayout.ts` — z-index ladder, scroll lock, stacked escape handling **S**.

| Pattern | Examples | Issues |
|---------|----------|--------|
| Center modal | `Modal.tsx`, `BrokerImportModalShell` | **A** baseline |
| Scrollable body | `ScrollableModalShell` | **A** |
| Mobile bottom sheet | `MobileWebTradesFilterSheet`, upload queue | **M** keyboard |
| Native iOS parallel | `NativeIosPlatformSheet` | Required duplication **M** |
| Feed/community modals | Various in large pages | Possible z-index drift **M** **UX-017** |

**Recommendations (implementation phase):** Enforce modal shell imports; desktop fixed width tokens; mobile full-bleed sheets for destructive flows; document nested modal policy (discouraged).

---

## 6. Light, dark, loading, empty, error

| Area | Finding | ID |
|------|---------|-----|
| Light mode on dashboard CSS | Hardcoded white/10 glass | **UX-016** **S** |
| OG appearance | Tokens exist | **M** parity with iOS OG theme |
| Skeletons | Dashboard + feed patterns | Align with Audit 04 cache-first — avoid full-page blank **UX-018** **S** |
| Empty trades / feed | `EmptyState`, inline copy | **B** inconsistent tone **M** |
| P&L colors | Mix `--tt-positive` and Tailwind greens | **UX-015** **S** |
| Pro gates | `useProGate` overlays | **M** consistency |

---

## 7. Accessibility & interaction quality

| Topic | Status | ID |
|-------|--------|-----|
| Focus visibility on custom buttons | Partial via primitives | **UX-019** **S** — many raw `<button className=...>` in legacy pages **M** |
| Modal focus trap | `Modal.tsx` **S** | Verify thread modals **M** |
| `prefers-reduced-motion` | Limited grep hits | **UX-019** **S** **M** |
| Touch targets (mobile) | `mobileWebTouch.css` **S** | **M** 360px |
| Chart accessibility | Recharts — no standard pattern | **M** |
| Color contrast in light mode | Token-based paths OK; legacy pages **M** |

---

## 8. Dashboard & analytics (deep dive)

**Routes:** `/dashboard` — `app/(app)/dashboard/page.tsx`, `dashboardCanvas.css`, `MobileWebDashboard*`, `DashboardCharts.tsx`.

| Topic | Current (**S**) | Recommendation | Priority |
|-------|-----------------|----------------|----------|
| Metric strip | Horizontal scroll cells, blue labels `#93c5fd` | Semantic tokens; optional 2-row grid on compact widths **M** | P0 |
| Equity curve | Prominent in mobile blocks; desktop canvas sections | Single chart container consuming V3 RPC (Audit 03) | P0 |
| Account + range selectors | Mixed modals/pickers | Shared header toolbar component | P1 |
| Chart grid | Many sections; mobile duplicates | Responsive 2–3 column grid ≥1200px; one data hook | P0 |
| Getting started | Mobile entry + dashboard widgets | Desktop checklist column **M** | P2 |
| Broker import | Modals | Keep `BrokerImportModalShell` | P2 |
| Empty account | `MobileWebDashboardEmptyCopy` | Unify with desktop empty | P1 |

**IDs:** **UX-030** dashboard light-mode breakage; **UX-031** duplicate mobile/desktop chart sections; **UX-032** ultrawide whitespace.

**Data dependency:** Enable `session`/`dashboard` flags + Analytics V3 before pixel-polishing metrics (**03-flag-readiness**).

---

## 9. Page-by-page audit

Columns: **Desktop** / **Mobile** layout shorthand · **iOS ref** · **Issues** · **Priority** · **Complexity** · **Verify**

### Journal & analytics

| Route | Sources | Desktop | Mobile | iOS | Top issues | Pri | Cx | V |
|-------|---------|---------|--------|-----|------------|-----|----|---|
| `/dashboard` | `dashboard/page.tsx`, canvas CSS | Multi-section canvas ≥1200px | `MobileWebDashboard*` stack | `DashboardHomeView` | Glass tokens, duplicate widgets, **UX-030–032** | P0 | High | S+M |
| `/trades` | `trades/page.tsx`, `tradesNativeTheme.css` | Table + filters | `MobileWebTradesSurface` | Trades list | Theme split, perf **RF-001** | P0 | High | S |
| `/trade/[id]` | `trade/[id]/`, mobile surface | Detail modal layout | `MobileWebTradeDetailSurface` | Trade detail | **M** media layout | P1 | Med | S+M |
| `/input`, quick trade | `QuickTradeModal`, `InputTradeForm` | Modal | Modal/sheet | Compose trade | Shared shell OK | P2 | Low | S |
| `/calendar` | `calendar/page.tsx` | Month grid | `MobileWebCalendar*` | Calendar V2 | Desktop density **M** | P1 | Med | S+M |
| `/calendar` day | (linked routes) | — | — | Day detail | **M** | P2 | Med | M |
| `/analytics/propfirm` | `propfirm/`, `propFirmDesktop.css` | Desktop CSS | Mobile surface | Prop firm | 1200px pattern | P1 | Med | S |
| `/psychology/analytics` | `psychology/analytics/` | Standard container | Same | Psychology | Blue title legacy | P2 | Low | S |
| `/psychology/coach` | `psychology/coach/` | Chat layout | Stacked | Coach | **M** keyboard | P2 | Med | S+M |
| `/scorecard` | `scorecard/page.tsx` | Cards | Stacked | Scorecard | **M** | P1 | Med | S+M |
| `/check-in-history` | `check-in-history/` | List | List | Check-ins | **M** | P2 | Low | M |
| `/payouts`, `/withdrawals` | respective pages | Tables/lists | Lists | Payouts | Table responsive **M** | P2 | Med | S+M |
| `/prop-firm-expenses` | `prop-firm-expenses/` | Desktop theme | Mobile | Expenses | **M** | P2 | Med | S |
| `/backtest` | `backtest/` | Lab layout | Cramped **M** | Backtest | Desktop-first opportunity | P2 | Med | M |
| `/import`, `/csv-support` | import flows | Wizard | Wizard | CSV | Modal shells | P2 | Low | S |

### Social & community

| Route | Sources | Desktop | Mobile | iOS | Top issues | Pri | Cx | V |
|-------|---------|---------|--------|-----|------------|-----|----|---|
| `/feed` | `feed/page.tsx` (~3.8k LOC) | Center 720px column | Full bleed + stories | Feed tab | Density, modals, perf | P0 | High | S |
| `/post/[id]` | redirect/deep link | — | — | Post | **S** redirect pattern | P3 | Low | S |
| `/reel/[id]` | `reel/[id]/` | Player | `MobileWebClipsPager` | Clips | Black canvas OK | P1 | Med | S+M |
| `/story/[id]` | story viewer | Fullscreen | Fullscreen | Stories | **M** | P1 | Med | M |
| `/create/*` | create routes | Forms | Mobile compose | Compose | **M** | P2 | Med | M |
| `/explore` | `explore/` | Grid | `MobileWebExplore*` | Explore | **M** | P1 | Med | S+M |
| `/leaderboard` | `leaderboard/` | Table/cards | `MobileWebLeaderboard*` | Leaderboard | Filters duplication | P2 | Med | S |
| `/profile`, `/profile/[id]` | profile pages | Tabs + header | `MobileWebProfile*` | Profile | Header duplication **C** | P1 | Med | S |
| `/profile/insights` | insights | Analytics cards | Stacked | Insights | **M** | P2 | Med | M |
| `/vault` | `vault/page.tsx` | Grid | List **M** | Vault | **M** | P2 | Low | M |
| `/achievements` | `achievementsDesktopDensity.css` | Dense grid | Cards | Achievements | 1200px CSS | P2 | Med | S |
| `/streaks` | `streaks/` | Simple | Simple | Streaks | **M** | P3 | Low | M |
| `/notifications` | `notifications/` | List | List | Activity | **M** | P2 | Low | M |

### Messaging & trade rooms

| Route | Sources | Desktop | Mobile | iOS | Top issues | Pri | Cx | V |
|-------|---------|---------|--------|-----|------------|-----|----|---|
| `/messages` | `MessagesShell`, inbox | Split **M** | `MobileWebMessagesInbox` | Inbox | Multi-column **M** | P0 | High | S+M |
| `/messages/[id]` | ~4.8k LOC | Thread + side **M** | Full-screen thread | Thread | Scroll/composer **UX-005** | P0 | High | S+M |
| `/community` | ~6.7k LOC | Discovery + panels | Stacked | Rooms | Biggest redesign candidate | P0 | Very high | S+M |
| `/room/[id]` | `room/[id]/`, live/* | Chat + voice + broadcast | Mobile room chrome | Room | OBS/live **M** | P0 | High | S+M |
| Live / OBS | `MobileWebObsBroadcastSetupSheet` | Dialog | Sheet | Broadcast | **M** | P1 | Med | S |

### Settings & account

| Route | Sources | Desktop | Mobile | iOS | Top issues | Pri | Cx | V |
|-------|---------|---------|--------|-----|------------|-----|----|---|
| `/settings` | `settings/page.tsx` (~2.4k) | Sidebar hash sections `md:flex` | `MobileWebSettingsHome` | Settings root | Monolith; pattern is good **D** split later | P1 | High | S |
| Integrations | tradovate, rithmic pages | Form wizard | Stacked | Broker | **M** | P2 | Med | S |
| `/affiliate/dashboard` | affiliate | Dashboard cards | Stacked | Affiliate | **M** | P3 | Low | M |

### Additional

| Route | Notes | Pri | V |
|-------|-------|-----|---|
| `/analyst` | Analyst UI + modals | P2 | S |
| `/search` | Results layout **M** | P2 | M |
| `/onboarding`, auth, billing | Outside core shell polish | P3 | S |
| `/demo/*` | `DemoAppShell` — preserve | P2 | S |
| `/admin/*` | Ops tables **M** | P3 | M |
| `/chat` | Legacy superseded? (Audit 01) | P4 | S |

---

## 10. Shared component inventory (summary)

See [05-component-inventory.md](./05-component-inventory.md). **54** `MobileWeb*` files under `app/components/mobile/**`.

---

## 11. Desktop / mobile architecture

| Layer | Share | Separate presentation |
|-------|-------|----------------------|
| Data hooks / caches | ✅ per Audit 03 | — |
| Filters, account pickers | ✅ `TradeAccountPicker` | Sheet vs dropdown |
| Dashboard metrics | **Consolidate** | Strip vs grid |
| Trades list | **Consolidate** after RPC V2 | Table vs cards |
| Feed post row | Partial | Clips pager mobile-only |
| Messages thread | Split today | Desktop split view |

**UX-040:** Document responsive contracts: `{ useX, DesktopXView, MobileXView }` optional pattern vs single responsive component.

---

## 12. Recommended visual direction (draft — product approval)

| Area | Direction |
|------|-----------|
| Shell | Keep top brand bar short term; pilot **collapsible sidebar** for journal domain only if product picks **B/C** |
| Content width | Keep **1600px** max; add **optional right rail** on feed/dashboard at ≥1920 only if product wants social context |
| Typography | Migrate legacy `text-blue-200` titles to `--tt-text` hierarchy |
| Spacing | 4px grid via Tailwind; section gaps `gap-6` / `gap-8` standardized |
| Cards | `--tt-surface` + subtle border; retire `white/5` glass except OG/marketing |
| Charts | Shared container, `--tt-chart-*` only |
| Social | Maintain 720px feed focus; widen side gutters with suggestions/stories on desktop **optional** |
| Messages | Desktop **inbox | thread | details** 3-column when ≥1280 **M** product |
| Settings | Extract `SettingsLayout` from monolith (hash nav + sticky section list) |
| Modals | `ScrollableModalShell` default; sheets on `<md` for filters |
| Loading | Section skeletons, not full-page spinners (Audit 04) |

---

## 13. Implementation bundles

| Bundle | Scope | Depends on | Risk | Acceptance |
|--------|-------|------------|------|------------|
| **UX-B1** Global tokens + primitives | `authenticatedAppearance`, migrate dashboard/trades CSS, `UI_CARD_*` | None | Light mode regressions | Light/dark screenshot matrix on 10 routes |
| **UX-B2** Application shell & nav | Navbar/sidebar decision, secondary nav | **Product** | Demo/capacitor | IA sign-off checklist |
| **UX-B3** Dashboard & analytics UI | Canvas grid, V3 charts, metric strip | Audit 03 B1 analytics | Data mismatch | Metric parity iOS RTV |
| **UX-B4** Trades & calendar | Table responsive, shared filters | Trades V2 RPC | Perf | **RF-001** resolved |
| **UX-B5** Feed & social | Feed width, post modals, stories bar | Feed perf | Large diff | 1440 + 390 RTV |
| **UX-B6** Profiles & explore | Header consolidation, stats row | — | Low | Profile routes |
| **UX-B7** Messages & rooms | 3-col inbox, community decomposition | `messageThreads` flag | Highest LOC | Scroll/composer RTV |
| **UX-B8** Settings & brokers | `SettingsLayout`, integration wizards | — | Medium | Hash deep links |
| **UX-B9** Secondary features | Analyst, admin, onboarding polish | — | Low | Spot check |
| **UX-B10** Responsive + a11y regression | Viewport matrix, focus, contrast | All | CI gap | Playwright viewports (future) |

Coordinate **UX-B3 + Audit 03 analytics bundle** and **UX-B4 + RF-001** in the same releases where possible.

---

## 14. Prioritized findings (IDs)

| ID | Summary | Verify |
|----|---------|--------|
| UX-011 | Hardcoded glass card pattern vs tokens | S |
| UX-012 | Per-page desktop CSS files | S |
| UX-013 | Dual button APIs | S |
| UX-014 | Chart colors off-token | S |
| UX-015 | P&L color inconsistency | S |
| UX-016 | Dashboard light appearance likely broken | S+M |
| UX-017 | Modal z-index drift in mega pages | M |
| UX-018 | Full-page loading vs skeleton sections | S |
| UX-019 | a11y: motion/focus gaps | S+M |
| UX-020 | Dual breakpoint 768 + 1200 | S+M |
| UX-021 | Ultrawide under-utilization | M |
| UX-030–032 | Dashboard-specific (see §8) | S+M |
| UX-040 | Mobile/desktop component sharing pattern | S |

---

## 15. Product decisions requiring approval

1. Navigation model **A–E** (§4).  
2. Desktop feed width / side rails on large monitors.  
3. Messages desktop three-column vs two-column.  
4. **OG appearance** desktop polish priority.  
5. Community page information architecture (single vs split routes).  
6. Whether **1200px** becomes a named Tailwind breakpoint in theme config.

---

## 16. Manual verification checklist

Run on **staging** with real account; DevTools device mode.

1. [ ] **1440×900** — Dashboard: metric strip scroll, equity chart, light **and** dark appearance.  
2. [ ] **1366×768** — Dashboard cramming; navbar overflow menu.  
3. [ ] **1024×768** — Journal routes: mobile tab bar vs desktop layout clash.  
4. [ ] **390×844** — Feed, DM thread: keyboard, tab bar, safe area.  
5. [ ] **2560×1440** — Feed + dashboard gutters.  
6. [ ] Toggle appearance in **Settings → Appearance** on dashboard, trades, settings (light mode).  
7. [ ] Open **Quick Trade**, **Broker import**, **Trades filter** sheet — scroll lock + escape.  
8. [ ] **Community** + **room** voice/live — layout without horizontal page scroll.  
9. [ ] Zoom **125%** — desktop nav overflow still operable.  
10. [ ] **Demo mode** — shell unchanged.

---

## 17. Closing answers (per audit brief)

1. **Global changes helping the most screens:** Semantic token migration (**UX-B1**) + retiring `bg-white/5` glass; unified P&L/chart colors; standard section spacing and card primitives.  
2. **Pages needing the most redesign:** `/community`, `/messages/[id]`, `/feed`, `/dashboard` (layout + data), `/settings` (structure not visuals).  
3. **Preserve:** `modalLayout.ts`, `uiPrimitiveStyles`, `WebAppChrome`, `MobileWebTabBar`, `BrokerImportModalShell`, platform native adapters, demo shell.  
4. **Shared infrastructure:** Account/date filters, analytics hooks (post–Audit 03), settings hash model, empty/loading primitives; split presentation for trades table vs cards and clips pager.  
5. **Product approval:** Navigation architecture, feed ultrawide strategy, messages column layout, OG theme priority, community IA.  
6. **Not verified visually:** All **M** items in viewport matrix, light-mode dashboard, community/message scroll, keyboard/safe-area, chart contrast in light mode, admin tables, most empty states.

---

## Screenshots

None attached. After staging login, capture: dashboard (dark/light), trades, feed, messages thread, settings sidebar, community — at 1440 and 390; store under `docs/web-modernization/assets/audit-05/` (future ops; not created in this audit).