# TradeTraxs Web Appearance System — Comprehensive Audit

**Date:** 2026-12-23  
**Scope:** Authenticated web (Light, Dark, Trax OG, Custom). Excludes iOS native, production DB writes, and any code/CSS changes in this pass.  
**Method:** Source-code trace, CSS cascade simulation, grep inventories, cross-review of prior audits (`docs/audit/WEB_APPEARANCE_CONSISTENCY_AUDIT_20261217.md`, `20261218.md`, `FINAL_APPEARANCE_VERIFICATION_REPORT.md`, `docs/finalization/CUSTOM_WEB_APPEARANCE_REPORT.md`, IMP retrospectives).  
**Live computed styles:** **Not obtained in this session** — Playwright navigation to `http://localhost:3000/dev/web-v2-design-system` returned `net::ERR_CONNECTION_REFUSED` from the agent runtime (user terminal showed `npm run dev` previously; connectivity was not available at audit time). **Cascade simulation** (see §3) is **confirmed**; DevTools / `npm run test:presentation:e2e` recommended for pixel-level evidence.

---

## 1. Executive summary

### Confirmed systemic issue (Light)

Equivalent **primary actions** on the same screen (Profile in Light mode) use **two different accent semantics**:

| Control | Mechanism | Background token | Light effective hex (cascade) |
|---------|-----------|------------------|-------------------------------|
| Sidebar **Create** | `.tt-desktop-sidebar__create-accent` | `var(--tt-accent)` | `#0891b2` |
| **Create Trade Room**, primary **Follow** | `.tt-profile-v2-trade-room-btn` | `var(--tt-accent)` | `#0891b2` |
| Header **+ Create**, **Add Trade**, tab empty-state CTAs | `.tt-v2-btn-primary` / `SOCIAL_EMPTY_STATE_CTA_CLASS` | `var(--tt-accent-fill, var(--tt-accent))` | `#4ec4e0` |

**Dark** and **OG** look consistent because `--tt-accent-fill` is either **equal** to `--tt-accent` (Dark) or **unset**, so `.tt-v2-btn-primary` **falls back** to `--tt-accent` (OG). **Light** alone defines a **lighter** `--tt-accent-fill` that survives after `web-v2-appearance.css` overrides `--tt-accent`.

**Severity:** **S0 — systemic token contract defect** (not a one-off Profile bug).

### Other headline findings

| ID | Severity | Systemic? | Summary |
|----|----------|-----------|---------|
| F-01 | S0 | Yes | Dual preset palettes (`authenticatedAppearance.css` + `web-v2-appearance.css`) with import-order winners; Light accent split. |
| F-02 | S0 | Yes | Competing semantics: `--tt-accent` (chrome / explicit CSS) vs `--tt-accent-fill` (primary buttons + scoped Tailwind `--accent`). |
| F-03 | S1 | Yes | `authenticatedAppearance.css` remaps `--accent` → `--tt-accent-fill` inside app/dialog/menu scopes; `web-v2-appearance.css` maps `--accent` → `--tt-accent` on `html` — subtree overrides disagree. |
| F-04 | S1 | Yes | ~**1,850** lines in `app/**/*.tsx` still matching legacy Tailwind color patterns (`text-white`, `bg-blue-*`, etc.); remediation blocks are **`dark` / `light`-only** (~97 light rules in `authenticatedAppearance.css`, **1** `og`, **0** `custom`). |
| F-05 | S1 | Partial | **Custom** runtime sets `--tt-accent` and `--tt-accent-fill` to the **same** user color, but legacy/hardcoded UI and light-only patch sheets still leak preset hues. |
| F-06 | S2 | Yes | **Duplicate `--tt-*` values** for Dark/Light on `html` (two files) → slow drift (page/surface hex already differ between files). |
| F-07 | S2 | Partial | Light `--tt-on-accent`: `authenticatedAppearance.css` `#041018` vs `web-v2-appearance.css` `#ffffff` — **v2 wins** on `html`; mixed consumption (`filter: brightness` hovers vs token hover). |
| F-08 | S2 | Isolated | Misleading comment in `lib/socialEmptyStateCta.ts` claims parity with Create Trade Room, but Trade Room uses `--tt-accent`, not fill. |

### What to preserve

