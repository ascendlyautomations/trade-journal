# Web appearance consistency audit — TradeTraxs

**Date:** 2026-12-17  
**Scope:** Authenticated web app (excludes iOS native shell, production DB apply/deploy)  
**Method:** Source-code inspection, existing unit tests, TypeScript check. **No visual browser audit** (local session was not authenticated; IDE browser did not reach app routes).  
**Policy:** Audit-only — no fixes applied in this pass.

## Validation run (automated)

| Check | Result |
|-------|--------|
| `npm run test:web-appearance` | **22/22 pass** (`lib/webAppearance.test.ts`, `validate.test.ts`, `savedCustomPresets.test.ts`) |
| `tsc --noEmit` | **Clean** |

---

## 1. Appearance architecture

### 1.1 Runtime flow

| Layer | Location | Role |
|-------|----------|------|
| Pre-hydration boot | `lib/webAppearance.ts` → `webAppearanceBootScript()` inlined in `app/AppRootLayout.tsx` `<head>` | Sets `html[data-tt-appearance]`, theme-color meta, custom derived vars from `localStorage` |
| Client navigation | `app/components/WebAppearanceController.tsx` | `useLayoutEffect` → `applyWebAppearanceForPath(pathname)` |
| Cloud sync | `app/components/WebAppearancePreferencesSync.tsx` + `lib/webAppearance/supabaseSync.ts` | After auth, merge `profiles.web_appearance_preferences` into local prefs (no production writes in this audit) |
| Persistence local | `lib/webAppearance/preferences.ts` | `tt-web-appearance-prefs`, legacy `tt-web-appearance` mode key, `tt-web-appearance-custom-derived` |
| Settings UI | `AppearanceSettingsSection`, `CustomAppearanceEditor`, `CustomAppearanceSavedPresets`, `SettingsAppearancePanel` | Mode switch, palette edit, saved presets (max 3) |
| Dev preview | `WebV2AppearancePreview`, `WebV2DesignPreview` | Representative surfaces |

**Opt-out paths (no `data-tt-appearance`):** marketing, legal, login/auth, onboarding (except allowlisted flows), demo, native. **Allowlisted flows with appearance:** `/banned`, `/choose-plan`, `/finish-trial` (`AUTHENTICATED_APPEARANCE_FLOW_EXACT` in `shouldApplyWebAppearance` + boot `flowExact`).

### 1.2 Token layers (three parallel systems)

1. **Authoritative `--tt-*`** — `app/web-v2-appearance.css` per `html[data-tt-appearance="dark|light|og"]`; **custom** applies full derived set inline on `documentElement` via `deriveCustomAppearanceCssVars` (`lib/webAppearance/deriveTokens.ts`).
2. **Tailwind semantic bridge** — Same file maps `--tt-*` → `--foreground`, `--card`, `--accent`, `--positive`, etc. Consumed by `lib/uiPrimitiveStyles.ts` and `app/components/ui/*`.
3. **Legacy navy helpers** — `lib/readableTextStyles.ts` (`text-white`, `text-gray-300/400`), `lib/pageHeadingStyles.ts` (`text-blue-300`), `lib/accountDropdownStyles.ts` (`bg-[#0f172a]`, `border-white/10`). Still widely imported outside V2 canvases.

**Patch layer:** `app/authenticatedAppearance.css` + per-route `*V2Canvas.css` + `utilityDesktopTheme.css` remap legacy class names under `html[data-tt-appearance]` (often scoped with `body:has([data-tt-*-v2])` or `.tt-phase4-dark`).

### 1.3 Semantic token mapping (what controls what)

