# Phase 2 — Web appearance remediation report

**Date:** 2026-12-18  
**Builds on:** Phase 1 commits `f7a21e73`, `ba3f7a36`, `331a1b7b`

## 1. Custom color fidelity (see `PHASE2_CUSTOM_COLOR_FIDELITY.md`)

**Finding:** `#FF0000` → `#BF0000` and `#006AFF` → `#0050BF` are produced by **`ensureReadableText`** in `deriveTokens.ts` when contrast vs page/surface is below **4.5:1**. Profit `#058F38` is assigned directly to `--tt-positive`.

**Action taken:** Documented only — **behavior unchanged** (accessibility safeguard preserved).

## 2. Shared components corrected

| Area | Change |
|------|--------|
| **Financial helpers** | `lib/financialPresentation.ts` + tests; pill classes on `web-v2-appearance.css` |
| **Semantic contract** | `TT_FINANCIAL_*_PILL_CLASS` for soft bordered chips |
| **HelpHint** | Tooltip + trigger use `--tt-surface-raised`, `--tt-border`, text ladder |
| **Token bridge** | `authenticatedAppearance.css`: Tailwind bridge + legacy surface remaps apply to **`html[data-tt-appearance]`** (incl. custom/og); navbar chrome generalized to all modes |
| **Nested legacy fills** | `html[data-tt-appearance]:not([data-tt-appearance="light"])` for dark/og/custom nested glass → `--tt-surface-nested` |
| **UI primitives** | `uiPrimitiveStyles` / `Button` / `Toast` / `Modal` already semantic — inherit expanded bridge |

**Pages benefiting:** Any route using portaled menus (`z-[10070]`), dialogs, account dropdowns (Phase 1 tokens), dashboard, calendar, trade detail, profile trade cards.

## 3. Financial colors standardized (initial slice)

| Surface | Files |
|---------|--------|
| Dashboard widgets | All `app/components/dashboard/*.tsx` with `text-green-400` / `text-red-400` → `var(--tt-positive/negative)`; equity badges → `tt-v2-fin-pill--*` |
| Calendar | `Calendar.tsx`, `CalendarMonthlyStats.tsx` day/week P/L |
| Trade detail | `TradeDetailPageClient.tsx` (+ existing `tradeDetailV2Canvas.css` remaps) |
| Profile | `ProfileTradeCard.tsx`, `ProfileCalendarDayTrades.tsx` |
| Public trade stats | `PublicSocialTradeStatsPanel.tsx` |

**Not changed (intentional):** Consistency % warning band (yellow), social like/delete reds on `ProfilePostCard`, prop/status banners, categorical **Long** column styling where not raw P/L, `PopularTradeRoomsPanel` marketing CTAs.

## 4. Legacy overrides reviewed

- Collapsed **identical** dark/light selector pairs for app shell bridge, page bg, navbar, primary legacy card backgrounds.
- Retained **light-specific** nested/raised/input rules where values differ (`--tt-surface` vs `--tt-surface-nested`).
- **~200+** dark/light paired blocks remain (text-white remaps, light-only utility patches) — Phase 3.

## 5. Verification

| Check | Result |
|-------|--------|
| `npm run test:web-appearance` | **30/30** pass (incl. `financialPresentation.test.ts`) |
| `tsc --noEmit` | Clean |
| Browser `/dashboard` custom diagnostic | Section titles + values align on derived primary; labels on secondary; `--tt-positive` = `#058f38` |

**Limitations:** Full authenticated route matrix not re-walked; mobile audit parallel work not regression-tested in CI;community/messages unchanged.

## 6. Recommended Phase 3

1. Collapse or extend remaining `authenticatedAppearance.css` text-white / border-white remaps to `html[data-tt-appearance]` (incremental groups).
2. `community/page.tsx` + `messagesGlassTheme.css` legacy glass.
3. Product decision on **literal custom text** vs `ensureReadableText` (toggle or copy in Appearance UI).
4. Analytics/psychology/prop firm TSX financial greens.
5. `PopularTradeRoomsPanel` + filter bars still on hardcoded blue/white.