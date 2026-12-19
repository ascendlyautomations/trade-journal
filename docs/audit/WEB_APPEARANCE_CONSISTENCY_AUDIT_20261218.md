# Desktop web appearance & color consistency audit — TradeTraxs

**Date:** 2026-12-18  
**Scope:** Authenticated desktop web (≥1280px primary); excludes iOS, database writes, production preference mutation, deployments, and appearance **fixes** (investigation only).  
**Prior art:** Builds on [`WEB_APPEARANCE_CONSISTENCY_AUDIT_20261217.md`](./WEB_APPEARANCE_CONSISTENCY_AUDIT_20261217.md) with **browser verification** and deeper root-cause tracing for user-reported diagnostic palette issues.

### Diagnostic custom palette (audit only)

| Key | Hex |
|-----|-----|
| Page background | `#b6cce2` |
| Card / surface | `#e5d1d1` |
| Accent | `#000000` |
| Primary text | `#ff0000` |
| Secondary text | `#006aff` |
| Borders | `#006eff` |
| Profit | `#058f38` |
| Loss | `#ff0000` |

Fixture for localStorage boot tests: [`fixtures/diagnostic-custom-palette.json`](./fixtures/diagnostic-custom-palette.json) (`prefs` + full `derived` from `deriveCustomAppearanceCssVars`).

**Second contrasting palette (recommended manual pass):** page `#0d0d0d`, surface `#1f1f1f`, accent `#ff00ff`, text `#f5f5f5`, textSecondary `#aaaaaa`, border `#555555`, positive `#00ff88`, negative `#ff44aa` — exposes components that assume light text on dark hardcoded chrome.

### Validation (automated, unchanged)

| Check | Result |
|-------|--------|
| `npm run test:web-appearance` | **22/22 pass** |
| `tsc --noEmit` | Not re-run this pass (no code changes) |

### Verification legend

| Tag | Meaning |
|-----|---------|
| **[V]** | Browser-confirmed on `localhost:3000` (computed style and/or screenshot) |
| **[S]** | Source-only (static trace) |

---

## 1. Current appearance architecture & token inventory

### 1.1 Runtime flow

| Layer | Location | Role |
|-------|----------|------|
| Pre-hydration boot | `lib/webAppearance.ts` → inlined in `app/AppRootLayout.tsx` | Sets `html[data-tt-appearance]`, theme-color, applies **custom** derived vars from `localStorage` key `tt-web-appearance-custom-derived` |
| Client navigation | `app/components/WebAppearanceController.tsx` | `applyWebAppearanceForPath` on route change |
| Persistence | `lib/webAppearance/preferences.ts` | `tt-web-appearance-prefs`, legacy `tt-web-appearance`, derived cache |
| Derivation | `lib/webAppearance/deriveTokens.ts` | 8 user keys → **126** CSS variables (surfaces, text ladder, charts, Tailwind bridge, categorical analytics, fixed warning/info) |
| Preset tokens | `app/web-v2-appearance.css` | `dark` / `light` / `og` blocks on `html[data-tt-appearance]` |
| Bridge | Same file + `app/authenticatedAppearance.css` | Maps `--tt-*` → `--foreground`, `--card`, shadcn-style vars; **legacy class remediation** under dark/light |
| Per-route canvases | `*V2Canvas.css`, `dashboardCanvas.css`, `utilityDesktopTheme.css` | Scoped overrides inside `[data-tt-*-v2]` / dashboard canvas |
| Charts | `lib/chartTheme.ts` + `READABLE_CHART_*` in `lib/readableTextStyles.ts` | Vars with navy fallbacks; tooltip border still rgba white in readable layer |
| Settings / preview | `AppearanceSettingsSection`, `WebV2DesignPreview`, `AppearanceLivePreview` | Writes prefs + derived cache on save |

**Authenticated appearance applies to:** journal, community, tools, settings, vault, messages, etc. **Opt-out:** marketing, legal, login (except allowlisted `/banned`, `/choose-plan`, `/finish-trial`), `/demo/*`, native shells.

### 1.2 Eight user-configurable keys

Defined in `lib/webAppearance/customPalette.ts`: `page`, `surface`, `accent`, `text`, `textSecondary`, `border`, `positive`, `negative`.

