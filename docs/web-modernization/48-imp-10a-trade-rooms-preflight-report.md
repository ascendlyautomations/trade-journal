# IMP-10A — Trade Rooms Comprehensive Native Parity Preflight

**Status:** Investigation complete — **awaiting product owner approval before implementation**  
**Date:** 2025-12-01  
**Scope:** Read-only static source analysis + cross-reference of prior audits (re-verified against current tree). **No runtime verification** unless noted **RTV**.

**Authority:** Shipping native iOS V1.1 under `native-ios/TradeTraxs/TradeTraxs/Features/TradeRooms/` is the reference for functionality, permissions, and information hierarchy.

**Preserved constraint:** Desktop Web V2 should keep the **three-column** `/community` workspace architecture (rooms · channels · conversation/live).

---

## Executive summary (for PO)

| Topic | Finding |
|-------|---------|
| **Largest functional gaps** | No dedicated **Room Info** screen; **no starred/favorite rooms** on web; **realtime presence / active-users bar** not wired; **scroll restoration** disabled; **`backendV2.rooms` OFF** by default (legacy multi-fetch vs iOS RPC bootstrap); **Send Trade picker still uses direct `trades` SELECT** → expected **42501** (Class A, same as pre-fix DMs). |
| **Class A blockers** | Room send-trade picker permission path; room bootstrap flag default divergence (data integrity under load / rapid switch **RTV**). |
| **Voice parity** | **Substantial:** one `tt/{roomId}/voice` LiveKit room per Trade Room; `tradeRoomLiveVoiceStore.ts` survives text channel switches (session scoped to `roomId`). Missing: iOS **Live Activity**, **session conflict overlay** (`LiveRealtimeSessionGuard`), richer tab-shell chrome. |
| **Livestream viewer parity** | **Substantial:** broadcast store, studio chrome, broadcast chat, hand-raise, moderation clients, explore live cards. Gaps: native **PiP/corner pin**, **floating mini-player** polish, iOS-only OBS host stream management surfaces. |
| **OBS / Go Live parity** | **Substantial on web** (full BFF + `BroadcastObsHostUiPhase` state machine in `tradeRoomBroadcastStore.ts`). iOS is **OBS-primary** for host (`TradeRoomObsBroadcastController`); web supports browser + OBS. **RTV** credential reuse / duplicate session edge cases. |
| **Reusable Messages V2 components** | `DmStyleComposer`, `MessageReactionBubbleStrip` (via `RoomMessageFooter`), `SharedTradeMessageCard` / `RoomSharedContentCard`, reply strips, `DmSendTradePickerModal` pattern — **reuse with room adapters** (posting rules, section id, moderation). |
| **Desktop layout recommendation** | Col1 ~260–300px rooms · Col2 ~220–260px channels (+ voice row) · Col3 flex conversation; live player **bounded** above thread (16:9 max ~360px idle row when no stream). Global V2 sidebar unchanged. |
| **Recommended package order** | **10B** shell/nav/appearance → **10C** messaging (incl. trade picker fix) → **10D** room info/members/moderation → **10E** voice → **10F** livestream viewer/chat → **10G** Go Live/OBS → **10H** regression. **10B ∥ 10D** partially parallel after 10B column split. Flag cutover **separate Pass 3**. |
| **Protected dependencies** | `communityRoomLiveChannel.ts`, LiveKit BFF routes, `liveKitRoomName.ts`, room RPCs, broadcast session tables, `tradeRoomBroadcastStore.ts` / `tradeRoomLiveVoiceStore.ts`. |
| **RTV limitations** | Rapid room switch + unread staleness; voice+broadcast coexistence on background tab; OBS encoder disconnect cleanup; mark-read across channels. |
| **PO decisions** | Room Info as **right drawer** vs modal; favorite rooms scope; enable `rooms` RPC in staging before vs after Pass 1 UI; mobile web voice background policy. |

---

## Preparation — documents re-read & reverified

