# Shared presentation layer — investigation & implementation plan

**Status:** Awaiting approval before broad migration.  
**Stops:** Page-by-page appearance remediation. **Preserves:** Recent uncommitted Dashboard fixes, mobile work, tokens/derive/contrast algorithm.

## Executive summary

TradeTraxs already has a **Web V2 design system** (`app/web-v2-appearance.css`, `--tt-*` tokens, `lib/webAppearance/*`, `tt-v2-*` utilities, `lib/uiPrimitiveStyles.ts`, domain packs like `dashV2Styles` / `scorecardStyles` / `psychologyV2Canvas.css`). The product still drifts because:

1. **Presentation roles are documented but not enforced** — pages pick `text-blue-300`, `gray-400`, `dashV2SectionTitle`, or `tt-psych-v2-section-title` independently.
2. **Legacy CSS bridges reinterpret markup** — `authenticatedAppearance.css` and ~28 `*V2Canvas.css` files remap Tailwind grays/blues/greens globally inside `[data-tt-app]` / per-route roots, so equivalent elements render differently by route and by class accident.
3. **CSS specificity fights components** — e.g. `.tt-dash-v2-metric-primary { color: var(--tt-text) }` overrode explicit signed P/L classes until scoped fixes.
4. **No shared React spine for roles** — `signedPnlTextClass` exists but **50+ TSX files** still use `>= 0`, `text-emerald-400`, or label-based coloring.
5. **Dev preview is illustrative, not production** — `/dev/web-v2-design-system` uses hand-rolled `MetricCard`, not mounted production components.

**Direction:** One **canonical role map** + thin **shared presenters** + **CSS ownership rules** + **expanded dev gallery** — not a second design system.

---

## 1. Existing architecture (inventory)

| Layer | Location | Role today |
|--------|-----------|------------|
| Token source of truth | `app/web-v2-appearance.css` (loads **after** `authenticatedAppearance.css`) | `--tt-*`, bridges to Tailwind semantic vars, `tt-v2-*` typography/surfaces/controls |
| Legacy global bridge | `app/authenticatedAppearance.css` | Duplicate/overlapping `--tt-*`; remaps `.text-gray-*` → muted/tertiary, `.text-blue-*` → accent, `.text-green-*` → positive |
| Semantic contract (TS) | `lib/webAppearance/semanticColorContract.ts` | `TT_TEXT_*`, `TT_FINANCIAL_*` class fragments |
| Financial helpers | `lib/financialPresentation.ts`, `lib/dashboardDailyRecordsDisplay.ts` | `signedPnlTextClass`, `dashboardSignedPnlPositiveFlag` (partial adoption) |
| Readable text (legacy) | `lib/readableTextStyles.ts` | Gray Tailwind ladders; comment says prefer contract for new UI |
| UI primitives | `lib/uiPrimitiveStyles.ts`, `app/components/ui/*` | Buttons, cards, modals, empty states — **semantic Tailwind** (`text-foreground`, `bg-surface-elevated`) |
| Domain style packs | `dashboardV2Styles`, `dashboardInsightStyles`, `scorecardStyles`, `psychologyV2Canvas.css`, `feedV2Canvas.css`, … | Parallel card/heading/link constants and route-scoped remaps |
| Dashboard canvas | `dashboardCanvas.css`, `dashboardV2Canvas.css` | Semantic **dashboard** classes (`.tt-dash-section-title`, insight panels) + legacy remaps |
| Charts | `lib/chartTheme.ts`, categorical | `--tt-chart-*`, `lib/categoricalAppearance.ts` (intentional non-P/L hues) |
| Design preview | `app/dev/web-v2-design-system/WebV2DesignPreview.tsx` | Static samples; appearance switcher via `AppearanceSettingsSection` |

### Why this does not consistently control the app