**Derived (not user-editable, examples):** `--tt-surface-nested`, `--tt-text-muted`, `--tt-text-accent` (currently equals accent), `--tt-chart-*`, `--tt-cat-*` session/direction colors, semantic warning `#b45309`, soft variants, shadows, `colorScheme`.

### 1.3 Three parallel styling systems (root of inconsistency)

1. **Token-first (target state):** `--tt-*`, `tt-v2-*` utilities in `web-v2-appearance.css`, `lib/uiPrimitiveStyles.ts`, `lib/navChromeStyles.ts` (semantic Tailwind).
2. **Canvas remediation:** `authenticatedAppearance.css` (+263 selectors scoped to `html[data-tt-appearance="dark"]` or `"light"` only) rewriting legacy Tailwind under V2 roots.
3. **Legacy navy strings:** `lib/readableTextStyles.ts`, `lib/pageHeadingStyles.ts`, `lib/accountDropdownStyles.ts`, and **~1,887** matching lines across `app/**/*.tsx` (`text-white`, `text-green-400`, `border-white/10`, `bg-[#0f172a]`, etc.).

**Critical systemic gap:** Remediation blocks in `authenticatedAppearance.css` overwhelmingly target **dark + light only**, not **`og`** or **`custom`**. Custom mode relies on derived vars on `html`, but **hardcoded hex in route CSS** and **Tailwind color utilities in TSX** bypass those vars.

### 1.4 Token inventory (selected `--tt-*`)

| Category | Variables |
|----------|-----------|
| Surfaces | `--tt-page`, `--tt-surface`, `--tt-surface-nested`, `--tt-surface-raised`, `--tt-surface-hover`, `--tt-surface-overlay` |
| Chrome | `--tt-sidebar-bg`, `--tt-topbar-bg`, `--tt-navbar` |
| Text ladder | `--tt-text`, `--tt-text-secondary`, `--tt-text-tertiary`, `--tt-text-muted`, `--tt-text-disabled`, `--tt-text-inverse`, `--tt-text-accent`, `--tt-text-link` |
| Borders | `--tt-border`, `--tt-border-subtle`, `--tt-border-strong` |
| Interactive | `--tt-accent`, `--tt-accent-hover`, `--tt-on-accent`, `--tt-selected`, `--tt-ring` |
| Financial | `--tt-positive`, `--tt-negative`, `--tt-neutral-financial`, soft variants |
| Charts | `--tt-chart-grid`, `--tt-chart-axis`, `--tt-chart-series`, `--tt-chart-positive`, `--tt-chart-negative`, tooltip vars |
| Categorical | `--tt-cat-long`, `--tt-cat-short`, `--tt-cat-session-*` (intentional fixed hues) |

**V2 typography utilities** (`app/web-v2-appearance.css`):

- `.tt-v2-display` → `--tt-text`
- `.tt-v2-title` → `--tt-text` (card / section title inside surfaces)
- `.tt-v2-section-label` → `--tt-text-tertiary` (uppercase meta section headers)
- `.tt-v2-body` → `--tt-text-secondary`
- Financial deltas → `--tt-positive` / `--tt-negative`

There is **no** separate `--tt-text-heading` token today; headings are split inconsistently between `--tt-text`, `--tt-text-tertiary`, `--tt-text-accent`, hardcoded blue, and Tailwind `text-white`.

---

## 2. Proposed canonical semantic color hierarchy

Use this as the **contract** for remediation (derived aliases acceptable; no new user-facing palette keys required).

