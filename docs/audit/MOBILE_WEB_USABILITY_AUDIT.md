# Mobile web usability & visual architecture audit — TradeTraxs

**Date:** 2026-12-18  
**Scope:** Authenticated and shared mobile web UX (≤767px primary; includes 768px tablet-width behavior).  
**Out of scope:** Backend/RPC, financial calculations, database, native iOS changes, production writes.  
**Method:** Source inspection across shell/navigation/components/routes; native iOS navigation reference; localhost browser verification in **demo session**; coordination with [Web appearance consistency audit (2026-12-17)](WEB_APPEARANCE_CONSISTENCY_AUDIT_20261217.md) (tokens/appearance — separate track).  
**Policy:** Audit-only — **no fixes** in this pass.

---

## Executive summary

Mobile web TradeTraxs has **partial modernization** (Dashboard, Trades, Trade Detail, Calendar toolbars and several `MobileWeb*` surfaces) but **does not yet behave like one intentional phone application**. The experience is fragmented across three presentation strategies:

1. **Phone-adapted surfaces** (`MobileWebViewport`, `Platform*Header`, filter sheets, journal cards).  
2. **Desktop layouts compressed under 768px** (Dashboard analytics stack, Scorecard, many utility pages).  
3. **Dual DOM trees** (`MobileWebViewport` + `DesktopWebViewport` on the same route).

**Highest-impact problems**

| ID | Severity | Finding |
|----|----------|---------|
| NAV-01 | **P0** | Phone **hamburger analytics menu is not parity with desktop sidebar** — missing Scorecard & Rules, Psychology Analytics/Coach, Vault, Expense Tracker, Trading Payouts (`/withdrawals`), Check-In History, and direct Dashboard link. Users can miss entire product areas unless they know URLs or find buried entry points. |
| SHELL-01 | **P0** | At **768px width**, Tailwind `md` activates desktop layouts while **mobile tab bar + navbar remain** (`innerWidth 768`: tab bar + navbar, **no** compact dashboard toolbar, **no** desktop sidebar). This is a cramped hybrid, not phone-native nor desktop-comfortable. |
| SHELL-02 | **P1** | **Stacked chrome**: fixed `Navbar` (~44px) + in-page toolbars (dashboard/trades/calendar) + optional **Open in App** banner (+40px to `--app-header-offset`) + tab bar (49px + safe area). Usable content height is often **under 60%** of viewport on common phones. |
| SHELL-03 | **P1** | **Tab bar hidden** on many secondary routes (trade detail, rooms, leaderboard, psychology, prop firm, backtest, …) without a consistent replacement — users lose primary navigation and rely on back + hamburger. |
| ARCH-01 | **P1** | **~111 `MobileWeb*` components** + per-route `*V2Canvas.css` patches — inconsistent tokens, spacing, and interaction patterns vs a single shell standard. |
| PAGE-01 | **P1** | **Profile** (`app/profile/[id]/page.tsx`, 5k+ lines) mixes multiple `MobileWeb`/`DesktopWeb` islands — high risk of duplicate headers, nested scroll, and maintenance drift. |

**What is working (preserve in roadmap)**

- Five-tab mental model aligned with native iOS (`home/feed/create/messages/profile`).  
- `lib/mobileWebPageSurface.ts` tokens (`MOBILE_WEB_PAGE_PAD`, card radius 14px, experience search field).  
- Journal list parity: `MobileWebTradeJournalCard` + `groupTradesForTradesPageDisplay`.  
- Recent journal routes: compact toolbars + filter sheets on Dashboard/Trades/Calendar; Calendar selected-day mobile panel; Trade detail section order closer to native.  
- Settings phone home (`MobileWebSettingsHome`) — good pattern for long settings IA.  
- Messages thread: navbar hidden, dedicated in-page header (native-like).

**Recommended strategy:** Implement **one mobile application shell** and **one navigation source of truth** (`desktopAppNavConfig` extended for phone), then migrate routes in phases **without** re-inventing per-page chrome. Appearance/token consistency should continue in parallel with the desktop appearance audit — shell/layout first.

---

## Browser verification coverage & limitations

### Environment

- **URL:** `http://localhost:3000`  
- **Session:** TradeTraxs **demo** (populated trades; not full auth matrix).  
- **Primary reference viewport:** **393 × 852** (CSS px, mobile emulation).  
- **Screenshots:** `docs/validation-screenshots/mobile-audit-20261218/` (see Evidence).