- `lib/webAppearance/*` boot, persistence, cloud merge, and **`deriveCustomAppearanceCssVars`** contrast logic (`pickOnColor`, `ensureReadableText`).
- `app/web-v2-appearance.css` as the **intended** authoritative preset contract (header documents semantic roles).
- `data-tt-presentation-migrated` + `presentation-layer.css` role attributes.
- Per-route `*V2Canvas.css` **scoped** ownership under `data-tt-*-v2` roots.
- Showcase E2E (`e2e/presentation/showcase-computed-styles.spec.ts`) and `npm run test:web-appearance`.

---

## 2. Current appearance architecture and token hierarchy

### 2.1 Runtime flow

```
lib/webAppearance.ts (boot script in AppRootLayout <head>)
  → html[data-tt-appearance] + optional inline custom vars
WebAppearanceController.tsx
  → applyWebAppearanceForPath
WebAppearancePreferencesSync.tsx
  → profiles.web_appearance_preferences (read path only in audit)
```

| Layer | Files | Role |
|-------|-------|------|
| Global CSS import order | `app/AppRootLayout.tsx` L7–10 | `authenticatedAppearance.css` → `web-v2-appearance.css` → `v2LegacyGlassSurfaceHierarchy.css` → `presentation-layer.css` → `overlayPresentationCanvas.css` |
| Preset tokens | `app/web-v2-appearance.css` | Declared “authoritative” `--tt-*` for `dark` / `light` / `og`; shared `.tt-v2-*` primitives |
| Legacy patch | `app/authenticatedAppearance.css` | Extra `--tt-*` on `html` for dark/light, portaled bridges, utility remaps |
| Custom tokens | `lib/webAppearance/deriveTokens.ts` | Full `--tt-*` + Tailwind bridge applied inline on `documentElement` |
| UI primitives | `lib/uiPrimitiveStyles.ts`, `app/components/ui/*` | `UI_BUTTON_PRIMARY` = `tt-v2-btn-primary` |
| Semantic contract (TS) | `lib/webAppearance/semanticColorContract.ts` | Text / P/L class fragments |
| Presentation | `presentation-layer.css`, `data-tt-pres-role` | Typography/color roles on migrated pages |
| Route canvases | 29× `*V2Canvas.css` | Scoped fixes under `data-tt-*-v2` |

### 2.2 Token hierarchy (intended vs actual)

**Intended** (from `web-v2-appearance.css` header + semantic contract):

- Surfaces: `--tt-page` → `--tt-surface` → nested/raised/hover  
- Text: `--tt-text` / secondary / muted  
- Interactive primary: **`--tt-accent`** + **`--tt-on-accent`** (+ hover/pressed)  
- Financial: `--tt-positive` / `--tt-negative`  
- Charts: `--tt-chart-*`

**Actual primary-action fork:**

```
--tt-accent          → sidebar Create, profile Trade Room, many canvas rules (82 CSS files reference bg + --tt-accent)
--tt-accent-fill     → .tt-v2-btn-primary, scoped --accent / bg-accent, many remediation !important blocks
```

**Tailwind bridge (two writers):**

| Scope | `--accent` maps to | Source |
|-------|------------------|--------|
| `html[data-tt-appearance=…]` preset blocks | `var(--tt-accent)` | `web-v2-appearance.css` (~L177, L353, L523) |
| `[data-tt-app]`, dialogs, menus, `.z-[10070]`, overlay panels | `var(--tt-accent-fill)` | `authenticatedAppearance.css` L148–149 |

Custom inline bridge (`deriveTokens.ts` `bridgeTailwindSemantics`) sets `--accent` → **`--tt-accent`** (same as user accent), **not** fill — but descendants under `[data-tt-app]` still get the **authenticatedAppearance** override to `--tt-accent-fill` when that stylesheet applies.

### 2.3 Custom appearance

| Topic | Behavior |
|-------|----------|
| User keys (8) | `page`, `surface`, `accent`, `text`, `textSecondary`, `border`, `positive`, `negative` (`customPalette.ts`) |
| Accent | `--tt-accent` and `--tt-accent-fill` both set to `palette.accent` (`deriveTokens.ts` L105–106) |
| On-accent | `pickOnColor(accentRgb)` |
| Base preset extensions | `inheritedTokensForPreset(basePreset)` for categorical/chart extras |
| CSS placeholder | `html[data-tt-appearance="custom"]` in `web-v2-appearance.css` adds categorical/chart **derivations** only (L561+) |
| Local diagnostic | `lib/webAppearance/diagnosticPalettes.ts`, fixture `docs/audit/fixtures/diagnostic-custom-palette.json`; E2E injects derived vars without DB |