| UI role | Canonical token / utility | Avoid |
|---------|---------------------------|--------|
| Global page background | `--tt-page` | Hex backgrounds, `bg-slate-*` |
| Primary cards / panels | `--tt-surface`, `--tt-border`, `--tt-shadow-card` | `bg-white/5`, `#0f172a` |
| Nested / inset surfaces | `--tt-surface-nested` | Ad hoc `opacity` on white |
| Raised / popover panels | `--tt-surface-raised` or `--tt-surface` + elevated shadow | |
| Nav / sidebar / top bar | `--tt-navbar`, `--tt-topbar-bg`, `--tt-chrome-border` | |
| **Page title** (route H1) | `--tt-text` + display size (`AUTH_UTILITY_TITLE_CLASS`, `.tt-v2-display`) | `text-blue-300`, accent |
| **Page section label** (uppercase “TRADING ANALYTICS”) | `--tt-text-tertiary` (`.tt-v2-section-label`) | Primary vs secondary alternation |
| **Card title** / in-card H2–H3 | `--tt-text` (`.tt-v2-title`) | `text-white`, accent |
| **Subsection heading** inside cards | `--tt-text-secondary` or `--tt-text` at smaller weight | Random `text-gray-*` |
| **Stats strip label** (e.g. “NET P&L”) | `--tt-text-muted` or `--tt-text-tertiary` | Legacy blue `#93c5fd` |
| Primary body / metric values | `--tt-text`, tabular nums | `text-white` |
| Secondary copy / meta | `--tt-text-secondary` | Inconsistent `/opacity` stacks |
| Field labels | `--tt-text-tertiary` / `--label` bridge | `text-gray-400` without remediation |
| Muted / descriptions | `--tt-text-muted` | `text-gray-500` on dark |
| Borders / dividers | `--tt-border`, `--tt-border-subtle` | `border-white/10` |
| Icons (default) | `--tt-text-secondary` or `--tt-text-muted` | Legacy colored Lucide classes |
| **Accent** | `--tt-accent` | **Static headings** |
| Links | `--tt-text-link` | `text-blue-400` |
| Primary button | `--tt-accent` fill, `--tt-on-accent` text | `bg-blue-500` |
| Secondary button | `--tt-surface-nested` + border | Glass white/10 |
| Selected / active nav | `--tt-selected` bg + `--tt-text-accent` or `--tt-text` | Mixed `bg-accent-soft` + hardcoded blue |
| Hover / focus | `--tt-surface-hover`, `--tt-ring` | One-off blues |
| Disabled | `--tt-text-disabled` + control opacity | Gray-500 only |
| Profit / loss | `--tt-positive` / `--tt-negative` only | `text-green-400`, `emerald-*`, `#4ade80` |
| Neutral / zero P&L | `--tt-neutral-financial` or `--tt-text-muted` | Green at zero |
| Chart axes / grid | `--tt-chart-grid`, `--tt-chart-axis`, `--tt-chart-tick` | `#334155` fallbacks when vars missing |
| Chart series P&L | `--tt-chart-positive` / `--tt-chart-negative` | Emerald stroke in TSX |
| Chart categories | `--tt-cat-*` | **Preserve** session/direction hues |
| Badges / pills (semantic) | soft variants `--tt-*-soft` | Raw emerald/red unless status-specific |
| Modals / overlays | `--tt-overlay`, panel `--tt-surface` | `#0f172a` panels |
| Skeletons | `--tt-surface-nested` + `--tt-border-subtle` | Marketing skeleton styles |
| Empty states | `--tt-text-muted` | `text-gray-400` fixed |

**Legitimate semantic exceptions (preserve):** story/reel full-bleed black viewer, achievement rarity colors, payout/approval status chips (amber/red/green **status**, not trade P&amp;L), marketing OG gradients, admin consoles, demo routes (appearance off), categorical session colors in analytics.

**Clarify `--tt-text-accent`:** Today equals user accent (`#000000` in diagnostic palette). Calendar stats subsection titles use it (`calendarV2Canvas.css`), which makes headings **black** under diagnostic custom — **correct propagation of accent token**, but **wrong semantic role** (should be section-label tier, not accent).

---

## 3. User-reported issues — traced root causes