### Viewports exercised

| Viewport | Routes spot-checked | Notes |
|----------|---------------------|--------|
| **393 × 852** | `/settings`, `/scorecard`, `/feed`, `/calendar`, `/trade/dt-24`, `/dashboard` | Primary reference; overflow measured via `scrollWidth` vs `clientWidth`. |
| **768 × 1024** | `/dashboard` | **Hybrid shell confirmed** (see SHELL-01). |
| **375 / 390 / 440** | *Not individually re-captured in this pass* | Same `max-md` (767px) rules apply; expect identical shell to 393 unless fixed-width elements appear — **source risk** on tables/charts. |

### Confirmed in browser (demo)

| Route | Horizontal overflow @393 | Chrome | Usability notes |
|-------|--------------------------|--------|-----------------|
| `/settings` | No | Navbar + tab bar; `--app-header-offset` includes **+2.5rem banner** | Settings list pattern OK; extra top inset when banner visible. |
| `/scorecard` | No | Navbar back + tab bar | **Duplicate back** (“← Dashboard” in content + navbar); desktop-style filter cards; cramped metrics. Screenshot: `scorecard-393.png`. |
| `/feed` | No | Navbar + tab bar + scope/segmented controls | Feed chrome reasonable; clips immersive mode not re-tested. |
| `/calendar` | No | Navbar + in-page toolbar + tab bar | Selected day: native-style summary + journal cards (**post-modernization**). |
| `/trade/dt-24` | No | Navbar back; **no tab bar** | Trade detail layout improved; comparison block showed fetch error in demo; hidden desktop tree still in a11y DOM. |
| `/dashboard` @393 | No* | Stacked chrome | Very long scroll; Pro/mobile tab experiments; psychology section visibility rules. |
| `/dashboard` @768 | — | Navbar + tab bar, **no** compact toolbar | Desktop dashboard sections visible — **compressed tablet experience**. |

\*No horizontal overflow at document root; individual charts/tables may still clip internally (not exhaustively measured).

### Not verified in browser (source-only or blocked)

- Authenticated **empty states** (no trades, no messages).  
- **Four appearance modes** on every route (see appearance audit).  
- **Landscape** orientation.  
- **Keyboard-open** workflows (AI Analyst, compose, trade edit) — partial source review only.  
- **Production** subscription gates, Pro locks, real copy-trading groups.  
- Full matrix of **settings sub-panels** (hash navigation).  
- **Trade rooms** live UI, **group conversations**, **stories** creation.  
- Routes without demo entry (`/demo/calendar` 404 — calendar tested via `/calendar` in demo session).

---

## 1. Current mobile application architecture

### 1.1 Layout stack (web, signed-in)

```
app/layout.tsx
  → AppRootLayout.tsx (globals, mobileWebFoundation.css, mobileWebTouch.css)
    → PlatformChrome.tsx
        → WebNavbar → Navbar.tsx (fixed top, phone ~2.75rem)
        → WebAppChrome.tsx [data-tt-app]
            → pt: var(--app-header-offset)
            → pb: var(--app-tab-bar-offset) + live session offset (phone)
            → MobileWebTabBar.tsx (fixed bottom, 49px + safe-area)
            → page content
```

**Key files**

| Concern | Files |
|---------|--------|
| Shell padding | `app/components/platform/web/WebAppChrome.tsx` |
| CSS variables | `app/globals.css`, `app/components/mobile/mobileWebTabBar.css` |
| Viewport split | `app/components/mobile/MobileWebViewport.tsx` |
| Desktop shell (md+) | `app/components/desktop/DesktopAuthenticatedShell.tsx`, `lib/desktopAppNavConfig.ts` |
| Safe area / banner | `app/components/mobile/mobileWebTouch.css` (banner overrides `--app-header-offset`) |

### 1.2 Breakpoint policy

- **Phone web:** `max-width: 767px` (`max-md` / `md:hidden`).  
- **Desktop shell:** `md:` (min-width **768px**) — sidebar replaces top navbar for authenticated users when `useDesktopAppShell()` is true.  
- **Gap:** At exactly **768px**, browser verification shows **mobile tab bar + navbar still mounted** but **dashboard uses non-compact desktop layout** — see SHELL-01.

### 1.3 Scroll model

