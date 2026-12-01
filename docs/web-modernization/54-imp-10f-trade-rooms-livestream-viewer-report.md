# IMP-10F — Trade Rooms Livestream Viewer and Broadcast Chat

**Status:** Implemented — awaiting PO visual **and functional** review  
**Date:** 2025-12-01  
**Builds on:** [53-imp-10e](./53-imp-10e-trade-rooms-general-voice-report.md), IMP-10B–10D

## Objective

Viewer-facing livestream presentation and broadcast chat aligned with native iOS V1.1 and Web V2 semantics. **No** changes to `tradeRoomBroadcastStore` ownership, token routes, OBS ingress, or General Voice store.

OBS host setup depth remains **IMP-10G**.

## Native inventory (summary)

| Area | Native | Web (preserved + V2) |
|------|--------|----------------------|
| Discover live in room | Room broadcast coordinator status | `fetchTradeRoomBroadcastRoomStatus` + compact panel bar |
| Watch / leave | Viewer studio + mini | `TradeRoomBroadcastViewerStudioChrome`, `TradeRoomBroadcastGlobalChrome` |
| Video | Bounded player, aspect ratio | Studio shell `aspect-video`; workspace slot `max-h-[min(40vh,360px)]` |
| Broadcast chat | Separate from room channels | LiveKit data channel via `tradeRoomBroadcastStore` chat slice |
| Reactions | Floating + chat badges | Unchanged store paths |
| Hand raise | Interactive state poll | `toggleTradeRoomBroadcastRaisedHand` |
| Invite to speak | Banner + conversation join | `TradeRoomBroadcastSpeakInviteBanner`, join/leave conversation |
| Moderation | Host/mod menus | `TradeRoomLiveParticipantModerationMenu`, `postBroadcastModeration` |
| PiP / mini | Native corner player | Web `studioPresentation === "mini"` + mobile persistent bar |
| Voice overlap | Leave GV before stream mic | `generalVoiceOverlapWarning` unchanged |

## Confirmed web gaps (pre-IMP-10F)

| ID | Gap | Mitigation |
|----|-----|------------|
| TR-F-001 | Broadcast chat full-width gray rows / glass | V2 bubbles (`dmMessageBubbleShellClass`), semantic `tt-broadcast-chat-*` |
| TR-F-002 | Chat always force-scroll | Stick-to-bottom only when within ~72px of end |
| TR-F-003 | Panel bar unreadable in Light | `tt-broadcast-panel-bar`, live/prep pills, watch button tokens |
| TR-F-004 | Idle bar reserved video height | Unchanged bounded slot; bar only when `showPanel` |
| TR-F-005 | Host identity weak in workspace | Host avatar + @username on live bar |
| TR-F-006 | Studio/sidebar zinc glass | `tt-broadcast-studio-shell`, sidebar tabs/rows tokens |

**Not in scope (IMP-10G / browser limits)**

- OBS credential UI overhaul
- Native PiP API wrapper (browser `document.pictureInPicture` partial / undocumented)
- Background tab audio parity

## Architecture preservation

- **Store:** `lib/livekit/client/tradeRoomBroadcastStore.ts` — no new competing manager
- **Hooks:** `useTradeRoomBroadcast()` external store only
- **Separation:** `room_messages` vs broadcast chat messages unchanged
- **General Voice:** `tradeRoomLiveVoiceStore.ts` **not modified** in this package
- **Tokens / BFF:** Existing `/api/livekit/broadcast/*` paths only

## Viewer presentation changes

| Surface | Change |
|---------|--------|
| `TradeRoomBroadcastPanel` | V2 bar, host avatar, semantic CTAs (Watch / Go Live / Leave) |
| `TradeRoomBroadcastStudioShell` | Semantic shell chrome; video area stays dark |
| `TradeRoomBroadcastViewerStudioChrome` | Mini player `tt-broadcast-viewer-mini` |
| `BroadcastListenControls` | `tt-broadcast-listen-btn` |
| `TradeRoomBroadcastHostSidebar` | Tab + participant row tokens |
| `app/broadcastV2Canvas.css` | Global broadcast semantic classes |

## Broadcast chat changes

| Item | Detail |
|------|--------|
| Layout | Incoming/outgoing alignment; compact text bubbles |
| Media | Trade/image outside bubble shell when attached |
| Composer | `tt-broadcast-chat-field`, `tt-v2-btn-primary` send |
| Scroll | Smart stick-to-bottom |
| Reactions | Existing `BroadcastChatMessageReactionBadges` |

## Participant permission matrix (unchanged contracts)

| Action | Host | Mod (watching) | Viewer |
|--------|------|----------------|--------|
| Chat send | ✓ | ✓ | ✓ (if connected) |
| React | ✓ | ✓ | ✓ |
| Raise hand | ✓ | ✓ | ✓ |
| Invite speak | ✓ | ✓ (policy) | — |
| Force mute / remove | ✓ | ✓ (`canActOnTarget`) | — |
| Hand dismiss | ✓ | ✓ | — |

Server/LiveKit authorization unchanged.

## Connection ownership and lifecycle

- Join/leave/discriminator remains in broadcast store (`voiceEpoch`-style guards already present for voice; broadcast uses existing busy flags and session ids)
- Video element binding via `syncTradeRoomBroadcastViewerVideoElement` — not tied to React remount of message list
- Channel switch / Room Info: no store changes; playback expected to persist (RTV required)

## General Voice isolation

No edits to voice store. Overlap warning still sourced from broadcast snapshot. PO should verify simultaneous GV + broadcast in RTV.

## Browser limitations (documented)

- Autoplay requires gesture / “Enable sound” flows (`resumeTradeRoomBroadcastPlayback`)
- Volume slider hidden when `mediaElementVolumeIsAdjustable` false
- No guaranteed background playback when tab inactive
- PiP varies by browser; mini player is primary web minimize pattern

## Verification matrix

| Check | Result |
|-------|--------|
| `tsc --noEmit` (broadcast components) | **Pass** (filtered) |
| `tradeRoomBroadcastStore.test.ts` / contract tests | **Not re-run** (no store edits) |
| ESLint | **Not run** |
| `npm run build` | **Not run** |
| Authenticated RTV (watch, chat, hand, invite, GV+broadcast) | **Not run** |
| Cross-platform web viewer + iOS host | **Not run** |

## Remaining blockers

| ID | Item |
|----|------|
| TR-F-007 | Full native PiP parity |
| ~~TR-F-008~~ | ~~OBS host UX (IMP-10G)~~ | **Addressed** [55-imp-10g](./55-imp-10g-trade-rooms-obs-hosting-report.md) |

## Protected-path confirmation

No iOS, Supabase, RLS/RPC, LiveKit infra, OBS credential generation, flags, or `tradeRoomLiveVoiceStore` changes.

## Readiness for IMP-10G

Viewer + broadcast chat V2 ready for PO review; OBS hosting modernization is **IMP-10G** ([55-imp-10g](./55-imp-10g-trade-rooms-obs-hosting-report.md)).

**No commit, push, or deploy.**