| Observation | Expected (contract) | Actual [V/S] | Root cause (file:line) | Fix locus |
|-------------|---------------------|--------------|------------------------|-----------|
| Dashboard section headings alternate primary/secondary | Consistent section-label or card-title tier | Mosaic titles muted; other blocks sky-blue [S] | Base rules `#93c5fd`: `dashboardCanvas.css` 42–43, 91–96; mosaic overrides `--tt-text-tertiary`/`muted`: `dashboardV2Canvas.css` 174–189; dark/light remap to `--tt-accent`: `authenticatedAppearance.css` 894–897 (**not custom/og**) | **Central:** replace base hex with `var(--tt-text-tertiary)` / unify class; extend remaps to `custom`,`og` or delete duplicate layers |
| Calendar subsection headings “black” | Subsection = `--tt-text-tertiary` or `--tt-text` | Black uppercase titles [S] | `--tt-text-accent`: `calendarV2Canvas.css` 361–367; diagnostic accent `#000000` | **Central:** rename semantic to section-label token; stop using accent for headings |
| Positive financial values multiple greens | All `--tt-positive` / `#058f38` custom | `#4ade80`, `text-green-400` [V/S] | `dashboardCanvas.css` 57–58; dashboard widgets e.g. `DashboardDesktopLower.tsx`, `DashboardLongShort.tsx`, `DashboardEquityCurve.tsx`; `Calendar.tsx` 521, 610, 710 | **Mixed:** CSS base + widget TSX class sweep |
| Secondary labels inconsistent opacity | `--tt-text-muted` / tertiary | Mixed gray-400 + opacity [S] | `READABLE_*` + partial canvas patches | Central readable layer or CSS remap |
| Legacy icon colors | `--tt-text-muted` | Colored Lucide classes [S] | Per-component | Page/component |
| Charts ignore custom | `--tt-chart-*` | Navy fallbacks visible when vars empty [S/V] | `readableTextStyles.ts` 64–65 hardcoded tooltip border/bg; Recharts props still import `READABLE_*`; series colors in widget TSX | `chartTheme.ts` + dashboard chart components |
| Nested surfaces inconsistent | `--tt-surface-nested` derived | Some panels still glass [S] | `community/page.tsx`, messages glass theme | Route canvases |
| Nav selected states inconsistent | `--tt-selected` + accent | Mixed [S] | `NAV_ITEM_ACTIVE` uses `bg-accent-soft text-info` — OK if bridge works; legacy community nav not on tokens | Community + legacy nav |
| custom mode missing vars if derived cache stale | Full `--tt-*` on `html` | Empty `--tt-page` until derived written [V] | `applyCustomInlineTokens` only applies when `tt-web-appearance-custom-derived` populated (`lib/webAppearance.ts` 122–127); prefs-only localStorage insufficient | UX: ensure editor always writes derived; boot self-heal from prefs |

### Browser-verified measurements (dashboard, custom mode)

Session: `localhost:3000/dashboard`, `data-tt-appearance="custom"`, prefs set; **before** full derived cache → `--tt-page` empty, widgets used fallbacks.

| Selector | Computed color | Expected (diagnostic) |
|----------|----------------|-------------------------|
| `.tt-dash-label` | `rgb(147, 197, 253)` / `#93c5fd` | `--tt-text-muted` or tertiary blue `#006aff` secondary tier |
| `.tt-dash-value-pos` | `rgb(74, 222, 128)` / `#4ade80` | `#058f38` (`--tt-positive`) |
| `h2` (weekdays block) | `rgb(229, 231, 235)` | Contrast-adjusted `--tt-text` (`#bf0000` derived) |

After inline partial derived apply, page shell showed diagnostic page blue **[V]** (screenshot: [`screenshots/2026-12-18/dashboard-loading-custom-partial-derived.png`](./screenshots/2026-12-18/dashboard-loading-custom-partial-derived.png)).

---

## 4. Page-by-page findings (authenticated desktop)

**Maturity key:** **V2** = canvas + tokens; **Mixed** = canvas + legacy TSX; **Legacy** = predominantly hardcoded.

