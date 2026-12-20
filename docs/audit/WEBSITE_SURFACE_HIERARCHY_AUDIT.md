# Website-wide surface hierarchy audit

**Date:** 2025-12-18  
**Branch context:** `work/web-onboarding-ios-parity-20261217` (Phase A–D presentation migration; Dashboard surface fix commit `711950c2`)  
**Task type:** Audit (2025-12-18); **site-wide correction implemented** 2025-12-19 (Waves 1–2 + targeted exceptions).

## Executive summary

Text and financial color consistency improved across migrated routes, but **surface elevation is still driven mainly by legacy Tailwind glass utilities** (`bg-white/5`, `bg-white/10`) and **route-scoped canvas CSS** that remaps those utilities to **`--tt-surface-nested`** without distinguishing **standalone cards (Level 1)** from **true insets (Level 2)**.

The Dashboard issue seen under **Diagnostic V2** is **not isolated**. The same canvas pattern appears on **at least ten other V2 canvas files**. Routes that define explicit semantic shells (e.g. `tt-backtest-v2-card`, `tt-psych-v2-card`, `tt-feed-v2-social-card`, `tt-explore-v2-panel`) are in better shape but still risk **regression** when legacy `bg-white/*` classes coexist on the same node or when blanket `!important` rules outrank semantic shells.

**Good news:** A **small coordinated fix** can address most of the site: (1) shared **L1/L2 legacy-glass hierarchy** rules (Dashboard fix as template), (2) **explore-style exclusions** for known semantic card classes, (3) **specificity alignment** so semantic L1 classes always beat blanket nested remaps, and (4) **`MOBILE_WEB_*` shell helpers** aligned to Level 0 / Level 1 tokens.

**`data-tt-presentation-migrated`** marks text-role ownership only (`app/presentation-layer.css`); it does **not** enforce surface levels. Components can be “migrated” for typography while still rendering at the wrong elevation.

### Diagnostic verification status

| Method | Coverage | Result |
|--------|----------|--------|
| **Playwright** `test:presentation:e2e` | Showcase: AppCard L1/L2, Dashboard hero L1, perf metric tile L2, legacy glass mosaic fixture under `data-tt-dashboard-v2` | **Pass** (dark, light, OG, diagnostic v1/v2) |
| **Diagnostic V2 — live `/dashboard`** | Authenticated session | **Not run** in this audit; user screenshots + partial CSS fix (`711950c2`) |
| **Diagnostic V2 — other routes** | — | **Source-level classification only** |
| **Computed styles sweep** | No automated multi-route surface suite | Gap — recommend extending e2e fixtures per route family |

---

## Canonical classification (reference)

| Tier | Purpose | Token(s) |
|------|---------|----------|
| **Level 0** | Page / app canvas | `--tt-page` |
| **Level 1** | Standalone cards, widgets, feed posts, settings panels, trade cards | `--tt-surface`, `--tt-shadow-card` |
| **Level 2** | Inset metrics, subcards, summaries inside L1 | `--tt-surface-nested`, `--tt-border-subtle` |
| **Transparent** | Section titles, grids, flex wrappers, mosaic section labels | None (show `--tt-page` or parent L1) |
| **Specialized** | Inputs, composers, segmented controls, sidebars, modals, bubbles, chart tracks, selected nav | `--tt-surface-nested`, `--tt-surface-raised`, `--tt-selected`, `--tt-surface-hover`, soft accent mixes, etc. |

**Shared primitives (correct when used as intended):**

- `PRESENTATION_CARD_SURFACE_CLASS` / `AppCard` → L1 (`lib/webAppearance/presentationRoles.ts` ~69–70, `app/components/presentation/AppCard.tsx`)
- `PRESENTATION_NESTED_SURFACE_CLASS` / `AppCard nested` → L2
- `dashV2Card` / `dashV2CardNested` → same (`app/components/dashboard/v2/dashboardV2Styles.ts`)
- `AUTH_UTILITY_*` shells → L1/L2/inputs (`lib/authenticatedUtilityPageShell.ts`)

---

