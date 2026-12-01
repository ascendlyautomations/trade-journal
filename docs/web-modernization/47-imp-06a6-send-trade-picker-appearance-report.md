# IMP-06A.6 — Send Trade Picker Appearance

**Status:** Implemented — PO visual review pending  
**Date:** 2025-12-01  
**Builds on:** [45-imp-06a5](./45-imp-06a5-dm-trade-picker-permission-report.md)

## Root cause

The Send Trade UI was **inline legacy markup** on the thread page: `text-white`, `text-blue-300`, `bg-white/10`, `bg-card/90`, and `backdrop-blur` on a **fixed overlay**. In Light Mode the dialog inherited dark-glass assumptions and was **outside** reusable V2 modal patterns — same class of failure as other portaled pickers that omit `var(--tt-*)` tokens.

Data access (`loadDmTradePickerRows` / RPC) unchanged.

## Fix

- **`DmSendTradePickerModal.tsx`** — `createPortal` to `document.body`, `UI_MODAL_BACKDROP`, semantic dialog/rows/close (`tt-v2-btn-secondary`).
- **`messagesV2Canvas.css`** — `body:has([data-tt-messages-v2])` scopes portaled picker; Light Mode solid white dialog + rows; thin scrollbar tokens.
- Row P&L: **`formatSignedTradeCardPnl`** + `--tt-positive` / `--tt-negative`.
- Focus/active row: accent outline and tinted active background.

## Verification

| Check | Agent |
|-------|-------|
| ESLint `DmSendTradePickerModal.tsx` | Run |
| Computed styles Light/Dark/OG | **Not run** |

## Stop line

No commit, push, or deploy.