| Visual element | Primary tokens | Bridge / consumers |
|----------------|----------------|-------------------|
| Page background | `--tt-page` | `AUTH_*_PAGE_SHELL`, `--background`, canvas `min-height` rules |
| Cards / panels | `--tt-surface`, `--tt-shadow-card` | `--card`, `UI_CARD_*`, `AUTH_UTILITY_CARD_*` |
| Nested surfaces | `--tt-surface-nested`, `--tt-surface-raised` | Inputs, nested cards, dropdown panels (when tokenized) |
| Primary text | `--tt-text` | `--foreground`, `UI_MODAL_TITLE` |
| Secondary / muted | `--tt-text-secondary`, `--tt-text-muted`, `--tt-text-tertiary` | `--foreground-secondary`, `--muted-foreground` |
| Accent / links | `--tt-accent`, `--tt-accent-hover`, `--tt-on-accent`, `--tt-text-link` | `--accent`, buttons (`UI_BUTTON_PRIMARY`) |
| Borders / dividers | `--tt-border`, `--tt-border-subtle`, `--tt-border-strong` | `--border`, `--divider`, `UI_MODAL_HEADER` |
| Profit / loss | `--tt-positive`, `--tt-negative`, soft variants | `--positive`, `--negative`, toasts, P/L badges |
| Hover / selected | `--tt-surface-hover`, `--tt-selected` | `--accent-soft`, nav active state |
| Focus / ring | `--tt-ring` | `--focus-ring`, input focus rings |
| Disabled | `--tt-text-disabled` + opacity on controls | `UI_INPUT_BASE` disabled |
| Overlay / modal backdrop | `--tt-surface-overlay` | `--overlay`, `UI_MODAL_BACKDROP` |
| Modal panel fill | `--tt-surface` | `--card`, `AUTH_MODAL_PANEL_BASE_CLASS`, `UI_MODAL_PANEL_SURFACE` |
| Charts | `--tt-chart-grid`, `--tt-chart-*`, tooltip vars | `lib/chartTheme.ts` (uses CSS variables where wired) |
| Nav chrome | `--tt-navbar`, `--tt-topbar-bg` | `--chrome`, `NAV_*` in `lib/navChromeStyles.ts` |

**Custom palette (user-editable keys only):** `page`, `surface`, `accent`, `text`, `textSecondary`, `border`, `positive`, `negative` (`lib/webAppearance/customPalette.ts`). All other `--tt-*` are **derived** (contrast adjustment on text, mixed surfaces, chart defaults, warnings fixed in derive step).

### 1.4 Inheritance model

- **Custom mode:** Vars on `html` → inherited everywhere; portaled nodes on `document.body` still inherit custom properties from `:root`/`html` **unless** components use hardcoded hex/Tailwind grays.
- **Preset modes:** Vars on `html[data-tt-appearance]`; bridge populates descendants under `[data-tt-app]`, `[role="dialog"]`, `[role="menu"]`, `.z-[10070]` in `authenticatedAppearance.css` (dark/light blocks).
- **Gap:** Hardcoded `#0f172a` / `text-white` in TS class strings **do not** participate in custom palette edits.

---

## 2. Shared component consistency matrix

Legend: **Aligned** = semantic/`--tt-*` or `uiPrimitiveStyles`; **Partial** = V2 canvas CSS remaps legacy classes; **Legacy** = hardcoded navy/glass; **N/A** = out of authenticated scope.

| Component family | Primary implementation | Dark | Light | OG | Custom | Portal-safe |
|------------------|------------------------|------|-------|-----|--------|-------------|
| Buttons (`ui/Button`) | `UI_BUTTON_*` + variants | Aligned | Aligned | Aligned | Aligned* | Yes |
| Cards (`ui/Card`) | Default `glass` → semantic | Aligned | Aligned | Aligned | Aligned* | Yes |
| Modals (`Modal`, `ScrollableModalShell`) | Mixed `panelClassName` | Partial | Partial | Partial | Partial | Yes (dialog bridge) |
| Dropdowns (`ui` + `DropdownMenu`) | `UI_DROPDOWN_*` | Aligned | Aligned | Aligned | Aligned* | Yes (`z-[10070]` bridge) |
| **CustomSelect / account pickers** | `lib/accountDropdownStyles.ts` | **Legacy** | **Legacy** | **Legacy** | **Broken** | Menus use `fixed z-[10070]` but **hardcoded** `bg-[#0f172a]` |
| Text inputs (`UI_INPUT_BASE`) | Semantic | Aligned | Aligned | Aligned | Aligned* | Yes |
| Legacy forms (`InputTradeForm`, many modals) | `readableTextStyles` + hex borders | Partial | **Risk** | Partial | **Risk** | V2 canvas patches per surface |
| Toggles (`SettingsToggle`, `Switch`) | Settings V2 + semantic | Aligned | Aligned | Aligned | Aligned* | Yes |
| Tabs / filter bars (V2) | `*V2Canvas.css`, `--tt-control-height` | Aligned | Aligned | Aligned | Aligned* | Portaled menus: **class-dependent** |
| Toasts | `UI_TOAST_*` | Aligned | Aligned | Aligned | Aligned* | Portal root inherits |
| Skeletons | `UI_SKELETON_CARD` + recent `--tt-border` rows | Partial | Partial | Partial | Partial | Yes |
| Empty states | `UI_EMPTY_STATE_*` | Aligned | Aligned | Aligned | Aligned* | Yes |
| Charts (dashboard widgets) | `chartTheme` + `READABLE_*` labels | Partial | **Risk** | Partial | **Risk** | N/A |
| Account menu (desktop) | `NAV_ACCOUNT_DROPDOWN_PANEL_PORTAL` | Aligned | Aligned | Aligned | Aligned* | **Yes** (semantic) |
| Profile/create menus | Portal + mixed classes | Partial | Partial | Partial | Partial | Inspect per menu |
| Tooltips / hints (`HelpHint`) | Legacy gray | Legacy | Legacy | Legacy | Legacy | — |