**Custom risk:** Any component using hardcoded navy/light patches or `html[data-tt-appearance="light"]`-only rules **ignores** user colors even in Custom mode (attribute is `custom`, but descendant selectors may still target legacy classes).

### 2.4 Portals and overlays

`authenticatedAppearance.css` L105–115 redefines semantic Tailwind vars on:

- `[data-tt-app]`, `.tt-app-navbar`  
- `[role="dialog"]` (excluding Stories/Clip viewers)  
- `[role="menu"]`, `[role="listbox"]`, `.z-[10070]`  
- `.tt-pres-overlay-panel`, sheet, popover  

So portaled menus/dialogs **inherit the accent-fill bridge**, not necessarily the same `--accent` as on `html` from v2.

### 2.5 Legacy vs presentation migration

- `data-tt-presentation-migrated` present on major V2 routes (dashboard, trades, profile layout, settings sections, etc.) — **~30** TSX call sites (grep count).  
- `authenticatedAppearance.css` still applies broad `html[data-tt-appearance="light"]` / `dark` utility remaps **without** requiring `data-tt-presentation-migrated` (97 light-specific selectors in `app/**/*.css`).  
- `presentation-layer.css` explicitly plans to narrow legacy remaps once migration completes.

---

## 3. Root cause — Profile button inconsistency (Light)

### 3.1 Component trace (confirmed)

**Darker teal (`--tt-accent`):**

```203:212:app/components/desktop/desktopShell.css
.tt-desktop-sidebar .tt-desktop-sidebar__create-accent {
  ...
  background: var(--tt-accent);
  color: var(--tt-on-accent);
```

```227:235:app/components/profile/profileV2Canvas.css
[data-tt-profile-v2] .tt-profile-v2-trade-room-btn {
  ...
  background-color: var(--tt-accent);
  color: var(--tt-on-accent, #ffffff);
```

**Lighter cyan (`--tt-accent-fill` with fallback):**

```674:685:app/web-v2-appearance.css
.tt-v2-btn-primary {
  ...
  background: var(--tt-accent-fill, var(--tt-accent));
  color: var(--tt-on-accent);
```

```1:3:lib/socialEmptyStateCta.ts
export const SOCIAL_EMPTY_STATE_CTA_CLASS =
  "tt-v2-btn-primary inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold no-underline"
```

Profile header **+ Create** and tab **Add Trade** / empty states consume `tt-v2-btn-primary` or `SOCIAL_EMPTY_STATE_CTA_CLASS`; sidebar and Trade Room use **explicit `--tt-accent`**.

### 3.2 Cascade trace (confirmed via simulation)

Import order (`AppRootLayout.tsx`): **`authenticatedAppearance.css` first**, then **`web-v2-appearance.css`**.

For each property, the **last rule on `html` wins**.

**Light (`html[data-tt-appearance="light"]`):**

| Token | `authenticatedAppearance.css` | `web-v2-appearance.css` | **Effective** |
|-------|------------------------------|-------------------------|---------------|
| `--tt-accent` | `#0e7490` (L70) | `#0891b2` (L237) | **`#0891b2`** |
| `--tt-accent-fill` | `#4ec4e0` (L71) | *(not set)* | **`#4ec4e0`** |
| `--tt-on-accent` | `#041018` (L72) | `#ffffff` (L240) | **`#ffffff`** |

**Dark:**

| Token | Auth | V2 | **Effective** |
|-------|------|-----|---------------|
| `--tt-accent` | `#4ec4e0` | `#4ec4e0` | `#4ec4e0` |
| `--tt-accent-fill` | `#4ec4e0` | *(not set)* | `#4ec4e0` |

**OG:**

- `authenticatedAppearance.css` OG block (L49–53) sets **only** `color-scheme` and page background — **no** `--tt-accent-fill`.  
- `web-v2-appearance.css` sets `--tt-accent: #3b82f6` (L413).  
- `.tt-v2-btn-primary` → `var(--tt-accent-fill, var(--tt-accent))` → **fallback to `#3b82f6`**, matching direct `--tt-accent` usage.

### 3.3 Why Dark / OG look “correct”

