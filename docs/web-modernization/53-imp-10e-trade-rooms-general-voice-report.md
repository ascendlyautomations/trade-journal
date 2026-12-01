# IMP-10E — Trade Rooms General Voice (Web V2)

**Status:** Implemented — awaiting PO visual **and functional** review  
**Date:** 2025-12-01  
**Builds on:** [52-imp-10d](./52-imp-10d-trade-rooms-room-info-report.md), [51-imp-10c](./51-imp-10c-trade-rooms-messaging-report.md), IMP-10A preflight

## Objective

Functional parity with native iOS V1.1 General Voice using the approved Web V2 semantic system, without changing LiveKit infrastructure, token paths, or `tradeRoomLiveVoiceStore` ownership.

## Native functionality inventory (authoritative)

| Area | Native (`RoomLiveVoiceCoordinator`, `RoomLiveVoiceBar`, `RoomLiveVoiceMembersView`) | Web after IMP-10E |
|------|-------------------------------------------------------------------------------------|-------------------|
| One voice channel / room | `tt/{roomId}/voice` via shared naming | Unchanged — `liveKitRoomName` + store |
| Join / leave | Coordinator + token fetch | `joinTradeRoomLiveVoice` / `leaveTradeRoomLiveVoice` |
| Mute / listen-only | Stage vs open; moderator mute | `setTradeRoomLiveVoiceMuted`, `micPublishRestricted` |
| Participants | Sorted list, speaking + muted icons | `TradeRoomGeneralVoiceParticipantList` |
| Speaking indicators | Waveform icon | `AudioLines` + subtle avatar outline (no layout reflow) |
| Moderation | Mute, disconnect, stage promote/demote | `TradeRoomLiveParticipantModerationMenu` (unchanged contracts) |
| Persistent chrome | Tab shell + `LiveVoiceTopSessionChrome` | Desktop `TradeRoomLiveVoiceChromeHost`; mobile `TradeRoomMobileSessionChromeStack` |
| Cross-room | Engaged session while browsing | Sidebar banner + join guard; floating bar navigate-to-room |
| Broadcast overlap | Block mic overlap errors | Unchanged `generalVoiceOverlapWarning` in broadcast store |

## Web gaps identified (pre-IMP-10E)

| ID | Gap | Resolution |
|----|-----|--------------|
| TR-E-001 | Sidebar showed join chip only — no in-channel roster/controls | `TradeRoomGeneralVoiceSidebarSection` |
| TR-E-002 | Emerald/zinc glass on join + floating bar (Light unreadable) | Semantic tokens + `generalVoiceV2Canvas.css` |
| TR-E-003 | Speaking state only on floating bar; sidebar unaware | Participant hook scoped to sidebar section |
| TR-E-004 | Join allowed while connected elsewhere without explanation | Disabled join + copy + cross-room banner |
| TR-E-005 | Member count in header owner-only | Fixed in 10D (`loadMemberStats` for all members) |

**Not claimed / unchanged**

- Web background audio parity (browser limits)
- Live Activity / Dynamic Island (iOS-only)
- Deafen / output device picker (no web implementation surfaced)
- Same-account `LiveRealtimeSessionGuard` beyond existing broadcast guard + epoch in store

## Connection ownership (preserved)

- **Single global store:** `lib/livekit/client/tradeRoomLiveVoiceStore.ts`
- **Stable vs participant subscribers:** conversation uses `useTradeRoomLiveVoiceStableConnection`; sidebar/bar use participant channel only in dedicated components
- **Lifecycle:** `voiceEpoch`, `isBusy`, leave-in-flight; join leaves prior room before connect; sign-out via `TradeRoomLiveVoiceSessionGuard`
- **Room name:** `tradeRoomSharedLiveVoice` + `liveKitRoomName` — not modified

## UI / component changes

| Component | Role |
|-----------|------|
| `TradeRoomGeneralVoiceSidebarSection` | Channel sidebar: heading, presence, roster, mic/leave, cross-room state |
| `TradeRoomGeneralVoiceParticipantList` | Shared participant rows + moderation menus |
| `TradeRoomGeneralVoiceConnectedControls` | Status line, mute, leave, enable audio |
| `TradeRoomGeneralVoiceParticipantAvatar` | Avatar stack + speaking outline |
| `TradeRoomLiveVoiceBar` | V2 refactor; reuses list + controls |
| `TradeRoomLiveVoiceJoinButton` | V2 join + errors + other-room guard |
| `lib/livekit/client/tradeRoomGeneralVoiceConnectionLabel.ts` | Shared status strings |

## Permission matrix (voice moderation UI)

Unchanged server contracts. UI shows `TradeRoomLiveParticipantModerationMenu` when:

- `moderationCtx.roomId === voice.session.roomId`
- Viewer `canModerateRoom` or `canManageRoom`
- `moderationUiCanActOnMember` for target

Stage rooms (`voice_stage`): promote/demote + force mute + disconnect. Open voice: force mute + disconnect.

**Invite to speak (General Voice):** native stage semantics only — not a separate RPC in open voice; broadcast invite remains on stream surface only.

## Navigation persistence

- No changes to store lifecycle: channel switch, Room Info, management modals, and composer **do not** mount/unmount the LiveKit `Room` instance
- Participant UI is presentational; connection owned by module singleton
- Viewing another Trade Room while connected shows **Connected in {room}** with Go to room / Leave voice

## Broadcast isolation

No changes to `tradeRoomBroadcastStore`, OBS paths, or overlap warning logic. Mic controls remain in voice store only.

## Root causes and prevention

| Issue | Cause | Prevention |
|-------|-------|------------|
| Light mode unreadable voice | Hardcoded emerald/zinc on join + bar | Playbook: voice chrome uses `--tt-*` tokens; global `generalVoiceV2Canvas.css` |
| Conversation rerender on speak | Subscribing full store on `page.tsx` | Keep stable hook on page; participant hook only in voice UI |
| Wrong moderation target | Stale row selection | Menus keyed by `p.identity`; confirm flows unchanged |

## Verification matrix

| Check | Result |
|-------|--------|
| `tradeRoomGeneralVoiceConnectionLabel.test.ts` | **Pass** |
| `tradeRoomLiveVoiceStore.test.ts` | **Pass** |
| `tsc --noEmit` (voice paths) | **Pass** (filtered) |
| ESLint | **Not run** |
| `npm run build` | **Not run** |
| Authenticated RTV (join, mute, channel switch, Room Info, broadcast+voice) | **Not run** |
| Cross-platform web+iOS same channel | **Not run** |
| Microphone deny / reconnect / rapid join | **Not run** |

## Remaining blockers

| ID | Item |
|----|------|
| TR-E-006 | Deafen / output route — no supported web control; document browser limits |
| TR-E-007 | Full `LiveRealtimeSessionGuard` voice parity doc — rely on existing store epoch + broadcast guard |

## Protected-path confirmation

No changes to: iOS, Supabase, RLS/RPC, LiveKit infra, token generation, flags (`backendV2.rooms` / `roomPresence` unchanged), OBS/LiveKit broadcast APIs.

## Readiness for IMP-10F

General Voice sidebar + persistent chrome are ready for broadcast/viewer package work once PO signs off. Livestream/OBS depth remains IMP-10F+.

**No commit, push, or deploy.**