## Root-cause catalog (grouped)

Problems are grouped by **shared cause** — fix the cause once, not hundreds of instances.

### RC-1 — Blanket legacy glass → nested remap (primary)

**Mechanism:** `*V2Canvas.css` rules map `:is(.bg-white/5, .bg-white/10, …)` to `background-color: var(--tt-surface-nested) !important` for **every** matching element, regardless of whether it is a **standalone widget shell** or an **inset**.

**Affected canvas files (confirmed `:is(.bg-white` style blocks):**

| File | Lines (approx.) | Notes |
|------|-----------------|-------|
| `app/(app)/trades/tradesV2Canvas.css` | 147–158 | Broadest; includes `bg-white/15`, `bg-surface-elevated/50` |
| `app/components/scorecard/scorecardV2Canvas.css` | 159–162, 503+ | Scorecard **and** nested rules panel |
| `app/components/psychology/psychologyV2Canvas.css` | 390–393 | Coexists with correct `tt-psych-v2-card` L1 rules |
| `app/components/settings/settingsV2Canvas.css` | 347+ | Settings legacy sections |
| `app/community/tradeRoomsV2Canvas.css` | 308+, 333+ | Rooms + community page |
| `app/components/withdrawals/withdrawalsV2Canvas.css` | 439+ | Payouts |
| `app/leaderboard/leaderboardV2Canvas.css` | 405+ | |
| `app/components/vault/vaultV2Canvas.css` | 431+ | |
| `app/components/create/createV2Canvas.css` | 179+ | Create flows |
| `app/(app)/dashboard/dashboardV2Canvas.css` | 520–523 | **Residual:** non-`!important` color-mix on all `bg-white/*` (can still tint L1 descendants) |

**Better pattern (partial):** `app/explore/exploreV2Canvas.css` ~510–518 excludes `.tt-explore-v2-panel`, `.tt-explore-v2-trader-card`, `.tt-explore-v2-discovery-card` from nested remap.

**Expected classification:** L1 shells → `--tt-surface`; inner legacy glass → `--tt-surface-nested`.

**Recommended correction:** Port Dashboard **L1/L2 hierarchy** (commit `711950c2`, `dashboardV2Canvas.css` ~303–330) into a **single shared partial** imported by affected canvases, plus **per-route `:not(.tt-*-card)` / `:not(.tt-*-panel)`** lists (explore model). Raise specificity or `!important` on **semantic L1** selectors where they must beat RC-1.

**Regression risk:** Medium — segmented controls, inset chips, and chart tracks intentionally use nested; hierarchy rules must scope **descendants inside L1 shells**, not flat global utility mapping.

**Consumers:** Essentially all dashboard analytics widgets using `rounded-xl border border-white/10 bg-white/10` on the **root** (`DashboardWeekdayChart.tsx` ~107, `DashboardHoldTime.tsx`, `DashboardDesktopLower.tsx` ~408, etc.) — **30+ dashboard components**.

---

### RC-2 — Legacy glass markup on standalone widget roots (no semantic L1 class)

**Mechanism:** Components still use pre-V2 Tailwind glass stacks on the **outermost** card `div`/`section` instead of `PRESENTATION_CARD_SURFACE_CLASS`, `dashV2Card`, or route-specific `tt-*-v2-card`.

**Expected:** L1 token on root; canvas should not be the only thing enforcing elevation.

**Recommended correction:** Prefer semantic classes at source; keep canvas hierarchy as safety net for stragglers.

**Regression risk:** Low per component if paired with RC-1 fix.

**Primary families:** Dashboard mosaic widgets, older analytics panels, admin desktop pages, some modals (`TradingReportModal`, etc.).

---

### RC-3 — Specificity wars (semantic L1 loses to RC-1)

**Example:** `tradesV2Canvas.css` ~271–274 sets `.tt-trades-v2-trade-card` → `--tt-surface` **without** `!important`, while RC-1 uses `!important` on any co-located `bg-white/*` utility.

**Current trade list:** `TradesPageTradeCard.tsx` ~143 uses `tt-trades-v2-trade-card` **without** `bg-white/10` on the same node — **often correct** in practice.