| Route | Maturity | Custom / OG risk | Severity | Notes |
|-------|----------|------------------|----------|-------|
| **Dashboard** `/dashboard` | Mixed | **High** | **High** | `dashboardCanvas.css` hardcoded KPI colors; lower widgets `text-green-400` [V/S] |
| **Trades** `/trades` | V2 | Medium | Moderate | `tradesV2Canvas.css`; filter dropdowns use `accountDropdownStyles` [S] |
| **Trade detail** `/trade/[id]` | V2 | Medium | Moderate | `tradeDetailV2Canvas.css`; some TSX white text in client [S] |
| **Calendar** `/calendar` | V2 shell | Medium | Moderate | Toolbar/panels tokenized; **legacy** `Calendar.tsx` P&amp;L greens [S]; stats titles use accent token [S] |
| **Scorecard** `/scorecard` | V2 | Low–Med | Minor | Canvas present [S] |
| **Psychology analytics** `/psychology/analytics` | Mixed | Medium | Moderate | Legacy panels in detail TSX [S] |
| **Reports** `/review` | Utility | Medium | Moderate | Utility shell; modal/report views mixed [S] |
| **Daily check-in** `/check-in-history` | Mixed | Medium | Moderate | Psychology components [S] |
| **Feed** `/feed` | V2 | Low | Minor | Story viewer intentionally dark [S] |
| **Profile** `/profile`, `/profile/[id]` | V2 | Medium | Moderate | Galleries tokenized; some card gradients [S] |
| **Messages** `/messages`, `/messages/[id]` | Mixed | High | High | `messagesGlassTheme.css` [S] |
| **Trade rooms** `/community`, `/room/[id]` | Legacy | **High** | **Critical** | `community/page.tsx` glass classes [S] |
| **Explore** `/explore` | V2 | Low | Minor | [S] |
| **Leaderboard** `/leaderboard` | V2 | Low | Minor | [S] |
| **Stories / clips** `/story/[id]`, `/reel/[id]`, create flows | Mixed | Medium | Moderate | Viewers/clippers intentional dark [S] |
| **Prop firm** `/analytics/propfirm` | Mixed | High | High | `PropFirmDesktopView` + readable styles [S] |
| **Payouts** `/payouts` | Utility | Medium | Moderate | Status hue chips (may be intentional) [S] |
| **Expense tracker** `/prop-firm-expenses` | Utility | Medium | Moderate | [S] |
| **AI Analyst** `/analyst` | V2 | Low | Minor | [S] |
| **Psychology coach** `/psychology/coach` | V2 | Low | Minor | [S] |
| **Backtesting** `/backtest` | Mixed | Medium | Moderate | Tables use legacy greens [S] |
| **Vault** `/vault` | V2 | Low | Minor | [S] |
| **Settings** `/settings` | V2 | Low | Minor | Appearance editor + `settingsV2Canvas.css` [S] |
| **Affiliate** `/affiliate/dashboard` | Utility | Medium | Moderate | Residual `text-gray-*` [S] |
| **Notifications** `/notifications` | Mixed | Medium | Minor | [S] |
| **Search** `/search` | Utility | Medium | Minor | [S] |
| **Import / input** `/import`, `/input` | Mixed | High | High | Trade forms + account dropdown [S] |
| **What's new** `/whats-new` | Utility | Low | Minor | [S] |
| **Admin** `/admin/*` | Legacy | N/A | Intentional | Out of user appearance scope |

### Additional authenticated routes (inventory)

`/achievements`, `/withdrawals`, `/create/*`, `/settings/integrations/tradovate`, `/profile/insights`, `/streaks`, `/suggestions`, `/csv-support`, `/referrals`, `/affiliate/payout-setup/*`, `/banned`, `/choose-plan`, `/finish-trial`, `/app` hub — each follows utility/shell or mixed patterns above [S].

---

## 5. Shared chrome & components

| Area | Status | Evidence |
|------|--------|----------|
| **Sidebar / app layout** | Mostly tokenized | `--tt-navbar`, `navChromeStyles.ts` |
| **Global header** | Tokenized | Top bar uses chrome vars [S] |
| **Profile dropdown / account menu** | Semantic portal panel | `NAV_ACCOUNT_DROPDOWN_PANEL_PORTAL` [S] |
| **Create menu** | Mixed | `ProfileCreateMenu.tsx` legacy colors [S] |
| **Account selectors / CustomSelect** | **Legacy** | `accountDropdownStyles.ts` 39–44 `bg-[#0f172a]` [S] |
| **Filter bars** | Mixed | Dashboard filters + dropdown styles [S] |
| **Search inputs** | V2 on tokenized routes | `tt-v2-input` vs legacy forms [S] |
| **Notifications** | Mixed | Toasts semantic; page prefs sidebar legacy borders [S] |
| **Getting started / walkthrough** | Mixed | `GettingStartedChecklist.tsx` greens [S] |
| **Forms / dialogs** | Mixed | Modal panels often tokenized; **interiors** legacy [S] |
| **Subscription / upgrade** | Mixed | `ProUpgradeModal`, plan pickers [S] |
| **Toasts** | Aligned | `UI_TOAST_*` [S] |
| **Loading** | Partial | Tokenized rows; some marketing skeletons [S] |

---

## 6. Custom token propagation audit

