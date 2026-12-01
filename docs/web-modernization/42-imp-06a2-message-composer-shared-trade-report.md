# IMP-06A.2 — Message Composer & Shared Trade Refinement

**Status:** Implemented — PO visual + functional RTV pending  
**Date:** 2025-12-01  
**Builds on:** [36-imp-06a1](./36-imp-06a1-messages-refinement-report.md)

## Confirmed root causes & fixes

| Issue | Root cause | Fix |
|-------|------------|-----|
| **Composer controls “missing” on desktop** | V2 row placed **textarea first**; attach used separate `hidden md:flex` image/trade icons; **Plus menu was `md:hidden` only**; **Send** and **Mic** were **conditionally unmounted** (`Send` when empty, `Mic` when text present) | `messagesV2Chrome` unified row: **Plus → input → Mic → Send**; desktop Plus dropdown (Send Trade / Send Image); Send always visible with disabled state; Mic always visible when voice enabled |
| **Composer floated above empty gap** | **Seen** row in `afterRow`, outer thread **`pb-4`**, web path lacked **`data-tt-dm-composer` + `shrink-0`** anchor | Remove Seen UI (read-receipt logic unchanged); `pb-0` on desktop shell; wrap web composer in `[data-tt-dm-composer]` |
| **Shared trade card tall + navy in Light** | Hard-coded `from-[#0f172a]` gradient, DM screenshot `maxHeightPx={360}`, wide `22rem` cap | DM layout uses `tt-messages-v2-shared-trade-card` tokens, ~300px width, screenshot max ~152px, 2-decimal P&L via `formatSignedTradeCardPnl`, compact padding |
| **Trade Rooms button invisible (Light)** | Header passed legacy `border-blue-400/30 bg-blue-500/15 text-blue-200` | `tt-v2-btn-secondary` on link + default in `MessagesTradeRoomsLink` |

## UI / UX (06A.2)

1. Composer — semantic top border, ~12px padding (`p-3`), independent message scroll preserved.
2. Plus attach menu — compact menu above composer (`tt-messages-v2-portaled-menu`), desktop only; mobile retains sheet.
3. Shared trade — V2 surfaces in Light/Dark/OG; View trade uses `tt-v2-btn-secondary`.

## Verification matrix

| Check | Agent |
|-------|-------|
| `tsc` / ESLint on touched paths | See command output below |
| Authenticated browser RTV (composer, picker, voice, themes) | **Not run** |
| Mobile / sidebar collapsed | **Not run** |
| iOS native composer | **Unchanged** (native branch without `messagesV2Chrome`) |

## Files (primary)

- `app/components/DmStyleComposer.tsx`
- `app/(app)/messages/[id]/page.tsx`
- `app/(app)/messages/messagesV2Canvas.css`
- `app/components/SharedTradeMessageCard.tsx`
- `app/components/messages/MessagesTradeRoomsLink.tsx`

## Preserved (unchanged)

Message payloads, Supabase/RLS/RPCs, realtime, IMP-06A.1 inbox previews and immediate shared-trade rendering, native iOS webview composer branch.

## Stop line

No commit, push, or deploy — **PO visual review**.