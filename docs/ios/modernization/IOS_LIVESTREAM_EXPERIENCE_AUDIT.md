# TradeTraxs iOS — Livestream & Voice Experience Audit

**Phase 0 — read-only**  
**Priority:** Major modernization focus (presentation-first)  
**Infrastructure:** LiveKit Swift SDK, BFF `/api/livekit/*`, Supabase RPCs where noted — **do not replace** for visual refresh.

---

## Executive summary

The native app already implements **sophisticated in-app live multitasking**:

- **Broadcast viewing** via `RoomBroadcastCoordinator` with presentation modes `off` | `mini` | `expanded`
- **Draggable floating mini-player** on the tab shell (`BroadcastFloatingMiniPlayerOverlay`)
- **General voice rooms** via `RoomLiveVoiceCoordinator` with **persistent bottom chrome** across tabs
- **OBS-only broadcasting** on iOS (`TradeRoomObsBroadcastController`); browser-hosted streams are consumed as viewer
- **Session mutex** (`LiveRealtimeSessionGuard`) preventing conflicting voice/watch/host states
- **Live Activities** + widget extension for voice and broadcast

Gaps vs premium consumer apps are primarily **visual polish** (materials, control layout, chat ergonomics, speaker indicators) and **system PiP** (not implemented — would be a **new AVFoundation + LiveKit pipeline**, not a skin change).

---

## Architecture diagram

```mermaid
flowchart TB
  subgraph shell [MainTabShellView]
    Mini[BroadcastFloatingMiniPlayerOverlay]
    VoiceBar[RoomLiveVoiceBar]
    WatchSheet[tradeRoomBroadcastViewerSheet]
    SwitchOverlay[LiveRealtimeSessionSwitchOverlay]
  end

  subgraph coord [Coordinators]
    RBC[RoomBroadcastCoordinator.shared]
    RLVC[RoomLiveVoiceCoordinator.shared]
    OBS[TradeRoomObsBroadcastController.shared]
    Guard[LiveRealtimeSessionGuard]
  end

  subgraph network [Backend]
    BFF[LiveKitBroadcastClient / LiveKitTokenClient]
    LK[LiveKit Room]
    RPC[Supabase RPCs]
  end

  shell --> coord
  RBC --> BFF --> LK
  RLVC --> BFF --> LK
  OBS --> BFF
  RBC --> RPC
  Guard --> RBC
  Guard --> RLVC
  Guard --> OBS
```

---

## Key files (by concern)

### Coordinators and policy

| File | Responsibility |
|------|----------------|
| `Features/TradeRooms/Live/RoomBroadcastCoordinator.swift` | Viewer + OBS preview rooms, chat buffer, presentation, teardown |
| `Features/TradeRooms/Live/RoomLiveVoiceCoordinator.swift` | General voice join/leave, mic, members |
| `Features/TradeRooms/Live/TradeRoomObsBroadcastController.swift` | OBS lifecycle (idle → preparing → livePublic) |
| `Features/TradeRooms/Live/LiveRealtimeSessionGuard.swift` | Single active realtime mode |
| `Features/TradeRooms/Live/LiveRealtimeSessionConflictPolicy.swift` | Conflict rules + tests |
| `Features/TradeRooms/Live/LiveRealtimeSessionSwitchGate.swift` | User confirmation when switching sessions |
| `Features/TradeRooms/Live/BroadcastStreamEndPolicy.swift` | Ended / removal / connection lost UX |

### BFF clients

| File | Endpoints |
|------|-----------|
| `Data/LiveKit/LiveKitBroadcastClient.swift` | `/api/livekit/broadcast/*` (status, token, OBS, moderate, chat state) |
| `Data/LiveKit/LiveKitTokenClient.swift` | Voice token, presence |
| `Data/LiveKit/LiveKitBroadcastInteractiveState.swift` | Interactive/moderation state models |

### Video rendering

| File | Role |
|------|------|
| `LiveKitBroadcastVideoView.swift` | UIKit LiveKit `VideoView` bridge |
| `BroadcastProgramVideoSurface.swift` | Single active renderer attachment |
| `BroadcastBrowserProgramVideo.swift` / `BroadcastObsProgramVideo.swift` | Track selection by source |
| `BroadcastProgramVideoRecovery.swift` | Hidden renderer when surface detached |
| `BroadcastStreamZoomableVideoView.swift` | Pinch/zoom in watch UI |
| `BroadcastPlaybackLevel.swift` | Volume/gain |

### Viewer UI

