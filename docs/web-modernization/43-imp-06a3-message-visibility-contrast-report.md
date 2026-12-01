# IMP-06A.3 — Message Visibility & Composer Contrast Fix

**Status:** Implemented — PO visual + authenticated RTV pending  
**Date:** 2025-12-01  
**Builds on:** [42-imp-06a2](./42-imp-06a2-message-composer-shared-trade-report.md)

## Confirmed root causes

| Symptom | Root cause | Fix |
|---------|------------|-----|
| **Incoming text invisible (Light)** | Incoming bubble used `bg-white/10 text-white` on a **light thread surface** — white body text on near-white glass | Web path uses `tt-messages-v2-bubble-incoming` / `outgoing` via `lib/messagesV2Ui.ts` (not legacy Tailwind pairs) |
| **Plus / mic invisible (Light)** | Thread + pane forced **`text-white`** inheritance; composer action CSS was scoped under **`[data-tt-dm-thread]`** (native-only attribute) | Pane/thread use `var(--tt-text)`; `MESSAGES_V2_COMPOSER_ACTION_CLASS` with explicit border/foreground; CSS targets `.tt-messages-v2-composer-action` globally under V2 |
| **Reactions/replies low contrast** | `MessageReactionChips` + `ReplyReferenceBlock` hardcoded dark-glass colors | `variant="v2"` on reactions; `webV2` on reply quotes |

## Changes (high level)

- `lib/messagesV2Ui.ts` — semantic bubble/share/placeholder shells  
- `app/(app)/messages/[id]/page.tsx` — web bubbles, timestamps, dividers, structured messages  
- `messagesV2Canvas.css` — incoming/outgoing bubble tokens, composer action scope, voice idle bars  
- `DmStyleComposer`, `VoiceMessageBubble`, `ReplyReferenceBlock`, `MessageReactionChips`

## Verification matrix

| Check | Agent |
|-------|-------|
| `tsc` / ESLint (touched paths) | See below |
| Authenticated browser + computed contrast (4.5:1 text, 3:1 icons) | **Not run** |
| Appearance switch with conversation open | **Not run** |

## Preserved

Workspace layout, inbox, composer anchor (06A.2), shared trade compact cards, Trade Rooms button, payloads, Supabase, native iOS.

## Stop line

No commit, push, or deploy — **PO visual review**.