| Mode | `--tt-accent-fill` | `.tt-v2-btn-primary` background | Direct `var(--tt-accent)` |
|------|--------------------|-----------------------------------|---------------------------|
| Dark | Same as accent | Same | Same |
| OG | Unset | Falls back to accent | Accent |
| Light | **Different** lighter swatch | Lighter | Darker |

### 3.4 Historical / process note

Earlier IMP work (e.g. `docs/web-modernization/25-imp-03b1-trades-appearance-correction.md`) fixed **per-route** legacy Tailwind on Trades but explicitly noted **authenticated browser matrix not run**. Sidebar Create was later aligned to **`--tt-accent`** (`desktopShell.css` comment L202) while shared primary primitive remained on **`--tt-accent-fill`**. Prior audits (`20261217`) documented dual token layers but did **not** collapse the Light fill split.

### 3.5 Computed-style evidence status

| Evidence | Status |
|----------|--------|
| Source + cascade simulation | **Confirmed** |
| Browser DevTools on `/profile/[id]` Light | **Not verified** (session) |
| Showcase E2E pattern | **Available** — probes `--tt-accent-fill` on `showcase.button-primary` (`e2e/presentation/showcase-computed-styles.spec.ts` L112–126) |

**Expected computed `background-color` (if browser resolves tokens):**  
`rgb(8, 145, 178)` vs `rgb(78, 196, 224)` for accent vs fill on Light.

---

## 4. Complete inventory of competing semantic tokens

### 4.1 Accent family

| Token | Typical use | Light effective | Notes |
|-------|-------------|-----------------|-------|
| `--tt-accent` | Links text accent, selected chrome, explicit CSS primarys | `#0891b2` | Overridden by v2 |
| `--tt-accent-fill` | `.tt-v2-btn-primary`, `bg-accent` in app subtree, remediation | `#4ec4e0` | **Only set in auth CSS for light/dark**; not in v2 light block |
| `--tt-accent-hover` | `.tt-v2-btn-primary:hover` | `#0e7490` | Uses hover token, not fill — **another hue shift** on primary buttons |
| `--tt-accent-pressed` | Pressed states (sparse) | `#155e75` | |
| `--tt-on-accent` | Text on filled buttons | `#ffffff` (v2) | Auth had dark text for light fill |
| `--tt-text-accent` | Accent-colored text | `#0e7490` | |
| `--tt-text-link` | Links | `#0e7490` | |
| `--tt-selected` | Selected nav/tabs soft bg | `rgb(8 145 178 / 0.1)` | |
| `--tt-ring` | Focus rings | `rgb(8 145 178 / 0.32)` | |

### 4.2 Tailwind bridge aliases (subset)

| Bridge var | V2 on `html` | Auth scoped subtree |
|------------|--------------|---------------------|
| `--accent` | `--tt-accent` | `--tt-accent-fill` |
| `--accent-hover` | `--tt-accent-hover` | `--tt-accent-hover` |
| `--accent-foreground` | `--tt-on-accent` | `--tt-on-accent` |
| `--accent-soft` | `--tt-selected` | `--tt-selected` |
| `--color-accent` | *(v2)* | `--tt-accent-fill` |

### 4.3 Deprecated / conflicting patterns

| Pattern | Where | Issue |
|---------|-------|-------|
| `var(--tt-accent-foreground)` | e.g. settings canvas | Non-standard; falls back `#fff` in places |
| `filter: brightness(1.05)` hovers | sidebar, profile trade room | Bypasses `--tt-accent-hover` |
| `!important` accent-fill | `authenticatedAppearance.css` e.g. L1225–1226 profile stats | Forces fill path |
| Legacy `bg-blue-500` remediation | `authenticatedAppearance.css` L731+ | Rewrites to `accent-fill` |

---

## 5. Inventory of conflicting shared component implementations