**Risk:** Any L1 card that **both** has a semantic class **and** retains legacy `bg-white/*` in `className` will render as **nested**.

**Recommended correction:** Either remove legacy bg utilities from L1 nodes, or add `!important` to semantic L1 selectors (explore/backtest pattern).

---

### RC-4 — Mobile Level 0 uses `--tt-surface` instead of `--tt-page`

**Source:** `lib/mobileWebPageSurface.ts` — `MOBILE_WEB_NEUTRAL_PAGE_BG` and `MOBILE_WEB_SOCIAL_PAGE_SHELL` set `max-lg:bg-[var(--tt-surface)]` (lines 2–7).

**Used on:** Trade detail, leaderboard, check-in history, add trade shell, trade rooms mobile, etc. (35+ import sites).

**Expected:** Level 0 = `--tt-page` on phone; L1 cards sit above page.

**Effect under Diagnostic V2:** Page and primary card can **collapse to the same hue family**, hiding hierarchy bugs or creating **flat mobile chrome**.

**Recommended correction:** Change mobile page shell to `--tt-page`; keep L1 on `MOBILE_WEB_CARD_CLASS` successor.

---

### RC-5 — `MOBILE_WEB_CARD_CLASS` encodes legacy glass (L1 intent, nested effective)

**Source:** `lib/mobileWebPageSurface.ts` ~27–28 — `border-white/10 bg-white/5`.

**Consumers:** Mobile trade detail, calendar day panels, public social stats, etc.

**Under RC-1 canvases or dashboard rules:** Renders as **nested**, not L1.

**Recommended correction:** Replace with `PRESENTATION_CARD_SURFACE_CLASS` or compact mobile variant using `--tt-surface`.

---

### RC-6 — Light appearance hardcoded `#ffffff` on L1 (token bypass)

**Mechanism:** Multiple `*V2Canvas.css` files set `background-color: #ffffff` for light mode on cards, dialogs, panels (54+ hits across canvases; e.g. `backtestV2Canvas.css` ~64–66, `psychologyV2Canvas.css` ~50–51, `messagesV2Canvas.css` ~399).

**Expected:** `var(--tt-surface)` so **Custom / Diagnostic** palettes stay truthful.

**Classification:** Incorrect for appearance QA; may look “fine” in default light only.

**Recommended correction:** Replace with `var(--tt-surface)` (Dashboard fix already did this for one block).

---

### RC-7 — Presentation migration marker does not govern surfaces

**Source:** `app/presentation-layer.css` — only **text roles** under `[data-tt-presentation-migrated]`; no surface enforcement.

**Effect:** Routes marked migrated in Phase C/D can still misclassify cards.

**Recommended correction:** Optional: extend presentation layer with `[data-tt-pres-surface-level="card|nested"]` guards; already started on `AppCard` (`data-tt-pres-surface-level`).

---

### RC-8 — Residual dashboard color-mix on all `bg-white/*` (non-`!important`)

**Source:** `dashboardV2Canvas.css` ~520–523.

**Risk:** Elements that are L1 by hierarchy but still carry `bg-white/10` in markup may pick up **translucent nested tint** where L2 rules do not apply.

**Recommended correction:** Narrow to descendants of L1 shells only, or drop after RC-2 cleanup.

---

### RC-9 — Intentional / correct patterns (do not “fix” blindly)

| Pattern | Classification | Example |
|---------|----------------|---------|
| Feed post shell | L1 | `feedV2Canvas.css` ~579–586 → `tt-feed-v2-social-card` → `--tt-surface` |
| Backtest lab panels | L1 | `backtestV2Canvas.css` ~56–62 → `tt-backtest-v2-card` |
| Psychology analytics cards | L1 | `psychologyV2Canvas.css` ~41–47 → `tt-psych-v2-card` |
| Explore panels | L1 | `exploreV2Canvas.css` + exclusions ~510–518 |
| Scorecard page panels | L1 (when using `scorecardPanelClass`) | `scorecardStyles.ts` ~9–10 |
| Sidebar / nav chrome | Specialized nested | `desktopShell.css` ~20–21 `--tt-sidebar-bg` → nested default |
| Search / compact inputs | Specialized nested | trades toolbar, messages search |
| DM / room message bubbles | Specialized nested | `messagesV2Canvas.css` ~377–381 |
| Chart plot insets | L2 | `dashboardV2Canvas.css` ~77–86 equity plot |
| Marketing / legal | Intentional separate art direction | `app/(marketing)/*`, landing CSS |

