# IMP-10H — Integrated Trade Rooms Regression and Pass 1 Closure

**Status:** Complete — awaiting product owner review  
**Date:** 2025-12-01  
**Scope:** IMP-10A through IMP-10G (Pass 1 implementation); **not** a redesign package

## Executive summary

| Area | Status |
|------|--------|
| Pass 1 implementation (10B–10G) | **Complete** in tree — all packages documented |
| Functional parity vs native iOS V1.1 | **Partial** — core flows implemented; cross-platform RTV largely **NOT RUN** |
| Release-blocking (P0) | **None confirmed** in automated/source audit |
| P1 web defects found | **2 fixed** in this package (stale room content, desktop room navigation) |
| Production build | **BLOCKED** — unrelated `PsychologyCoachChat.tsx` TS error (not Trade Rooms) |
| Pass 2 visual refinement | **Pending** PO matrix (appearance P2 backlog) |
| Pass 3 data/perf/release | **Pending** — `backendV2.rooms` / `roomPresence` still OFF |

Trade Rooms is **not** marked production-verified: authenticated browser, media, OBS encoder, and cross-platform checks were **not** executed in this agent session.

---

## Verification layers (how to read the matrix)

| Layer | Meaning in this report |
|-------|-------------------------|
| **SRC** | Source inspection of current implementation |
| **AUTO** | Automated unit/contract tests executed |
| **TSC** | TypeScript (full repo has unrelated errors) |
| **BUILD** | `npm run build` |
| **RTV** | Authenticated browser runtime |
| **MEDIA** | LiveKit / OBS / microphone |
| **XPLAT** | iOS ↔ web |

---

## Consolidated regression matrix

### Workspace and navigation

| Workflow | Result | Evidence |
|----------|--------|----------|
| Room discovery / joined / owned lists | **NOT RUN** | RTV |
| Favorite rooms + ordering | **PASS** (AUTO) + **P2 gap** (SRC) | `sortMemberRoomsWithFavorites.test.ts`; sidebar `sortedSidebarRooms` re-sorts owner-first (favorites order diluted on desktop list) |
| Room selection + URL sync | **PASS** (SRC) + fix | `selectTradeRoom` + `room` query param |
| Channel selection | **NOT RUN** | RTV |
| Announcement channels | **SRC** PASS | `allow_members_chat` / megaphone patterns (10C) |
| Room switching without stale UI | **PASS** (SRC) + fix | Clear messages/sections on bootstrap; `loadSections` + legacy cache `loadGen` guards — `community/page.tsx` |
| Empty / loading / error / denied | **NOT RUN** | RTV |
| Browser back/forward, refresh | **NOT RUN** | RTV |
| Three-column desktop stability | **SRC** PASS | `tt-trade-rooms-v2-*` shell (10B) |
| Independent sidebar scroll | **NOT RUN** | RTV |
| Composer accessible | **SRC** PASS | Composer anchor tokens (10B/10C) |
| Scroll position persistence | **NOT APPLICABLE** | Intentionally commented out in `page.tsx` (known limitation) |

### Room messaging

| Workflow | Result | Evidence |
|----------|--------|----------|
| Send/receive text, media, attachments | **NOT RUN** | RTV |
| Shared trades | **PASS** (SRC) | `loadDmTradePickerRows` — no `from("trades")` on community page |
| Reactions, pin, delete, menus | **NOT RUN** | RTV |
| Alignment / timestamps / pagination | **SRC** PASS | `TradeRoomV2ConversationMessage` (10C.1) |
| Realtime + optimistic dedup | **NOT RUN** | RTV |
| Rapid room/channel switch while loading | **PASS** (SRC) + fix | Stale guard findings addressed |

### Room Info and management

| Workflow | Result | Evidence |
|----------|--------|----------|
| Drawer / mobile Info | **NOT RUN** | RTV |
| Favorites persistence | **PASS** (AUTO) + **NOT RUN** refresh | `tradeRoomFavoriteOrdering`; RTV refresh |
| Moderation promotes/bans | **PASS** (AUTO) | `tradeRoomModerationPermission.test.ts` |
| Confirm targets correct user | **NOT RUN** | RTV |
| Deferred parity gaps | **DOCUMENTED** | 52-imp-10d report |

### General Voice

| Workflow | Result | Evidence |
|----------|--------|----------|
| Join / leave / mute | **NOT RUN** | RTV |
| `tt/{roomId}/voice` contract | **PASS** (AUTO) | `tradeRoomSharedLiveVoice.test.ts` |
| Single `tradeRoomLiveVoiceStore` owner | **PASS** (SRC) | 10E architecture |
| Stable snapshots (no full conversation remount) | **PASS** (AUTO) | `tradeRoomLiveVoiceStore.test.ts` |
| Cross-room banner / persistent chrome | **NOT RUN** | RTV |
| GV + navigation / Room Info | **NOT RUN** | RTV |