- **Three ways to style the same role:** explicit `--tt-*` class, legacy Tailwind + bridge, or domain CSS class.
- **Bridges encode old semantics:** `text-blue-300` → accent (reads as “link/heading blue”), `text-gray-400` on `h3` → label token — so **headings and links collide**.
- **Per-route canvas overrides:** e.g. `[data-tt-dashboard-v2] .text-blue-300` → `--tt-text-link`, `[data-tt-feed-v2] …`, scorecard `!important` grays — same JSX class, different computed color.
- **Incomplete helper adoption:** `signedPnlTextClass` is correct; many surfaces still use `profitFactor >= 1`, `value >= 0`, or “Avg Loss → always red”.
- **Naming confusion:** `tt-v2-section-label` is **uppercase primary kicker** in CSS, while the contract’s “label” means **secondary metric label** — invites misuse.

---

## 2. Canonical presentation roles (one implementation each)

Consolidate into **`lib/webAppearance/presentationRoles.ts`** (class strings + short doc), re-exporting contract tokens where possible. Typography distinguishes hierarchy; **color follows role, not widget name**.

| Role | Canonical implementation | Token / class |
|------|--------------------------|---------------|
| Page heading | `PRESENTATION_PAGE_HEADING` | `tt-v2-display` (or page wrapper + display) |
| Section heading | `PRESENTATION_SECTION_HEADING` | `tt-v2-title` |
| Card heading | `PRESENTATION_CARD_HEADING` | Same as section, step down size: `text-[length:var(--tt-font-section)] font-semibold text-[color:var(--tt-text)]` |
| Subsection kicker | `PRESENTATION_SUBSECTION_KICKER` | Uppercase micro, **muted** (only for overlines, not titles) |
| Metric label | `PRESENTATION_METRIC_LABEL` | `text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-secondary)]` |
| Ordinary metric value | `PRESENTATION_METRIC_VALUE` | `font-semibold tabular-nums text-[color:var(--tt-text)]` |
| Signed financial value | **`signedPnlTextClass(n)`** only | positive / negative / neutral primary |
| Supporting description | `PRESENTATION_BODY` | `tt-v2-body` or `TT_TEXT_SECONDARY_CLASS` |
| Tertiary metadata | `PRESENTATION_META` | `TT_TEXT_MUTED_CLASS` (not tertiary for body copy) |
| Primary action | `UI_BUTTON_PRIMARY` / `tt-v2-btn-primary` | `--tt-accent` / `--tt-on-accent` |
| Secondary action | `UI_BUTTON_SECONDARY` / `tt-v2-btn-secondary` | surface + border |
| Text action | `PRESENTATION_TEXT_ACTION` | `text-[color:var(--tt-text-link)]` (+ hover) — **alias** `dashV2LinkAction` |
| Card surface | `PRESENTATION_CARD_SURFACE` | `tt-v2-card` (= `dashV2Card` literals merged) |
| Nested surface | `PRESENTATION_NESTED_SURFACE` | border-subtle + `--tt-surface-nested` |
| Border | `border-[color:var(--tt-border)]` / subtle variant | from tokens |
| Selected state | `--tt-selected` / nav patterns | existing shell CSS |
| Status indicator | `--tt-success/warning/error` + soft fills | toasts, chips — **not** P/L |
| Icon (default) | `currentColor` inheriting parent role | categorical icons use `categoricalAppearance` |

**Deprecate (migrate callers, do not delete day one):** per-domain duplicates that only differ by name (`dashV2SectionTitle` → card/section heading role; align `scorecardTitleClass` to same string).

**Rule:** “Worst hour / avg loss / drawdown” **never** imply color — only **numeric sign** via `signedPnlTextClass`.

---

## 3. Shared component enforcement (minimal new surface)

Prefer **thin presenters** wrapping existing helpers; pages keep layout.

