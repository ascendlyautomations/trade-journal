# IMP-13A — Desktop Sidebar & Application Navigation Product Audit

**Date:** 2025-12-01  
**Type:** Read-only product & navigation audit (no code changes)  
**Scope:** Authenticated desktop collapsible sidebar (`md+`), related mobile/native navigation relationships, full app page inventory  
**Authoritative references:** [01-application-inventory](./01-application-inventory.md), [02-ios-web-parity](./02-ios-web-parity.md), [08-product-decisions](./08-product-decisions.md) (PD-NAV), [09-implementation-progress](./09-implementation-progress.md), [10-web-v2-product-direction](./10-web-v2-product-direction.md), [11-web-v2-design-system](./11-web-v2-design-system.md), [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md)

**Method:** Static inspection of `lib/desktopAppNavConfig.ts`, `DesktopAppSidebar`, `DesktopAuthenticatedShell`, `desktopShellPageTitle`, mobile tab bar, settings nav, representative page implementations, and native iOS `HomeRoute` / `PayoutsScreenView`. **No** authenticated browser RTV in this pass (dev server available; login not executed by agent). Viewport notes combine **CSS-derived estimates** with layout math; labeled accordingly.

---

## 1. Executive summary

TradeTraxs Web V2 desktop navigation is implemented as a **four-section collapsible sidebar** (Journal, Social, Tools, Account) with **19 primary destinations**, a **Create** hub, **footer Profile/Settings**, and **top-bar Notifications + account menu**. The structure reasonably reflects the product’s **dual pillar** (trading journal + social platform) but has **critical labeling and routing errors** around payouts, **overlap and icon duplication**, **missing high-value destinations**, and **workflow friction** for prop-firm and financial tracking.

### P0 finding — Payouts

| Surface | Label | Route | Actual content |
|---------|-------|-------|----------------|
| Sidebar **Payouts** | Payouts | `/payouts` | **Affiliate** Stripe connect, commission balance, payout requests (`AffiliatePayoutsPage`) |
| Intended trading payouts | — | `/withdrawals` | Live + prop-firm **withdrawal ledger**, equity curve, calendar (`WithdrawalsPage`; iOS `PayoutsScreenView`) |
| Prop firm profitability | Expense Tracker (settings) | `/prop-firm-expenses` | Eval fees, business expenses, tax export |
| Prop firm trading payouts | (in-app) | `/analytics/propfirm` | Per-account payout cycles, history modals |

**Root cause:** Incorrect **href** on the sidebar item (`/payouts` instead of `/withdrawals`), compounded by **`matchPrefixes` including `/withdrawals`**, so the sidebar **highlights “Payouts” while the user is on the correct trading page** but **clicking the active item sends them to affiliate payouts**. Native iOS maps `HomeRoute.payouts` to **owner withdrawal history**, not affiliate (`PayoutsScreenView` documents “Dashboard / Settings withdrawal history”).

### Other material gaps

- **Broker integrations** and **subscription** live only under Settings; **Import** is sidebar-visible but broker connect is not.
- **Notifications**, **Check-in history**, **Search**, and **Affiliate dashboard** are absent from the sidebar (partially reachable via top bar, dashboard, or account dropdown).
- **Feed** is sidebar-prominent but **Web V2 Pass 1 not started** (progress tracker); journal pages are further along visually.
- **Wallet** icon reused for Prop Firm, Payouts, and Vault — weak collapsed-mode discrimination.
- **`resolveDesktopShellPageTitle`** omits psychology, payouts/withdrawals, streaks, achievements, prop-firm-expenses, and most tools — top bar often blank on sidebar destinations.
- **Pro** items show a muted “Pro” caption but **remain fully clickable** (no hard gate in sidebar).

### Recommendation headline

Adopt **Option B (balanced journal + social)** with **workflow adjustments from Option C**, and **resolve Payouts** by remapping the journal sidebar item to **`/withdrawals`** with label **“Withdrawals”** or **“Payouts & Withdrawals”**, linking **`/prop-firm-expenses`** adjacent in the Journal section (or nested under a **“Prop business”** sub-group), and **removing affiliate payouts from primary journal nav** (Settings `#affiliate` + account dropdown only).

**Stop here for product owner approval** before any implementation (IMP-13B or equivalent).

---

## 2. Complete application page inventory

### Legend

| Field | Meaning |
|-------|---------|
| **Nav** | Current desktop sidebar label/section, or “—” if not in sidebar |
| **Web V2** | From [09-implementation-progress](./09-implementation-progress.md) + page inspection |
| **Access** | Free vs TraxPro from gates in nav + page (`proOnly`, `PsychologyProGate`, prop firm/analyst/backtest gates) |
| **Sidebar?** | PO judgment for permanent sidebar visibility |

**Route classes:** **Primary** = top-level product destinations; **Nested** = detail or drill-down; **Utility** = settings hash, create flows, legal; **Admin** = `/admin/*`.

### Journal & performance