### Livestream viewer

| Workflow | Result | Evidence |
|----------|--------|----------|
| Idle bar / watch / leave | **NOT RUN** | RTV |
| Discovery when public live | **PASS** (AUTO) | `tradeRoomBroadcastDiscoverable.test.ts` |
| OBS prep not discoverable | **PASS** (AUTO) | `broadcastGlobalStudioVisibility.test.ts` |
| Playback / volume / studio / mini | **NOT RUN** | RTV |
| PiP / autoplay limits | **NOT APPLICABLE** | Documented browser constraints (10F) |

### Broadcast chat

| Workflow | Result | Evidence |
|----------|--------|----------|
| Send/receive / alignment / scroll | **NOT RUN** | RTV |
| Separation from room channels | **PASS** (SRC) | Separate store slice + UI (10F) |
| Duplicate subscriptions on minimize | **PASS** (SRC) | Poll demand keyed owners in store |

### OBS hosting

| Workflow | Result | Evidence |
|----------|--------|----------|
| Go Live / Set up OBS | **NOT RUN** | RTV |
| Credential mask / copy / regenerate confirm | **PASS** (SRC) | 55-imp-10g UI |
| Credential reuse (no remount regen) | **PASS** (SRC) | Store flight map (unchanged) |
| Encoder → preview → Go live to room | **PASS** (AUTO partial) | `tradeRoomObsGoLiveReadiness.test.ts` |
| End broadcast cleanup | **NOT RUN** | RTV |
| Actual OBS RTMP | **NOT RUN** | MEDIA |

### Session isolation (GV + broadcast)

| Workflow | Result | Evidence |
|----------|--------|----------|
| Overlap warning / separate stores | **PASS** (SRC) | `generalVoiceOverlapWarning`; no voice store edits in 10F/10G |
| Independent connection ownership | **PASS** (SRC) | 06-state-ownership.md contracts |
| Combined RTV matrix | **NOT RUN** | RTV |

### Cross-platform

| Scenario | Result |
|----------|--------|
| All §11 host/viewer pairs | **NOT RUN** — manual steps in PO checklist below |

### Security and privacy (client audit)

| Topic | Result | Evidence |
|-------|--------|----------|
| Send-trade via owner RPC path | **PASS** (SRC) | No direct trades table reads on community page |
| OBS secrets in logs | **PASS** (SRC) | No broadcast/OBS `console.log` of keys; dev diagnostics omit secrets |
| Client UI as auth boundary | **PASS** (SRC) | Server/RLS unchanged; moderation tests reflect policy helpers |
| Authorization mutations | **BLOCKED** | Protected registry — no RLS/API changes in Pass 1 |

### Appearance (sampled)

| Surface | Result |
|---------|--------|
| Light / Dark / OG full matrix | **NOT RUN** |
| Legacy glass in Trade Rooms paths | **SRC** PASS with **P2** residuals (mobile broadcast panel hints, some amber legacy strings) |

### Responsive

| Viewport | Result |
|----------|--------|
| 1440×900 / 390×844 | **NOT RUN** |
| Sidebar expanded/collapsed | **NOT RUN** |

### State ownership / realtime

| Check | Result |
|-------|--------|
| Duplicate broadcast polls | **PASS** (AUTO) | `broadcastPollVisibility.test.ts` |
| `backendV2.rooms` enabled | **NOT APPLICABLE** | Flags OFF per protection |
| Room bootstrap generation guards | **PASS** (SRC+AUTO) | `communityRoomSelectionGuards.test.ts` + page fixes |

---

## Findings register (IMP-10H)

| ID | Sev | Summary | Root cause | Resolution | Verify |
|----|-----|---------|------------|------------|--------|
| TR-10H-001 | P1 | Stale channels/messages when switching rooms | Legacy path applied cache/`loadSections` without room id or generation guards; UI not cleared synchronously on room change | Clear conversation state at bootstrap start; guard `loadSections` + legacy cache with `loadGen` / `selectedRoomIdRef` — `app/community/page.tsx` | SRC; `communityRoomSelectionGuards.test.ts` |
| TR-10H-002 | P1 | Desktop sidebar room click always `router.push` | `onSelectRoom` reused mobile handler | `selectTradeRoom` uses `router.replace` on desktop — same file | SRC |
| TR-10H-003 | P3 | `effectiveJoinPolicy` unit test fails | Test assumes `visibility: private` forces approval; implementation uses `preservesLegacyPrivate` + `roomRequiresJoinApproval` for runtime | **Documented** — not changed (protected join/RPC semantics); update test in Pass 3 if product confirms draft model | AUTO fail in isolation (`tradeRoomConfiguration.test.ts`) |
| TR-10H-004 | P2 | Favorite ordering overridden by owner-first sort | `sortedSidebarRooms` recomputes order | Recorded Pass 2 — use favorite sort as primary key |
| TR-10H-005 | P2 | Mobile sidebar rows omit favorite star | Star UI `md+` only in `TradeRoomsSidebar` | Recorded Pass 2 |
| TR-10H-006 | P3 | Broadcast bar hidden on phone-web rooms home | `tradeRoomConversationActive` gate | Recorded — product decision |
| TR-10H-BUILD | — | Production build typecheck failure | `PsychologyCoachChat.tsx` invalid `phase === "loading"` | **Unrelated** — do not fix in Trade Rooms package | BUILD blocked |

