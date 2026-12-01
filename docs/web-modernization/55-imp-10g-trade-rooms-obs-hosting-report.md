# IMP-10G — Trade Rooms OBS Hosting and Broadcast Studio

**Status:** Implemented — awaiting PO visual **and functional** review  
**Date:** 2025-12-01  
**Builds on:** [54-imp-10f](./54-imp-10f-trade-rooms-livestream-viewer-report.md), IMP-10B–10F

## Objective

Modernize **web OBS host setup** and **host broadcast studio** chrome using Web V2 semantic surfaces while preserving existing streaming architecture, credential security, connection ownership, and native iOS behavioral contracts. **No** store/API/LiveKit/ingress changes.

## Native vs web inventory (hosting)

| Area | Native (reference) | Web (preserved + V2) |
|------|-------------------|----------------------|
| Go Live entry | Owner broadcast coordinator | `TradeRoomBroadcastPanel` + `TradeRoomBroadcastGoLiveDialog` |
| Eligibility | Owner/mod policy + session conflict | Existing `canGoLive`, `ownerLiveElsewhere`, `tradeRoomGoLiveButtonDisabled` |
| OBS credentials | Ingress attach + masked key | `ensureObsIngressCredentials` + `ObsStudioState` (unchanged) |
| Credential reuse | Single flight per session | `obsCredentialsFlightBySession` (unchanged) |
| Regenerate | Destructive; confirm in native sheet | **New** inline confirm in `TradeRoomObsPrivateSetupContent` before `forceRecreate: true` |
| Private prep | Not discoverable | `publicLive !== true` + `resolveBroadcastGlobalStudioChromeVisibility` (unchanged) |
| Go live to room | Second stage after encoder | `publishTradeRoomBroadcastObs` (unchanged) |
| Host studio | Sidebar: participants, hands, chat | `TradeRoomBroadcastStudioShell` + `TradeRoomBroadcastHostSidebar` (IMP-10F) |
| Host mic | Browser moderation mic | `toggleTradeRoomBroadcastMicMuted` — labeled **Host mic** (not OBS audio) |
| End broadcast | Destructive stop | `stopTradeRoomBroadcast` + V2 confirm copy |
| Viewer bar / chat | IMP-10F | Unchanged behavior |

## Confirmed parity gaps (addressed in 10G)

| ID | Gap | Mitigation |
|----|-----|------------|
| TR-G-001 | OBS setup violet/zinc glass in workspace | `tt-broadcast-obs-*` in `broadcastV2Canvas.css` |
| TR-G-002 | Go Live dialog legacy zinc shell | `TradeRoomV2ModalShell` (desktop) + `tt-broadcast-go-live-*` |
| TR-G-003 | Phase labels ad hoc in UI | `BroadcastObsHostUiPhase` → `tradeRoomObsHostUiLabels.ts` + `TradeRoomObsPhaseStatus` |
| TR-G-004 | Regenerate without confirm | Confirm panel before existing `forceRecreate` path |
| TR-G-005 | Host studio PREP vs LIVE unclear | Header/mini badges use **PREPARING** / **PREP** when `publicLive !== true` |
| TR-G-006 | Light mode credential fields | Semantic nested surfaces + copy/reveal controls |

**Deferred / not in scope**

- RTV with real OBS encoder (manual PO)
- Browser tab refresh credential rehydration (existing `credentialsLostOrUnavailable` + Regenerate — unchanged)
- Native iOS changes

## Architecture preservation

| Asset | Action |
|-------|--------|
| `tradeRoomBroadcastStore.ts` | **Not modified** |
| `BroadcastObsHostUiPhase` / `ObsStudioState` / `computeObsHostUiPhase` | Read-only consumption in UI |
| OBS ingress / token BFF routes | Unchanged |
| `tradeRoomLiveVoiceStore.ts` | Unchanged |
| Viewer studio + broadcast chat (10F) | Preserved |

**New (presentation-only):**