| Page | Nav label | Route | Functionality (actual) | High-value features | iOS equivalent | Nav location | Web V2 status | Access | Related | Sidebar? |
|------|-----------|-------|------------------------|---------------------|----------------|--------------|---------------|--------|---------|----------|
| Dashboard | Dashboard | `/dashboard` | Journal cockpit: P&amp;L, charts, quick actions, check-in, broker card, scorecard widget | Performance overview, import entry, psychology widgets | `DashboardHomeView` | Journal §1 | IMP-02B–J Pass 1; PO review pending | Free (+ TraxPro upsell widgets) | Trades, Calendar, Scorecard | **Yes** |
| Trades list | Trades | `/trades` | Filterable trade journal, accounts | List filters, mobile card layout | `HomeRoute.trades` | Journal | IMP-03B Pass 1 pending | Free (account limits) | `/trade/[id]`, Import | **Yes** |
| Trade detail | — | `/trade/[id]` | Single trade metadata, charts, social layer | Share, AI entry points | `HomeRoute.tradeDetail` | — | IMP-03C not started | Free | Analyst, Feed | No (deep link) |
| Calendar | Calendar | `/calendar` | Month/year trading calendar, day drill-down | Year view, controls (IMP-03E.2) | `HomeRoute.calendar` | Journal | IMP-03E Pass 1 pending | Free | Trades by day | **Yes** |
| Scorecard &amp; Rules | Scorecard &amp; Rules | `/scorecard` | Plan adherence, rules compliance, violations | Rules analytics, psychology cross-links | `HomeRoute.tradingScorecard` | Journal | IMP-04A/B pending | Free core; coach links Pro | Psychology, Check-in | **Yes** |
| Psychology Analytics | Psychology Analytics | `/psychology/analytics` | Emotion/habit analytics, scope toolbar, unlock gates | TraxPro insights when entitled | `HomeRoute.psychologyAnalytics` | Journal | IMP-05A pending | TraxPro for full insights (`PsychologyProGate`) | Coach, Scorecard | **Yes** |
| Psychology Coach | Psychology Coach | `/psychology/coach` | AI coach from deterministic facts | Session chat, TraxPro value demo | `HomeRoute.psychologyCoach` | Journal (Pro caption) | IMP-05B pending | TraxPro | Analytics | **Yes** (Pro) |
| Check-in history | — | `/check-in-history`, `/check-in-history/[dateKey]` | Daily psychology check-ins | Day-level reflection | `HomeRoute.checkInHistory` / `checkInDay` | — (mobile back → dashboard) | Not in progress table | Free | Dashboard, Psychology | **No** — link from Dashboard/Psychology |
| Prop Firm Analytics | Prop Firm | `/analytics/propfirm` | Eval/funded accounts, metrics, payout cycles, portfolio ROI | Payout setup, expense rollup, account picker | `HomeRoute.propFirm` | Journal (Pro) | IMP-07A pending | TraxPro | Withdrawals, Expenses | **Yes** (Pro) |
| **Affiliate payouts (mislinked)** | **Payouts** | **`/payouts`** | **Affiliate balance, Stripe Connect, payout requests** | Referral program cash-out | Settings affiliate flows (not `HomeRoute.payouts`) | Journal | **Legacy** (`utilityDesktopTheme`) | Affiliate participants | `/affiliate/dashboard`, Settings `#affiliate` | **No** (not journal) |
| Trading withdrawals | *(active state only)* | `/withdrawals`, `/withdrawals/[itemId]` | Live withdrawals + prop payout cycles, charts, record CTA | Ledger, calendar, prop vs live split | `HomeRoute.payouts` / `PayoutsScreenView` | Settings “Withdrawal History”; sidebar highlights wrong item | **Legacy** | Free | `/create/withdrawal`, Prop Firm | **Yes** (should replace current Payouts item) |
| Prop firm expenses | — | `/prop-firm-expenses` | Expense tracker, tax export, firm ROI | Net prop profit vs payouts | `PropFirmExpensesView` | Settings link | **Legacy** | Free | Withdrawals, Prop Firm | **Yes** (adjacent to withdrawals / prop firm) |
| Quick add / review | — | `/app`, `/review`, `/input` | Add trade, review queue | Onboarding trade entry | Add trade modals | Create menu / dashboard | Partial V2 trade entry | Free | Import | No |
| Import | Import | `/import`, `/csv-support` | CSV import + help | Bulk journal population | CSV flows | Tools | Not V2 | Free | Settings broker | **Yes** (setup-weighted) |

### Social & community

| Page | Nav label | Route | Functionality | High-value features | iOS | Nav | Web V2 | Access | Sidebar? |
|------|-----------|-------|---------------|---------------------|-----|-----|--------|--------|----------|
| Feed | Feed | `/feed` | Timeline, stories, posts, reels | Social discovery, clips | Feed tab | Social | **Not started** (IMP-05) | Free | **Yes** |
| Explore | Explore | `/explore` | Discover traders | Search profiles | Feed explore | Social | IMP-08A pending | Free | **Yes** |
| Leaderboard | Leaderboard | `/leaderboard` | Rankings | Competition | Leaderboard | Social | IMP-08B pending | Free | **Yes** |
| Messages inbox | Messages | `/messages` | DM inbox, trade rooms entry | Unread badges | Messages tab | Social | IMP-06A.x pending | Free | **Yes** |
| DM thread | — | `/messages/[id]` | Thread, composer V2 | Trade share, reactions | Conversation | — | IMP-06A.x | Free | No |
| Trade Rooms | Trade Rooms | `/community`, `/room/[id]` | Rooms list + workspace, voice, livestream | Differentiator vs pure journals | `HomeRoute.rooms` / `room` | Social | IMP-10A–H pending | Free (+ host features) | **Yes** |
| Livestreams | — | Inside `/room/[id]` | Viewer/host/OBS | Streaming | Room features | — | IMP-10F/G | Free/Pro host **RTV** | No (under Rooms) |
| Vault | Vault | `/vault` | Saved posts/clips/trades | Content library | Vault feature | Social | IMP-11A pending | Free | **Yes** |
| Post/Reel/Story detail | — | `/post/[id]`, `/reel/[id]`, `/story/[id]` | Deep links | Sharing | HomeRoute post/reel | — | Mixed | Free | No |
| Public profile | — | `/profile/[id]` | Social profile | Follow, trades | `otherProfile` | Footer profile | Partial | Free | No |
| Search | — | `/search` | Global search | Discovery | Search | — | Legacy | Free | No |