---

## Architecture confirmation

| Concern | Owner |
|---------|--------|
| Room UI selection + messages | `app/community/page.tsx` + session cache refs |
| Room bootstrap (flagged) | `loadRoomBootstrapForUser` when `backendV2.rooms` ON (still OFF) |
| General Voice | `tradeRoomLiveVoiceStore.ts` — `tt/{roomId}/voice` |
| Broadcast + OBS | `tradeRoomBroadcastStore.ts` only |
| Broadcast chat | LiveKit data via broadcast store (not `room_messages`) |
| Favorites | `room_members.is_favorited` + `sortMemberRoomsWithFavorites` |
| Protected paths | No iOS, Supabase migrations/RLS, LiveKit infra, credential APIs, or flags touched in 10H |

---

## Automated verification summary

| Suite | Result |
|-------|--------|
| 19 Trade Rooms / broadcast / voice test files (65 tests) | **Pass** |
| `tradeRoomConfiguration.test.ts` (1 case) | **Fail** (TR-10H-003, pre-existing / test drift) |
| ESLint (Trade Rooms scope) | **Not run** |
| `tsc --noEmit` (full) | **Fail** — unrelated modules |
| `npm run build` | **Fail** — PsychologyCoachChat TS (TR-10H-BUILD) |

---

## Manual product owner checklist (highest risk)

1. **Room switch** — Open room A, switch to room B quickly; confirm channels/messages never show A’s content.
2. **Send trade** — Open picker; confirm trades load; send; verify preview; confirm no console 42501.
3. **Favorites** — Toggle star; refresh; confirm order and persistence.
4. **Room Info** — Open/close on desktop and mobile; voice + broadcast must continue.
5. **General Voice** — Join; switch text channel; open Room Info; leave room and return.
6. **Watch live** — Join as viewer; chat; raise hand; leave; host ends stream.
7. **OBS host** — Go Live → OBS; copy credentials; stream; private preview; Go live to room; verify Explore does not show until public; End broadcast.
8. **GV + broadcast** — Overlap warning when appropriate; GV survives broadcast end.
9. **Appearances** — Light, Dark, OG on composer, sidebars, broadcast bar, OBS setup.
10. **Cross-platform** — One web↔iOS pair for messages and one for live viewing if devices available.

---

## Pass status

| Pass | Trade Rooms status |
|------|-------------------|
| **Pass 1 implementation** | **Complete** (10B–10H documentation + P1 fixes) |
| **Pass 2 visual refinement** | **Pending** — P2 sidebar favorite UX, residual glass/amber strings |
| **Pass 3 data / perf / release** | **Pending** — room bootstrap flag, full RTV, build green, `tradeRoomConfiguration` test alignment |

---

## Retrospective

### What worked well

- Store-centric broadcast/voice ownership prevented duplicate LiveKit managers across 10E–10G.
- Contract tests for OBS discoverability and global chrome visibility caught prep-vs-public regressions without RTV.
- Reusing Messages primitives (composer, trade picker RPC, bubbles) reduced authorization regression risk.

### Recurring mistakes

- Navigation handlers shared between mobile and desktop (`router.push` vs `replace`).
- Async section loads without `selectedRoomIdRef` guards after room switches.
- Secondary sorts (owner-first) silently overriding favorite ordering.

### Preventative patterns

- On room id change: **synchronous UI reset** then generation-guarded async apply.
- Label derived OBS/broadcast phases in one module (`tradeRoomObsHostUiLabels`).
- Regression matrix must separate AUTO vs RTV vs MEDIA — never infer playback from `tsc`.

---

## Readiness

- **IMP-10 Pass 1:** Ready for PO review after checklist above.
- **Production release:** **Not ready** — build blocker outside Trade Rooms, RTV/MEDIA/XPLAT incomplete, backend V2 room flags off.

**No commit, push, or deploy.**