| File | Role |
|------|------|
| `RoomBroadcastWatchView.swift` | Full watch experience (chat, reactions, controls) |
| `TradeRoomBroadcastViewerSheet.swift` | Sheet presentation |
| `BroadcastViewerPresentation.swift` | `off` / `mini` / `expanded` |
| `BroadcastFloatingMiniPlayerView.swift` | Floating player chrome |
| `RoomBroadcastStudioVideoSection.swift` | Video layout |
| `RoomBroadcastChatTypingMiniPlayer.swift` | Corner video while typing |
| `BroadcastViewerJoinAccessGate.swift` | Entitlement/session access |

### Host / OBS UI

| File | Role |
|------|------|
| `TradeRoomStartStreamSheet.swift` | Start flow (OBS-only on iOS) |
| `TradeRoomObsLiveManageStreamView.swift` | Manage stream, host chat |
| `RoomBroadcastStudioHostSidebar.swift` | Host tools |
| `RoomBroadcastHostModerationControls.swift` | Moderation |
| `BroadcastObsConnectedOverlay.swift` | OBS connected state |

### Chat and signaling

| File | Role |
|------|------|
| `BroadcastChatSignaling.swift` | Data channel topics |
| `RoomBroadcastStudioChatPane.swift` / `RoomBroadcastChatRow.swift` | Chat UI |
| `BroadcastChatReactionSignaling.swift` / `BroadcastChatReactionStrip.swift` | Reactions |
| `BroadcastChatCompactTradeCard.swift` | Trade share in chat |
| RPC `rpc_v1_broadcast_chat_register_trade_share` in coordinator | Trade card registration |

### Voice UI

| File | Role |
|------|------|
| `RoomLiveVoiceBar.swift` | Compact controls above tab bar |
| `RoomLiveVoiceControlsSheet.swift` | Full controls |
| `RoomLiveVoiceMembersView.swift` | Member list |
| `TradeRoomLiveVoiceAudioSession.swift` | AVAudioSession + LiveKit AudioManager |

### Shell integration

| File | Role |
|------|------|
| `Core/Navigation/Shell/MainTabShellView.swift` | Sheets, mini-player, overlays |
| `LiveVoiceTabShellLayout.swift` | Bottom safe-area insets for bars |
| `RoomBroadcastBar.swift` | Pending join banner |
| `BroadcastChromeVisibility.swift` | When to show bars (OBS host bar currently disabled) |
| `LiveBroadcastDiscoverySessionStore.swift` | Feed/explore “live now” polling |

### Live Activities

| File | Role |
|------|------|
| `TradeTraxsLiveBroadcastLiveActivityManager.swift` | Broadcast activity lifecycle |
| `TradeTraxsLiveVoiceLiveActivityManager.swift` | Voice activity lifecycle |
| `TradeTraxsLiveVoiceWidget/*` | Widget UI (separate color palette) |

---

## Host vs viewer

| Persona | Entry points | UI | LiveKit role |
|---------|--------------|-----|--------------|
| **Viewer** | Feed live row, explore, room live controls | Expanded sheet + optional mini-player | Subscribe, open-voice join/leave conversation tokens |
| **OBS host** | Room start stream | Manage sheet, preview room | Publish via OBS ingress; preview connection |
| **Voice participant** | Room voice button | Bottom bar + sheet | Voice room connection (separate from broadcast) |

**Product constraint (preserve):** iOS does not host browser/camera broadcast; web hosts browser streams.

---

## Connection and state UX

| State | User-visible signal | Implementation |
|-------|---------------------|----------------|
| Connecting | Status label | LiveKit `connectionState` + coordinator flags |
| Reconnecting | Banner/label | LiveKit reconnect |
| Listening / in conversation | Open-voice modes | BFF join/leave conversation |
| Stream ended | `BroadcastStreamEndedOverlay` | Server poll + policy |
| Removed / connection lost | Dedicated overlays | Classification helpers + tests |
| Session switch | `LiveRealtimeSessionSwitchOverlay` | `LiveRealtimeSessionSwitchGate` |

---

## Chat integration

- **Transport:** LiveKit data channels (not trade-room text channels)
- **Trade room text** remains in `RoomConversationViewModel` — separate from broadcast chat
- **Moderation** via BFF interactive state + in-ui controls for hosts

**Modernization opportunity:** Collapsible chat drawer, clearer typography, material-backed composer — **presentation-only**.

---

## Navigation and persistence

| Behavior | Mechanism |
|----------|-----------|
| Watch while browsing tabs | `viewerPresentation == .mini`, coordinator singleton |
| Dismiss sheet → keep stream | `minimizeViewer()` |
| Corner preference | UserDefaults `tradetraxs_broadcast_mini_player_corner_v1` |
| Deep link return | `LiveBroadcastDeepLinkHandler` (`tradetraxs://live-broadcast/...`) |
| Open live from room push | `RoomNavigationFocusStore.openLiveBroadcast` |