- **Intended:** Single vertical scroll on `[data-tt-app]` for most pages; immersive routes (clips, DM thread) customize.  
- **Risk:** Nested `overflow-y-auto` in dashboard workspace, settings panels, modals, feed comment focus, profile sections → **scroll trapping** and **keyboard hide** issues (source pattern; not fully browser-tested).

### 1.4 Native iOS reference (primary)

| Aspect | Native | Mobile web today |
|--------|--------|------------------|
| Tabs | `TabIdentifier`: home, feed, create, messages, profile (`MainTabShellView.swift`) | `MobileWebTabBar` — same five labels |
| Journal pushes | `HomeRoute` from dashboard (`AppRoute.swift`) | Hamburger + dashboard links; tab inactive on secondary routes |
| Settings | `HomeRoute.settings(SettingsRoute)` | Settings in hamburger Account; Messages navbar settings icon |
| Chrome on push | Navigation stack — **one** top bar | Navbar back + often **second** toolbar or in-page back link |

---

## 2. Proposed mobile application shell

**Goal:** One reusable scaffold for all authenticated phone routes.

### 2.1 `MobileWebAppScaffold` (conceptual — not implemented)

| Layer | Responsibility |
|-------|----------------|
| **Region: top** | Single chrome row OR none (mutually exclusive with in-page header). Types: `tab-root`, `secondary-back`, `immersive-none`. |
| **Region: banner** | Open-in-app / demo / upload — participates in offset calculation **with** safe-area. |
| **Region: main** | `min-h-0 flex-1 overflow-y-auto overscroll-y-contain` — **one** scroll container per screen. |
| **Region: bottom** | Tab bar **or** sticky CTA **or** none (documented per route class). |
| **Insets** | `MOBILE_WEB_PAGE_INSET` + `env(safe-area-inset-*)` |

### 2.2 Chrome rules (proposal)

1. **Never** show Navbar title **and** in-page page title for the same route (extend `suppressCenterTitle` to hide entire navbar on journal compact routes if in-page toolbar present).  
2. **Tab bar visibility classes:** `always` | `hidden` | `auto` — replace ad-hoc `shouldHideMobileWebTabBar` list with route metadata shared with desktop nav config.  
3. **768px behavior:** Either treat as phone (`max-lg` shell) **or** enable desktop shell — **never both** mobile tab bar + desktop page layout.  
4. **Single navigation config:** `desktopAppNavConfig.ts` → generate hamburger sections + validate parity tests.  
5. **Retire** unused `MobileWebPageHeader.tsx` or wire it as the **only** secondary header (remove duplicate backs).

### 2.3 Proposed navigation hierarchy

**Bottom tab bar (persistent on `tab-root` routes)**

- Home → `/dashboard`  
- Feed → `/feed`  
- Create → sheet (`CreateHubMenu` / `openMobileWebCreateSheet`)  
- Messages → `/messages`  
- Profile → owner profile URL  

**Hamburger (all other destinations)** — sections mirror desktop sidebar:

| Section | Desktop (`desktopAppNavConfig.ts`) | Phone hamburger today | Gap |
|---------|-----------------------------------|------------------------|-----|
| Journal | Dashboard, Trades, Calendar, Scorecard, Psychology Analytics | Trades + Analytics accordion (partial) | **Missing Dashboard, Scorecard, Psychology Analytics** |
| Community | Feed, Profile, Messages, Trade Rooms, Explore, Leaderboard | Community accordion (3 links) + tabs for Feed/Messages/Profile | Trade Rooms/Explore partial; tabs cover some |
| Trading tools | Prop Firm, Payouts, Expenses, AI Analyst, Psych Coach, Backtest, Vault | Partial via Analytics accordion + Settings | **Missing Vault, Expenses, Payouts, Psych*, Scorecard** |
| Progress | Achievements, Streaks | In Analytics accordion | OK |
| Account | Admin | Account accordion | OK for settings; admin if `isAdmin` |

**Analytics accordion source:** `Navbar.tsx` `analyticsLinks` — Calendar, Prop Firm, AI Analyst, Achievements, Backtest, Streaks — **not** the full journal/tools list.

**Settings access:** Hamburger → Account → Settings; Messages tab → settings leading icon; **no** settings in tab bar (matches iOS).

---

## 3. Mobile design standards (proposal)

Align with `lib/mobileWebPageSurface.ts` + native `ExperienceSpacing` / grouped cards.

