# IMP-10D — Trade Rooms Room Info, Favorites and Management

**Status:** Implemented — awaiting PO visual review  
**Date:** 2025-12-01  
**Builds on:** [51-imp-10c](./51-imp-10c-trade-rooms-messaging-report.md), [49-imp-10b](./49-imp-10b-trade-rooms-workspace-report.md)

## Scope delivered

| Area | Change |
|------|--------|
| Room Info | Header **Info** opens `TradeRoomInfoDrawer` (desktop ~420px right overlay; mobile full-screen). No fourth column; room/channel/scroll unchanged |
| Hierarchy | Avatar, name, visibility + member count, expandable description, collapsible trading rules, owner row, members preview, invite share/copy, feed post, notifications, settings (owner), leave |
| Favorites | `room_members.is_favorited` via `setTradeRoomFavorited`; optimistic toggle; sidebar sort `sortMemberRoomsWithFavorites` (native `TradeRoomFavoriteOrdering`); star in sidebar + drawer + conversation overflow |
| Member moderation UX | `TradeRoomMemberRowMenu` (⋮); confirm copy includes `@username`; semantic V2 manage-members modal shell |
| Channel modals | Create / edit channel via `TradeRoomV2ModalShell` + semantic fields |
| Member stats | `loadMemberStats` for **all** joined members (not owner-only) for header + Room Info count |

## Native inventory (authoritative)

| Native surface | Web IMP-10D |
|----------------|-------------|
| `RoomInfoView` card rows | `TradeRoomInfoDrawer` sections |
| `TradeRoomFavoritesStore` + `TradeRoomFavoriteAction` | Page `favoriteRoomIds` + `lib/tradeRoomFavorites.ts` (server column `is_favorited`) |
| `TradeRoomFavoriteOrdering` | `lib/tradeRoomFavoriteOrdering.ts` |
| Conversation overflow Favorite | `TradeRoomConversationOverflowMenu` + drawer star |
| Room settings / manage | Existing `ManageTradeRoomModal` + `openManageRoomPanel` (from drawer) |
| Members / bans | Existing `loadManageMembers` + V2 modal refresh |
| Report room | **Not wired** — web `ContentReport` flow not attached (see blockers) |

## Favorite persistence and synchronization

- **Storage:** existing `room_members.is_favorited` (migration `20261116163000_trade_room_member_favorites.sql`); no new table/RPC.
- **Hydrate:** `fetchMemberRoomsForSidebar` embeds `is_favorited` → `favoritedRoomIds` on room list refresh.
- **Toggle:** optimistic Set + sidebar reorder; rollback on Supabase error.
- **Leave room:** favorite id removed locally; membership `left_at` unchanged server contract.
- **Cross-platform:** same column as iOS — persists per viewer membership; not a separate global store.

## Permission matrix (UI exposure)

| Action | Owner | Moderator | Member |
|--------|-------|-----------|--------|
| Room Info | Yes | Yes | Yes |
| Favorite | Yes | Yes | Yes (member row required) |
| Trading rules / description | Read | Read | Read |
| Manage members / bans | Yes | Yes (policy) | No — preview list only |
| Room settings modal | Yes | No | No |
| Channel create/edit | Owner paths (existing) | — | — |
| Mod ⋮ (promote/ban/remove) | Yes | Per `canActOnMember` | Hidden |

Server enforcement unchanged.

## Reused components / libs

- `ExpandableText`, `ProfileAvatarLink`, `ProfileUsernameLink`, `StorageImage`
- `DropdownMenu` (overflow + member row menus)
- `RoomNotificationSettingsSheet` (unchanged entry)
- `ManageTradeRoomModal`, existing moderation handlers in `page.tsx`

## Appearance

- Drawer + modals: `var(--tt-surface-raised)`, `var(--tt-border)`, `var(--tt-text*)`; removed glass/backdrop-blur on channel + manage-member overlays under Trade Rooms V2 scope.
- Header icon sizing from IMP-10C.1 retained.

## State / lifecycle

Opening/closing Room Info does **not** alter: voice/broadcast connection, selected room/channel, message subscriptions, or composer draft. Drawer is local UI state only.

## Protected path confirmation

No changes to: iOS, Supabase schema/migrations/RLS/RPC, feature flags, LiveKit, realtime architecture, global shell, unrelated packages.

## Verification matrix

| Check | Result |
|-------|--------|
| `node --test lib/tradeRoomFavoriteOrdering.test.ts` | **Pass** |
| `node --test lib/roomMessageMenuPermissions.test.ts` | **Pass** (regression) |
| `tsc --noEmit` (Trade Rooms / community touched paths) | **Pass** (filtered) |
| ESLint (new components) | **Not run** (timeboxed) |
| `npm run build` | **Not run** |
| Authenticated RTV (Info, favorite reload, mod actions, voice during drawer) | **Not run** — PO required |
| Cross-platform favorite sync spot-check | **Not run** |

## Remaining blockers / deferrals

| ID | Item |
|----|------|
| TR-D-001 | Native **Report Room** row — needs web content-report presenter wiring (out of scope protection) |
| TR-D-002 | `ManageTradeRoomModal` legacy internal fields — still functional; full semantic token pass optional in Pass 2 |
| P3-TR-001 | `backendV2.rooms` cutover unchanged |

## Readiness for IMP-10E

Room Info and favorites are unblocked for downstream work (pinned depth, explore polish, presence/broadcast UI) once PO signs off visually.

**No commit, push, or deploy.**