### Improvement & labs

| Page | Nav label | Route | Functionality | iOS | Web V2 | Access | Sidebar? |
|------|-----------|-------|---------------|-----|--------|--------|----------|
| AI Analyst | AI Analyst | `/analyst` | Trade AI analysis | `HomeRoute.analyst` | IMP-12A pending | TraxPro | **Yes** (Pro) |
| Backtesting | Backtesting | `/backtest` | Backtest lab | `HomeRoute.backtest` | IMP-12B pending | TraxPro | **Yes** (Pro) |
| Achievements | Achievements | `/achievements` | Milestones, sharing | `HomeRoute.achievements` | IMP-12C pending | Free | **Maybe** (motivation) |
| Streaks | Streaks | `/streaks` | Habit streak cards | `HomeRoute.streaks` | **Legacy** theme | Free | **Maybe** (lower frequency) |

### Account, billing, affiliate

| Page | Nav label | Route | Functionality | iOS | Nav | Sidebar? |
|------|-----------|-------|---------------|-----|-----|----------|
| Profile (own) | (footer) | `/profile` | Owner profile | Profile tab | Footer | Footer only |
| Settings hub | (footer) | `/settings` + hashes | Account, billing, brokers, affiliate, vault prefs | `SettingsRoute` | Footer + top bar account | Footer only |
| Subscription | — | `#subscription` | Stripe billing | Monetization | Settings | No |
| Broker integrations | — | `#broker-integrations`, Tradovate OAuth | Tradovate connect | Broker settings | Settings | **Discoverability gap** |
| Affiliate dashboard | — | `/affiliate/dashboard` | Earnings, links | `HomeRoute.affiliate` | Settings panel; account dropdown | No |
| Become affiliate | — | `/affiliate`, marketing `/affiliate` | Signup | — | Account dropdown | No |
| Notifications | — | `/notifications` | Activity inbox | `HomeRoute.activity` | Top bar bell | No (top bar OK) |
| Onboarding / plan | — | `/onboarding`, `/choose-plan`, `/finish-trial` | Gates | Auth stack | — | No |

### Create flows (utility)

| Route | Purpose | Create menu |
|-------|---------|-------------|
| `/create/post`, `/create/clip`, `/create/story`, `/create/achievement`, `/create/withdrawal` | Compose surfaces | **Create** hub (sidebar + mobile tab) |

### Admin & marketing (excluded from sidebar)

`/admin/*`, `(marketing)/*`, `/demo/*`, `/login`, legal pages — per protection rules.

### Legacy / obsolete

| Route | Notes |
|-------|-------|
| `/chat` | Legacy channel experiment; not in product nav |
| `/app/page.tsx` | Entry redirect — needs parity audit per inventory |

---

## 3. Current sidebar structure

**Source:** `lib/desktopAppNavConfig.ts` → `DESKTOP_APP_NAV_SECTIONS`.

**Chrome:** `DesktopAuthenticatedShell` + `DesktopAppSidebar` (`app/components/desktop/`). Active when `useDesktopAppShell()` — `md+`, signed-in, not demo, not native iOS, navbar-eligible routes.

### Top to bottom (expanded)

1. **Header** — Logo → `/dashboard` (expanded) or expand chevron (collapsed); collapse toggle.
2. **Create** — `CreateHubMenu` (`variant="navbar"`, full-width primary button expanded; icon-only collapsed).
3. **Journal** — Dashboard, Trades, Calendar, Scorecard & Rules, Psychology Analytics, Psychology Coach (Pro), Prop Firm (Pro), **Payouts** → `/payouts`.
4. **Social** — Feed, Explore, Leaderboard, Messages (unread badge), Trade Rooms, Vault.
5. **Tools** — AI Analyst (Pro), Backtesting (Pro), Achievements, Streaks, Import.
6. **Account** — *(empty for normal users; Admin only if staff)*.
7. **Footer** — Profile (dynamic href), Settings.

**Top bar (parallel):** Page title (`resolveDesktopShellPageTitle`), Getting Started, Notifications bell, `AppAccountDropdown` (profile, settings, appearance, affiliate, help, sign out).

### Section assessment

| Section | Intuitive? | Cohesion | Order fit | Issues |
|---------|------------|----------|-----------|--------|
| Journal | Mostly | Core journal cohesive | Dashboard-first good | Payouts wrong; Coach/Prop/Payouts cluster dense; no Withdrawals/Expenses |
| Social | Yes | Social graph clear | Feed-first matches iOS tab #2 | Feed pre-V2; no explicit “Live” (OK inside Rooms) |
| Tools | Mixed name | Analyst/Backtest/Import fit; Achievements/Streaks debatable | Labs after social | “Tools” hides gamification; Import is setup not daily tool |
| Account | N/A | Profile/Settings correctly in footer | — | Duplicate with footer; section redundant |

### Collapsed behavior

- Section **labels → horizontal rules** between groups.
- **Tooltips** via `title` on links.
- **Messages** badge:absolute on icon.
- **Pro** caption hidden when collapsed (icons only).
- **Create** remains visible above scroll region.