| Token | Proposal | Current state |
|-------|----------|---------------|
| **Horizontal padding** | 12px (`max-md:px-3`) + safe area on full-bleed routes | Mixed `px-2`, `px-4`, `px-6` on desktop leftovers |
| **Vertical section gap** | 10–12px between cards; 20–24px between major sections | Dashboard stacks many 8px gaps; inconsistent |
| **Cards** | `MOBILE_WEB_CARD_CLASS`: 14px radius, subtle border | Some pages use desktop `tt-*-v2-section` without mobile card wrap |
| **Typography** | Title 20px semibold; section label 10px uppercase; body 13–15px | Legacy `text-blue-300` titles in modals/forms |
| **Compact header** | Single 44px row: back \| title \| actions | Often 44px navbar + 44px toolbar |
| **Touch targets** | Min 44×44px (`min-h-11`) | Some chart cells and table links smaller |
| **Filters** | Bottom sheet / `NativeIos*FilterSheet` pattern | Dashboard/Trades/Calendar use sheets; Scorecard uses inline desktop dropdowns |
| **Search** | `MOBILE_WEB_EXPERIENCE_SEARCH` (44px height, 10px radius) | Trades mobile OK; not universal |
| **Segmented control** | Full-width pill group (Feed) | Reuse for dashboard scope where applicable |
| **Primary button** | Full-width sticky footer on forms; 48px height | `InputTradeForm` improved; many pages still inline |
| **Charts** | Single column; min chart height 180–220px; horizontal scroll **only** inside chart card | Dashboard Recharts dense grids |
| **Tables / dense finance** | Card list or 2-column metric grid — **not** multi-column tables | Scorecard, prop firm, withdrawals use desktop tables |
| **Empty states** | Illustration + primary CTA + secondary link | Inconsistent; some skeleton-only |
| **Loading** | Shell-preserving skeletons | Mixed `Skeleton*` vs spinners |

### Desktop pattern → mobile transformation

| Desktop pattern | Mobile target |
|-----------------|---------------|
| Sidebar + top bar | Tab bar + hamburger |
| Multi-column dashboard | Single scroll + **collapsible sections** (native Home) |
| Right-rail stats (calendar) | Below-grid selected day panel (done for phone) |
| Data tables | Metric cards / expandable rows |
| Modal 90rem wide trade form | Full-bleed bottom sheet (partially applied) |
| Hash settings desktop two-column | `MobileWebSettingsHome` → full-screen panel push |

---

## 4. Page-by-page findings

**Legend:** Severity P0 / P1 / P2 · Effort S / M / L · Evidence **[B]** browser **[S]** source  
**Reuse:** shared components to extend.

### 4.1 Journal

#### Dashboard — `app/(app)/dashboard/page.tsx`

| | |
|--|--|
| **Layout** | Phone: `dashboard-mobile-one-scroll` + `PlatformPageHeader` compact toolbar; hides some desktop blocks via `max-md:hidden`; still embeds large analytics stack. |
| **Problems** | **P1** Extreme scroll length; duplicate metrics vs native dashboard summary **[S]**; psychology block hidden on small screens in some modes **[S]**; Pro tab vs single-scroll confusion **[S]**; banner eats vertical space **[B]**`. |
| **vs iOS** | Native home is sectioned with navigation pushes; web shows “everything at once.” |
| **Recommend** | Section navigator (sticky chips) or collapsible groups; move advanced analytics behind “View all” pushes. |
| **Reuse** | `PlatformPageHeader`, `DashboardFilters`, `NativeIosDashboardFilterSheet` |
| **Effort** | **L** |

#### Trades — `app/(app)/trades/page.tsx`

| | |
|--|--|
| **Layout** | Compact toolbar + `MobileWebTradesSurface` + journal cards. |
| **Problems** | **P2** Navbar + toolbar stack **[B]**; KPI strip desktop path disabled on phone — OK; import/quick actions at bottom of empty state OK. |
| **vs iOS** | Closest parity in journal; list card pattern matches. |
| **Recommend** | Hide navbar row when toolbar visible; optional sticky filter summary. |
| **Reuse** | `MobileWebTradesActionBar`, `MobileWebTradeJournalCard` |
| **Effort** | **S** |

#### Trade detail — `app/trade/[id]/TradeDetailPageClient.tsx`

| | |
|--|--|
| **Layout** | `MobileWebTradeDetailSurface` owner; social branch for visitors. |
| **Problems** | **P1** Tab bar hidden — OK for focus, but no quick jump **[S]**; **P2** Dual DOM desktop+mobile **[S]**; comparison/analytics errors in demo **[B]**; edit modal keyboard not fully validated **[S]**`. |
| **vs iOS** | Section order now closer; native uses grouped surfaces consistently. |
| **Recommend** | Single tree; skeleton for comparison; sticky overflow actions only if needed. |
| **Reuse** | `tradeDetailJournalPresentation`, journal psychology/comparison components |
| **Effort** | **M** |