\*Aligned when the component uses semantic tokens or `--tt-*` literals; **not** when hardcoded navy classes are used.

**High-impact legacy cluster (recommended next refactor targets):**

- `lib/accountDropdownStyles.ts` — entire account/filter/select chrome (10+ `bg-[#0f172a]` / `border-white/10` exports).
- `lib/readableTextStyles.ts` — `text-white` / `text-gray-*` used across dashboard, prop firm, messages, forms.
- `lib/pageHeadingStyles.ts` — `text-blue-300` still canonical for many titles (conflicts with Light/Custom accent semantics unless remapped).

---

## 3. Page-by-page findings (authenticated)

**Verification type:** `[S]` = source only, `[V]` = needs visual confirmation.

| Route / area | Maturity | Notes | Severity |
|--------------|----------|-------|----------|
| **Dashboard** | V2 canvas + mixed widgets | `dashboardV2Canvas.css` strong; lower widgets (`DashboardDesktopLower`, `DashboardSessionChart`, etc.) still use `READABLE_*` [S] | Moderate |
| **Trades** | V2 | `tradesV2Canvas.css` + portaled menu rules; masonry grid tokenized [S] | Minor–Moderate |
| **Calendar** | V2 toolbar | Portaled menus use `tt-trades-v2-portaled-menu` pattern [S] | Minor |
| **Analytics / Prop firm** | Mixed | `propfirmV2Canvas` + legacy `PropFirmDesktopView` glass [S] | Moderate |
| **Psychology analytics** | V2 | Toolbar, status row, canvas CSS [S] | Minor |
| **Psychology coach** | V2 canvas | Separate `psychologyCoachV2Canvas.css` [S] | Minor |
| **AI Analyst** | V2 | `analystV2Canvas.css`; workspace largely tokenized [S] | Minor |
| **Feed** | V2 | `feedV2Canvas.css`, sticky rail; story viewer intentionally dark [S] | Minor (intentional story black) |
| **Explore** | V2 | Discover tabs added; canvas CSS [S] | Minor |
| **Messages** | Mixed | `messagesV2Canvas.css` + `messagesGlassTheme.css` legacy [S] | Moderate |
| **Trade Rooms (`/community`)** | Large legacy TSX | `community/page.tsx` — **~20+** `border-white/10` / `bg-white/5` hotspots [S] | **Critical** (volume) |
| **Leaderboard** | V2 | Canvas + toolbar refactor [S] | Minor |
| **Profile** | V2 canvas + cards | Some profile cards still gradient/glass [S] | Moderate |
| **Settings** | V2 | `settingsV2Canvas.css` extensive light rules; appearance panel modern [S] | Minor |
| **Affiliate dashboard** | Utility shell | Token shell; **remaining** `text-gray-*` / `text-white` in markup (utility CSS helps) [S] | Moderate |
| **Payouts / referrals / review / search / CSV / suggestions** | Utility | Migrated shells; payouts status chips still hue-specific Tailwind [S] | Minor–Moderate |
| **Banned / choose-plan / finish-trial** | Flow shell | Token shells; finish-trial keeps hero image under overlay [S] | Minor [V] |
| **What's new** | Utility | Tokenized [S] | Minor |
| **Input trade / Quick trade** | Legacy + V2 CSS patch | `tradeEntryV2Canvas.css` neutralizes many classes inside modal [S] | Moderate |
| **Achievements upload** | Modal panel tokenized; interior form fields mixed | `AchievementUploadModal.tsx` — panel uses `AUTH_MODAL_PANEL_BASE_CLASS`; inner rows may still use legacy [S] | Moderate |
| **Notifications page** | Partial | Notification prefs sidebar still `border-white/10` in TSX [S] | Minor |
| **Help / feedback / support** | Submission tokens | Routed through `submissionFormStyles` [S] | Minor |
| **Onboarding `/onboarding`** | Opt-out appearance | Expected marketing-style until migrated [S] | Intentional |
| **Login / marketing / legal** | Opt-out | OG gradient intentional [S] | Intentional exception |
| **Admin** | Legacy gradient shells | Out of authenticated user scope [S] | Intentional (admin) |