### Mobile relationship

- `< md`: **5-tab bar** (Home→`/dashboard`, Feed, Create, Messages, Profile); **no sidebar**.
- Secondary pages use **Navbar** back chrome (`resolveMobileWebNavChrome`) unless thread hides navbar.
- **Terminology** should stay aligned when sidebar labels change (e.g. Withdrawals vs Payouts).

---

## 4. Payouts route investigation

### Trace

```88:93:lib/desktopAppNavConfig.ts
  {
    id: "payouts",
    label: "Payouts",
    href: "/payouts",
    icon: Wallet,
    matchPrefixes: ["/payouts", "/withdrawals"],
  },
```

| Route | Page component | User-facing title | Domain |
|-------|----------------|-------------------|--------|
| `/payouts` | `AffiliatePayoutsPage` | “Payouts” (affiliate) | Referral commissions, Stripe Connect |
| `/withdrawals` | `WithdrawalsPage` | **“Withdrawals”** | Trading ledger + prop cycles |
| `/prop-firm-expenses` | `PropFirmExpensesPage` | Expense tracker | Prop business costs |
| `/analytics/propfirm` | Prop firm dashboard | Prop Firm Analytics | Trading metrics + in-account payout cycles |
| `/create/withdrawal` | Create flow | Record withdrawal | Mutation entry |
| `/affiliate/dashboard` | Affiliate earnings | Dashboard | Not payouts cash-out only |
| Settings | Withdrawal History link | → `/withdrawals` | Correct trading destination |
| Settings | Expense Tracker | → `/prop-firm-expenses` | Correct |

**iOS:** `HomeRoute.payouts` = “Owner withdrawal history (live ledger + prop cycles).” `PayoutsScreenView` uses `WithdrawalsHistoryStore`. Shell title mapping uses **“Withdrawals”** for `.payouts` route case.

**Create flow** explicitly separates domains: withdrawal flow links to `/withdrawals` and notes “Affiliate payouts: `/payouts`”.

### Diagnosis

1. **Incorrect primary href** — journal nav should not default to `/payouts`.
2. **Ambiguous global label “Payouts”** — used for affiliate on web, withdrawals on iOS.
3. **Active-state trap** — `/withdrawals` activates sidebar item whose **href is affiliate**.
4. **Not a missing feature** — trading payout functionality **exists** at `/withdrawals`; expenses at `/prop-firm-expenses`; prop **trading** payouts also inside Prop Firm analytics.

### Recommendations (routing only — no change in this IMP)

| Functionality | Recommended home | Rationale |
|---------------|------------------|-----------|
| Live + funded withdrawal ledger | **`/withdrawals`** — sidebar label **“Withdrawals”** or **“Payouts & Withdrawals”** | Matches iOS `HomeRoute.payouts`, settings copy, page H1 |
| Prop firm fees / net business profit | **`/prop-firm-expenses`** — label **“Expense Tracker”** | Already named in settings; linked from withdrawals banner |
| Per-account payout cycles (trading) | **`/analytics/propfirm`** (nested) + record via **Create → Withdrawal** | Deep prop workflow |
| Affiliate cash-out | **`/payouts`** or rename **“Affiliate Payouts”** | Settings `#affiliate`, account dropdown; **not** journal § |
| Consolidated “Payouts & Expenses” | Optional **single nav label** opening withdrawals with prominent expense link | Only if PO wants one mental bucket; two routes still required |

---

## 5. Product value assessment

**Scoring (1–5):** Product judgment, not analytics. **No fabricated usage data.**

| Dimension | Question |
|-----------|----------|
| Core | Importance to journal / social / improvement mission |
| Differentiation | vs generic trading journals |
| Frequency | Hypothesized visit cadence |
| Retention | Value grows with history/social graph |
| Subscription | TraxPro demonstration |
| Discoverability | Need for permanent sidebar |

**Feature maturity (qualitative):** **Mature** = deep, ship-ready UX; **Pass 1 V2** = redesigned but RTV pending; **Legacy** = pre-V2 chrome/themes.

---

## 6. Ranked page importance table

**Methodology:** Each page receives six scores (1–5). **Overall score = unweighted arithmetic mean** (no dimension weighting — PO may weight differently for nav ordering). **Overall rank** sorts by mean; ties broken by core product value.

