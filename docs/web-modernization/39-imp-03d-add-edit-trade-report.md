# IMP-03D — Add & Edit Trade Web V2 Report

**Date:** 2025-12-01  
**Status:** **Implemented — verification pending (PO visual review)**  
**Scope:** `InputTradeForm.tsx`, `QuickTradeModal.tsx`, `tradeEntryV2Canvas.css`, `/app` shell attribute  
**Doctrine:** [10-web-v2-product-direction](./10-web-v2-product-direction.md) · [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md)

---

## Executive summary

Pass 1 modernizes full and quick trade entry presentation on web while preserving existing save contracts. Desktop uses a **primary strip** (instrument, direction, prominent P&L) plus a **two-column workspace** (execution left, media/psychology/sharing right). **`QuickTradeModal` copy-group saves** now persist **session** (from entry time), **screenshot**, **realized R:R**, and **linked reel** uploads per sibling trade — closing **FIND-03A-004** at the code level.

---

## Native field inventory (authoritative: iOS Add Trade)

| Native section | Fields verified | Web (full form) | Quick Trade |
|----------------|-----------------|-----------------|-------------|
| Account / copy group | Account picker, copy groups, Pro gate | `TradeAccountPicker` | Same |
| Instrument & direction | Picker + Long/Short | Text ticker + `CustomSelect` | Text ticker + select |
| P&L | Prominent | **Primary strip** (V2) | Prominent row |
| Target R:R + Full TP / Early Exit | Mutex + conditional Max R:R / Exit R:R | Full parity in `InputTradeForm` | RR only (compact) |
| Execution | Prices, contracts, points, planned risk | Left column | Advanced disclosure |
| Timing | Entry/exit date/time, auto session | Left column + session select | Dates/times in advanced |
| Psychology | Sheet: conviction, emotion, plan, market, notes, custom values | Right column | Not in quick path |
| Media | Screenshot crop, link clip | Media section + `TradeReelAttachment` | Image + reel attach |
| Sharing | Public caption, visibility | Sharing section | Description + toggle |
| Draft | Save draft / restore | **Not on web** (Class B defer) | — |

---

## Web gaps addressed vs remaining

| ID | Issue | IMP-03D action | RTV |
|----|-------|----------------|-----|
| **FIND-03A-004** | QuickTrade copy-group omitted session/image/reel/R:R | **Fixed** in `QuickTradeModal` copy path | **Auth runtime** — save copy group with screenshot + reel, reopen trades |
| — | 3-column legacy layout; P&L below fold | **2-column** + primary strip | Visual PO |
| — | Hardcoded navy surfaces | `data-tt-trade-entry-v2` + `tradeEntryV2Canvas.css` | 3 appearances |
| — | Draft save/restore | **Deferred** Class B | IMP follow-up |
| — | Instrument catalog picker (native structured) | **Deferred** Class B | Backlog |

---

## Layout

### Desktop (`xl+`)

1. **Toolbar row** — account picker, CSV/quick actions (unchanged entry points).  
2. **Primary** — Symbol, Direction, P&L (emphasized).  
3. **Left** — Trade details (session, R:R stack, points, contracts, confluences) + Execution (prices, times).  
4. **Right** — Media (screenshot, clip) → Psychology → Sharing → Save.

### Mobile

Single column stack; native-aligned field order preserved via existing `tt-mobile-web-form-stack` breakpoints.

---

## Shared form ownership

| Surface | Component | Save path |
|---------|-----------|-----------|
| `/app`, edit modal, review, backtest, profile | `InputTradeForm` | Existing submit + `insertCopyTradedTrades` templates |
| Trades/dashboard/create hub | `QuickTradeModal` | `saveManualTrade` or **fixed** copy-group insert |
| **No new** third form introduced |

---

## Copy-trading behavior

- Full form: unchanged `tradeTemplate` (session, image, R:R fields, reel sync per sibling).  
- Quick Trade: copy-group branch now mirrors single-account **session derivation**, **screenshot upload**, **realized R:R**, and **per-trade reel** upload after `insertCopyTradedTrades`.

---

## Save payload completeness (QuickTrade copy-group)

| Field | Before | After |
|-------|--------|-------|
| `session` | Hardcoded `"NY AM"` | `getSessionFromDate(entry_time)` |
| `image_url` | `null` | Uploaded path when image attached |
| `realized_rr` | Omitted | `realizedRrForManualTradeSave` |
| Linked reel | Skipped | `publishTradeReel` per inserted trade |

---

## Mutation impact

No new invalidation paths. Copy and manual saves still use `insertCopyTradedTrades` / `saveManualTrade` + existing cache prepend. No schema or RPC changes.

---

## Verification

| Layer | Result |
|-------|--------|
| `tsc --noEmit` (touched `.ts`/`.tsx`) | **Pass** |
| `eslint` `InputTradeForm.tsx`, `QuickTradeModal.tsx` | **Pass** (pre-existing warnings elsewhere unchanged) |
| `npm run build` | **Not run** (unrelated prod failures may exist) |
| Authenticated browser (3 appearances) | **Not run** in agent session |
| Cross-platform iOS ↔ web | **Not run** |

---

## Protected paths

No changes to: native iOS, Supabase, shared mutation contracts, analytics definitions, global palettes, shell/header, entitlement logic.

---

## Trade Detail (IMP-03C) — preventative notes

1. Reuse `data-tt-trade-entry-v2` token scoping for edit modal chrome.  
2. When hydrating edit form, preserve delayed-load fields (screenshot, reel, copy metadata) — do not reset on unrelated state updates.  
3. Verify owner edit overlay uses same `InputTradeForm` modal classes (`tt-trade-entry-v2-modal`).

---

## Files touched

- `app/components/InputTradeForm.tsx` — layout, V2 scope, modal panel  
- `app/components/QuickTradeModal.tsx` — copy-group save fix, V2 scope  
- `app/components/trade/tradeEntryV2Canvas.css` — **new**  
- `app/app/page.tsx` — page scope + CSS import  

**Stop:** PO visual review before deploy/commit per program instructions.

---

## Follow-up — IMP-03D.1 (appearance)

Layout accepted for Pass 1. Appearance corrections (toolbar, Light Mode surfaces, portaled menus, shell title, media outlines) documented in [40-imp-03d1-trade-entry-appearance-report](./40-imp-03d1-trade-entry-appearance-report.md).