#### Add/Edit trade — `app/components/InputTradeForm.tsx`

| | |
|--|--|
| **Layout** | Modal shell on edit; long multi-section form. |
| **Problems** | **P1** Field density; legacy modal title colors **[S]**; scroll+keyboard on small phones **[S]**; quick trade path separate. |
| **vs iOS** | Native uses dedicated push flow with grouped sections. |
| **Recommend** | Stepper or accordion sections; sticky save; `enterKeyHint` + scroll-into-view on focus. |
| **Effort** | **L** |

#### Calendar — `app/calendar/page.tsx`

| | |
|--|--|
| **Layout** | Grid + mobile month summary + selected-day mobile panel. |
| **Problems** | **P1** Navbar + calendar toolbar stack **[B]**; desktop right panel hidden on phone — good; year view density **[S]**; week P&L row small tap targets **[S]**. |
| **vs iOS** | iOS pushes **TradingDayDetailView**; web inline panel is acceptable if summary+cards match — largely done. |
| **Reuse** | `MobileWebCalendarSelectedDayPanel`, `PlatformCalendarHeader` |
| **Effort** | **M** (polish) |

#### Scorecard & Rules — `app/(app)/scorecard/page.tsx`

| | |
|--|--|
| **Layout** | Desktop-oriented filters + cards on phone width. |
| **Problems** | **P0** Not in hamburger analytics **[S]**; **P1** Duplicate back navigation **[B]**; cramped discipline breakdown **[B]**; appearance/themes may reduce contrast (coordinate appearance audit). |
| **Recommend** | Mobile filter sheet; mobile scorecard layout; add to nav config. |
| **Effort** | **M** |

#### Psychology Analytics / Coach — `app/(app)/psychology/**`

| | |
|--|--|
| **Problems** | **P0** Not listed in phone hamburger analytics **[S]**; tab bar hidden **[S]**; likely desktop charts. |
| **Effort** | **M–L** |

#### Reports

| | |
|--|--|
| **Layout** | Dashboard-embedded trading reports + dedicated flows in settings. |
| **Problems** | **P1** Discoverability; mobile layout follows dashboard constraints **[S]**. |
| **Effort** | **M** |

#### Daily Check-In / History — `app/(app)/check-in-history/**`

| | |
|--|--|
| **Problems** | **P1** Tab bar hidden; route not prominent in hamburger **[S]**; dashboard CTA only entry for many users. |
| **Effort** | **M** |

### 4.2 Community (summary)

| Route | Severity | Notes | Effort |
|-------|----------|-------|--------|
| **Feed** `/(app)/feed` | P2 | Segmented scopes OK **[B]**; clips immersive special case | M |
| **Post/Clip/Story create** `/create/*` | P1 | Create hub OK; individual creators need keyboard/safe-area audit | M |
| **Comments** | P1 | `MobileCommentFocusLayout` — nested scroll risk | M |
| **Profile** `/profile/[id]` | **P0/P1** | Massive dual viewport file; section picker pattern good but fragile | **L** |
| **Messages** `/messages` | P2 | Inbox OK; thread hides navbar — good | S |
| **Trade Rooms** `/community`, `/room/[id]` | P1 | Tab bar rules vary; room UI often desktop-first | L |
| **Explore / Leaderboard** | P1 | Leaderboard hides tab bar **[S]**; explore from feed link | M |

### 4.3 Trading tools (summary)

| Route | Severity | Notes | Effort |
|-------|----------|-------|--------|
| **Prop Firm** `/analytics/propfirm` | P1 | In analytics menu; tab bar hidden; dense analytics | L |
| **Payouts** `/withdrawals` | **P0** | Desktop label “Trading Payouts” — **not** in hamburger (only referrals/billing) **[S]** | M |
| **Expense Tracker** `/prop-firm-expenses` | **P0** | Settings mobile home link; not in hamburger analytics **[S]** | M |
| **AI Analyst** `/analyst` | P1 | In analytics; keyboard/chat layout critical | L |
| **Psychology Coach** | **P0** | Missing from hamburger **[S]** | M |
| **Backtest** `/backtest` | P1 | Pro; tab bar hidden | L |
| **Vault** `/vault` | **P0** | Sidebar item; not in hamburger analytics **[S]** | M |