| Document | Verified finding still accurate? |
|----------|----------------------------------|
| [10-web-v2-product-direction](./10-web-v2-product-direction.md) | Yes — Trade Rooms listed Phase 8 / high risk |
| [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) | Yes — reaction overlap, shared trade cards, portaled pickers apply to rooms |
| [11-web-v2-design-system](./11-web-v2-design-system.md) | Yes — semantic tokens required; community still legacy glass |
| [01-application-inventory](./01-application-inventory.md) | Yes — `/community` monolith called out |
| [02-ios-web-parity](./02-ios-web-parity.md) | Yes — `rooms` OFF web; partial voice/broadcast |
| [03-rpc-inventory](./03-rpc-inventory.md) | Yes — `rpc_v1_room_bootstrap` exists |
| [03-data-architecture](./03-data-architecture.md) | Yes — room messages / membership paths documented |
| [03-flag-readiness](./03-flag-readiness.md) | Yes — `rooms` = minor wiring + RTV |
| [06-realtime-inventory](./06-realtime-inventory.md) | Yes — RT-014 `communityRoomLiveChannel` |
| [06-state-ownership](./06-state-ownership.md) | Yes — broadcast/voice external stores |
| [06-mutation-impact-matrix](./06-mutation-impact-matrix.md) | Yes — SM-040–042 |
| [07-protected-dependency-registry](./07-protected-dependency-registry.md) | Yes |
| [07-ios-regression-checklist](./07-ios-regression-checklist.md) | Yes — room + voice token |
| IMP-06A reports (35–47) | Yes — trade picker RPC pattern; reaction strip; composer anchor |

**Feature flags (verified):** `lib/backendV2/flags.ts` — `backendV2.rooms` default **OFF**; `backendV2.roomPresence` default **OFF**. iOS `productionShippedFlags` includes **rooms ON**.

---

## A. Native functionality inventory (source-confirmed)

Native module root: `Features/TradeRooms/` (~176 Swift files). Singleton coordinators mounted in `MainTabShellView`: `RoomLiveVoiceCoordinator`, `RoomBroadcastCoordinator`, `TradeRoomObsBroadcastController`.

### A.1 Navigation & home

| Feature | Native source | Behavior (confirmed) |
|---------|---------------|----------------------|
| Trade Rooms home | `Home/TradeRoomsHomeView.swift`, `TradeRoomsHomeViewModel.swift`, `TradeRoomsHomeScreenStore.swift` | Your rooms, discovery modes (joined, starred, popular, search), category filters |
| Inbox room rows | `Messages/Components/TradeRoomInboxRowView.swift`, `MessagingDomain.swift` | Shared bootstrap with Messages |
| Explore entry | `Explore/ExploreHomeView.swift`, `ExploreRoomCard.swift` | Suggested rooms, live trader cards → room/live |
| Deep links | `RoomNavigationFocusStore.swift`, `AppRoute.room*`, `LiveVoiceDeepLinkHandler`, `LiveBroadcastDeepLinkHandler` | room, channel, message, live intents |
| Unread | `InboxMarkReadCoordinator.swift`, notification prefs stores | Per-room/channel; inbox badges |

### A.2 Room conversation & channels

| Feature | Native source | Notes |
|---------|---------------|-------|
| Channel switcher | `Support/RoomChannelSwitcherView.swift` | Text channels + General Voice row (not a text channel) |
| Messages VM | `Conversation/RoomConversationViewModel.swift` | Bootstrap, pagination, send, reactions, shares, moderation, voice/live hooks |
| Channel model | `Domain/Repositories/RoomRepository.swift`, `RoomChannelPostingPermission.swift` | Custom channels, posting permission (announcement-style: members read-only) — **not Discord categories** |
| Pinned messages | `RoomConversationView.swift` + VM | Channel message pins (distinct from DM inbox pin) |
| Typing | VM + signaling | Per room |
| Scroll pin / restore | VM `isInitialScrollPinningBottom` | Native scroll policy |

### A.3 Room info, settings, members, manage