| Mechanism | Finding | Severity |
|-----------|---------|----------|
| Hardcoded hex in CSS | Dashboard KPI blues/greens `#93c5fd`, `#4ade80`, `#f87171` | **High** |
| `authenticatedAppearance.css` dark/light-only | **263** selector blocks; **0** for `custom`; sparse `og` (e.g. dashboard subtitle) | **High** |
| Tailwind color utilities in TSX | ~1,887 line matches repo-wide (many files) | **High** (volume) |
| `READABLE_*` constants | Fixed `text-white` / `text-blue-300` / chart tooltip `#0f172a` | **High** |
| Inline styles / SVG | Per-component; not exhaustively enumerated | Medium |
| Portal inheritance | Works **when** panels use semantic classes; fails for hardcoded menus | High for dropdowns |
| Opacity modifiers | `text-white/40` vs `--tt-text-muted` → uneven readability [S] | Medium |
| Derived surfaces | `deriveTokens.ts` mixes nested from page/surface — generally consistent when vars applied | Low |
| Theme hydration | Boot script + derived cache; stale cache → unstyled custom [V] | Medium |
| OG mode | Treated like dark for many widgets but **misses** dark/light remediation patches | Medium |

**Additional derived tokens (recommended, not user-facing):**

- `--tt-section-label` → alias `--tt-text-tertiary` (document as canonical for uppercase labels).
- `--tt-card-title` → alias `--tt-text` (optional; reduces misuse of accent).
- `--tt-kpi-label` → alias `--tt-text-muted` (replace dashboard blue labels).

---

## 7. Severity & estimated effort

| ID | Issue | Severity | Effort | Central vs scattered |
|----|-------|----------|--------|----------------------|
| C1 | `accountDropdownStyles.ts` hex/glass | Critical | **M** (1 file, wide blast) | **Central** |
| C2 | `community/page.tsx` legacy glass | Critical | **L** (incremental) | Page + canvas |
| C3 | `dashboardCanvas.css` hardcoded KPI/section colors | High | **S** | **Central** |
| C4 | `authenticatedAppearance` dark/light-only patches | High | **M** | **Central** (collapse to `html[data-tt-appearance]` or use vars in source CSS) |
| H1 | Dashboard widgets `text-green-400` | High | **M** | Shared components |
| H2 | `readableTextStyles` / `pageHeadingStyles` | High | **M** | **Central** |
| H3 | `Calendar.tsx` P&amp;L classes | Medium | **S** | Component |
| H4 | Calendar stats `--tt-text-accent` for headings | Medium | **S** | Canvas CSS |
| H5 | Messages glass theme | Medium | **M** | CSS file |
| H6 | Chart READABLE fallbacks | Medium | **S** | `readableTextStyles` + chart consumers |
| M1 | Modal interiors / forms | Medium | **L** | Many modals |
| M2 | Prop firm desktop view | Medium | **M** | Component |
| L1 | Utility status chips | Low | **S** | Verify intentional |

---

## 8. Intentional exceptions (do not “fix” toward tokens)

- Public marketing / legal OG gradients and light pages.
- Story/reel immersive black stage (`authenticatedAppearance.css` story rules).
- Achievement rarity / medal colors.
- Non–P&amp;L status semantics (payout pending, warnings).
- Categorical analytics (`--tt-cat-session-*`, long/short) — distinct from profit green.
- Admin surfaces.
- Demo routes (`shouldApplyWebAppearance` false).

---

## 9. Prioritized remediation plan (phased, reversible)

### Phase 0 — Instrumentation (no visual change)

- Add `npm run audit:appearance-legacy` grep gate (optional) for new `text-green-400` / `#0f172a` in `app/(app)`.
- Document canonical hierarchy in `web-v2-appearance.css` header comment.

### Phase 1 — Central CSS contract (highest ROI)

1. Rewrite `dashboardCanvas.css` base `.tt-dash-label`, `.tt-dash-section-title`, `.tt-dash-value*`, `.tt-dash-value-pos/neg` to use `var(--tt-*)` **without** appearance-mode branches.
2. Collapse duplicate dark/light dashboard rules in `authenticatedAppearance.css` 894–920 after (1).
3. Extend or remove `html[data-tt-appearance="dark|light"]` guard pattern — prefer single rules under `html[data-tt-appearance]`.
4. Replace `accountDropdownStyles` panels/triggers with `var(--tt-surface)`, `var(--tt-border)`, `var(--tt-text)` literals.

### Phase 2 — Readable layer migration