| Rank | Page | Core | Diff | Freq | Retain | Sub | Disc | **Avg** | Maturity | Sidebar now? |
|------|------|------|------|------|--------|-----|------|---------|----------|--------------|
| 1 | Dashboard | 5 | 4 | 5 | 5 | 3 | 5 | **4.5** | Pass 1 V2 | Yes |
| 2 | Trades | 5 | 3 | 5 | 5 | 3 | 5 | **4.3** | Pass 1 V2 | Yes |
| 3 | Feed | 4 | 5 | 5 | 5 | 2 | 5 | **4.3** | Legacy (V2 NS) | Yes |
| 4 | Messages | 4 | 5 | 5 | 4 | 2 | 5 | **4.2** | Pass 1 V2 | Yes |
| 5 | Trade Rooms | 3 | 5 | 3 | 4 | 3 | 4 | **3.7** | Pass 1 V2 | Yes |
| 6 | Calendar | 5 | 2 | 4 | 4 | 2 | 4 | **3.5** | Pass 1 V2 | Yes |
| 7 | Scorecard & Rules | 5 | 4 | 3 | 5 | 4 | 4 | **4.2** | Pass 1 V2 | Yes |
| 8 | Prop Firm | 4 | 4 | 3 | 4 | 5 | 4 | **4.0** | Pass 1 V2 | Yes |
| 9 | Psychology Analytics | 4 | 4 | 2 | 5 | 5 | 3 | **3.8** | Pass 1 V2 | Yes |
| 10 | AI Analyst | 3 | 5 | 2 | 4 | 5 | 3 | **3.7** | Pass 1 V2 | Yes |
| 11 | Explore | 3 | 4 | 3 | 3 | 1 | 3 | **2.8** | Pass 1 V2 | Yes |
| 12 | Vault | 3 | 4 | 2 | 3 | 2 | 3 | **2.8** | Pass 1 V2 | Yes |
| 13 | Withdrawals (trading) | 4 | 3 | 2 | 4 | 2 | 4 | **3.2** | Legacy | **Mislinked** |
| 14 | Leaderboard | 2 | 3 | 2 | 2 | 1 | 3 | **2.2** | Pass 1 V2 | Yes |
| 15 | Psychology Coach | 3 | 4 | 2 | 4 | 5 | 2 | **3.3** | Pass 1 V2 | Yes |
| 16 | Import | 4 | 2 | 1 | 3 | 2 | 4 | **2.7** | Legacy | Yes |
| 17 | Backtesting | 3 | 4 | 1 | 3 | 5 | 2 | **3.0** | Pass 1 V2 | Yes |
| 18 | Achievements | 2 | 3 | 1 | 3 | 1 | 2 | **2.0** | Pass 1 V2 | Yes |
| 19 | Streaks | 2 | 2 | 2 | 3 | 1 | 2 | **2.0** | Legacy | Yes |
| 20 | Expense Tracker | 3 | 3 | 1 | 3 | 2 | 3 | **2.5** | Legacy | No |
| 21 | Affiliate payouts | 1 | 1 | 1 | 1 | 0 | 1 | **0.8** | Legacy | **Wrong section** |
| — | Notifications | 3 | 2 | 4 | 3 | 1 | 3 | **2.7** | Legacy | Top bar |
| — | Broker integrations | 4 | 3 | 1 | 4 | 4 | 4 | **3.3** | Settings | No |

**Per-page notes (condensed):**

- **Dashboard / Trades / Calendar** — journal spine; highest daily frequency; V2 furthest along.
- **Feed / Messages / Rooms** — differentiation vs Excel journals; Feed needs V2 to match shell promise.
- **Scorecard / Psychology** — retention compounds with violations and check-ins; strong TraxPro story.
- **Withdrawals / Expenses** — critical for prop traders; under-promoted vs incorrect affiliate link.
- **Achievements / Streaks** — motivational; similar Trophy icons; could group under “Progress”.
- **Affiliate payouts** — low journal relevance; must leave primary journal nav.

---

## 7. Major user journey analysis

### Active day trader

| Need | Destinations | Nav sequence | Adjacency | Issues |
|------|--------------|--------------|-----------|--------|
| Open day | Dashboard → Trades | Journal top | Dashboard ↔ Trades ↔ Calendar | OK |
| Log trade | Create → `/app` or Import | Create hub | Near Trades | Import in Tools not Journal |
| Review rules | Scorecard | Journal mid | Near Psychology | OK |
| Payouts | **Should be Withdrawals** | Prop Firm ↔ Withdrawals ↔ Expenses | **Payouts item broken** |

### Social-first trader

| Need | Destinations | Sequence | Issues |
|------|--------------|----------|--------|
| Content | Feed → Explore → Profile | Social block | Feed legacy UI vs V2 shell |
| Community | Rooms → Messages | Messages badge | OK |
| Save | Vault | After Feed | OK |

### Prop firm trader

| Need | Destinations | Sequence | Issues |
|------|--------------|----------|--------|
| Accounts | Prop Firm → Withdrawals → Expenses | Journal | Expenses not in sidebar; Payouts misroutes |
| Profitability | Prop Firm portfolio tab | In-page links to withdrawals/expenses | OK internally |
| Record payout | Create Withdrawal | Create menu | OK |

### Improvement-focused trader

Scorecard → Psychology Analytics → Coach → Analyst → Backtest. **Coach/Analyst/Backtest** split across Journal vs Tools — consider **“Improve”** section.

### New user

Onboarding → Import or Broker (settings) → Dashboard → Explore social → TraxPro gates on Coach/Prop/Analyst. **Broker** buried in Settings reduces conversion to automated journal.

**Confusing labels:** Payouts, Import (vs Import Trades), Trade Rooms vs Community route `/community`, Scorecard & Rules (long).

**Unnecessary steps:** Affiliate payouts in journal path; Settings detour for withdrawals.

---

## 8. Current navigation problems

1. **Payouts href + active-state mismatch** (P0).
2. **Affiliate payouts in Journal section** (P0 product placement).
3. **Missing Withdrawals & Expense Tracker** in sidebar despite prop-firm value.
4. **Broker integrations** not in sidebar or Import grouping.
5. **Feed** prominent while **not V2** — shell oversells polish.
6. **Duplicate Wallet icons** (Prop Firm, Payouts, Vault).
7. **Duplicate Trophy icons** (Leaderboard, Achievements, Streaks).
8. **Tools** mixes TraxPro labs, gamification, and setup (Import).
9. **Empty Account section** for most users (noise when expanded).
10. **`settings` matchPrefixes includes `/affiliate`** but no affiliate item in sidebar — Settings highlight only.
11. **Top bar titles missing** for many sidebar routes.
12. **Pro-only** items not visually distinct enough when collapsed (no badge).
13. **Check-in history** reachable only from dashboard/psychology — OK but easy to miss.
14. **Legacy navbar path** still exists when `desktopSidebarShell` false (tablet edge cases, guests) — dual nav mental models.

