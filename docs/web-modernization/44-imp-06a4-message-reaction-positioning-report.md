# IMP-06A.4 — Message Reaction Positioning

**Status:** Implemented — PO visual RTV pending  
**Date:** 2025-12-01  
**Builds on:** [43-imp-06a3](./43-imp-06a3-message-visibility-contrast-report.md)

## Confirmed root causes

| Issue | Root cause | Fix |
|-------|------------|-----|
| Reactions disconnected / over timestamps | Web used **`absolute bottom-0 translate-y-1/2`** (50% overlap) with timestamp **outside** the bubble stack; **`pb-5` reserved on every reactable message** | In-flow `MessageReactionBubbleStrip` with **7px** upward overlap (iOS `MessageReactionLayout.pillOverlapIntoBubble` ≈5, spec 6–8); reserve padding **only when summaries exist** |
| Misaligned corners | Absolute left/right anchoring ignored bubble width | **Incoming `justify-start`**, **outgoing `justify-end`** with 4px corner inset |
| Timestamp collision | Fixed `mt-1` regardless of reaction height | `afterReactions` → `MESSAGE_REACTION_TIMESTAMP_GAP_CLASS` (~6px below strip) |

## Native reference

`MessageReactionStrip.swift` / `ConversationBubbleView.messageReactionRowInFlow` — reactions below bubble in flow with negative top padding.

## Reusable surface

- `lib/messageReactionLayout.ts` — shared metrics  
- `MessageReactionBubbleStrip.tsx` — used by `DmMessageReactions` and `RoomMessageFooter` (attach mode; `isOutgoing` prop for rooms)

## Verification matrix

| Check | Agent |
|-------|-------|
| ESLint / `tsc` (touched paths) | See below |
| Authenticated add/remove reactions, multiline, media, narrow mobile | **Not run** |

## Preserved

Reaction payloads, toggle/remove, optimistic + realtime paths, native iOS, backend.

## Stop line

No commit, push, or deploy — **PO visual review**.