| Category | Canonical path | Also used | Light inconsistency risk |
|----------|----------------|-----------|-------------------------|
| **Primary button** | `.tt-v2-btn-primary` / `UI_BUTTON_PRIMARY` | `var(--tt-accent)` CSS classes, `bg-accent` Tailwind | **High** |
| **Secondary button** | `.tt-v2-btn-secondary` | Legacy bordered white/10 | Medium |
| **Ghost / text action** | `.tt-v2-btn-ghost`, `data-tt-pres-role="text-action"` | `text-blue-300`, link utils | Medium |
| **Icon buttons** | Mixed in canvases | Hardcoded rings | Low–Med |
| **Nav active** | `--tt-selected`, sidebar tokens | `NAV_*` + `bg-accent` | Med (fill vs accent) |
| **Tabs / filters** | Canvas-specific | appearance-only overrides | Med |
| **Checkbox / toggle** | `ui/*` + settings canvas | Light-only contrast CSS | Med |
| **Inputs** | `.tt-v2-input` | `addTradeContrast.css`, broker light sheets | High on light |
| **Dropdowns** | `UI_DROPDOWN_*` | `accountDropdownStyles.ts` hardcoded `#0f172a` | **Custom broken** |
| **Cards** | `tt-v2-card`, `UI_CARD_*` | Glass legacy | OG/custom |
| **Modals** | `UI_MODAL_*`, overlay canvas | Dialog bridge vars | Low if portaled |
| **Badges / P/L** | `tt-v2-fin-pill`, semantic contract | Arbitrary greens/reds in TSX | Low |
| **Charts** | `--tt-chart-*`, `chartTheme.ts` | Hardcoded series in places | Med |
| **Empty states** | `SOCIAL_EMPTY_STATE_CTA_CLASS` | Inline `Button variant="primary"` | Align if Button uses fill |

**Counts (grep, Dec 23 2026):**

- `tt-v2-btn-primary` references: **~45** across `app` + `lib`  
- CSS rules using `background` + `var(--tt-accent)`: **~82** file-matches  
- Legacy Tailwind color-like patterns in `app/**/*.tsx`: **~1,850** line-matches (same order of magnitude as Dec 17 audit)

---

## 6. Appearance-specific CSS overrides (representative inventory)

### 6.1 Global dual palette (systemic)

| File | Lines | Notes |
|------|-------|-------|
| `app/authenticatedAppearance.css` | L11–47 dark, L55–91 light | Duplicate `--tt-*`; introduces `--tt-accent-fill` |
| `app/web-v2-appearance.css` | L44–212 dark, L215–388 light, L391–558 og | Overrides many tokens; **no** `--tt-accent-fill` for presets |
| `app/AppRootLayout.tsx` | L7–8 | Order causes v2 to win for `--tt-accent` but not fill |

### 6.2 Scoped subtree bridge

| File | Lines | Notes |
|------|-------|-------|
| `app/authenticatedAppearance.css` | L105–171 | `--accent` → `--tt-accent-fill` |
| `app/authenticatedAppearance.css` | L233–234 | `.tt-app-navbar .bg-accent` → fill |

### 6.3 Light-only patch sheets (accidental Custom/OG leakage risk)

| File | ~Rules `html[data-tt-appearance="light"]` |
|------|------------------------------------------|
| `app/authenticatedAppearance.css` | 97 |
| `app/components/trade/tradeEntryV2Canvas.css` | 15 |
| `app/(app)/dashboard/dashboardCanvas.css` | 20 |
| `app/components/create/createV2Canvas.css` | 14 |
| `app/components/brokerIntegrationsLight.css` | 28 |
| `app/analyst/analystTheme.css` | 14 |
| `app/addTradeContrast.css` | 12 |

### 6.4 OG-specific overrides (examples)

| File | Lines | Purpose |
|------|-------|---------|
| `app/(app)/dashboard/dashboardV2Canvas.css` | ~427–470 | OG widget/copy badges |
| `app/components/feed/feedV2Canvas.css` | ~727 | OG copy badge |
| `app/community/tradeRoomsV2Canvas.css` | ~355 | OG message bubble |

### 6.5 Profile / sidebar (reporter issue)

| File | Lines | Selector |
|------|-------|----------|
| `app/components/desktop/desktopShell.css` | 202–227 | `.tt-desktop-sidebar__create-accent` → `--tt-accent` |
| `app/components/profile/profileV2Canvas.css` | 227–254 | `.tt-profile-v2-trade-room-btn` → `--tt-accent` |
| `app/web-v2-appearance.css` | 674–690 | `.tt-v2-btn-primary` → `--tt-accent-fill` |

---

## 7. Hardcoded colors and incorrect fallback behavior