| Feature | Native source | Notes |
|---------|---------------|-------|
| Room Info | `Info/RoomInfoView.swift`, `RoomInfoViewModel.swift` | Avatar, name, owner row, members navigation, **collapsible trading rules**, invite link, feed post CTA, settings (owner), report, leave |
| Settings | `Settings/RoomSettingsView.swift`, `RoomNotificationSettingsView.swift` | Notifications per channel |
| Members | `Members/RoomMembersView.swift`, `RoomMemberManagementSheet.swift` | Tags, mod actions |
| Manage (owner) | `Manage/ManageRoomView.swift`, channels/tags/banned screens | `ManageRoomBannedMemberRow` with avatars (recent refinement) |
| Favorites | `Support/TradeRoomFavoritesStore.swift` | Starred rooms ordering |
| Join / invite | `TradeRoomJoinActionCoordinator.swift`, `TradeRoomShareLink.swift`, `Activity/TradeRoomJoinRequestDetailView.swift` | Approval flow |

### A.4 Messaging content types

| Type | Native mapping | Source |
|------|----------------|--------|
| Text | `RoomMessageMapping.swift` | |
| Image | VM + upload pipeline | |
| Voice | DM-parity voice payloads | |
| Trade share | `Sharing/SharedTradePreviewCard.swift`, picker `TradePickerView.swift` | Repository trade reads, not raw SQL |
| Replies / reactions | `RoomMessageReactionSemantics.swift` | |
| Edit / delete | `RoomMessageModerationPolicy.swift` | Role-gated |

### A.5 Voice (General Voice)

| Feature | Native source | Notes |
|---------|---------------|-------|
| One voice room / Trade Room | `RoomLiveVoiceCoordinator.swift`, `TRADE_ROOM_GENERAL_VOICE` naming | Persists across **text channel** changes |
| UI | `RoomLiveVoiceBar.swift`, `RoomLiveVoiceMembersView.swift`, tab shell `LiveVoiceTopSessionChrome.swift` | |
| Stage / hand | `LiveVoiceHandSignaling.swift` | `voice_open` vs `voice_stage` kinds |
| Conflicts | `LiveRealtimeSessionGuard.swift`, `LiveRealtimeSessionConflictPolicy.swift` | Voice vs broadcast vs OBS host |
| Live Activity | `TradeTraxsLiveVoiceLiveActivityManager.swift` | iOS-only |

### A.6 Broadcast / OBS

| Feature | Native source | Notes |
|---------|---------------|-------|
| Watch / host | `RoomBroadcastCoordinator.swift` | LiveKit `tt/{roomId}/broadcast` segment (via shared LiveKit client) |
| OBS host | `TradeRoomObsBroadcastController.swift`, `TradeRoomObsGoLivePolicy` | Phases: idle → preparing → livePublic |
| Viewer UI | `RoomBroadcastWatchView.swift`, `BroadcastFloatingMiniPlayerView.swift` | PiP pin for chat coexistence |
| Broadcast chat | `BroadcastChatSignaling.swift`, `RoomBroadcastChatRow.swift` | Separate from text channels |
| Go Live iOS | `TradeRoomStartStreamSheet.swift` | **OBS-only** copy on iOS |

---

## B. Web functionality inventory

| Area | Primary location | Notes |
|------|------------------|-------|
| Route | `app/community/page.tsx` (~6.7k LOC client monolith) | Desktop 3-col + mobile `MobileWebTradeRooms*` |
| Redirect | `app/room/[id]/page.tsx` | → `/community?room=` |
| Discover | `app/components/TradeRoomsDiscoverView.tsx` | |
| Create | `app/components/tradeRooms/TradeRoomCreateWizard.tsx` | Parity with `TRADE_ROOM_VALIDATION` |
| Manage modal | `app/components/tradeRooms/ManageTradeRoomModal.tsx` | |
| Bootstrap | `lib/backendV2/roomBootstrapRepository.ts` | RPC when `rooms` ON |
| Session cache | `lib/roomSessionCache.ts` | |
| Realtime | `lib/communityRoomLiveChannel.ts` | **No `presence` option passed from page** (verified ~L3679) |
| Unread sidebar | `lib/communityRoomUnread.ts` | |
| Voice store | `lib/livekit/client/tradeRoomLiveVoiceStore.ts` | Global; `roomId` in session meta |
| Broadcast store | `lib/livekit/client/tradeRoomBroadcastStore.ts` | Global; studio + OBS phases |
| LiveKit names | `lib/liveKitRoomName.ts` | `tt/{roomId}/voice` and `tt/{roomId}/broadcast` |
| BFF | `app/api/livekit/**` (23 routes) | Token, broadcast, OBS, voice, stage, webhook |
| Permissions libs | `lib/tradeRoomModerationPermission.ts`, `tradeRoomManagementPermission.ts` | Mirror native tag model |
| Members/bans UI | Inline in `page.tsx` | Ban/unban present; no separate Room Info route |
| Messaging UI | `RoomMessageContent.tsx`, `RoomMessageFooter.tsx`, `DmStyleComposer` | Reactions use V2 strip |
| Scroll | `lib/roomScrollPersistence.ts` | **Disabled** — TODO in page (~L151, 639) |
| Theme | `app/community/communityGlassTheme.css` + inline `white/10` classes in page | Legacy glass |