---

## 9. Three alternative sidebar structures

**Constraints:** Use **existing routes only**; icons from Lucide set already in config unless noted.

### Option A — Journal-first

Prioritize analytics, journaling, improvement; social block kept visible but second.

| # | Section | Label | Route | Icon suggestion | Tier |
|---|---------|-------|-------|-----------------|------|
| — | *(header/create)* | Create | hub | CirclePlus | Primary |
| 1 | Journal | Dashboard | `/dashboard` | LayoutDashboard | Primary |
| 2 | Journal | Trades | `/trades` | ChartLine | Primary |
| 3 | Journal | Calendar | `/calendar` | Calendar | Primary |
| 4 | Journal | Scorecard & Rules | `/scorecard` | BarChart3 | Primary |
| 5 | Journal | Psychology Analytics | `/psychology/analytics` | LineChart | Primary |
| 6 | Journal | Psychology Coach | `/psychology/coach` | Sparkles | Pro |
| 7 | Journal | Prop Firm | `/analytics/propfirm` | Wallet | Pro |
| 8 | Journal | Withdrawals | `/withdrawals` | Banknote / ArrowDownCircle | Primary |
| 9 | Journal | Expense Tracker | `/prop-firm-expenses` | Receipt | Secondary |
| 10 | Social | Feed | `/feed` | Users | Primary |
| 11 | Social | Explore | `/explore` | Compass | Secondary |
| 12 | Social | Trade Rooms | `/community` | Radio | Primary |
| 13 | Social | Messages | `/messages` | MessageSquare | Primary |
| 14 | Social | Vault | `/vault` | Archive | Secondary |
| 15 | Social | Leaderboard | `/leaderboard` | Trophy | Secondary |
| 16 | Improve | AI Analyst | `/analyst` | Sparkles | Pro |
| 17 | Improve | Backtesting | `/backtest` | LineChart | Pro |
| 18 | Setup | Import Trades | `/import` | FileSpreadsheet | Secondary |
| 19 | Progress | Achievements | `/achievements` | Medal | Secondary |
| 20 | Progress | Streaks | `/streaks` | Flame | Secondary |
| — | footer | Profile, Settings | | User, Settings | |
| — | top bar | Notifications, Account | | Bell, avatar | |

**Account dropdown:** Affiliate, Help, Appearance (unchanged).

**Pros:** Clear journal spine; fixes payouts; prop financial pair adjacent. **Cons:** Social second may feel deprioritized to creators; 20 items → scroll on 768px.

---

### Option B — Balanced trading & social platform

Interleave daily-use social with journal; group prop + money together.

| # | Section | Label | Route | Tier |
|---|---------|-------|-------|------|
| — | Create | (hub) | | Primary |
| 1 | Today | Dashboard | `/dashboard` | Primary |
| 2 | Today | Feed | `/feed` | Primary |
| 3 | Today | Messages | `/messages` | Primary |
| 4 | Journal | Trades | `/trades` | Primary |
| 5 | Journal | Calendar | `/calendar` | Primary |
| 6 | Journal | Scorecard & Rules | `/scorecard` | Primary |
| 7 | Journal | Psychology Analytics | `/psychology/analytics` | Primary |
| 8 | Journal | Psychology Coach | `/psychology/coach` | Pro |
| 9 | Prop & Money | Prop Firm | `/analytics/propfirm` | Pro |
| 10 | Prop & Money | Withdrawals | `/withdrawals` | Primary |
| 11 | Prop & Money | Expense Tracker | `/prop-firm-expenses` | Secondary |
| 12 | Community | Trade Rooms | `/community` | Primary |
| 13 | Community | Explore | `/explore` | Secondary |
| 14 | Community | Leaderboard | `/leaderboard` | Secondary |
| 15 | Community | Vault | `/vault` | Secondary |
| 16 | Labs | AI Analyst | `/analyst` | Pro |
| 17 | Labs | Backtesting | `/backtest` | Pro |
| 18 | Labs | Import Trades | `/import` | Setup |
| 19 | Labs | Achievements | `/achievements` | Secondary |
| 20 | Labs | Streaks | `/streaks` | Secondary |

**Pros:** Matches dual-pillar marketing; Feed/Messages high for social traders. **Cons:** “Today” vs “Journal” split may confuse; section headings required when expanded.

---

### Option C — Daily workflow-first

Minimize sections; flat ordered by hypothesized daily frequency.

| Order | Label | Route | Notes |
|-------|-------|-------|-------|
| 1 | Dashboard | `/dashboard` | |
| 2 | Feed | `/feed` | |
| 3 | Trades | `/trades` | |
| 4 | Messages | `/messages` | |
| 5 | Calendar | `/calendar` | |
| 6 | Trade Rooms | `/community` | |
| 7 | Scorecard & Rules | `/scorecard` | |
| 8 | Explore | `/explore` | |
| — | *(divider)* | | |
| 9 | Psychology Analytics | `/psychology/analytics` | |
| 10 | Psychology Coach | `/psychology/coach` | Pro |
| 11 | Prop Firm | `/analytics/propfirm` | Pro |
| 12 | Withdrawals | `/withdrawals` | |
| 13 | AI Analyst | `/analyst` | Pro |
| 14 | Vault | `/vault` | |
| 15 | Leaderboard | `/leaderboard` | |
| 16 | Backtesting | `/backtest` | Pro |
| 17 | Expense Tracker | `/prop-firm-expenses` | |
| 18 | Import Trades | `/import` | |
| 19 | Achievements | `/achievements` | |
| 20 | Streaks | `/streaks` | |