---

## Shared component findings

| Component / family | Current | Expected | Source | Root cause | Other consumers |
|-------------------|---------|----------|--------|------------|-----------------|
| **AppCard** | L1/L2 via props | Correct reference | `AppCard.tsx`, `presentationRoles.ts` | — | Showcase, increasing Phase C/D usage |
| **Dashboard widgets** (weekday, session, hold time, …) | Legacy glass root → nested (pre-fix) / **partial L1** post `711950c2` | L1 `--tt-surface` | Component roots + `dashboardV2Canvas.css` | RC-1, RC-2 | Single dashboard route, desktop + mobile chart blocks |
| **TradingRulesCompliancePanel** | Insets corrected; dashboard wrapped in `dashV2Card` | L2 inside L1 shell | `TradingRulesCompliancePanel.tsx`, `DashboardV2TradingRulesSection.tsx` | Was RC-2 | Scorecard advanced, reports modal |
| **TradesPageTradeCard** | `tt-trades-v2-trade-card` → surface | L1 | `tradesV2Canvas.css` ~271 | RC-3 if legacy bg added | Trades list |
| **TradeCard** (legacy) | Glass utilities in markup | L1 on journal contexts | `TradeCard.tsx` | RC-1 on trades route | Profile, modals, older lists |
| **FeedPostCard** | `tt-feed-v2-social-card` | L1 | `feedV2Canvas.css` | — | Feed, profile posts |
| **Scorecard panels** | Token classes + canvas nested remap on `bg-white/*` | L1 panels; L2 breakdown rows | `scorecardStyles.ts`, `scorecardV2Canvas.css` | RC-1 | Dashboard scorecard section |
| **Psychology `tt-psych-v2-card`** | Explicit L1 | Correct | `psychologyV2Canvas.css` ~41 | RC-1 only if dual legacy bg on same node | Analytics, coach |
| **Settings nav items** | L1 surface | Correct L1 | `settingsV2Canvas.css` ~150–156 | — | Settings |
| **Settings legacy inner blocks** | `bg-white/*` → nested | L2 unless standalone section | `settingsV2Canvas.css` ~347 | RC-1 | Many settings sections |
| **Messages composer / bubbles** | Nested | Specialized | `messagesV2Canvas.css` | Intentional | DMs, room threads |
| **Mobile trade detail blocks** | `MOBILE_WEB_CARD_CLASS` | L1 | `MobileWebTradeDetailSurface.tsx` | RC-4, RC-5 | Trade detail mobile |
| **Utility pages** (help, search, …) | `AUTH_UTILITY_CARD_CLASS` | L1 | `authenticatedUtilityPageShell.ts` | Generally correct | Phase D utility routes |
| **Modals / dialogs** | Mix: portaled pickers use `--tt-surface-raised` | Specialized | `messagesV2Canvas.css`, various | RC-6 on light | Send trade picker, reports |

---

## Route-level coverage matrix

Legend: **OK** = consistent L0/L1/L2 in source + canvas; **INC** = known inconsistency; **PART** = partial fix or mixed; **INT** = intentional (marketing/admin/specialized); **SRC** = source audit only (not Diagnostic V2 verified).

### Dashboard and analytics