| Component / helper | Enforces | Notes |
|--------------------|----------|--------|
| `SignedFinancialText` | Signed financial value | Props: `value: number`, `format?: (n)=>string`, `className?` → `signedPnlTextClass` |
| `MetricCell` | Label + value + optional signed value | Dashboard, psych, leaderboard stat cells |
| `PresentationHeading` | `level: page \| section \| card \| kicker` | Maps to role classes above |
| `TextLink` | Text action | Wraps `Link`/`button` with `PRESENTATION_TEXT_ACTION` |
| `AppCard` | Card / nested surface | Props: `nested?`, `className` — single surface recipe |
| Keep `Button`, `EmptyState`, `Card` in `ui/` | Primary/secondary actions | Already on semantic vars |

**Financial rule (lint + review):** In `app/(app)/`, `app/components/` (excl. marketing/landing/admin ads), ban **new** `text-green-400|text-red-400|text-emerald-*` for P/L; require `signedPnlTextClass` or `SignedFinancialText`. Allow `lib/categoricalAppearance`, charts, achievements, stories.

**Heading rule:** Ban **new** `text-blue-300` on `h1–h4` in authenticated app tree; use presentation heading roles.

---

## 4. CSS ownership & precedence (no new blanket bridge)

Proposed stack (highest intent wins):

1. **`html[data-tt-appearance]` tokens** — `web-v2-appearance.css` only for new `--tt-*` definitions.
2. **Role utilities** — `.tt-v2-*`, `.tt-pres-*` (if added), domain **semantic** classes (`.tt-dash-section-title`, `.tt-psych-v2-section-title`) **must match** `presentationRoles.ts` literals (single source generated or tested).
3. **Component-local classes** — Tailwind arbitrary utilities from `semanticColorContract` (e.g. `text-[color:var(--tt-text)]`), not wildcard token names in class strings.
4. **Page canvas CSS** — **layout only** (grid, gap, min-height, chart geometry). **No** `.text-blue-300 { color: … }` on migrated routes.
5. **`authenticatedAppearance.css` legacy remaps** — shrink to `:not([data-tt-presentation-migrated])` or unmigrated routes; long-term remove blue/green/red remaps as TSX migrates.

**Explicit exceptions (documented):** stories/clip viewers, share export, achievement rarity, marketing OG, `categoricalAppearance`, prop firm marketing previews.

**Conflict examples to retire (incrementally):**

- Global `.text-blue-* → accent` vs contract “headings are primary”.
- Dashboard/psych/scorecard canvas `.text-blue-300 → link/accent`.
- Metric wrapper rules that set `color: var(--tt-text)` on children with financial classes.

---

## 5. `/dev/web-v2-design-system` expansion

Extend **`WebV2DesignPreview.tsx`** (same route, dev-only):

- Set `data-tt-appearance` via existing appearance switcher (already); add **diagnostic custom preset** shortcut button.
- Add sections that **import and render production components** with fixture props:
  - `DashboardV2HeroPerformance` (mock numbers: +, −, 0)
  - `TradingScorecardDashboardSection` / ring skeleton
  - `PsychologySummarySection` `variant="v2"`
  - `TradingRulesCompliancePanel` compact fixture
  - `FeedPostCard` or profile trade card (social P/L)
  - Leaderboard row snippet (extract presentational subcomponent if needed)
  - `TradeFilterBar` / account selector strip
  - `Button` variants, tabs, `EmptyState`
  - Mini chart strip using `chartTheme` tokens
- Each fixture group labeled with **role name** and **expected token** (for human visual diff).
- Optional: `data-testid` hooks for future Playwright (dev-only).

---

## 6. Regression enforcement

| Mechanism | What it checks |
|-----------|----------------|
| `test:web-appearance` | Tokens, derive, `signedPnlTextClass`, dashboard helpers (extend with **presentationRoles** parity tests) |
| New `presentationRoles.test.ts` | Role strings include correct `--tt-*`; no `tertiary` on heading roles |
| Component snapshots (lightweight) | Render `SignedFinancialText` + headings under diagnostic custom CSS vars (jsdom + inline style block) |
| ESLint `no-restricted-syntax` (scoped globs) | Block new `text-blue-300` on headings; block `text-green-400`/`text-red-400` in authenticated components except allowlist paths |
| PR checklist | “Uses presentation role or SignedFinancialText?” for touched authenticated UI |