### 4.4 Settings — `app/settings/page.tsx`

| | |
|--|--|
| **Layout** | `MobileWebSettingsHome` list → panel drill-in; desktop two-column at md+. |
| **Problems** | **P1** Deep panels may still use desktop forms **[S]**; hash routing on phone needs back stack clarity; trading rules workspace dense **[S]**. |
| **vs iOS** | Native settings push stack — similar drill-in. |
| **Effort** | **M** (shell OK; panels need pass) |

### 4.5 Shared experiences

| Area | Severity | Notes |
|------|----------|-------|
| Login / onboarding / choose-plan | P1 | Separate chrome; appearance flows allowlisted |
| Create menu | P2 | Tab bar + hamburger duplicate create entries |
| Notifications `/notifications` | P2 | Secondary header via `MOBILE_WEB_PAGE_HEADERS` |
| Search `/search` | P1 | Needs mobile layout audit **[S]** |
| Dialogs / `ScrollableModalShell` | P1 | Varying `z-index` and phone sheet styles |

### 4.6 Additional routes discovered

Admin (`/admin/*`), import (`/import`), input (`/input`), achievements, streaks, referrals, affiliate, help, feature-requests, chat (legacy), withdrawals detail, demo routes (`/demo/*` partial), marketing pages (out of authenticated scope).

---

## 5. High-priority workflow assessment

| Workflow | Demo browser | Blockers |
|----------|--------------|----------|
| Dashboard → Settings | Partial | Settings reachable via hamburger; **extra banner inset** |
| Access all sidebar destinations | **Fail (source)** | **NAV-01** gaps for Scorecard, Psych*, Vault, Payouts, Expenses |
| Add / edit / review trade | Partial | Edit modal; review queue `/review` not tested |
| Filter trades | Partial | Trades filter sheet OK |
| Calendar performance | Yes | Selected day panel works |
| Feed → profile | Partial | Demo profile routes OK |
| Create post/story | Not tested | Create sheet opens from tab |
| Messages / respond | Not tested | Thread chrome special-case |
| Trade Room discover/enter | Not tested | |
| AI Analyst + keyboard | Not tested | **P1** risk |
| Appearance / subscription | Not tested | Settings paths exist |

---

## 6. Recent modernization re-assessment

| Area | Commit context | Still open |
|------|----------------|------------|
| **Dashboard** | Compact toolbar, filter sheet, dedupe navbar title | Length, 768px hybrid, banner offset, section density |
| **Trades** | Action bar + mobile list cards | Navbar+toolbar stack |
| **Calendar** | Toolbar + mobile selected day cards | Grid density; dual chrome |
| **Trade detail** | Mobile section order + modal tweaks | Tab bar hidden; dual DOM; comparison errors |

**Do not treat passing `test:web-appearance` or unit tests as mobile UX sign-off** — they do not cover layout, navigation parity, or touch ergonomics.

---

## 7. Shared components requiring improvement

| Component | Issue | Priority |
|-----------|--------|----------|
| `Navbar.tsx` | Chrome resolution, analytics links ≠ sidebar, hamburger composition | P0 |
| `lib/mobileWebTabBar.ts` | Hide-tab-bar list vs route metadata; 768px policy | P0 |
| `WebAppChrome.tsx` | Padding formula with banner + dual headers | P1 |
| `MobileWebViewport.tsx` / dual trees | DOM duplication, a11y noise | P1 |
| `PlatformPageHeader.tsx` | Relationship to navbar | P1 |
| `MobileWebPageHeader.tsx` | **Unused** — drift hazard | P2 |
| `ScrollableModalShell` / `InputTradeForm` | Phone sheet consistency | P1 |
| `mobileWebTouch.css` | Banner `--app-header-offset` without safe-area | P1 |
| `*V2Canvas.css` | Per-route patches — consolidate under shell tokens | P2 |

---

## 8. Prioritized implementation roadmap

Phases are **reversible** and ordered to avoid re-chrome-ing the same routes.

### Phase 0 — Navigation parity (P0) · **S–M**