| Route | L0 | L1 cards | L2 / insets | Status | Verification |
|-------|----|-----------|-------------|--------|--------------|
| `/dashboard` | `--tt-page` | Hero/quick actions OK; mosaic widgets **INC** → **PART** after `711950c2` | Metric tiles, hour stats, compliance insets | **PART** | Showcase fixture **OK**; live dashboard **SRC** |
| `/psychology/analytics` | page | `tt-psych-v2-card` **OK** | Overview metric grids, comparison cards | **OK** / minor RC-1 on legacy inner | **SRC** |
| `/psychology/coach` | page | `tt-psych-v2-card` **OK** | Chat strips, history rows | **OK** | **SRC** |
| `/scorecard` | page | `scorecardPanelClass` **OK** | Rules breakdown, inner glass **INC** | **INC** | **SRC** |
| `/leaderboard` | page; mobile L0 **INC** (RC-4) | Table/card shells | Row highlights | **INC** | **SRC** |
| `/check-in-history` | mobile L0 **INC** | Day cards | Detail metrics | **INC** | **SRC** |
| Reports (modal) | modal raised | Section cards | Inner compliance | **INC** | **SRC** |
| `/analytics/propfirm` | propfirm canvas | Desktop/mobile panels | Metric strips | **SRC** (mixed legacy) | **SRC** |

### Journal

| Route | Status | Notes |
|-------|--------|-------|
| `/trades` | **OK** list cards / **INC** filters & glass panels | RC-1; semantic trade card without `bg-white` |
| `/trade/[id]` | **PART** | `tradeDetailV2Canvas.css`; mobile `MOBILE_WEB_CARD_CLASS` **INC** |
| `/calendar` | **PART** | `calendarV2Canvas.css`; mobile calendar cards RC-5 |
| Add/Edit trade | **PART** | `tradeEntryV2Canvas.css`, `addTradeContrast.css`, RC-1 |
| CSV `/import` | **OK**/light `#fff` **INC** | `importV2Canvas.css` |

### Social and community

| Route | Status | Notes |
|-------|--------|-------|
| `/feed` | **OK** posts L1 | `tt-feed-v2-social-card`; stories/modals specialized |
| Profile `/profile/[id]` | **PART** | `profileV2Canvas.css` + tabs; achievement/interaction CSS dirty tree |
| `/explore` | **OK** pattern | RC-1 with exclusions — **model for other routes** |
| `/messages` | **PART** | Bubbles nested (OK); shared cards **SRC** |
| Trade Rooms `/community` | **INC** | `tradeRoomsV2Canvas.css` RC-1 |
| Post/Story/Reel detail | **PART** | Feed components + modals |

### Trading tools

| Route | Status | Notes |
|-------|--------|-------|
| Prop Firm expenses | **INC** | `expenseTrackerV2Canvas.css` |
| `/withdrawals` | **INC** | `withdrawalsV2Canvas.css` RC-1 |
| `/backtest` | **OK** L1 cards | Hardcoded light **INC** (RC-6) |
| `/vault` | **INC** | `vaultV2Canvas.css` RC-1 |
| `/analyst` | **PART** | `analystV2Canvas.css` |

### AI tools

| Route | Status | Notes |
|-------|--------|-------|
| Psychology coach/analytics | See above | |
| `/analyst` | **PART** | Coach-style panels |

### Settings

| Route | Status | Notes |
|-------|--------|-------|
| `/settings` | **PART** | Nav L1 **OK**; legacy section bodies RC-1 |
| Appearance editor | **SRC** | Preview surfaces in `WebV2AppearancePreview.tsx` |
| Billing, brokers, rules, affiliate | **PART** | Mix token panels + legacy glass |

### Utility, auth, marketing

| Route | Status | Notes |
|-------|--------|-------|
| Help, search, notifications, suggestions, … | **OK** | Phase D `AUTH_UTILITY_*` |
| Login, onboarding, pricing | **INT** / **SRC** | Marketing shells — distinguish from app |
| Admin `app/admin/*` | **INT** | Legacy glass desktop; lower priority |
| Global shell (sidebar, navbar) | **OK** specialized | `desktopShell.css`, mobile chrome |

---

## Architecture files reviewed