**Not in scope:** blanket ban on all `text-gray-*` (would fight bridges during migration).

---

## 7. Implementation plan (phased — approval required)

### Phase A — Spine (small, provable) — ~3–5 days

- Add `lib/webAppearance/presentationRoles.ts` (+ tests).
- Add `SignedFinancialText`, `PresentationHeading`, `TextLink`, `AppCard` under `app/components/presentation/` (thin wrappers).
- Align **`dashV2LinkAction`**, **`dashV2Card`**, **`tt-v2-card`** to re-export `presentationRoles` (no visual change if literals match).
- Fix **dev page** `MetricCard` to use secondary labels (not tertiary) and mount **2–3 real components** with fixtures.
- Document CSS ownership in `web-v2-appearance.css` header comment.

### Phase B — Proof on four surfaces — ~5–8 days

Migrate **only** presentation (no layout/logic) on:

1. **Dashboard** (continue recent fixes; replace remaining `>= 0` / blues via spine).
2. **Psychology analytics** (`PsychologySummarySection`, overview metrics — v2 path).
3. **Leaderboard** (row P/L + headings).
4. **Feed** (post/trade card P/L + card titles).

**Exit criteria:** Diagnostic custom palette shows matching roles across those four; dev page matches production components.

### Phase C — CSS debt — ~5–10 days (parallelizable)

- Per migrated route: strip **foreground** rules from `*V2Canvas.css`; keep layout.
- Narrow `authenticatedAppearance.css` remaps behind migration flag attribute on `body` or route root.
- Resolve duplicate `--tt-*` definitions in `authenticatedAppearance.css` vs `web-v2-appearance.css` (single file owns tokens).

### Phase D — Remaining authenticated app — ongoing

- Scorecard page, profile, trades, calendar, settings — use same spine; prioritize user-facing authenticated paths.

### Smallest representative component set (prove approach)

1. `SignedFinancialText`  
2. `PresentationHeading` (`section` + `card`)  
3. `AppCard` + `MetricCell`  
4. `TextLink`  

These four cover Dashboard hero, psych cards, leaderboard values, feed trade rows, scorecard actions.

### Estimated scope

- **~250+** TSX files with legacy color utilities (grep snapshot); **~40–60** high-traffic authenticated files for Phases B–C.
- **28** `*V2Canvas.css` files — foreground cleanup on ~8–10 for Phase C.

### Regression risks

- **False positives** on categorical/session colors if lint is too broad → strict allowlists.
- **Light mode** contrast if remaps removed before TSX uses contract → migrate appearance modes per route with dev page check.
- **Specificity** if old canvas `!important` remains → migrate canvas in same PR as TSX.
- **Psych “watch items” amber/emerald** — status/categorical, not P/L; keep explicit status roles.

### Verification

1. `/dev/web-v2-design-system` — all appearances + diagnostic custom.  
2. Manual smoke: Dashboard, Psychology analytics, Leaderboard, Feed (your screenshots baseline).  
3. `npm run test:web-appearance` + new presentation tests.  
4. Optional: short Playwright dev-only spec later.

---

## What we are not doing

- No second token system or parallel “IMP-03” theme file.
- No new global “appearance bridge” layering on `authenticatedAppearance.css`.
- No broad migration until this plan is approved.
- No backend, DB, iOS, push, or deploy.

---

## Approval ask

Confirm:

1. **`presentationRoles.ts` + 4 thin components** as the enforcement spine.  
2. **Phase B order** (Dashboard → Psych → Leaderboard → Feed) or different priority.  
3. **CSS strategy:** migrate route roots to `data-tt-presentation-migrated` and shrink bridges vs big-bang bridge removal.  
4. **Dev page** expansion scope (fixtures only vs light Playwright).

After approval, Phase A can land as a small PR without touching unrelated mobile work; Dashboard uncommitted fixes can be committed or rebased on top of Phase A.