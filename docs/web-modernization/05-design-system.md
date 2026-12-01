# Audit 05 — Web Design System & Token Audit

**Date:** 2025-11-30  
**Status:** Source-verified; **no screenshots** (Audit 04 browser blockers carry forward).

> **Web V2 implementation (authoritative for new work):** [11-web-v2-design-system.md](./11-web-v2-design-system.md) — IMP-01.1. This audit describes **historical Web V1** token debt; do not treat it as the target end state.

---

## 1. Native iOS reference (read-only)

**Location:** `native-ios/TradeTraxs/TradeTraxs/DesignSystem/`

| Area | iOS artifact | Notes |
|------|--------------|-------|
| Semantic colors | `Colors/SemanticColors.swift` | profit/loss, accent `#4EC4E0` (dark), surfaces layered |
| Themes | `ThemeEngine/Themes/BuiltInThemes.swift`, `TradeTraxsThemeTokens.swift` | System / Light / Dark + TradeTraxs OG |
| Typography | `Tokens/TypographyTokens.swift` | SF Pro hierarchy |
| Spacing | `Tokens/SpacingTokens.swift` | 4pt grid |
| Radius / elevation | `MaterialTokens`, `ElevationTokens` | Cards, sheets |
| Buttons | `Components/Buttons/ExperienceButton.swift` | Primary / secondary / destructive |
| Inputs | `Components/Inputs/*` | Keyboard accessories native-only |
| Sheets | `Surfaces/ExperienceSheetChrome.swift` | Native sheet chrome |
| Dashboard | `Surfaces/ExperienceDashboardSurface.swift` | Grouped rows, metric strips |
| Loading | `Loading/ExperienceActivityIndicator.swift`, skeleton patterns | Inline spinners |
| Feedback | `Feedback/ExperienceFeedbackViews.swift`, toasts | |
| Trading values | Semantic `profit` / `loss` | Never raw green/red in features |

### Carry to web

- Semantic **accent** (~cyan `#4EC4E0`), **profit/loss** pairing, surface layering, grouped settings rows, experience button hierarchy, metric strips on dashboard.

### Keep platform-specific

- SF Symbols sizing, haptics, sheet detents, tab bar blur, Live Activity chrome, swipe-back (web uses browser history).

---

## 2. Web styling infrastructure (verified)

| Layer | File | Role |
|-------|------|------|
| Tailwind v4 | `app/globals.css` `@theme inline` | Utility engine |
| Marketing / default dark gradient | `app/web-theme-tokens.css` `data-theme="tradetraxs"` | Legacy shell; `--background` gradient |
| Authenticated appearance | `app/authenticatedAppearance.css` + `data-tt-appearance` | **light / dark / og** semantic `--tt-*` |
| Appearance boot | `lib/webAppearance.ts` | localStorage; skips marketing/native |
| UI primitives | `lib/uiPrimitiveStyles.ts` | Buttons, cards, modals, dropdowns |
| Primitive components | `app/components/ui/*` | Consume theme tokens where migrated |
| Per-page legacy CSS | `dashboardCanvas.css`, `tradesNativeTheme.css`, `socialDesktopTheme.css`, `utilityDesktopTheme.css`, `propFirmDesktop.css`, `achievementsDesktopDensity.css` | **Hardcoded** rgba/hex at 1200px+ |
| Mobile touch | `app/components/mobile/mobileWebTouch.css` | Safe targets |

**Verified issue:** Three parallel color systems can apply simultaneously:

1. `html[data-theme="tradetraxs"]` on root (`app/layout.tsx`).
2. `html[data-tt-appearance]` for authenticated pages.
3. Page-level `border-white/10 bg-white/5` (dashboard) bypassing `--tt-*`.

---

## 3. Token alignment (iOS vs web dark appearance)

| Semantic | iOS dark (`SemanticColors.standard`) | Web `data-tt-appearance="dark"` |
|----------|--------------------------------------|--------------------------------|
| Accent | `#4EC4E0` | `--tt-accent: #4ec4e0` ✅ |
| Profit | `#34D399` | `--tt-positive: #3ddc97` ≈ |
| Loss | `#F87171` | `--tt-negative: #ff7b72` ≈ |
| Page bg | `#0B1218` | `--tt-page: #0d1117` ≈ |
| Surface | `#151E28` | `--tt-surface: #222a34` (lighter) |

**Light mode:** Web has full token set (`authenticatedAppearance.css`); iOS Experience Light palette — **aligned intent**, not pixel-matched.

**OG mode:** Web `og` appearance exists; iOS has TradeTraxs theme variant — **RTV** visual match.

---

## 4. Typography (source-verified)

| Use | Web pattern | Inconsistency |
|-----|-------------|---------------|
| Page titles | `text-2xl font-semibold text-blue-200` on some psychology pages | Hardcoded blue vs `--tt-text` |
| Dashboard labels | `.tt-dash-label` `#93c5fd` in CSS | Not using `--tt-text-label` |
| Section headers | Mix of `text-lg font-semibold`, `UI_MODAL_TITLE` | Partial |
| Body | Tailwind `text-sm` / `text-gray-*` in legacy pages | Gray scale vs semantic muted |
| Fonts | `rootDocument.ts` body class (Geist / system) | iOS SF Pro — expected platform diff |

