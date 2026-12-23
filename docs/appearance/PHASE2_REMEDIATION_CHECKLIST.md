# Phase 2 appearance remediation checklist

**Branch baseline:** `da95b01f` (Phase 1) → Phase 2 commits on `release/web-candidate-20261218-local`  
**Goal:** Shared semantic tokens first; route-specific legacy only where it conflicts with Light / Custom.

## Shared libraries & chrome

| Area | Status | Notes |
|------|--------|-------|
| `lib/readableTextStyles.ts` | **Done** | All utilities → `var(--tt-*)` |
| `lib/tradeFormUi.ts` (Quick Trade fields) | **Done** | Token surfaces; CSV textarea in modal |
| `lib/accountDropdownStyles.ts` | **Already correct** | Token-based (Phase 1 audit outdated) |
| `lib/filterBarChrome.ts` | **Done** | `tt-dash-v2-btn-ghost` toolbar buttons |
| `lib/mobileWebButtonChrome.ts` | **Done** | Mobile primary/secondary |
| `lib/navChromeStyles.ts` | **OK** | Semantic `bg-chrome`, `bg-accent-soft` |
| `lib/uiPrimitiveStyles.ts` / `ui/Button` | **OK** | `tt-v2-btn-*` |
| `lib/pageHeadingStyles.ts` | **Deferred** | Marketing/demo only; auth utilities use `authenticatedUtilityPageShell` |
| `lib/messagesV2Ui.ts` | **Exception** | Native iOS branch keeps glass; web uses `tt-messages-v2-*` |
| `lib/landingPageUi.ts` | **Exception** | Marketing scope |
| `lib/settings/tradingRulesSettingsChrome.ts` | **Partial** | Settings V2 path tokenized; `legacy` branch unchanged (low traffic) |

## Global CSS / tokens

| Area | Status | Notes |
|------|--------|-------|
| `web-v2-appearance.css` `tt-dash-v2-btn-ghost` / `tt-dash-selected` | **Done** | All four appearances |
| Primary `filter: brightness` hovers (6 canvases) | **Done** | → `--tt-accent-hover` / pressed |
| `contextualTour.css` / `brokerIntegrationsLight.css` | **Done** | `--tt-accent` |
| `authenticatedAppearance.css` light-only remaps | **Remaining** | Still neutralize legacy utilities; shrink as TSX migrates |
| `tradesNativeTheme.css` desktop dark-only tokens | **Remaining** | Extend utility remaps to `html[data-tt-appearance]` without re-darkening Light |

## Shared components

| Component | Status | Notes |
|-----------|--------|-------|
| `FollowButton` (default) | **Done** | `tt-v2-btn-primary` / secondary |
| `TradeFilterBar` legacy paths | **Done** | Ghost toolbar buttons |
| `DashboardFilters` legacy bar | **Done** | Ghost links; `tt-dash-selected` toggle |
| `QuickTradeModal` | **Done** | Inputs + CSV area |
| `AccountPayoutEntryEditorModal` | **Done** | V2 buttons |
| `MobileWebTradesSurface` / filter sheet | **Done** | No `#0A6E8A` |
| `EmptyState` | **OK** | `text-foreground` bridge |
| `DropdownMenu` | **OK** | `UI_DROPDOWN_*` |
| `DmStyleComposer` | **Done** (Phase 3) | Token shell + V2 send/attach |
| `AchievementUploadModal` | **Done** (Phase 3) | Overlay field primitives |
| `InputTradeForm` chip rows | **Done** (Phase 3) | Native iOS quick actions **exception** |
| `PostSetupImportModal` | **Done** (Phase 3) | Secondary token |
| `GettingStartedChecklist` | **Done** (Phase 3) | Surface hover |
| `PerformanceShareCard` | **Exception** | Share export visual design |
| `TradeFilterBar` mobile glass shell | **Done** (Phase 3) | `FILTER_BAR_LEGACY_SHELL_CLASS` |

## Routes (priority matrix)

| Route | Status | Notes |
|-------|--------|-------|
| Dashboard V2 | **Improved** | Filter chrome; canvas legacy desktop rules remain |
| Trades V2 | **Improved** | Mobile CTAs; desktop native theme partial |
| Profile V2 | **Phase 1** | Primary accent unified |
| Messages | **Improved** (Phase 3) | Composer tokenized (`messagesV2Chrome`) |
| Settings | **OK** | V2 chrome |
| Help / support / feedback | **OK** | `submissionFormStyles` + utility theme remaps |
| Community / trade rooms | **Partial** (Phase 3) | Modals, member tags, room settings V2 shell; mobile layout chrome still legacy utilities |
| Admin | **Out of scope** | Not `data-tt-appearance` consumer |
| Analyst / broker light CSS | **Partial** | Accent token fix only |

## Custom palette (8 colors)

| Key | Respect in shared chrome | Remaining gaps |
|-----|--------------------------|----------------|
| page, surface, text, textSecondary, border | **Yes** via `--tt-*` | Legacy TSX still bypasses on unmigrated routes |
| accent | **Yes** | Hardcoded blues on unmigrated buttons |
| positive / negative | **Yes** | Financial semantics preserved |

## Intentional exceptions (do not tokenize)

Documented in `lib/webAppearance/semanticColorContract.ts` header.

## Validation (run once after Phase 2 batch)

- [ ] `npm run test:web-appearance`
- [ ] `npm run test:presentation:e2e`
- [ ] Manual: Light + Custom diagnostic on Dashboard, Trades mobile, Follow (explore), Quick Trade, account dropdown (portaled)
- [ ] `tsc --noEmit` (ignore known `.next/dev/types` noise if present)

## Estimated remaining legacy heuristic count

~1,850 line-matches unchanged; Phase 2 touched **~40** high-leverage files. **Phase 3** (`555b513d`+): shared components + trade room modals. Next: incremental `community/page.tsx` mobile chrome, `analystTheme.css`, `authenticatedAppearance.css` deletion. See `PHASE3_REMEDIATION_CHECKLIST.md`.