---

## C. Native / web parity matrix (summary)

Classification: **FP** full · **PP** partial · **MW** missing on web · **WO** web-only · **IP** intentional platform · **RTV** needs runtime.

| Domain | Feature | Class | Evidence |
|--------|---------|-------|----------|
| Home | Joined + owned rooms list | PP | Web sidebar + Messages link; no favorites **MW** |
| Home | Starred / favorite rooms | MW | `TradeRoomFavoritesStore` vs no web store |
| Home | Room search | PP | Discover + inbox search patterns differ |
| Discovery | Suggested / popular | PP | Explore IMP-08A + discover view |
| Join | Open / request / invite link | FP/PP | `tradeRoomJoinFlow.ts`, RPCs |
| Navigation | Deep link room/section/message/live | PP | Query params on web |
| Navigation | Room Info screen | MW | iOS `AppRoute.roomInfo` vs folded modals |
| Channels | CRUD + posting rules | PP | `ManageTradeRoomModal` + inline |
| Channels | General Voice row | FP/PP | Both; UX differs |
| Chat | Text/image/voice/trade | PP | Composer shared; trade picker broken **MW** (auth) |
| Chat | Reactions V2 overlap | PP | `RoomMessageFooter` uses strip; room bubble styling legacy |
| Chat | Replies / edit / delete | PP | Policies in `roomModeration.ts` |
| Chat | Pinned messages (channel) | PP | `pinnedMessages` state in page — **RTV** vs native |
| Chat | Typing indicators | FP | Separate realtime channel |
| Chat | Scroll restore | MW | Native VM vs web TODO |
| Presence | Active users bar | MW | Native `RoomActivePresenceBar`; web no presence subscribe |
| Voice | Join/leave/mute/speaking | PP | Stores exist |
| Voice | Stage / invite-to-talk | PP | BFF + banner components |
| Voice | Live Activity / widget | IP | iOS only |
| Voice | Session conflict UI | MW | Native guard; web partial warnings in broadcast store |
| Broadcast | Viewer player | PP | Studio chrome; layout legacy |
| Broadcast | Broadcast chat | FP/PP | Separate store from channel chat |
| Broadcast | PiP / mini player | PP/IP | Native floating; web global chrome hosts |
| OBS | Credentials / Go Live | PP | Web extensive; **RTV** duplicate ingress |
| Moderation | Ban list + avatars | PP | Web inline; native dedicated banned screen with avatar rows |
| Moderation | Join request inbox | PP | Notifications API vs native Activity detail |
| Bootstrap | `rpc_v1_room_bootstrap` | PP | OFF default web |
| Realtime | Message + reaction sync | FP | RT-014 |
| Realtime | Presence | MW | Flag + wiring absent |
| Appearance | Web V2 tokens | MW | Glass monolith |
| Architecture | Module boundaries | MW | 6.7k page vs iOS feature folders |

---

## D. Permission matrix (client-visible + libs; server = RPC/BFF)

Roles: **Owner**, **Moderator** (member tag), **Member**, **Guest** (non-member viewer), **Banned**, **Platform admin**.