---

## 4. Custom appearance verification (static analysis)

| Test | Expected | Code evidence | Gap |
|------|----------|---------------|-----|
| Edit `page` color | All `--tt-page` consumers update | Derived vars + shells using `bg-[color:var(--tt-page)]` | Hex backgrounds bypass palette |
| Edit `surface` | Cards, modals using tokens | `UI_CARD_*`, `AUTH_MODAL_*` | `bg-[#0f172a]` panels unaffected |
| Edit `accent` | Buttons, links, focus rings | Derive sets `--tt-accent`, bridge | `text-blue-300`, `bg-blue-500` unaffected |
| Edit `text` / `textSecondary` | Body copy | Derive + contrast guard | `READABLE_PRIMARY_CLASS` = `text-white` fixed |
| Edit `border` | Inputs, cards | Tokenized V2 controls | `border-white/10` unaffected |
| Edit P/L colors | Financial badges, charts partial | `--tt-positive/negative` | Hardcoded `text-emerald-400` in some utility pages |
| Extreme palettes | Readable text | `ensureReadableText` in derive | Does not fix hardcoded white text on custom page bg |
| Portals | Inherit `html` vars | Semantic menus OK | `accountDropdownStyles` portals **ignore** custom surface/border |
| Status semantics | Warning/error preserved | Derive keeps fixed warning hues; toast uses semantic | Destructive menus use `text-negative` — OK |

**Recommended manual custom tests [V]:** (1) light gray page + dark text, (2) high-saturation accent, (3) near-white page, (4) near-black page — on Dashboard filter dropdown, CustomSelect in Quick Trade, Trade Rooms channel list, Settings appearance preview vs live Feed.

---

## 5. Persistence and transitions (static)

| Scenario | Mechanism | Risk |
|----------|-----------|------|
| First paint | Boot script + derived custom cache | Low if local prefs valid |
| Client navigation | `WebAppearanceController` | Low |
| Theme switch | `writeWebAppearance` / `persistWebAppearancePreferences` | Medium: components with hardcoded colors won’t react |
| Saved preset apply | `CustomAppearanceSavedPresets` → persist + derive | Low for tokenized UI only |
| Refresh | Boot reads localStorage | Low |
| Sign-in sync | `WebAppearancePreferencesSync` merges remote over local when differ | Medium: conflict policy is **remote wins** when JSON differs |
| Sign-out | Mode prefs remain in localStorage | Expected; appearance persists per device |
| Hydration flash | Boot before paint | Route `loading.tsx` shells on major V2 routes reduce gradient flash; **community** and **legacy form** routes higher risk [S] |

---

## 6. Findings by severity

### Critical (user-visible across modes / custom)

1. **`lib/accountDropdownStyles.ts`** — Widespread `bg-[#0f172a]`, `border-white/10`, `text-white` on triggers and `fixed z-[10070]` menus. **Impact:** Dashboard/trades filters, CustomSelect across app ignore custom palette and clash in Light mode. [S]

2. **`app/community/page.tsx`** — Very large surface with legacy glass classes. **Impact:** Trade Rooms dominate social UX; inconsistent with V2 appearance work. [S]

### Moderate

3. **`lib/readableTextStyles.ts`** — Locked white/gray typography. **Impact:** Dashboard charts, prop firm, many forms stay “dark navy” typed even in Light/Custom unless canvas CSS overrides. [S]

4. **`app/(app)/messages/*`** — `messagesGlassTheme.css` + legacy classes in shell/thread. [S]

