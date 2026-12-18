# Final appearance verification report

**Date:** 2026-12-18  
**Branch:** `work/web-onboarding-ios-parity-20261217`  
**Scope:** Rendered verification + confirmed defect fixes. Phases 1–4 complete; no new architectural audit.

## 1. Workspace readiness

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | **Pass** (0 errors) |
| `npm run test:web-appearance` | **30/30** pass |
| Mobile TS items (prior) | `MobileWebHamburgerMenu` / `MobileWebShellNavActions` — **clear in current tree** (no `unreadCount` prop mismatch; no `hapticBell` usage) |

**Runtime blocker found during verification (fixed):** `MobileWebOpenAppBanner` rendered **outside** `UserProfileProvider` but called `useUserProfile()`, causing **500 / client crash** on all authenticated shells. Moved banner inside the provider.

**Transition hardening (fixed):** `WebAppearanceController` now re-runs `applyWebAppearanceForPath` on `tt-appearance-change` so inline custom tokens clear when switching presets without a full reload.

## 2. Browser access model

Automated browser session was **guest / logged-out** (Login control visible). **No signed-in session** was available in the agent browser — therefore **Settings (all sections), Feed, Messages, Profile tabs, Trades with data, Vault, Prop Firm, etc. are not claimed as verified** here.

Guest-empty dashboard still exercises **full dashboard V2 canvas**, lower widgets, insights shells, and chart empty states.

Screenshots: `docs/audit/screenshots/2026-12-18-verification/`

## 3. Appearance modes exercised (computed styles)

### Preset modes (via `/dev/web-v2-design-system` + navigation)

| Mode | `data-tt-appearance` | Sample `--tt-text` | Sample `--tt-page` | `--tt-positive` (light) |
|------|----------------------|--------------------|--------------------|-------------------------|
| Dark | `dark` | `#eef1f4` | `#0a0e13` | `#058f38` |
| Light | `light` | `#0f172a` | `#f4f6f8` | `#15803d` |
| OG | `og` | `#edf2f7` | `#0b1628` | `#058f38` |

**Transition without reload:** Selected **Light** on design-system page → navigated to `/dashboard` → `appearance: light`, section title `rgb(15, 23, 42)` matches `--tt-text`. **Pass.**

### Custom diagnostic palette 1 (localStorage; guest dashboard)

| Token | Input | Computed / derived |
|-------|-------|-------------------|
| Page | `#b6cce2` | Applied (periwinkle shell) |
| Primary text | `#ff0000` | **`#bf0000`** / `rgb(191, 0, 0)` on headings (contrast adjustment) |
| Positive | `#058f38` | **`rgb(5, 143, 56)`** on `.tt-dash-value-pos` |
| Section title | — | Matches derived primary text |

Screenshot: `dashboard-custom-diagnostic1.png`

### Custom diagnostic palette 2

**Not applied in browser this session.** Use contrasting palette from audit doc (page `#0d0d0d`, surface `#1f1f1f`, accent `#ff00ff`, text `#f5f5f5`, textSecondary `#aaaaaa`, positive `#00ff88`, negative `#ff44aa`) via Settings → Custom or `writeWebAppearancePreferencesLocal` in devtools.

## 4. Pages verified (guest)

| Page | Modes observed | Notes |
|------|----------------|-------|
| `/dashboard` | Custom diag. 1, OG, Light | Section titles use `--tt-text`; labels use `--tt-text-secondary` on OG (`rgb(188, 205, 224)`). Empty states readable. |
| `/calendar` | OG | Month summary labels muted; primary values white; accent on “Today” / selected day. |
| `/help` | OG (inherits shell) | Utility cards; headings visible. |
| `/dev/web-v2-design-system` | Dark, Light (+ toggle) | Financial sample `+$842` green, `−$128` red; P/L semantics panel present. |

## 5. Pages **not** verified (require login or data)

Use the manual checklist below when signed in locally.

- Settings (all nav sections + Custom editor preview vs hex fields)
- Feed, Messages, Trade Rooms, Explore, Leaderboard (with chart data)
- Profile + tabs (posts, trades gallery, achievements, clips)
- Trades list/detail, Scorecard, Psychology, Prop Firm, Backtest, Vault, Reports
- Affiliate dashboard, Import CSV flow, Notifications
- Portaled dialogs (account dropdown, appearance picker, trade pickers) across appearances
- Story / clip viewers (intentional dark — spot-check only)

## 6. Confirmed defects fixed (this phase)

| Issue | Fix |
|-------|-----|
| App shell crash (`useUserProfile` in open-app banner) | `MobileWebOpenAppBanner` moved under `UserProfileProvider` |
| Appearance event without re-apply on same route | `WebAppearanceController` listens to `tt-appearance-change` |

**Not fixed (documented, non-blocking):** Dev-only hydration warning on `AppearanceThemeOptionPreview` (design-system page). Marketing routes excluded.

## 7. Intentional exceptions (unchanged)

Story/clip fullscreen chrome, achievement rarity gradients, copy-trade purple badge, live/destructive/like reds, OG gradient on utility OG mode, session pie categorical fills, leaderboard multi-series hues, Google brand icon, admin/marketing pages.

## 8. Manual verification checklist (signed-in)

For each appearance (**Dark, Light, OG, Custom diag 1, Custom diag 2**):

1. **Settings → Appearance** — toggle without refresh; confirm preview matches effective text colors; read custom readability note.
2. **Account menu appearance** — switch preset; confirm no leftover custom inline vars on `<html>` (devtools: `--tt-page` matches preset).
3. **Dashboard** — hero P/L, terminal section titles, chart axes/tooltips (add or use demo data).
4. **Calendar** — subsection headings (not accent black on custom); day P/L chips.
5. **Feed post card** — nested surfaces; comments; not story viewer.
6. **Messages** — sent vs received bubbles; custom + OG outgoing fill.
7. **Profile tab strip** — each tab surface/text.
8. **Trades + trade detail** — P/L pills, metadata stack.
9. **Charts** — prop firm equity, leaderboard legend, backtest bars (signed P/L colors).
10. **Utility** — Help, Notifications, Import, Affiliate (phase-4 typography bridges).
11. **Phone width (~390px)** — document **layout** issues separately from color issues.

**DevTools snippet (diag palette 1 local only):**

```js
// Paste in console on any authenticated route — does not touch Supabase
const diagnostic = {
  version: 1,
  mode: "custom",
  custom: {
    basePreset: "dark",
    tokens: {
      page: "#b6cce2",
      surface: "#e5d1d1",
      accent: "#000000",
      text: "#ff0000",
      textSecondary: "#006aff",
      border: "#006eff",
      positive: "#058f38",
      negative: "#ff0000",
    },
  },
  activeSavedPresetId: null,
  savedCustomPresets: [],
};
localStorage.setItem("tt-web-appearance-prefs", JSON.stringify(diagnostic));
localStorage.setItem("tt-web-appearance", "custom");
location.reload();
```

## 9. Release blockers

| Severity | Item |
|----------|------|
| **High (for QA sign-off)** | Full authenticated matrix not run in CI/agent browser — **manual sign-in pass required** |
| **Low** | `AppearanceThemeOptionPreview` hydration warning on dev design-system page |
| **None observed** | Preset appearance pipeline, guest dashboard/calendar/help readability, TS/tests |

## 10. Local commits (verification fixes)

See git log after this report for:

- `fix(web): restore app shell for appearance verification` (banner provider + appearance controller)
- `docs(audit): final appearance verification report and screenshots`