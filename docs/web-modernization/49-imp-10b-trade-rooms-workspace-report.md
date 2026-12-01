# IMP-10B — Trade Rooms Web V2 Workspace, Navigation and Appearance

**Status:** Implemented — **awaiting product owner visual review**  
**Date:** 2025-12-01  
**Builds on:** [48-imp-10a](./48-imp-10a-trade-rooms-preflight-report.md)

## Summary

Pass 1 Trade Rooms desktop workspace modernization: preserved three-column layout (rooms · channels · conversation), introduced scoped `[data-tt-trade-rooms-v2]` semantic surfaces, extracted presentation components from `app/community/page.tsx` without moving voice/broadcast/realtime/mutation logic, and fixed JSX + hydration guard regressions introduced mid-implementation.

**Flags unchanged:** `backendV2.rooms`, `backendV2.roomPresence` — not enabled.

---

## Work recovered from prior agent

| Item | State when resumed |
|------|---------------------|
| `tradeRoomsV2Canvas.css` | Created, partial legacy overrides |
| `TradeRoomsV2Workspace`, `TradeRoomsSidebar`, `TradeRoomChannelsSidebar`, `TradeRoomWorkspaceHeader` | Created, wired in page |
| `tradeRoomsV2Chrome.ts` | Header/mobile action tokens |
| `layout.tsx` | Imports canvas CSS |
| `page.tsx` extraction | **Broken JSX** (unclosed `section`, orphan `</div>`, missing stack close) |
| TypeScript | Multiple prop type mismatches |
| IMP-10B report / playbook / progress | Not started |

---

## Work completed in continuation

1. **JSX structure** — Restored valid tree: extra `</div>` for conversation stack (4800 + 4933), removed orphan `</div>` before wizard, closed `section` / `TradeRoomsV2Workspace`.
2. **Types** — `fetchLiveKitVoiceToken` return type aligned with `TradeRoomGeneralVoiceSidebarRow`; mobile room select uses `TradeRoomsSidebarRoom`; `ShareRoomMenu` gets `inviteLink ?? ""`.
3. **Layout** — Desktop channels column promoted to sibling of main pane (`tt-trade-rooms-v2-main-section` row: channels + conversation). Primary pane class `tt-trade-rooms-v2-primary-pane`.
4. **Composer** — `[data-tt-dm-composer]` + `tt-trade-rooms-v2-composer-anchor` (shrink-0, semantic border).
5. **Broadcast** — `tt-trade-rooms-v2-broadcast-slot` max-height `min(40vh, 360px)` (no permanent reserve when empty).
6. **Hydration** — Generation guard before legacy `fetchRoomMessages` when session cache hit (`roomLoadGenRef`) — stale apply mitigation (source-confirmed).
7. **Canvas CSS** — Message stack, composer anchor, primary pane, portaled dialog hook class.

---

## Component boundaries

| Component | Path | Owns | Does not own |
|-----------|------|------|----------------|
| `TradeRoomsV2Workspace` | `app/components/tradeRooms/TradeRoomsV2Workspace.tsx` | `data-tt-trade-rooms-v2`, page shell, `md:flex-row` workspace | State, RT, LiveKit |
| `TradeRoomsSidebar` | `TradeRoomsSidebar.tsx` | Room list UI, mobile collapse, discover cards | Room fetch, unread mutations |
| `TradeRoomChannelsSidebar` | `TradeRoomChannelsSidebar.tsx` | Desktop channel + voice row presentation | `loadRoomSectionViaBootstrap`, voice store |
| `TradeRoomWorkspaceHeader` | `TradeRoomWorkspaceHeader.tsx` | Desktop header actions (`tt-v2-btn-secondary`) | Moderation modals, manage room |
| `CommunityContent` | `app/community/page.tsx` | All handlers, stores, effects, messaging, modals | — |