**Do not break:** Session teardown on logout (`teardownBroadcastParticipationForAuthenticatedSessionEnd`), foreground refresh (`AppLifecycleHandler`).

---

## Fullscreen, landscape, background

| Capability | Status |
|------------|--------|
| In-sheet fullscreen layout | Supported in watch UI |
| Zoomable video | `BroadcastStreamZoomableVideoView` |
| Landscape trading + stream | **Feasible** presentation work; verify safe areas and chart overlay separately |
| Background audio (voice) | Voice audio session handling exists |
| Background video playback | **Limited** — no system PiP |
| In-app “PiP” (corner video while typing) | **Shipped** — not AVPictureInPicture |

---

## Feasibility matrix

| Improvement | iOS 18 | Presentation-only? | Notes |
|-------------|--------|-------------------|-------|
| Floating circular media controls | Yes | **Yes** | Extend mini-player chrome |
| Expandable/collapsible live chat | Yes | **Yes** | Watch view layout |
| Modern fullscreen player | Yes | **Yes** | |
| Landscape stream + journal | Yes | **Mostly** | May need layout hooks in home screens |
| Minimized in-app player | **Shipped** | **Yes** | Polish drag/snap animations |
| Native system PiP | APIs exist | **No** | Needs AVFoundation sample buffer path + background modes + LiveKit integration |
| Animated active-speaker (voice) | Yes | **Yes** | Member tiles / LiveKit events |
| Cleaner host/moderator controls | Yes | **Yes** | OBS manage views |
| Persistent voice while navigating | **Shipped** | **Yes** | Visual refresh of `RoomLiveVoiceBar` |
| Liquid Glass on bars | iOS 26+ | **Yes** | Already gated in shell; materials on 18 |
| Re-enable OBS host tab bar (`shouldShowObsHostBar == false`) | Yes | **Yes** | Policy toggle only |
| Push-updated Live Activities | Partial | **No** | `pushType` nil in managers — backend |

---

## Presentation vs lifecycle/backend

### Presentation-only (recommended for Phase 1–2)

- Mini-player visual design (materials, shadows, progress, title typography)
- Watch sheet layout (chat split, reaction placement, loading skeletons)
- Voice bar and controls sheet iconography and spacing
- Stream overlays (ended, lost connection) copy and illustration
- Active speaker highlights
- Host sidebar tab styling

### Mixed (UI + coordinator timing)

- Program video surface handoff optimization (fewer recovery cycles)
- Stronger reconnect UX (copy + retry affordances)
- Chat expand/collapse tied to keyboard — uses existing keyboard helpers

### Lifecycle / backend (defer unless product mandates)

- **AVPictureInPicture** for LiveKit
- **Background video** when app suspended
- **In-app browser broadcast host** on iOS
- **Live Activity push** updates
- Replacing LiveKit with another SFU

---

## Tests (existing safety net)

Representative unit tests under `Tests/TradeTraxsTests/`:

- `BroadcastChromeVisibilityTests`, `BroadcastMiniPlayerLayoutTests`
- `BroadcastProgramVideoPresentationTests`, browser/OBS program video tests
- `BroadcastStreamEndPolicyTests`, `BroadcastViewerJoinAccessGateTests`
- `LiveRealtimeSessionObsHostPublicWatchContinuationTests`
- `RoomLiveVoiceCoordinatorLeaveTests`, `TradeRoomLiveVoiceAudioSessionTests`
- `LiveBroadcastDiscoverySessionStoreTests`

**Regression:** Run these suites on any live/voice UI PR.

---

## Dependencies on security / backend tracks

| Area | Risk if backend changes during UX work |
|------|----------------------------------------|
| Broadcast tokens / moderation BFF | Coordinate with API auth hardening |
| Trade room join authorization | Join overlays must reflect denial reasons |
| Entitlements for live features | `BroadcastViewerJoinAccessGate` |
| Messaging (trade shares in chat) | RPC `rpc_v1_broadcast_chat_register_trade_share` |

---

## Recommended live/voice modernization sequence

1. **Mini-player + watch sheet** visual system (materials, typography, control hierarchy)
2. **Voice bar + controls sheet** alignment with new shell
3. **Chat panel** ergonomics (collapse, scroll, composer)
4. **Loading / reconnect / ended states** unified illustration set
5. **Host OBS manage** dashboard layout (preview prominence)
6. **Evaluate iOS 26** tab accessory + glass when team standardizes SDK
7. **Spike system PiP** only if product requires background video (separate project)

---

## Unnecessary changes to avoid

- Rewriting `RoomBroadcastCoordinator` for aesthetics
- Second video renderer stack without measuring `BroadcastProgramVideoRecovery`
- Removing session mutex “for simplicity”
- Replacing LiveKit chat data channels with REST polling