5. **Modal internals** — `ManageTradeRoomModal`, `PerformanceShareModal`, `ShareToConversationsModal` content, `CreateAccountModal` fields: mixed legacy despite token panels on some. [S]

6. **`SharedTradeMessageCard.tsx`** — Gradient shell `from-[#0f172a]` for non-report variant. [S]

7. **Affiliate dashboard** — Residual hardcoded text classes under token shell. [S]

8. **`InputTradeForm` / `QuickTradeModal`** — Depend on `tradeEntryV2Canvas.css` remediation layer rather than source tokens. [S] — brittle for Custom.

### Minor

9. **`NotificationPreferencesSettingsSection.tsx`** — `border-white/10`, blue section headings. [S]

10. **Utility payout status badges** — Amber/blue/emerald Tailwind (semantic status — mostly acceptable; verify contrast in Light). [S]

11. **`app/components/ui/skeletons.tsx`** — `SkeletonFeaturedTradesSection` marketing-style borders (authenticated loading uses tokenized rows elsewhere). [S]

12. **`pageHeadingStyles.ts`** — `text-blue-300` on pages not yet using `AUTH_UTILITY_TITLE_CLASS`. [S]

### Intentional exceptions

- Public marketing/legal OG gradients (`companyPageUi`, `LegalDocumentLayout`, pricing FAQ).  
- Stories / clip viewers: forced black canvas in `authenticatedAppearance.css`.  
- Auth/login/onboarding routes: appearance opt-out (except banned / choose-plan / finish-trial).  
- Admin consoles: legacy marketing gradient.  
- OG mode: extra page gradients on `.tt-auth-utility-page`, `.tt-auth-flow-page`, `.tt-auth-modal-panel` by design.  
- Fixed semantic warning/destructive hues in custom derive (`warning`, `info` not user-editable).

---

## 7. Recommended targeted fixes (post-review)

**Do not rebuild the appearance system.** Prefer small, high-leverage diffs:

1. **Replace `accountDropdownStyles` hex/glass with semantic tokens** (or `--tt-*` literals) for `ACCOUNT_DROPDOWN_PANEL_CLASS`, `SELECT_*`, and portal menu — single file, wide blast radius.  
2. **Introduce `READABLE_*` V2 counterparts** (or map via CSS under `html[data-tt-appearance]`) without breaking prop firm contrast rules.  
3. **Trade Rooms (`community/page.tsx`)** — incremental extraction to `tradeRoomsV2Canvas.css` patterns already used in workspace components (avoid page rewrite).  
4. **Messages** — align `messagesGlassTheme.css` with `messagesV2Canvas.css` token rules.  
5. **Audit modal `panelClassName` inventory** — extend `AUTH_MODAL_PANEL_BASE_CLASS` to remaining user-facing modals (affiliate payout, performance share, bug report).  
6. **Chart labels** — prefer `var(--tt-text-muted)` / `chartTheme` over `READABLE_LABEL_CLASS` in dashboard widgets.  
7. **Manual QA matrix [V]** — 4 modes × {Dashboard filter, Quick Trade select, Trade Rooms list, Settings save custom, Account menu appearance submenu}.

---

## 8. Screenshots

**Not captured** in this audit: browser navigation did not establish an authenticated session. Use existing `docs/validation-screenshots/settings-audit-20261217/` (untracked locally) for partial settings reference, or re-run manual captures after login.

---

## 9. Related docs

- `docs/finalization/CUSTOM_WEB_APPEARANCE_REPORT.md` — implementation summary and migration notes  
- `lib/authenticatedUtilityPageShell.ts`, `lib/authenticatedModalPanel.ts`, `lib/authenticatedLoadingShell.ts` — utility/route patterns  
- `npm run test:web-appearance` — regression entry point for appearance logic

---

## 10. Summary

The **architecture is sound**: boot + controller + derived custom tokens + semantic bridge + V2 canvas remediations. **Consistency breaks** where legacy **navy hex and `text-white` class strings** remain—especially **`accountDropdownStyles`**, **`readableTextStyles`**, and **`community/page.tsx`**. Custom appearance will **not** propagate to those surfaces until they consume `--tt-*` or Tailwind semantic vars. V2 canvases and utility shells are **ahead** of older form/message/social monoliths.

**Next step:** Review findings; prioritize Critical #1–2, then Moderate messages/forms cluster. Re-run manual `[V]` matrix after targeted fixes.