# IMP-06A.1 — Messages Functionality & Visual Refinement

**Status:** Implemented — PO visual + functional RTV pending  
**Date:** 2025-12-01  
**Builds on:** [35-imp-06a](./35-imp-06a-messages-web-v2-report.md)

## Confirmed root causes & fixes

| Issue | Root cause | Fix | Prevention |
|-------|------------|-----|------------|
| **Trade share “missing” after send** | `handleSendTrade` inserted DB row but did not append to local `messages` or seed `tradesById` | Optimistic append + trade cache key seed; inbox patch via `previewFromMessage` | Regression: `conversationInboxSync.preview.test.ts` + manual send RTV |
| **Raw JSON inbox previews** | Realtime/hydration used raw `content` / `last_message` for legacy story replies (`type: text` + JSON body) | `sanitizeInboxLastMessagePreview`, `previewFromMessage` final sanitize pass; inbox map + merge patches | `conversationListPreview.test.ts`, `conversationInboxSync.preview.test.ts` |
| **Trade picker empty / flaky** | No loading/error differentiation; cache not prioritized; backtests included | Cache-first, fetch cap 200, `isBacktestTradeRow` filter, loading/error UI | Manual picker RTV |
| **Oversized unavailable story cards** | Unavailable bubble used full preview chrome | Compact text-only unavailable block in `StoryReplyPreviewRow` (`layout="bubble"`) | Visual RTV |
| **Light desktop workspace** | Inbox + thread read as separate floating panes | `tt-messages-v2-workspace` unified surface + column divider CSS | Visual RTV (light/dark/OG) |
| **Thread header invisible (light)** | Legacy `text-white` / glass on header | `tt-messages-v2-thread-header` semantic overrides | Computed-style check |
| **Composer chrome** | Dark hard-coded bar + emoji actions on desktop V2 | `messagesV2Chrome` + Lucide attach/trade/mic + semantic shell tokens | Visual RTV |

## Native iOS ↔ web compatibility (audit, no native changes)

- **Story reply:** JSON body in `content` with `type: text` or `story_reply` — web decode/render aligned; inbox preview uses `storyReplyPreviewText`.
- **Story share / trade / voice / image:** Existing decoders retained; inbox previews centralized in `conversationListPreview.ts`.
- **No new message formats**; historical JSON payloads sanitized at preview boundaries only.

**Not verified in agent:** Live iOS ↔ web send/receive matrix (requires devices + signed-in accounts).

## UI / UX (06A.1)

1. **New Chat / Group** — `MessagesInboxComposeControl` plus menu inline with search (removed duplicate action row).
2. **Trade Rooms** — Redundant shell button removed when section row already provides navigation (`MessagesShell`).
3. **Desktop workspace** — Single bounded card, inbox `border-right`, thread nested borders suppressed at `lg+`.
4. **Shadows** — Reduced on story/trade message shells.

## Tests

```bash
node --experimental-strip-types --test \
  lib/conversationListPreview.test.ts \
  lib/conversationInboxSync.preview.test.ts \
  lib/storyReplyMessage.test.ts
```

**Result:** 6/6 passed (agent run).

## Verification matrix

| Check | Agent |
|-------|-------|
| Unit tests above | **Pass** |
| `npm run build` | **Not re-run** (known unrelated `PsychologyCoachChat.tsx` blocker from 06A) |
| Authenticated browser RTV | **Not run** |
| iOS ↔ web cross-device | **Not run** |
| ESLint full tree | **Not run** |

## Files (primary)

- `lib/conversationListPreview.ts`, `lib/conversationInboxSync.ts`, `lib/storyShareMessage.ts`
- `lib/conversationListPreview.test.ts`, `lib/conversationInboxSync.preview.test.ts`
- `app/(app)/messages/MessagesShell.tsx`, `messagesV2Canvas.css`
- `app/(app)/messages/[id]/page.tsx` (trade send, picker, header class)
- `app/components/messages/StoryReplyPreviewRow.tsx`
- `app/components/messages/MessagesInboxComposeControl.tsx`
- `app/components/DmStyleComposer.tsx`

## Preserved (unchanged)

Supabase schema/RLS/RPCs, feature flags, native iOS, realtime topics, trade eligibility/RLS, `messageThreads` OFF.

## Stop line

No commit, push, or deploy — **PO visual review**.