| Asset | Role in surface hierarchy |
|-------|---------------------------|
| `lib/webAppearance/presentationRoles.ts` | L1/L2 class tokens; surface level attr |
| `app/presentation-layer.css` | Text roles only — **gap** for surfaces |
| `app/web-v2-appearance.css` | `--tt-page`, `--tt-surface`, `--tt-surface-nested` definitions |
| `lib/webAppearance/deriveTokens.ts` | Custom/diagnostic derivation |
| `app/authenticatedAppearance.css` | Legacy bridges; can interact with canvas |
| **28× `*V2Canvas.css`** | Primary place surface bugs are introduced |
| `lib/mobileWebPageSurface.ts` | Mobile L0/L1 helpers — **RC-4/5** |
| `lib/authenticatedUtilityPageShell.ts` | Phase D utility L1 — **good reference** |

---

## Recommended implementation plan (smallest coordinated fix)

**Do not start until Dashboard hierarchy is approved** (per product direction). Sequence after approval:

### Wave 1 — Shared CSS hierarchy (highest leverage, ~2–4 files touched, fixes majority of INC)

1. Extract Dashboard L1/L2 block into e.g. `app/v2LegacyGlassSurfaceHierarchy.css` (name aligned with existing canvas pattern).
2. Import from **RC-1 canvas list** (trades, scorecard, psychology, settings, trade rooms, withdrawals, leaderboard, vault, create, dashboard residual RC-8).
3. For each route, add **exclude list** of semantic L1 selectors (copy from explore + backtest + psychology + feed + trades trade-card).
4. Add **`!important` on semantic L1** where legacy `bg-white/*` remains on the same node (trades trade-card template).

**Estimate:** 1 shared partial + **~12 canvas imports/edits**; **no TS required** for first pass.

### Wave 2 — Mobile shell alignment (~1 lib file, ~15–35 call sites)

1. `MOBILE_WEB_NEUTRAL_PAGE_BG` → `--tt-page`.
2. Replace `MOBILE_WEB_CARD_CLASS` with token-based L1 (alias to `PRESENTATION_CARD_SURFACE_CLASS` or compact radius).

**Estimate:** 1 library + mechanical class swaps in mobile surfaces.

### Wave 3 — Component source cleanup (incremental)

1. Dashboard: add `dashV2Card` or `tt-dash-v2-widget-card` to widget roots; remove redundant `bg-white/10` from L1 nodes (**~20–30 files**).
2. Scorecard/settings: use `scorecardPanelClass` / settings panel tokens on any remaining standalone legacy shells (**~10–15 files**).

### Wave 4 — Light mode token hygiene

Replace `#ffffff` in `*V2Canvas.css` with `var(--tt-surface)` (**~50 declarations**, mostly mechanical).

### Wave 5 — Regression tests

Extend `e2e/presentation/showcase-computed-styles.spec.ts` with one fixture per **route family** (trades card, feed post, settings panel, scorecard panel, psych card).

**Rough totals**

| Category | Files (estimate) |
|----------|------------------|
| Shared + canvas CSS | 13–15 |
| Mobile shell lib + consumers | 20–40 |
| Component markup cleanup | 30–50 (can be phased) |
| Light `#fff` cleanup | 15–20 canvas files |
| E2e fixtures | 5–8 showcase sections |

**Can a small number of shared fixes resolve most of the site?** **Yes** — Wave 1 + Wave 2 likely clears **Diagnostic V2** mismatches for **most authenticated routes** without a new design system; remaining work is **correctness at the component root** and **test coverage**.

**Explicitly not proposed:** New token layer, global CSS bridge, or full rewrite of `authenticatedAppearance.css` (continue incremental `:not([data-tt-presentation-migrated])` narrowing per `presentationCssOwnership.md`).

---

## Coordination and restrictions observed

- Phase D commits are complete; unrelated workspace changes (feed engagement, profile CSS, etc.) were **not** modified in this audit.
- Dashboard fix commit **`711950c2`** is the template for Wave 1 — treat as **pending product approval** before cloning site-wide.
- No backend, database, iOS, push, deployment, or production writes.

---

## Appendix — sample high-impact source citations

**RC-1 trades blanket remap:**