- Extend `analyticsLinks` / hamburger to **mirror** `DESKTOP_APP_NAV_SECTIONS` (journal + trading tools).  
- Add `lib/mobileWebNavParity.test.ts` comparing desktop vs phone link sets.  
- Document tab-bar vs hamburger ownership per destination.

### Phase 1 — Shell & breakpoints (P0–P1) · **M–L**

- Fix **768px hybrid** (`useDesktopAppShell` vs `max-lg` phone shell).  
- Unify header policy: one top chrome per route.  
- Banner + safe-area single formula in `globals.css`.  
- Route metadata: `{ chrome: 'tab-root' \| 'secondary' \| 'immersive', tabBar: 'show' \| 'hide' }`.

### Phase 2 — Journal completion (P1) · **M–L**

- Dashboard sectioning / collapsible groups (native-like).  
- Scorecard mobile layout + filter sheet.  
- Psychology routes mobile surfaces.  
- Check-in history discoverability.

### Phase 3 — Community (P1) · **L**

- Profile page decomposition (split `profile/[id]/page.tsx`).  
- Trade rooms mobile layouts.  
- Comment/thread scroll + keyboard.

### Phase 4 — Trading tools (P1) · **L**

- Analyst coach chat keyboard viewport.  
- Prop firm / backtest responsive charts.  
- Vault + payouts + expenses entry from unified nav.

### Phase 5 — Settings & forms (P1) · **M**

- Panel-by-panel mobile forms; trading rules mobile workspace.  
- Subscription/billing WebView-friendly layout.

### Phase 6 — Polish (P2) · **ongoing**

- Touch target sweep, empty states, appearance alignment per separate audit.  
- Remove dead components; reduce `*V2Canvas` duplication.

### Complexity summary

| Phase | Complexity | Primary files |
|-------|------------|---------------|
| 0 | S–M | `Navbar.tsx`, `MobileWebHamburgerMenu.tsx`, `desktopAppNavConfig.ts` |
| 1 | L | `WebAppChrome.tsx`, `mobileWebTabBar.ts`, `globals.css`, `useDesktopAppShell` |
| 2 | L | `dashboard/page.tsx`, `scorecard/page.tsx`, psychology pages |
| 3 | L | `profile/[id]/page.tsx`, `community/*`, `room/[id]` |
| 4 | L | `analyst/page.tsx`, `backtest/page.tsx`, `vault/page.tsx` |
| 5 | M | `settings/page.tsx`, `InputTradeForm.tsx` |
| 6 | M | Cross-cutting CSS + components |

---

## 9. Evidence & screenshots

| File | Description |
|------|-------------|
| `docs/validation-screenshots/mobile-audit-20261218/scorecard-393.png` | Scorecard at 393px — duplicate back, desktop-style filters |

Prior session captures (same audit window, demo): calendar selected-day mobile panel, trade detail `dt-24` — not all copied to docs folder; reproducible on localhost demo session.

---

## 10. Coordination with desktop appearance audit

- **This audit:** layout, navigation, touch, scroll, information architecture.  
- **[WEB_APPEARANCE_CONSISTENCY_AUDIT_20261217.md](WEB_APPEARANCE_CONSISTENCY_AUDIT_20261217.md):** `--tt-*` tokens, legacy color classes, modal/form theming.  
- **Joint work:** Scorecard/discipline cards, `InputTradeForm`, feed/profile V2 canvases — fix structure here, tokens there.  
- **Do not** change financial calculations or RPC as part of either audit.

---

## Appendix A — Key source index

```
app/components/platform/web/WebAppChrome.tsx
app/components/Navbar.tsx
app/components/mobile/MobileWebTabBar.tsx
lib/mobileWebTabBar.ts
lib/desktopAppNavConfig.ts
lib/mobileWebPageSurface.ts
app/components/mobile/MobileWebHamburgerMenu.tsx
app/components/mobile/MobileWebViewport.tsx
app/components/platform/PlatformPageHeader.tsx
native-ios/.../TabIdentifier.swift
native-ios/.../MainTabShellView.swift
native-ios/.../AppRoute.swift (HomeRoute)
```

## Appendix B — `shouldHideMobileWebTabBar` routes (tab bar hidden)

From `lib/mobileWebTabBar.ts`: message threads, leaderboard, withdrawals, `/room/*`, community with `?room=`, trade/post/reel detail, backtest, psychology analytics/coach, check-in history, analytics/propfirm, suggestions — **users depend on back + hamburger** on these routes.

---

*End of audit — implementation intentionally deferred.*