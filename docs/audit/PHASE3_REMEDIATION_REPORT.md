# Web appearance consistency — Phase 3 remediation report

**Date:** 2026-12-18  
**Branch:** `work/web-onboarding-ios-parity-20261217`  
**Scope:** Dashboard/journal, community/social, analytics/tools, shared `authenticatedAppearance.css` cleanup. No layout redesign, no derivation changes, no iOS/DB/production writes.

## Commits (local, reversible)

| # | Area | Intent |
|---|------|--------|
| 1 | Dashboard & journal | Lower-dashboard legacy class remaps; neutral P/L uses `--tt-text` |
| 2 | Community & social | Feed legacy CSS module; trade rooms, messages, explore token bridges |
| 3 | Analytics & tools | Expense tracker modals; withdrawals/analyst OG selector fix (`og` not `tradetraxs-og`) |
| 4 | Shared legacy overrides | Collapse identical dark/light pairs → `html[data-tt-appearance]` |

## Files changed (Phase 3 appearance only)

### Dashboard & journal
- `app/(app)/dashboard/dashboardV2Canvas.css` — insight / lower-widget legacy stacks (`text-white`, glass borders, `text-blue-300` headings → semantic tokens under `[data-tt-dashboard-v2]` / `[data-tt-dashboard-canvas]`).
- `app/components/dashboard/DashboardDesktopLower.tsx` — neutral P/L class → `var(--tt-text)`.

### Community & social
- `app/components/feed/feedV2AppearanceLegacy.css` (new) — post card glass/text remaps; imported from feed page/loading only (avoids mixing with in-flight copy-trade canvas edits).
- `app/(app)/feed/page.tsx`, `app/(app)/feed/loading.tsx` — import legacy feed stylesheet.
- `app/community/tradeRoomsV2Canvas.css` — `.tt-community` glass/text; trade-room `text-white` → `--tt-text`; OG bubble selector fix.
- `app/(app)/messages/messagesV2Canvas.css` — outgoing bubble background for all non-light appearances (includes custom + OG).
- `app/explore/exploreV2Canvas.css` — search result rows; P/L metric → `--tt-positive`.

### Analytics & trading tools
- `app/components/propFirmExpenses/expenseTrackerV2Canvas.css` — portaled modal legacy inputs; emerald → `--tt-positive`; OG attribute fix.
- `app/components/analyst/analystV2Canvas.css` — `data-tt-appearance="og"` (was dead `tradetraxs-og` selector).
- `app/components/withdrawals/withdrawalsV2Canvas.css` — same OG selector fix.

Prop Firm, Psychology, Backtesting, Vault, Scorecard: existing V2 canvas remaps retained (`propfirmV2Canvas`, `psychologyV2Canvas`, `backtestV2Canvas`, `vaultV2Canvas`, `scorecardV2Canvas`). No calculation or filter logic touched.

### Shared legacy (`authenticatedAppearance.css`)
- **36** duplicate `dark` + `light` selector blocks collapsed to `html[data-tt-appearance]` where rules were identical.
- **~31** `html[data-tt-appearance="dark"]` blocks remain — mostly chart/dialog shells, light-specific surface tweaks, or story-viewer exclusions. Classified as **legitimate theme-specific** or **page-specific** (further migration deferred to canvas-scoped CSS).

## Custom appearance preview fidelity

**Behavior unchanged:** `ensureReadableText()` in `deriveTokens.ts` still adjusts low-contrast user picks (see `docs/audit/PHASE2_CUSTOM_COLOR_FIDELITY.md`).

**Editor UX gap:** In `AppearanceSettingsSection.tsx`, hex fields in `CustomAppearanceEditor` show **raw** user tokens while `AppearanceLivePreview` receives `deriveCustomAppearanceCssVars(...)` via `draftPreviewVars` — the preview shows **effective** derived colors.

**Proposed small improvement (copy only, not implemented in code this phase):** Under the custom color grid, add one line: *“Preview shows readable text colors; values below 4.5:1 contrast on your page/surface may be adjusted automatically.”* Optionally show derived hex read-only beside primary/secondary text inputs when they differ from the pick.

## Intentional color exceptions (preserved)

- Story / clip fullscreen viewers (`aria-label="Stories"`, clip viewer) — forced dark chrome.
- Achievement rarity gradients, prop eval “met” amber/emerald status dots, copy-trade badge purple, live badge red-on-white, destructive buttons, like/active reds.
- OG dashboard quick-action positive/info soft fills in `dashboardV2Canvas.css`.
- Categorical chart series hues (long/short, etc.) where not financial P/L.

## Browser verification

| Check | Dark | Light | OG | Custom (diagnostic) |
|-------|------|-------|-----|---------------------|
| Dashboard `.tt-dash-value-pos` / positive token | Confirmed post–Phase 2 (`rgb(5, 143, 56)`) | Spot-check recommended | Spot-check recommended | Derivation tests pass |
| Lower-dashboard headings vs labels | Canvas remaps | Canvas remaps | OG quick-action exceptions | Token propagation via existing bridge |
| Feed post cards (non-story) | `feedV2AppearanceLegacy` | Same | Same | Same |
| DM bubbles sent vs received | Accent mix vs nested surface | Light incoming mix | OG outgoing mix | Custom uses accent tokens |

**Limitations:** Full 4×2 matrix not automated in CI; portaled modals (expense editor) verified by static CSS scope only. Community/profile TSX with parallel copy-trade/mobile work was **not** staged in these commits.

## Tests

- `npm run test:web-appearance` — **30/30** pass (after Phase 3 edits).
- `npx tsc --noEmit` — run locally after commits.

## Unresolved / follow-up

- Residual `text-white` / glass utilities in dashboard terminal TSX — covered by dashboard canvas CSS where `[data-tt-dashboard-v2]` wraps content; TSX sweep optional Phase 4.
- ~31 dark-only blocks in `authenticatedAppearance.css` — review light deltas before further collapse.
- Dead `tradetraxs-og` selectors elsewhere (profile, import, streaks, achievements canvases) — same one-line fix as analyst/expense when those pages are touched.
- `feedV2Canvas.css` / `tradesV2Canvas.css` unstaged copy-trade metadata imports — separate workstream.