**Pros:** Fast scanning; works in collapsed mode (fewer section rules). **Cons:** Weak semantic grouping; prop items separated from each other.

---

## 10. Expanded and collapsed sidebar assessment

| Topic | Finding |
|-------|---------|
| Visible destinations | 19 nav links + Create + footer (2); Admin optional |
| Icon clarity | **Weak:** Wallet ×3, Trophy ×3; collapsed mode suffers |
| Section separation | Uppercase micro labels (expanded); 1.75rem rules (collapsed) |
| Active route | `data-active` background; **bug** on withdrawals |
| Tooltips | `title={label}` when collapsed — adequate |
| Badges | Messages unread only; no room/live indicators in sidebar |
| Scrolling | `overflow-y-auto` on nav; header/create/footer fixed |
| Logo | Expanded header only; collapsed shows expand control only |
| Collapse control | PanelLeft / ChevronRight in header |
| Pro indication | Text “Pro” under item when expanded; **none collapsed** |

**Structure dependency:** Option B relies on section headings; Option C更适合 collapsed-first teams.

**Recommendation:** Distinct icons for Vault (Archive), Withdrawals (Banknote), Prop Firm (Landmark or keep Wallet), Expense (Receipt).

---

## 11. Desktop viewport assessment

**Assumption label:** Heights computed from `desktopShell.css` (`--tt-app-topbar-height: 3.5rem`, link `min-height: 2rem` expanded, `2.75rem` collapsed, create region ~52px, footer ~72–80px). **Not browser-measured** in this audit.

| Viewport | Expanded: est. scroll budget | ~Items without scroll | Collapsed: scroll? | Footer |
|----------|------------------------------|------------------------|---------------------|--------|
| 1920×1080 | ~976px | All 19 + sections | All icons need scroll | Visible |
| 1440×900 | ~796px | All ~ fits tight | Scroll likely | Visible |
| 1366×768 | ~664px | ~14–16 items | Scroll | Visible |
| 1024×768 | ~664px | Journal + part Social | Scroll | Visible |

**1366×768 expanded (estimate):** Visible without scrolling: Create + Journal items through **Psychology Coach** or **Prop Firm**; Social Feed+Explore may require scroll; Tools often below fold → **Import and Achievements buried**.

**Risk:** Option A/B with **20 items** increases scroll on short laptops; mitigations: move Achievements/Streaks/Import lower or to nested menus; keep Dashboard/Trades/Feed/Messages in top 8.

**Section heading cost:** ~20–24px per section × 3–4 sections ≈ 72–96px — meaningful on 768px height.

---

## 12. Mobile and native navigation relationship

| Aspect | iOS / mobile web | Desktop sidebar |
|--------|------------------|-----------------|
| Primary tabs | 5 tabs: Home, Feed, Create, Messages, Profile | Full flat/hierarchical list |
| Home stack | Trades, calendar, scorecard, psychology, prop firm, **payouts (= withdrawals)** | Journal section |
| Payouts naming | `HomeRoute.payouts` → Withdrawals UI | Label “Payouts” → affiliate `/payouts` **(misaligned)** |
| Settings | Withdrawals, expenses, affiliate nested | Footer Settings; withdrawals not in sidebar |
| Explore | From Feed | Sidebar Explore |
| Trade Rooms | Home → rooms | Trade Rooms |
| Terminology | “Withdrawals” in web page H1 | Should align sidebar label |

**Intentional differences OK:** Tab order vs sidebar order; desktop density. **Terminology and payouts mapping should not diverge.**

---

## 13. Sidebar naming audit

| Current label | Accurate? | Recommendation |
|---------------|-----------|----------------|
| Scorecard & Rules | Yes | Keep |
| Psychology Analytics | Yes | Keep |
| Psychology Coach | Yes | Keep |
| Prop Firm | Partial | **“Prop Firm Analytics”** if space (matches top bar title) |
| **Payouts** | **No** | **→ “Withdrawals”** or “Payouts & Withdrawals” on `/withdrawals` |
| *(missing)* | — | Add **“Expense Tracker”** → `/prop-firm-expenses` |
| AI Analyst | Yes | Keep |
| Backtesting | Yes | Keep (iOS “Backtest Lab” optional alt) |
| Achievements / Streaks | Yes | Keep; consider **Progress** group |
| Vault | Yes | Keep |
| Import | Vague | **“Import Trades”** |
| Trade Rooms | Yes (`/community`) | Keep (route slug legacy) |
| Affiliate / Payouts page | Conflicts | Page title **“Affiliate Payouts”** if route stays `/payouts` |

Do **not** rename Scorecard or TradeTraxs-specific psychology branding for cosmetic reasons.

---

## 14. Final recommended sidebar structure (PO approval required)

**Selected base:** **Option B (balanced)** with **Option A’s Prop & Money grouping** and **Option C’s density discipline** (cap visible “primary” block at ~12 items before scroll on 768px).

### Exact order (top → bottom)