**IMP-10C / 10D hooks:** Extract message list / Room Info drawer into col-3 without touching `tradeRoomLiveVoiceStore` / `tradeRoomBroadcastStore`.

---

## Desktop layout (preserved)

```
[data-tt-trade-rooms-v2]
  └─ shell (md:flex-row)
       ├─ Col1 TradeRoomsSidebar (clamp 220–260px)
       ├─ Col2 TradeRoomChannelsSidebar (clamp 180–220px) — when in room, !needsJoin
       └─ Col3 section.tt-trade-rooms-v2-primary-pane
            ├─ WorkspaceHeader (md)
            ├─ broadcast slot (bounded)
            ├─ scrollable chat
            └─ anchored composer
```

Discover view fills Col3 only (no channel column).

---

## Appearance

- Removed route-level **gradient/glass** shell from community wrapper; workspace uses `--tt-page`, `--tt-surface`, `--tt-border`.
- Room rows: `tt-trade-rooms-v2-room-row` (+ selected / owned) — Messages-inbox parity pattern.
- Channel rows: semantic selected/hover tokens.
- Scoped overrides for legacy Tailwind glass utilities still present in message/modal markup (full token pass deferred to IMP-10C modals).

**Not migrated in 10B (intentional):** Send-trade inline modal, manage room modals, member moderation sheets — still legacy glass classes; use `tt-trade-rooms-v2-portaled-dialog` in follow-ups.

---

## Navigation & hydration

**Preserved:** URL `?room=`, `?section=`, `?message=`, `?live=`; `openMobileWebTradeRoom`; `loadRoomSectionViaBootstrap`; `subscribeCommunityRoomLiveChannel` (no presence option); unread via `communityRoomUnread`.

**Correction:** `if (cancelled || loadGen !== roomLoadGenRef.current) return` before async `fetchRoomMessages` on legacy cached-section path.

**Not changed:** Bootstrap flag path, RPC cutover, new stores.

---

## Voice & broadcast lifecycle protection

- No edits to `tradeRoomLiveVoiceStore.ts`, `tradeRoomBroadcastStore.ts`, LiveKit BFF, or channel topic names.
- Voice token fetch passed through unchanged callback; components are presentation-only wrappers.
- `TradeRoomBroadcastPanel` / `TradeRoomGeneralVoiceSidebarRow` remain dynamically imported / used with same props as pre-10B.

---

## Remaining blockers (not 10B)

| ID | Issue | Package |
|----|-------|---------|
| TR-A-001 | Room send-trade `from("trades")` → 42501 | **IMP-10C** |
| TR-B-001 | Room Info drawer | **IMP-10D** |
| TR-B-002 | Favorite rooms | **IMP-10D** |
| Glass modals in community page | Semantic migration | **IMP-10C** / P2 |

---

## Verification

| Check | Result |
|-------|--------|
| `tsc --noEmit` (community + tradeRooms components) | **Pass** (2025-12-01) |
| ESLint (touched trade room files) | **Not run** (IDE lints clean on key files) |
| Full `npm run build` | **Not run** — workspace has concurrent unrelated WIP across repo |
| Authenticated `/community` Light/Dark/OG | **Not run — PO required** |
| Sidebar expanded/collapsed × breakpoints | **Not run** |
| Voice join / broadcast watch runtime | **Not run** |
| Rapid room switch stale content | **Not run** (guard added; RTV) |

---

## Readiness

| Next package | Ready? | Notes |
|--------------|--------|-------|
| **IMP-10C** | Yes — column split + composer anchor in place | Trade picker RPC + message module extract + modal tokens |
| **IMP-10D** | Yes — header/sidebar boundaries clear | Room Info right drawer over col-3 |

---

## Protected dependencies

No changes to: RPCs, RLS, flags, `communityRoomLiveChannel.ts` contract, `liveKitRoomName.ts`, realtime publications, OBS/voice APIs.

---

## Stop line

No commit, push, or deploy. Await PO visual review before IMP-10C.