| Pattern | Examples | Severity |
|---------|----------|----------|
| Navy dropdown panels | `lib/accountDropdownStyles.ts` `bg-[#0f172a]` | S1 Custom |
| Readable text helpers | `lib/readableTextStyles.ts` `text-white`, gray scales | S1 |
| Page headings | `lib/pageHeadingStyles.ts` `text-blue-300` | S2 |
| `color: #ffffff` fallbacks in CSS | `.tt-profile-v2-trade-room-btn` `var(--tt-on-accent, #ffffff)` | S3 (usually masked) |
| Light remediation `!important` | Profile stats mode button L1225–1226 `authenticatedAppearance.css` | S2 |
| Theme CSS only `min-width: 1200px` + `dark` | `tradesNativeTheme.css` (per IMP-03B.1) | S2 OG/Light desktop |
| Marketing / demo | Out of `data-tt-appearance` scope | N/A |

---

## 8. Custom appearance compatibility findings

| Check | Result |
|-------|--------|
| All 8 palette keys drive derived surfaces/text | **Yes** in `deriveTokens.ts` |
| `--tt-accent` vs `--tt-accent-fill` | **Aligned** at runtime |
| `pickOnColor` for button text | **Yes** for derived primaries |
| Components using only `tt-v2-btn-primary` | **Respect** user accent |
| Components using `var(--tt-accent)` directly | **Respect** user accent |
| Components using `bg-accent` under `[data-tt-app]` | Use **fill** (= accent in custom) → **OK** |
| Hardcoded Tailwind / light-only CSS | **Ignore** custom — **S1 systemic** |
| `html[data-tt-appearance="light"]` selectors while in custom mode | **Do not match** — OK unless class-based legacy colors remain |
| Nested surfaces | Derived `surfaceNested`, `surfaceRaised` — **OK** unless canvas overrides |
| Portals | Inherit `html` custom props; bridge still maps `--accent` to fill (= accent) |
| Diagnostic verification | `diagnostic-v1` / `diagnostic-v2` in showcase E2E; fixture JSON for manual DevTools |

**Suspected (not exhaustively verified):** Some charts or marketing-style gradients inside authenticated pages may still use preset OG blues when custom accent is warm/hue-shifted.

---

## 9. Page-by-page findings (authenticated)

Legend: **M** = `data-tt-presentation-migrated` on route root (grep); **C** = dedicated `*V2Canvas.css`; **R** = known legacy/risk from audits or light-only CSS.

| Area | Route(s) | M | C | Appearance notes |
|------|----------|---|---|------------------|
| Dashboard | `/dashboard` | Yes | Yes | `dashboardCanvas.css` + `dashboardV2Canvas.css`; light/dark split; OG badges |
| Trades | `/trades` | Yes | Yes | IMP-03B.1 remediated; native theme desktop dark bias |
| Trade detail | `/trade/[id]` | Yes | Yes | `tradeDetailV2Canvas.css` |
| Calendar | `/calendar` | Partial | Yes | Calendar day trades light CSS |
| Scorecard & rules | `/scorecard` | Yes | Yes | Premium locked sections mix Button + canvas |
| Psychology analytics | `/psychology/analytics` | Yes | Yes | Light/OG canvas overrides |
| Psychology coach | `/psychology/coach` | Yes | Yes | Chat bubbles / coach chrome |
| Feed | `/feed` | Yes | Yes | `feedV2AppearanceLegacy.css` |
| Profile (self/other) | `/profile`, `/profile/[id]` | Yes | Yes | **Light primary split confirmed**; tab empty states use fill |
| Messages | `/messages`, `/messages/[id]` | Yes | Yes | `messagesGlassTheme.css` + v2 canvas |
| Trade rooms | `/community`, `/room/[id]` | Partial | Yes | Workspace vs join; OG bubble override |
| Explore | `/explore` | Yes | Yes | Discovery sections mix accent paths |
| Leaderboard | `/leaderboard` | Yes | Yes | Accent-fill in copy badges |
| Prop firm | `/analytics/propfirm` | Yes | Yes | |
| Withdrawals | `/withdrawals`, detail | Yes | Yes | |
| Expense tracker | `/prop-firm-expenses` | Yes | Yes | Charts section accent mix |
| AI analyst | `/analyst` | Yes | Yes | `analystTheme.css` legacy |
| Backtesting | `/backtest` | Yes | Yes | `backtestLabTheme.css` |
| Vault | `/vault` | Yes | Yes | |
| Achievements | `/achievements` | Yes | Yes | |
| Streaks | `/streaks` | Yes | Yes | OG progress track |
| Affiliate dashboard | `/affiliate/dashboard` | Partial | Yes | |
| Activity / notifications | `/notifications` | Yes | Yes | Activity chips accent-fill |
| Onboarding / walkthrough | `/onboarding`, contextual tour | Partial | tour CSS | Onboarding allowlist appearance |
| Settings (all) | `/settings` | Partial | Yes | Heavy `settingsV2Canvas.css` accent-fill usage |
| Help / support / feedback | `/help`, `/support`, `/feedback`, `/report-bug`, `/leave-review` | Utility | Partial | `utilityDesktopTheme.css` |
| What's new | `/whats-new` | — | — | Uses accent tokens in page |
| Import / create flows | `/import`, `/create/*` | Partial | Yes | `createV2Canvas.css` light rules |
| Check-in history | `/check-in-history` | Yes | — | Presentation migrated |
| Billing / checkout | `/choose-plan`, checkout | Flow allowlist | — | Appearance boot allowlist |