**Recommendation:** Map dashboard CSS labels to `--tt-text-label` / `--tt-accent` when refactoring (implementation phase).

---

## 5. Spacing & layout tokens

| Token | Value | Usage |
|-------|-------|-------|
| Content max width | `1600px` | `AUTH_PAGE_CONTAINER_CLASS` |
| Feed column | `720px` at `xl` | Feed center column |
| Navbar height | `4rem` | `--navbar-height` |
| Mobile tab bar | `49px` + safe area | `MobileWebTabBar` |
| Breakpoint **md** | 768px | Mobile vs desktop shell |
| Breakpoint **1200px** | Desktop density | Dashboard canvas, trades theme, social — **second breakpoint not documented in Audit 01** |
| Breakpoint **xl/2xl** | 1280 / 1536 | Horizontal padding `xl:px-8 2xl:px-12` |

### Viewport implications (source + manual RTV)

| Viewport | Expected behavior | Risk |
|----------|-------------------|------|
| 2560×1440 | Content centered 1600px; large side gutters | Under-used space — desktop-first opportunity |
| 1920×1080 | Same | |
| 1440×900 | Primary reference; dashboard 1200px rules active | |
| 1366×768 | 1200px dashboard layout may feel tight | Horizontal strip scroll on metrics |
| 1024×768 | Below xl padding; may hit `md` mobile **or** cramped desktop | **Breakpoint cliff at 768** |
| 768×1024 | Mobile tab bar + hidden desktop nav sections | |
| 390×844 | Tab bar, `MobileWeb*` surfaces | Keyboard: `MobileWebTouchRoot`, DM composers — RTV |
| 360×800 | Same, smaller | Touch targets — RTV |

**Additional breakpoint need?** Only if product wants **tablet landscape** (1024–1279) as distinct journal layout — currently jumps from phone shell to full desktop canvas at 1200px CSS **and** `md` at 768 for chrome. Document **dual breakpoint system** (768 chrome, 1200 dashboard density) as verified finding **UX-020**.

---

## 6. Components — primitive consistency

| Primitive | Token usage | Legacy bypass |
|-----------|-------------|---------------|
| `Button.tsx` | Maps to `UI_BUTTON_*` | Some pages use raw `bg-blue-500` |
| `Card.tsx` | `UI_CARD_*` | Dashboard `.tt-dash-strip` custom CSS |
| `Modal.tsx` | `modalLayout.ts` z-index stack documented | Older modals inline classes |
| `EmptyState.tsx` | Shared | Some inline empty copy |
| `skeletons.tsx` | Aligns with dashboard structure | |
| `ActionButton.tsx` | Parallel to Button | Two button APIs |

### Inconsistency summary

| Category | Finding ID |
|----------|------------|
| Hardcoded glass cards (`bg-white/5 border-white/10`) | UX-011 |
| Per-page desktop CSS files | UX-012 |
| Dual button components | UX-013 |
| Chart colors not using `--tt-chart-*` everywhere | UX-014 |
| Positive/negative text using Tailwind `text-green-400` vs `--tt-positive` | UX-015 |

---

## 7. Light / dark / OG audit (source)

**Mechanism:** `data-tt-appearance` + `WebAppearanceController`; settings **Appearance** panel.

| Check | Status |
|-------|--------|
| Semantic tokens for dark/light | ✅ in `authenticatedAppearance.css` |
| `data-theme` gradient still on `html` | ⚠ may bleed on opt-out routes |
| Dashboard canvas CSS hardcoded for dark glass | ⚠ **does not switch** with light appearance — **UX-016** high priority RTV |
| Stories/reels black canvas | ✅ exception documented in CSS |
| Native iOS shell `tt-native-ios` | Separate `--tt-surface` tokens in `globals.css` |

**Recommendation:** Gate `dashboardCanvas.css` colors on `html[data-tt-appearance]` or migrate to semantic tokens (implementation).

---

## 8. Recommended token unification (no new framework)

1. **Single source of truth** for authenticated app: extend `--tt-*` to cover all `web-theme-tokens` aliases used by Tailwind `@theme`.
2. **Deprecate** page-level `border-white/10` pattern in favor of `UI_CARD_GLASS` / `--tt-surface-elevated`.
3. **Document** 1200px as `--tt-layout-desktop-min` custom media in one CSS file.
4. **Chart token** mandatory import for Recharts/chart wrappers.
5. **Do not** adopt Material UI / shadcn wholesale — existing `app/components/ui` is sufficient with consolidation.

---

## 9. Product approval needed

- Whether **OG appearance** gets same desktop polish as dark/light.
- Whether **marketing gradient** (`data-theme`) should be removed from authenticated subtree entirely (already partially isolated).
- Standard **content max width** on ultrawide: stay 1600px vs optional side rails (feed already uses center column).