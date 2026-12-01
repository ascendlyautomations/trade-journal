# IMP-10C — Trade Rooms Messaging, Shared Components and Workspace Refinement

**Status:** Implemented — awaiting PO visual review (includes **IMP-10C.1** alignment / icon fixes)  
**Date:** 2025-12-01  
**Builds on:** [49-imp-10b](./49-imp-10b-trade-rooms-workspace-report.md), IMP-06A.4–06A.6 (Messages composer, reactions, send-trade)

## Scope delivered

| Area | Change |
|------|--------|
| Room header | Compact **Bell / BellOff**, **Info**, **More** overflow; member meta for all members; actions match native member menu where web-supported (no Favorite in 10C) |
| Channel row | **Megaphone** on announcement channels; owner **⋮** → Channel Settings (no pencil emoji) |
| General Voice | Semantic classes in `tradeRoomsV2Canvas.css` (Light/Dark/OG readable) |
| Broadcast idle | `tt-trade-rooms-v2-broadcast-idle` semantic row |
| Reactions | Bubble-attached **v2** chips; **compact** add-reaction (picker only, no permanent quick emoji row) |
| Composer | `messagesV2Chrome` + `shift-newline` + scoped composer token CSS |
| Send trade **TR-A-001 / P1-TR-001** | `loadDmTradePickerRows` + `DmSendTradePickerModal` (no `from("trades")`) |
| Message surfaces | `tt-trade-rooms-v2-message-card` scoped token overrides |

## Preserved (per package rules)

- Three-column workspace, scroll, bottom composer anchor  
- LiveKit voice/broadcast behavior and APIs  
- Room message mutations, moderation, pin, realtime  
- `backendV2.rooms` / `roomPresence` flags unchanged  
- iOS native, database, RLS/RPC  
- Messages routes unchanged  

## Confirmed root causes

| ID | Cause | Fix |
|----|-------|-----|
| TR-A-001 | Room picker used revoked `trades` SELECT (42501) | Reused **`rpc_v1_trades_owner_rows`** via `loadDmTradePickerRows` |
| Light unreadable voice | Hardcoded `text-emerald-100` / `border-white/10` on sidebar row | Token-scoped `.tt-trade-rooms-v2-general-voice-*` |
| Expanded reaction row | `attachToBubble={nativeIos && …}` false on web → full `MessageReactionQuickRow` under every bubble | `attachToBubble={messageCanReact}` + `pickerStyle="compact"` |
| Legacy composer | `DmStyleComposer` without `messagesV2Chrome` in community | Parity with Messages IMP-06A.2 |

## New / reused components

| Component | Role |
|-----------|------|
| `TradeRoomConversationOverflowMenu` | Native-parity overflow (share, copy, feed post, settings/moderate, notifications, leave) |
| `TradeRoomChannelRowMenu` | Owner channel settings entry |
| `DmSendTradePickerModal` | Portaled send-trade UI |
| `loadDmTradePickerRows` | Authorized trade list |
| `RoomMessageFooter` + `MessageReactionChips` | `messagesV2`, compact picker |

## Deferred (IMP-10D+)

- ~~Room Info right drawer~~ → **IMP-10D** ([52-imp-10d](./52-imp-10d-trade-rooms-room-info-report.md))  
- ~~Favorite room toggle~~ → **IMP-10D**  
- ~~Full owner **Room Info** for non-owner members~~ → **IMP-10D**  
- `backendV2.rooms` cutover (P3-TR-001)  
- Broadcast viewer/OBS depth (IMP-10F / 10G)  
- Mobile channel strip glass cleanup (P2-TR-002 partial)

## Verification matrix

| Check | Result |
|-------|--------|
| `tsc --noEmit` (community + tradeRooms + footer/chips) | **Pass** (filtered; no new errors in touched paths) |
| ESLint (touched files only) | **Run** — pre-existing `any` / hook warnings in `page.tsx`; no new blocking issues in new components |
| `npm run build` | **Not run** (branch has unrelated WIP) |
| Authenticated send trade / reactions / composer / 3 appearances | **Not run** — PO visual RTV required |
| Production deploy | **Not run** |

## Regression scenarios (manual — not executed here)

Document for PO: text/image/trade/voice send, reactions, replies, pin/moderation, channel/room switch, notification pref, voice/broadcast session preservation, desktop/mobile.

## IMP-10C.1 — Header icons, message alignment, reaction positioning

| Issue | Root cause | Fix | Prevention |
|-------|------------|-----|------------|
| Header Lucide icons nearly invisible (Light) | `tt-v2-btn-secondary` horizontal padding (`0.875rem`) on 32px icon targets crushed glyphs | `tt-trade-rooms-v2-header-icon-btn` with `padding: 0`, 36px square, explicit `tt-trade-rooms-v2-header-icon-glyph` (18px, `stroke: currentColor`); overflow menu classes on **trigger button** not nested span | Playbook: icon-only controls need dedicated class — do not reuse full secondary button padding |
| Overflow ⋮ unreadable | DropdownMenu outer `<button>` had no chrome; icon lived on inner styled `<span>` | `triggerButtonClassName` on `DropdownMenu` + glyph as direct child | Reuse `triggerButtonClassName` for all Trade Rooms portaled menus |
| Full-width room bubbles | Group-style full-row cards | `TradeRoomV2ConversationMessage` + `dmMessageBubbleShellClass` + `max-w-[85%]` / `items-end\|start` by `user_id` | Extract message row component when aligning with Messages |
| Reactions over short message text | `MessageReactionBubbleStrip` negative overlap applied with **only** a compact picker (no summaries) | Overlap strip **only when reaction summaries exist**; picker-only row uses in-flow `mt-1` below bubble | Match DM rule: reserve `pb-5` only when summaries exist; no overlap without pills |

## IMP-10C.2 — Message overflow menu and moderation actions

| Deliverable | Notes |
|-------------|--------|
| `RoomMessageOverflowMenu` | Lucide ⋮; portaled `DropdownMenu`; gutter placement (leading=outgoing, trailing=incoming); hover/focus on desktop, always tappable on mobile |
| `lib/roomMessageMenuPermissions.ts` | Central permission matrix + `ROOM_MESSAGE_DELETE_FOR_ME_SUPPORTED = false` |
| Pin controls | Removed in-bubble pin buttons; **Pinned** badge only |
| Delete | Reuses existing `handleDeleteMessage` (`room_messages` hard delete); `ConfirmModal` when deleting another member's message |
| Mobile sheet | Pin/unpin/delete labels aligned with overflow; confirm on cross-user delete |

### Permission matrix (web, matches `roomModeration.ts`)

| Role | Own message | Other member message | Owner's message |
|------|-------------|----------------------|-----------------|
| Room owner | Pin/unpin, edit (text), delete | Pin/unpin, delete (+ confirm) | Pin/unpin, delete (+ confirm) |
| Moderator | Edit (text), delete | Delete (+ confirm) if allowed by tags | No delete |
| Member | Edit (text), delete (immediate) | **No menu** | **No menu** |

**Native parity:** iOS sets `canDeleteForMe: false` for Trade Rooms — **Delete for Me not exposed** on web (documented blocker).

**Unsupported / unchanged:** Reply remains in reaction/footer flows; no new moderation permissions; no RLS/RPC edits.

### Verification

| Check | Result |
|-------|--------|
| `tsc` (community + tradeRooms overflow) | **Pass** |
| `node --test lib/roomMessageMenuPermissions.test.ts` | **Run** (permission matrix unit cases) |
| Authenticated owner/mod/member RTV | **Not run** |

## Stop line

No commit, push, or deploy. **Await PO visual review** before IMP-10D.