| Action | Owner | Mod | Member | Guest | Server enforcement |
|--------|-------|-----|--------|-------|-------------------|
| Join public room | ✓ | ✓ | — | ✓ | Join RPCs |
| Request join private | ✓ | ✓ | — | ✓ | `rpc_v1_request_trade_room_join` |
| Approve/reject requests | ✓ | ? | — | — | Owner UI native; web in page **RTV** mod scope |
| Post in channel | cfg | cfg | cfg | — | `membersCanMessage`, channel posting permission |
| Share trade/media | cfg | cfg | cfg | — | Room configuration flags |
| Pin channel message | ✓ | ✓* | — | — | **RTV** mod pin parity |
| Delete others' messages | ✓ | ✓ | own | — | `roomModeration.ts` / native policy |
| Ban / unban | ✓ | ✓† | — | — | `banTradeRoomMember` RPC |
| Promote mod (tags) | ✓ | — | — | — | Elevated tags blocked from mod assignment |
| Edit room / channels | ✓ | — | — | — | `canManageTradeRoom` |
| Voice mute / disconnect | ✓ | ✓ | — | — | LiveKit BFF |
| Start/end broadcast | ✓‡ | — | — | — | BFF start/stop + cooldown |
| OBS credentials | ✓ | — | — | — | Host-only routes |

\* Native `TradeRoomModerationPermission` — confirm web label parity **RTV**.  
† Mod cannot ban owner or elevated tags (`canModerateRoomMemberTarget`).  
‡ Eligibility + monetization gates native `TradeRoomObsGoLivePolicy` / web cooldown modules.

---

## E. Data and state architecture

### E.1 Initial load sequence (web, `rooms` OFF — default)

1. Auth session ready  
2. Member rooms sidebar (`memberRoomsSidebar.ts` / legacy queries in page)  
3. Select room → legacy fan-out OR `loadRoomBootstrapForUser` when flag ON  
4. Sections/messages hydrated into React state + `roomSessionCache`  
5. `subscribeCommunityRoomLiveChannel` for selected `roomId` only  
6. Parallel: `communityRoomUnread` multi-room subscription (sidebar)  
7. Global: `tradeRoomLiveVoiceStore` / `tradeRoomBroadcastStore` via `PlatformChrome`

**iOS:** `MessagingDomain` home bootstrap → `RoomBootstrapRepository.loadRoomBootstrap` on conversation open.

### E.2 State ownership

| Concern | Web owner | Native owner |
|---------|-----------|--------------|
| Room list / selection | `page.tsx` state | `TradeRoomsHomeScreenStore` / VM |
| Messages per section | `page.tsx` | `RoomConversationViewModel` |
| Optimistic sends | `roomMessageReconciliation.ts` | `RoomOutboundMessageDelivery` |
| Unread counts | `communityRoomUnread.ts` + page | Membership + inbox coordinators |
| Voice | `tradeRoomLiveVoiceStore` (global) | `RoomLiveVoiceCoordinator` (global) |
| Broadcast | `tradeRoomBroadcastStore` (global) | `RoomBroadcastCoordinator` + OBS controller |
| Typing | Page effect `typing-room-*` | VM |

**Risks:** Rapid `selectedRoomId` change — channel detach runs cleanup (**verified** duplicate topic removal in `communityRoomLiveChannel.ts`); stale bootstrap responses need generation guard **RTV** (page has retry nonce; full audit **RTV**).

### E.3 Mutations (from mutation-impact matrix)

- Send message → SM-040 **OPT** optimistic  
- Join/leave → SM-041 bootstrap invalidate  
- Broadcast start/stop → SM-042 visibility poll + RT row  

---

## F. Lifecycle diagrams

### F.1 Room navigation (web)

```mermaid
stateDiagram-v2
  [*] --> NoRoom: load /community
  NoRoom --> RoomSelected: pick room / ?room=
  RoomSelected --> ChannelSelected: default or ?section=
  ChannelSelected --> ChannelSelected: switch section
  RoomSelected --> RoomSelected: switch room
  ChannelSelected --> NeedsJoin: non-member
  NeedsJoin --> RoomSelected: join success
  RoomSelected --> [*]: leave route
```