**Unverified in browser:** Per-page pixel parity across four modes; table reflects **static** ownership and known patch files.

---

## 10. Desktop and mobile web differences

| Topic | Finding |
|-------|---------|
| Desktop sidebar Create | Uses `--tt-accent` (darker on Light) |
| Mobile web shell | `mobileWebDesignStandards.css`, touch roots — largely token-agnostic |
| Trades desktop vs mobile | Separate toolbars; both should use v2 canvas tokens when on V2 page |
| `min-width: 1200px` theme files | `tradesNativeTheme.css`, dashboard canvas — **desktop-biased** dark remediation |
| Filters / sheets | Native iOS sheets **out of scope**; mobile web uses same CSS vars from `html` |
| `:hover` vs touch | Brightness-filter hovers on primarys — desktop-only visual |

---

## 11. Architecture to preserve

1. **Single boot attribute** `html[data-tt-appearance]` and custom inline vars.  
2. **`deriveCustomAppearanceCssVars`** with contrast-aware text and `pickOnColor`.  
3. **Scoped V2 canvases** (`[data-tt-profile-v2]`, etc.) instead of global resets.  
4. **`presentation-layer.css`** role-based text/financial colors on migrated trees.  
5. **Showcase + unit tests** as regression harness.  
6. **Portaled overlay variable bridge** (conceptually correct; needs **one** accent mapping).

---

## 12. Redundant architecture candidates for consolidation

| Redundant layer | Proposal direction |
|-----------------|-------------------|
| Duplicate preset blocks in `authenticatedAppearance.css` | Retain **color-only patches** only until migration complete; stop redefining full `--tt-page` / `--tt-accent` on `html` |
| `--tt-accent-fill` as second primary | Deprecate or set `= var(--tt-accent)` in all presets |
| Dual `--accent` bridge | Single mapping: `--accent` → `--tt-accent` everywhere |
| Per-route light utility neutralization | Replace with semantic classes + presentation roles |
| `filter: brightness` hovers | Use `--tt-accent-hover` / pressed consistently |

---

## 13. Recommended target architecture

### 13.1 Semantic contract (normative)

1. **One primary filled interactive color:** `--tt-accent` (+ `--tt-on-accent`, `--tt-accent-hover`, `--tt-accent-pressed`).  
2. **No separate fill token** except optional **deprecated alias** `--tt-accent-fill: var(--tt-accent)` for backward compatibility during migration.  
3. **Tailwind `--accent`** always mirrors `--tt-accent` in **all** scopes (html, dialog, menu).  
4. **`.tt-v2-btn-primary`** uses `background: var(--tt-accent)`; hover uses `--tt-accent-hover`.  
5. **Contrast:** `pickOnColor` / shared algorithm for Custom; presets document fixed pairs.  
6. **Legitimate exceptions** (documented): achievement rarity, marketing gradients, story viewers, categorical analytics swatches.

### 13.2 Single source of truth

- **Preset palettes:** only `web-v2-appearance.css` on `html`.  
- **`authenticatedAppearance.css`:** shrink to portaled **non-color** fixes + narrowly-scoped legacy remaps tagged for deletion.  
- **Custom:** continue inline derived vars; ensure scoped bridge does not remap to a different semantic.

---

## 14. Proposed phased implementation plan