- `lib/livekit/client/tradeRoomObsHostUiLabels.ts` + unit test
- `TradeRoomObsPhaseStatus.tsx`

## OBS setup changes

| Surface | Change |
|---------|--------|
| `TradeRoomObsPrivateSetupContent` | Hierarchy: heading, instructions, RTMP + masked key, copy feedback, connection status from store, bounded preview |
| `MobileWebObsBroadcastSetupSheet` | Semantic sheet (`tt-broadcast-obs-setup-sheet`) |
| `TradeRoomBroadcastPanel` | V2 bar CTAs (Cancel setup, Go live to room, Manage stream); mobile OBS entry card |

**Credential security (verified in source):**

- Stream key hidden until Reveal; no new persistence
- Copy uses `copyObsFieldToClipboard` only (no console/analytics in UI paths)
- Regenerate only on explicit confirm — **not** on modal open/close

## Host studio changes

| Surface | Change |
|---------|--------|
| `TradeRoomBroadcastGlobalChrome` | V2 host controls, OBS phase chip, PREPARING header when private, End broadcast confirm |
| Mini player | Semantic chrome + PREP badge during OBS prep |

Video preview area remains dark; shell uses existing `tt-broadcast-studio-shell`.

## Broadcast phase presentation

UI maps **only** `obsHostUiPhase` and `obsStudio.phase` via `tradeRoomObsHostUiLabels` — no parallel lifecycle state.

## Participant permission matrix

Unchanged from IMP-10F (host/mod/viewer). No new moderation APIs.

## Stream termination

Confirm text documents server stop + credential revoke. Still uses `stopTradeRoomBroadcast` + existing `fetchStop` when token present. Busy state disables duplicate termination.

## Navigation persistence

No new connection owners. Closing OBS setup sheet/mobile dialog does not regenerate credentials (documented in sheet footer). Global studio visibility rules unchanged (tests still pass).

## General Voice isolation

No voice store edits. PO should re-verify GV during OBS prep/live in RTV (10E contract).

## Verification matrix

| Check | Result |
|-------|--------|
| Unit: `tradeRoomObsHostUiLabels.test.ts` | **Pass** |
| Unit: `tradeRoomBroadcastGlobalChromeVisibility.test.ts` | **Pass** (12) |
| Unit: `tradeRoomBroadcastDiscoverable.test.ts` | **Pass** (4) |
| Unit: `tradeRoomBroadcastObsPrepUi.test.ts` | **Pass** (2) |
| `tsc --noEmit` (full repo) | **Pre-existing errors** in unrelated files; **no new errors** in touched broadcast paths (manual) |
| ESLint | **Not run** |
| `npm run build` | **Not run** |
| Authenticated RTV (Go Live → OBS credentials → encoder → public) | **Not run** |
| Cross-platform (web host + iOS viewer) | **Not run** |
| Actual OBS RTMP stream | **Not run** |

## Preventative engineering lessons

1. **Label store phases centrally** — avoids UI inventing “Live” during `preparing` / `waiting_for_encoder`.
2. **Destructive credential actions need confirm in UI** — store already supports `forceRecreate`; UI must not auto-call.
3. **Distinguish host browser mic from OBS program audio** — explicit control titles reduce support incidents.
4. **Reuse IMP-10F studio shell** — host-specific chrome only; do not fork viewer studio.

## Remaining blockers

| ID | Item |
|----|------|
| TR-G-RTV-001 | Full OBS + Go live to room + discovery matrix (PO) |
| TR-G-RTV-002 | Cross-device session conflict with live OBS host |
| TR-F-007 | Native PiP parity (from 10F) |

## Protected-path confirmation

No iOS, Supabase schema/migrations, RLS, RPC contracts, LiveKit infra, shared credential generation, feature flags, or `tradeRoomLiveVoiceStore` changes.

## Readiness for IMP-10H

OBS host setup + host studio V2 ready for PO review. Integrated Trade Rooms regression (10H) should include OBS lifecycle matrix from §17 of package spec once PO signs off.

**No commit, push, or deploy.**