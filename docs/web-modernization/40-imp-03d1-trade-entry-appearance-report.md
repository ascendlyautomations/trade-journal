# IMP-03D.1 — Trade Entry Appearance Cleanup

**Date:** 2025-12-01  
**Status:** **Implemented — verification pending (PO visual review)**  
**Parent:** [39-imp-03d](./39-imp-03d-add-edit-trade-report.md)

---

## Confirmed root causes

| Symptom | Root cause | Fix |
|---------|------------|-----|
| **Quick Trade** toolbar button nearly invisible (Light) | `quickInputButtonClass` used `text-blue-100` on `bg-blue-500/10` — low contrast on white page | `tt-v2-btn-secondary` on all non-native toolbar actions |
| Upload CSV / Review CSV inconsistent | Legacy `bg-blue-500` Tailwind on navy assumptions | Same `tt-v2-btn-secondary`; shared `var(--tt-control-height)` |
| Account picker / selects washed out (Light) | `ACCOUNT_DROPDOWN_*` / `SELECT_*` hardcoded `#0f172a` + `text-white` | `TRADE_ENTRY_V2_*_TRIGGER_CLASS` + canvas overrides; solid `#fff` inputs in light |
| Portaled menus dark-on-light | `SELECT_MENU_CLASS` / account menu use navy panel at `body` portal | `tt-trade-entry-v2-portaled-menu` + `body:has([data-tt-trade-entry-v2])` fallbacks for `z-[10070]` |
| Missing desktop **Add Trade** title | `/app` absent from `resolveDesktopShellPageTitle` | Map `/app` → `"Add Trade"` (+ `/review`, `/import`) |
| Translucent section chrome | Residual `bg-[#0b1220]/60`, `border-white/5` in TSX + weak canvas neutralization | Sections use `tt-trade-entry-v2-section`; expanded `tradeEntryV2Canvas.css` |
| Weak screenshot / clip dropzones | `border-white/10` dashed, `READABLE_HELPER` only | `tt-trade-entry-v2-media-upload` with `border-strong` dashed |
| Required `*` low visibility | `text-red-400/90` tied to dark glass palette | `tt-trade-entry-required` → `var(--tt-error)` |

**Layout / save / validation:** unchanged from IMP-03D.

---

## Changes (by area)

### Toolbar
- `tt-trade-entry-v2-toolbar` row; uniform `tt-v2-btn-secondary` + settings `tt-v2-btn-ghost` with visible border.
- Account trigger: `TRADE_ENTRY_V2_ACCOUNT_TRIGGER_CLASS` + `portalMenuClassName` on `TradeAccountPicker`.

### Form
- Light: solid white card surfaces and input backgrounds (`#ffffff` where raised).
- Labels → `var(--tt-text-secondary)`; values → `var(--tt-text)`; placeholders → `var(--tt-text-placeholder)`.
- Checkbox accent + border; media upload outline strengthened.

### Quick Trade / Edit modal
- Footer primary/cancel → `tt-v2-btn-primary` / `tt-v2-btn-secondary`.
- Modal panel tokens via `tt-trade-entry-v2-modal` (unchanged attribute).

### Shell title
- `lib/desktopShellPageTitle.ts` — `/app`, `/review`, `/import`.

### Shared library
- `lib/tradeFormUi.ts` — V2 trigger, portal menu class, required mark.
- `TradeAccountPicker` — optional `portalMenuClassName` (submission + quick trade).

---

## Verification

| Check | Result |
|-------|--------|
| `tsc --noEmit` (touched paths) | **Pass** (no errors in InputTradeForm, QuickTradeModal, tradeFormUi, desktopShellPageTitle, TradeAccountPicker) |
| `eslint` touched TSX | **Pass** on edited files; pre-existing TradeAccountPicker hook warnings unchanged |
| Authenticated browser (Dark / Light / OG) | **Not run** in agent session |

**PO matrix:** `/app` top bar title; toolbar Quick Trade + CSV buttons; account menu portal; one session select; screenshot upload outline; edit trade modal in Light.

---

## Playbook

See [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) — **Trade entry appearance lessons (IMP-03D.1)**.

**No commit, push, or deploy.**