### F.2 General Voice connection (conceptual, both platforms)

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Connecting: join voice (token BFF)
  Connecting --> Connected: LiveKit connected
  Connected --> Connected: switch text channel (same roomId)
  Connected --> Reconnecting: network drop
  Reconnecting --> Connected: success
  Reconnecting --> Idle: give up
  Connected --> Idle: leave / room change policy
```

**Confirmed:** LiveKit name `tt/{roomId}/voice` — not section-scoped (`lib/livekit/tradeRoomSharedLiveVoice.ts`).

### F.3 OBS broadcast (web store phases)

Derived types in `tradeRoomBroadcastStore.ts`:

- `ObsStudioState.phase`: off → creating_ingress → waiting_for_obs → connecting → preview_ready → live → encoder_disconnected → reconnecting → ended  
- `BroadcastObsHostUiPhase`: idle → preparing → waiting_for_encoder → preview_ready → publishing → public → error  
- DB `visibility`: preparing | public (`tradeRoomBroadcastSession.ts`)

Native OBS: `ObsHostPhase`: idle → preparing → livePublic (`LiveRealtimeSessionConflictPolicy.swift`).

---

## G. Reusable component inventory (Messages V2 → Rooms)

| Component | Path | Room reuse |
|-----------|------|------------|
| `MessageReactionBubbleStrip` | `app/components/messages/MessageReactionBubbleStrip.tsx` | **In use** via `RoomMessageFooter.tsx` — keep positioning rules |
| `DmStyleComposer` | `app/components/DmStyleComposer.tsx` | **In use** — adapt attachment menu + posting permission |
| `SharedTradeMessageCard` | `app/components/SharedTradeMessageCard.tsx` | Via `RoomSharedContentCard` — `layout="dm"`, no engagement bar |
| `DmSendTradePickerModal` | messages IMP-06A.6 pattern | **Replace** room inline picker shell |
| `ReplyReferenceBlock` / `ReplyComposerStrip` | messages components | Wire if room replies parity confirmed |
| Voice record controls | DM thread | Room composer voice **RTV** feature parity |
| `Modal` + `tt-v2-*` portaled styles | playbook §18 | Room manage/create dialogs |
| `StorageImage` / avatar URL resolvers | shared | **Required** for room avatars (IMP-06A.5 pattern) |

**Room-specific adapters needed:** section id resolution, `canPostInRoom`, reaction scope realtime flag, broadcast vs channel chat separation.

---

## H. Desktop and mobile design proposal

### H.1 Desktop three-column (preserve)

| Column | Width (recommendation) | Content |
|--------|------------------------|---------|
| 1 — Trade Rooms | 260–300px fixed | Owned room (top), joined list, avatars, unread dots, discover entry |
| 2 — Channels | 220–260px fixed | General Voice + participant strip; text channels; unread; owner channel actions in menu |
| 3 — Workspace | flex min 480px | Header (room actions, live status), **optional live region**, messages, bottom composer |

**Room Info:** **Right drawer** (400–440px) over col 3 only — preserves chat width; matches native push without permanent 4th column.

### H.2 Livestream layout (recommendation only)

| State | Layout |
|-------|--------|
| No broadcast | Single compact row: live indicator off, Go Live (if eligible), no reserved video height |
| Active broadcast | `max-h-[min(40vh,360px)]` 16:9 player + controls; thread scrolls independently |
| Expanded | Fullscreen overlay (existing studio patterns) — do not grow page indefinitely |

### H.3 Mobile web

Native-aligned stack: **Rooms list → Room home → Channel strip → Conversation**; voice bar as session chrome (`TradeRoomMobileSessionChromeStack`). Do not force 3-column. Document **browser limits**: background audio, mic permissions, autoplay unlock, no Live Activity.

### H.4 Appearance migration

Replace `communityGlassTheme.css` and page-level `border-white/10`, `text-blue-200`, `bg-white/10` with `tt-v2-*` semantic surfaces (see `page.tsx` grep hits). Composer/messages regions should use `[data-tt-messages-v2]` parity or room-scoped `data-tt-trade-rooms-v2` wrapper for token cascade.

---

## I. Findings register

### Class A — Functional / security / data-integrity blockers

| ID | Finding | Source |
|----|---------|--------|
| TR-A-001 | Send-trade picker uses `supabase.from("trades").select(...)` — **42501** for authenticated | `app/community/page.tsx` ~L4376–4395 |
| TR-A-002 | `backendV2.rooms` OFF default → legacy bootstrap fan-out vs iOS RPC; stale/dup risk under switch | `flags.ts`, `roomBootstrapRepository.ts` |

### Class B — Missing native functionality

| ID | Finding |
|----|---------|
| TR-B-001 | No `RoomInfoView` equivalent / route |
| TR-B-002 | No favorite/starred rooms |
| TR-B-003 | Realtime presence not subscribed in community |
| TR-B-004 | Scroll persistence disabled |
| TR-B-005 | Live session conflict overlay (native guard) |
| TR-B-006 | iOS Live Activity / widget (acceptable IP) |

### Class C — Appearance / usability

| ID | Finding |
|----|---------|
| TR-C-001 | Legacy glass + low-contrast blues across community page |
| TR-C-002 | Monolithic page hinders Room Info drawer extraction |
| TR-C-003 | Trade picker UI not using V2 portaled modal pattern |

### Class D — Performance / architecture

| ID | Finding |
|----|---------|
| TR-D-001 | 6.7k LOC page — duplicate effects risk on room switch |
| TR-D-002 | Unbounded message history load **RTV** |
| TR-D-003 | Pass 3: enable `rooms` + `roomPresence` with ownership cleanup |

---

## J. Protected dependencies (implementation must not break)

From [07-protected-dependency-registry](./07-protected-dependency-registry.md) + room-specific:

- `lib/communityRoomLiveChannel.ts` (topic `room-live-${roomId}`)
- `lib/livekit/liveKitRoomName.ts`, `tradeRoomSharedLiveVoice.ts`, `tradeRoomSharedBroadcast.ts`
- `lib/livekit/client/tradeRoomBroadcastStore.ts`, `tradeRoomLiveVoiceStore.ts`
- `app/api/livekit/**` BFF contracts
- Room RPCs: `rpc_v1_room_bootstrap`, `rpc_v1_create_trade_room`, join/ban/moderation RPCs
- RLS on `room_messages`, `rooms`, broadcast tables
- `lib/tradeRoomClient.ts`, `lib/banTradeRoomMember.ts`
- Realtime publication membership

---

## K. Verification matrix

| ID | Test | Type |
|----|------|------|
| V-TR-001 | Join public / request private / approve | Auth E2E |
| V-TR-002 | Rapid room A↔B switch: messages, unread, RT sub cleanup | Auth E2E |
| V-TR-003 | Send trade via RPC picker (post-fix) | Auth |
| V-TR-004 | Reaction overlap + light mode contrast | Visual |
| V-TR-005 | Voice join, switch text channel, remain connected | Auth + audio RTV |
| V-TR-006 | Broadcast watch + channel chat simultaneous | Auth |
| V-TR-007 | OBS prepare → encoder connect → Go Live → end | Staging host |
| V-TR-008 | Ban/unban avatar display | Auth owner |
| V-TR-009 | `rooms` flag ON: single bootstrap vs legacy counts | Staging network |
| V-TR-010 | iOS regression checklist room + voice token | Cross-platform |

---

## L. Recommended implementation packages (adjusted)

| Package | Scope | Depends on | Parallel? |
|---------|-------|------------|-----------|
| **IMP-10B** | Decompose columns, V2 appearance shell, navigation, unread, discover entry | IMP-01, IMP-06A.4 appearance rules | — |
| **IMP-10C** | Channel messaging, composer, reactions, shared trade, **RPC trade picker**, message modules extract | 10B, IMP-06A.* | — |
| **IMP-10D** | Room Info drawer, members, settings, notifications, banned list, join requests UI | 10B | Partial ∥ 10C after shell |
| **IMP-10E** | General Voice parity, conflict warnings, chrome | 10B, protected LiveKit | After 10B |
| **IMP-10F** | Livestream viewer layout, broadcast chat, bounded player | 10B, 10C composer patterns | ∥ 10E with care (audio) |
| **IMP-10G** | Go Live / OBS host UX, credential lifecycle display | 10F | Sequential after 10F layout |
| **IMP-10H** | Regression + visual acceptance + iOS checklist | All | Final |

**Pass 3 (separate):** `backendV2.rooms` staging → prod, `roomPresence` wiring, scroll persistence, performance caps.

**Preliminary sequence evaluation:** User-proposed IMP-10B–10H order **accepted** with note that **10C must include TR-A-001** early (functional blocker).

---

## Section notes (investigation brief §3–24)

### §3 Room home and navigation

Web: owned room surfaced in Messages desktop inbox and community sidebar; Explore suggests rooms (`ExploreSuggestedRoomsSection`); `?room=` deep link. **Missing:** favorites, dedicated Room Info entry consistent with native header info action. Unread: sidebar module + Messages badges — **RTV** rapid switch staleness.

### §4 Room creation and configuration

`TradeRoomCreateWizard.tsx` aligns with `lib/tradeRoomConfiguration.ts` (max 10 channels, rules length, access modes). Avatar upload must use storage URL resolvers (Messages fix pattern). Official room limits / entitlements: check `tradeRoomManagementPermission` + create RPC — **RTV** monetization gates.

### §5 Room information

Native card layout: owner, members, **expandable rules**, invite, settings. Web folds into manage/members modals — missing grouped **Room Info** hierarchy and report-room row parity.

### §6 Text channel architecture

Channels are flat list with posting permission per channel (`allowMembersChat` / announcement). General Voice is **live kind**, not a text section. Legacy section-scoped LiveKit names exist for cleanup only (`legacySectionLiveKitRoomName`).

### §7 Room messaging

Payload types shared with DMs at JSON level but **different tables** (`room_messages`) and moderation rules. Optimistic send via `getRoomMessageReconciliation`. Failed send retry path present (~L4340). Pin messages supported in page state.

### §9 Trade-sharing

**Confirmed blocker:** community trade picker still REST `trades`. Fix: reuse `loadDmTradePickerRows` / `rpcTradesOwnerRows` + eligibility filters from DM implementation ([45-imp-06a5](./45-imp-06a5-dm-trade-picker-permission-report.md)).

### §10–11 Voice

Architecture confirmed one voice channel per room. Web store holds connection across text channel changes when `roomId` unchanged. Participant updates throttled via stable vs full snapshots. Speaking indicators from LiveKit events.

### §12–14 Livestream & OBS

Broadcast chat state in `tradeRoomBroadcastChat.ts` — **independent** from `room_messages`. Web has duration limits, disconnect checks, OBS ingress lease modules. Do not expose credentials in logs (investigation complied).

### §16 Voice and broadcast coexistence

Native blocks mic overlap with explicit errors (`RoomBroadcastCoordinator` "Leave General Voice…"). Web sets `generalVoiceOverlapWarning` in broadcast store snapshot — **RTV** full parity when broadcasting + voice.

### §17–18 Moderation & notifications

Web ban UI present with search; native banned row avatars — verify web ban list uses `resolveStored*` avatars **RTV**. `RoomNotificationSettingsSheet.tsx` exists. Mark-read: bootstrap applier when flag ON — **RTV** unrelated channels.

### §19–20 Bootstrap & realtime

Flag verification complete. Presence: infrastructure in `communityRoomLiveChannel.ts` optional block — not passed. Polling fallbacks in broadcast status polls.

### §24 Performance risks

Large `page.tsx`, message list without virtualisation **RTV**, repeated media URL resolution, global broadcast/voice listeners on PlatformChrome (must cleanup on sign-out — `TradeRoomLiveVoiceSessionGuard.tsx`).

---

## Decisions requiring PO approval

1. Room Info: **right drawer** vs centered modal vs full page  
2. Ship **favorite rooms** on web or defer  
3. Pass 1 with **`rooms` flag OFF** vs staging ON for parity testing  
4. Mobile web: document voice/broadcast limitations vs Capacitor shell  
5. Extract community monolith: incremental (10B) vs big-bang split  

---

## Stop line

No application, native, database, LiveKit, or flag changes were made during IMP-10A. Await PO approval before IMP-10B+.