| # | Section | Label | Route | Icon (Lucide) | Tier |
|---|---------|-------|-------|---------------|------|
| — | Header | TradeTraxs / collapse | `/dashboard` | — | — |
| — | Create | Create | hub | Plus / CirclePlus | Primary |
| 1 | Today | Dashboard | `/dashboard` | LayoutDashboard | Primary |
| 2 | Today | Feed | `/feed` | Users | Primary |
| 3 | Today | Messages | `/messages` | MessageSquare | Primary |
| 4 | Journal | Trades | `/trades` | ChartLine | Primary |
| 5 | Journal | Calendar | `/calendar` | Calendar | Primary |
| 6 | Journal | Scorecard & Rules | `/scorecard` | BarChart3 | Primary |
| 7 | Journal | Psychology Analytics | `/psychology/analytics` | LineChart | Primary |
| 8 | Journal | Psychology Coach | `/psychology/coach` | Sparkles | Pro |
| 9 | Prop & Money | Prop Firm Analytics | `/analytics/propfirm` | Landmark | Pro |
| 10 | Prop & Money | Withdrawals | `/withdrawals` | Banknote | Primary |
| 11 | Prop & Money | Expense Tracker | `/prop-firm-expenses` | Receipt | Secondary |
| 12 | Community | Trade Rooms | `/community` | Radio | Primary |
| 13 | Community | Explore | `/explore` | Compass | Secondary |
| 14 | Community | Vault | `/vault` | Archive | Secondary |
| 15 | Community | Leaderboard | `/leaderboard` | Trophy | Secondary |
| 16 | Labs | AI Analyst | `/analyst` | Sparkles | Pro |
| 17 | Labs | Backtesting | `/backtest` | LineChart | Pro |
| 18 | Labs | Import Trades | `/import` | FileSpreadsheet | Setup |
| 19 | Progress | Achievements | `/achievements` | Award | Secondary |
| 20 | Progress | Streaks | `/streaks` | Flame | Secondary |
| — | Footer | Profile | dynamic | User | — |
| — | Footer | Settings | `/settings` | Settings | — |

**Top bar:** Notifications (unchanged), Account dropdown.

**Create menu:** Unchanged destinations; withdrawal already correct.

### Explicit deltas from current

| Action | Item |
|--------|------|
| **Move higher** | Withdrawals (new), Feed/Messages (Today group) |
| **Move lower** | Achievements, Streaks, Import, Leaderboard |
| **Remove from sidebar** | **Payouts → `/payouts` (affiliate)** |
| **Add** | Expense Tracker |
| **Account dropdown** | Keep affiliate entry; optional **“Affiliate Payouts”** → `/payouts` |
| **Nested** | Broker integrations under Settings `#broker-integrations`; optional future link under Import Trades |
| **Never primary sidebar** | Affiliate payouts, onboarding, billing, admin |

### Payouts resolution (required)

1. Change journal item **href** to **`/withdrawals`**; **label** **Withdrawals** (or PO-approved **Payouts & Withdrawals**).
2. Remove **`/withdrawals` from affiliate item** `matchPrefixes`; affiliate activates only on `/payouts` if a secondary link exists.
3. Keep **`/payouts`** for affiliate; rename visible title to **Affiliate Payouts** in a future IMP.
4. Add **Expense Tracker** at **`/prop-firm-expenses`** adjacent to Withdrawals.

### Expected impact

| Area | Impact |
|------|--------|
| Discoverability | Prop traders find ledger + expenses without Settings dig |
| Daily workflow | Social + journal co-equal in “Today” |
| TraxPro | Prop/Coach/Analyst/Backtest clustered in logical bands |
| Drawbacks | More items → scroll on 768px; Feed still legacy until IMP-05 |

---

## 15. Rationale and tradeoffs

- **Balanced structure** communicates **journal + social** equally — matches Web V2 product direction and marketing surfaces.
- **Prop & Money** triad matches actual cross-links in `WithdrawalsPage`, `PropFirmPortfolioView`, and settings.
- **Removing affiliate from journal** prevents catastrophic mis-taps for prop traders.
- **Tradeoff:** Renaming “Payouts” to “Withdrawals” may momentarily confuse users who learned affiliate under “Payouts” — mitigate via settings + one-time whats-new.
- **Tradeoff:** 20 destinations stresses short viewports — accept scroll or defer Progress items to a submenu in implementation IMP.

---

## 16. Decisions requiring product owner approval

1. **Approve final sidebar order** (§14) or select Option A or C instead.
2. **Withdrawals label** vs **Payouts & Withdrawals** vs **Payouts** (iOS uses payouts route name but Withdrawals title).
3. **Include Expense Tracker** in sidebar vs nested only under Prop Firm / Withdrawals.
4. **Section naming:** “Today” / “Prop & Money” / “Labs” / “Progress” vs flat Journal/Social/Tools.
5. **Feed placement** at #2 despite V2 not started — prioritize product pillar vs visual readiness.
6. **Broker integrations:** Settings-only vs sidebar under Import Trades.
7. **Achievements + Streaks:** sidebar vs nested under Profile or Dashboard.
8. **Affiliate payouts route:** keep `/payouts` URL vs redirect (URL change is separate contract decision).
9. **Icon pass** for Wallet/Trophy duplicates (design system).
10. **Expand `resolveDesktopShellPageTitle`** for all sidebar routes (shell polish IMP).
11. **Pro gating in sidebar:** visual-only vs intercept navigation.

---

## 17. Protection compliance

This audit made **no changes** to sidebar config, routes, components, mobile/native code, backend, or documentation outside this report file.

**Next step:** PO approves §14 structure → implementation work package **IMP-13B** (or sequenced nav fix + V2 title map) with playbook preflight.

---

*End of IMP-13A*