- Add token-backed `READABLE_*_V2` exports **or** CSS remap block for `html[data-tt-appearance]` covering `text-white`, `text-blue-300`, `text-gray-400`.
- Fix `READABLE_CHART_TOOLTIP_BORDER` to use `var(--tt-chart-tooltip-border)`.

### Phase 3 — Dashboard & calendar financial semantics

- Replace `text-green-400` / `text-red-400` in dashboard directory with `text-[color:var(--tt-positive)]` / negative (or shared `tt-v2-metric-delta--pos` classes).
- Migrate `Calendar.tsx` P&amp;L to same utilities.
- Change `tt-calendar-v2-stats-section-title` to `--tt-text-tertiary`.

### Phase 4 — Social / messages

- Incremental `community/page.tsx` extraction to `tradeRoomsV2Canvas.css` patterns.
- Align `messagesGlassTheme.css` with `messagesV2Canvas.css`.

### Phase 5 — Long tail

- Modal interior sweep, prop firm, backtest tables, affiliate residuals.
- Manual QA matrix: **4 modes × 2 custom palettes ×** {dashboard, trades filter, calendar, feed, community, settings, account dropdown}.

---

## 10. Browser verification coverage

| Surface | Viewport | Modes | Result |
|---------|----------|-------|--------|
| `/dev/web-v2-design-system` | IDE (narrow; desktop metrics attempted) | Custom diagnostic | **[V]** All 8 hex fields match palette; typography/surfaces preview loads |
| `/dashboard` | 390–1440px | Custom | **[V]** Computed legacy KPI colors; loading shell page `#b6cce2` when derived applied; screenshot archived |
| `/calendar` | IDE | Custom | **[V]** Route hit; **unauthenticated/minimal chrome** (title only) — full calendar grid not verified |
| Authenticated sidebar + feed + settings + community + etc. | 1280 / 1440 / 1920 | All four modes | **Not verified** — requires stable signed-in session in audit browser; use manual pass with fixture JSON |

**How to reproduce local browser audit (no DB writes):**

```js
// In devtools on any appearance-enabled route, after loading fixtures/diagnostic-custom-palette.json:
const { prefs, derived } = /* paste fixture */;
localStorage.setItem("tt-web-appearance-prefs", JSON.stringify(prefs));
localStorage.setItem("tt-web-appearance-custom-derived", JSON.stringify(derived));
localStorage.setItem("tt-web-appearance", "custom");
location.reload();
```

---

## 11. Central vs page-level fix matrix

| Fix type | Examples |
|----------|----------|
| **Central (prefer)** | `dashboardCanvas.css`, `authenticatedAppearance.css` guards, `accountDropdownStyles.ts`, `readableTextStyles.ts`, `chartTheme.ts`, `web-v2-appearance.css` typography utilities, `deriveTokens` aliases |
| **Shared components** | Dashboard widget family, `Calendar.tsx`, `CustomSelect` consumers, chart components |
| **Page-specific** | `community/page.tsx`, prop firm desktop, large modals, admin (optional) |

---

## 12. Summary

The appearance **pipeline** (boot → derived custom vars → `--tt-*` bridge → V2 canvases) is sound and well-tested in unit tests, but **consistency breaks** where legacy **navy hex**, **Tailwind spectral colors**, and **dark/light-only CSS patches** remain. The diagnostic palette makes this obvious: dashboard labels stay **sky blue** and positive KPIs stay **Tailwind green `#4ade80`**, while mosaic section titles correctly use **muted tertiary** — proving **conflicting sources**, not user misconfiguration.

**Custom and OG modes** are second-class citizens relative to **dark/light** in `authenticatedAppearance.css`; hardcoded rules in `dashboardCanvas.css` bypass custom derived tokens entirely.

**Next step (post-approval):** Execute **Phase 1** (dashboard base CSS + account dropdown tokens) for maximum signal per diff; re-run diagnostic + contrasting palette manual matrix.

---

## Related files

- Previous audit: [`WEB_APPEARANCE_CONSISTENCY_AUDIT_20261217.md`](./WEB_APPEARANCE_CONSISTENCY_AUDIT_20261217.md)
- Implementation notes: `docs/finalization/CUSTOM_WEB_APPEARANCE_REPORT.md`
- Regression tests: `npm run test:web-appearance`