```146:158:app/(app)/trades/tradesV2Canvas.css
[data-tt-trades-v2] :is(
  .bg-white\/5,
  ...
):not([data-tt-share-export] *) {
  background-color: var(--tt-surface-nested) !important;
```

**RC-1 scorecard (standalone panels at risk):**

```159:162:app/components/scorecard/scorecardV2Canvas.css
[data-tt-scorecard-v2] :is(.bg-white\/5, .bg-white\/10) {
  background-color: var(--tt-surface-nested) !important;
```

**Explore exclusion pattern (recommended model):**

```510:518:app/explore/exploreV2Canvas.css
[data-tt-explore-v2] :is(.bg-white\/5, ...):not(.tt-explore-v2-panel):not(.tt-explore-v2-trader-card)...
  background-color: var(--tt-surface-nested) !important;
```

**Mobile L0 conflation:**

```1:7:lib/mobileWebPageSurface.ts
export const MOBILE_WEB_NEUTRAL_PAGE_BG =
  "max-lg:bg-none max-lg:bg-[var(--tt-surface)]"
```

**Correct L1 feed post:**

```579:586:app/components/feed/feedV2Canvas.css
[data-tt-feed-v2] :is(.tt-feed-v2-social-card, .tt-feed-v2-trade-card) {
  background-color: var(--tt-surface);
```

---

## Implementation resolution (2025-12-19)

### Delivered

| Wave | Change |
|------|--------|
| **1** | `app/v2LegacyGlassSurfaceHierarchy.css` imported from `AppRootLayout.tsx`; L1/L2 legacy-glass + semantic `tt-*-card` registry; ownership doc updated |
| **2** | Removed RC-1 blanket `bg-white/* → nested !important` from trades, scorecard, psychology, settings, trade rooms, withdrawals, leaderboard, vault, create, explore, expense overlays; dashboard RC-8 color-mix removed; duplicate dashboard L1/L2 delegated to shared partial |
| **2 (mobile)** | `MOBILE_WEB_NEUTRAL_PAGE_BG` / social shell → `--tt-page`; `MOBILE_WEB_CARD_CLASS` → `MOBILE_WEB_PRIMARY_CARD_SURFACE_CLASS` + `.tt-mobile-web-primary-card` |
| **Exceptions** | Light-mode `#ffffff` → `var(--tt-surface)` on psych/backtest/settings primary cards; `tt-auth-utility-card` hook |
| **Regression** | `PresentationSurfaceShowcase.tsx` + extended Playwright (11 tests: desktop + 390px mobile); production fixtures (trades card, feed, explore, settings, psych, AppCard+legacy bg) |

### Verification

| Check | Result |
|-------|--------|
| `npm run test:presentation:e2e` | **11/11 pass** |
| `npm run test:web-appearance` | **38/38 pass** |
| `npx tsc --noEmit` | **pass** |
| Authenticated live routes (Diagnostic V2 screenshots) | **Not run** — dev showcase + same canvas CSS imports used as production |

### RC status

| RC | Status |
|----|--------|
| RC-1 blanket nested remap | **Mitigated** on listed canvases; shared hierarchy is canonical |
| RC-4/RC-5 mobile page/card | **Fixed** |
| RC-6 light `#ffffff` on primary cards | **Partial** — psych, backtest, settings card shells; many modal/dialog `#fff` remain intentional review |
| RC-2 component glass roots | **Open** — dashboard widgets still use legacy stacks; canvas hierarchy corrects elevation |
| RC-8 dashboard color-mix | **Removed** |

### Remaining exceptions (no further sweep in this pass)

- Admin / marketing pages (intentional separate art direction).
- Portaled modals still using light `#ffffff` in some canvases (specialized overlays).
- Mobile feed flush cards (`MOBILE_WEB_FEED_CARD_FLUSH`) — edge-to-edge by design at phone widths.
- Residual `!important` on **text** neutralization and **specialized** states (sidebars, bubbles, segmented controls) — untouched.

### Commits (local, reversible)

Four commits on `work/web-onboarding-ios-parity-20261217`: (1) shared hierarchy + tests, (2) canvas overrides, (3) mobile shell, (4) token/light exceptions.