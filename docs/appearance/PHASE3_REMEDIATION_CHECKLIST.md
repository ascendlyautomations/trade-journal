# Phase 3 appearance remediation checklist

**Baseline:** Phase 1 `da95b01f`, Phase 2 `a8f83511` / `b21e0f85`  
**Goal:** Close Priority 1 shared gaps; selective route fixes; document legacy CSS deferrals.

## Priority 1 — Shared components

| Item | Status | Classification |
|------|--------|----------------|
| `DmStyleComposer` | **Done** | Token shell fallback; V2 send/attach; mobile sheet rows |
| `InputTradeForm` chips / settings modal / confluence lists | **Done** | `tradeFormChipStyles`; native iOS paths **exception** (unchanged) |
| `AchievementUploadModal` | **Done** | Overlay fields, `UI_BUTTON_*`, modal chrome |
| Account dropdowns (`accountDropdownStyles`) | **OK** (prior) | Token-based |
| `FollowButton` default | **Done** (P2) | — |
| `FollowRequestsPanel` | **Done** | Approve/decline V2 buttons |
| `PostSetupImportModal` skip | **Done** | Secondary button token |
| `GettingStartedChecklist` hover | **Done** | Surface hover |
| `TradeFilterBar` legacy shell | **Done** | `FILTER_BAR_LEGACY_SHELL_CLASS` |
| `QuickTradeModal` | **Done** (P2) | — |
| `PsychologyCoachChat` legacy shell | **Partial** | Shell tokenized; legacy branch still has white/10 in nested UI (coach route uses **v2** only) |
| Premium locked / `EmptyState` | **OK** | Monetization uses token chrome |
| `PerformanceShareCard` | **Exception** | Share export visual |

## Priority 2 — Routes

| Route | Status | Notes |
|-------|--------|-------|
| Messages | **Improved** | Composer + sheets (DM uses `messagesV2Chrome`) |
| Trade Rooms | **Improved** | Same composer path when `messagesV2Chrome` |
| Trade entry (`InputTradeForm`) | **Improved** | Web V2 under `data-tt-trade-entry-v2` |
| Dashboard filters | **Done** (P2) | — |
| Profile / Feed | **No change** | Already V2 canvases; feed load-more P2 |
| Settings / broker | **Partial** | Broker accent P2; integrations pages still use light CSS file |
| Psychology Coach | **OK** | Production `variant="v2"` |
| AI Analyst | **Remaining** | `analystTheme.css` legacy |
| Achievements create modal | **Done** | — |
| Community `page.tsx` | **Partial** | Modals, settings, member tags tokenized; mobile shell borders remain |
| Utility / help | **OK** | Utility shell tokens |

## Priority 3 — Legacy stylesheets

| File | Status | Notes |
|------|--------|-------|
| `authenticatedAppearance.css` | **Deferred** | Still remaps legacy utilities; shrink after TSX burn-down |
| `tradesNativeTheme.css` | **Deferred** | Desktop dark-local `--tt-*`; needs scoped utility migration not palette copy |
| `brokerIntegrationsLight.css` | **Partial** (P2 accent) | Light-only filename; rules are appearance-scoped |
| `addTradeContrast.css` | **Deferred** | Superseded by `tradeEntryV2Canvas.css` for fields; native add-trade surface only |
| `dashboardCanvas.css` | **Deferred** | Dark desktop geometry + remaps; V2 dashboard uses `dashboardV2Canvas.css` |

## Legacy grep classification (heuristic)

| Category | Approx. handling |
|----------|------------------|
| **Corrected in Phase 3** | DM composer, trade form chips/settings, achievement modal, follow requests, filter shells |
| **Intentional exception** | Native iOS branches, marketing, share export, story viewers, achievement rarity |
| **Remapped by CSS (OK interim)** | `utilityDesktopTheme.css`, `authenticatedAppearance.css` on unmigrated class strings |
| **Unresolved** | `community/page.tsx`, `InputTradeForm` native-only blues, `analystTheme.css`, admin pages |

## Validation (post-pass — not run during implementation)

- [ ] `npm run test:web-appearance`
- [ ] `npm run test:presentation:e2e`
- [ ] Manual matrix: Messages composer, Quick Trade, Achievement modal, Trade filter bar (Light + Custom diagnostic)
- [ ] Trade Rooms composer (web)

## Before consolidated validation

See `WEB_APPEARANCE_PHASE3_REPORT.md`.