| Phase | Goal | Key actions | Risk |
|-------|------|-------------|------|
| **0 — Decision** | Approve single primary token | Product sign-off on Light primary shifting to darker `#0891b2` vs lightening chrome to `#4ec4e0` | Visual brand change on Light |
| **1 — Token unify** | Fix Light split without refactors | Set `--tt-accent-fill: var(--tt-accent)` on light **or** remove fill from auth CSS; align `--tt-on-accent` | Global primary button hue change |
| **2 — Bridge** | One `--accent` | Change `authenticatedAppearance.css` L148–149 to `--tt-accent` | `bg-accent` components shift hue |
| **3 — Component pass** | Primary CSS uses accent | Sidebar/profile **optional** — already on accent; audit `brightness` hovers | Low |
| **4 — Palette dedup** | Remove duplicate `html` tokens from auth CSS | Delete overlapping dark/light blocks | Subtle page background shifts if values differed |
| **5 — Legacy burn-down** | Tailwind color grep → semantic | Prioritize account dropdown, headings, trades/dashboard canvases | Large diff |
| **6 — OG/Custom remediation** | Extend neutralization | Replace `light`-only selectors with `[data-tt-appearance]` or role-based rules | QA surface area |
| **7 — Guardrails** | E2E asserts accent === primary button | Extend showcase spec: sidebar fixture + profile CTAs; assert **equality** of computed backgrounds in Light | CI time |

---

## 15. Regression risks and validation strategy

### Risks

- **Light mode primary buttons** become darker (if aligning to `--tt-accent`) — affects **every** `.tt-v2-btn-primary`.  
- **Navbar `bg-accent` chips** may shift when bridge unified.  
- **Contrast** on OG blue (`#3b82f6`) with white text — already v2 contract.  
- **Settings / profile stats** rules using `!important` on fill may fight new tokens.  
- **Removing auth palette** may expose undiscovered dependence on auth-only hex values.

### Validation (recommended)

| Layer | Command / action |
|-------|------------------|
| Unit | `npm run test:web-appearance` |
| E2E computed | `npm run test:presentation:e2e` (extend with Light accent==fill assertion) |
| Manual matrix | Light / Dark / OG / Custom (diagnostic palette) on: Profile, Dashboard, Trades, Settings appearance panel, one dialog + menu |
| DevTools | On Profile Light: compare computed `background-color` on `.tt-desktop-sidebar__create-accent` vs `.tt-v2-btn-primary` |
| Custom | Apply `diagnostic-v2` via showcase or localStorage derived blob — **no production profile writes** |
| Visual | Screenshot Phone not required for web; desktop + narrow viewport |

---

## Appendix A — Why earlier corrections did not stick

1. **Two preset authors** — fixes in `web-v2-appearance.css` did not remove `--tt-accent-fill` from `authenticatedAppearance.css` (Light).  
2. **Import order** — v2 overrides accent but not fill, **encoding** the split.  
3. **Semantic confusion** — fill introduced for “brighter primary on light” while chrome moved to darker brand teal.  
4. **Route-level IMP** — Trades/Dashboard canvases fixed local legacy classes without global primary contract.  
5. **Verification gap** — IMP reports marked browser matrix **not run**; no CI assert that `accent === accent-fill` on Light.  
6. **Incremental sidebar/profile changes** — recent unification explicitly chose `--tt-accent` for sidebar while empty states use `tt-v2-btn-primary`.

---

## Appendix B — Severity rubric

| Level | Meaning |
|-------|---------|
| **S0** | Breaks cross-component consistency or Custom contract in normal flows |
| **S1** | Noticeable mode-specific or route-specific wrong colors |
| **S2** | Secondary chrome, hover/focus quirks, documentation drift |
| **S3** | Edge fallbacks, rare breakpoints |

---

## Appendix C — Files central to remediation (read-only reference)

- `app/AppRootLayout.tsx` — CSS import order  
- `app/web-v2-appearance.css` — presets + `.tt-v2-btn-*`  
- `app/authenticatedAppearance.css` — legacy palette + bridge + remediation  
- `lib/webAppearance/deriveTokens.ts` — custom derivation  
- `lib/uiPrimitiveStyles.ts`, `app/components/ui/Button.tsx` — primitive entry points  
- `lib/socialEmptyStateCta.ts` — empty state primary class  
- `app/components/desktop/desktopShell.css`, `app/components/profile/profileV2Canvas.css` — reporter controls  
- `e2e/presentation/showcase-computed-styles.spec.ts` — automation template  
- `docs/audit/fixtures/diagnostic-custom-palette.json` — local custom inspection  

---

*End of audit. No application code, CSS, tokens, or user preferences were modified except creation of this document.*