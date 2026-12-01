# IMP-06A — Messages & Conversations Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual review)  
**Date:** 2025-12-01  
**Authority:** Native iOS Messages V1.1 (source inspected under `native-ios/.../Features/Messages/`).

## Native inventory (shipped)

| Area | Native reference | Web Pass 1 |
|------|------------------|------------|
| Inbox sections | Owned room (no header) → Pinned → DMs → Trade Rooms | `MessagesDesktopInbox` + existing `MobileWebMessagesInbox` (same `splitMobileWebMessagesInbox`) |
| Trade Room top | Owned room row above DMs | Desktop + mobile |
| Group icon | `ExperienceIcon(.rooms)` on groups | `Users` icon on V2 desktop rows |
| Compact spacing | `MessagesInboxLayout` xxs section spacing | `gap-1` / tight section labels |
| Split workspace | N/A (single stack on phone) | `lg+` two-panel, 300–360px inbox |
| Story reply preview | 9:16 bubble, play on video | `StoryReplyPreviewRow` `layout="bubble"` |
| Story open context | `StoryViewerEntryContext.dmReferencedStory` | Still routes `/story/{id}` — **Stories package dependency** |
| Reactions / replies | MessageReaction*, reply strip | Unchanged (existing web) |
| Realtime / stores | `MessagingDomain`, `MessagesInboxStore` | Unchanged — no new stores |

## Web gaps closed (Pass 1)

1. **Desktop split** — `messagesV2Canvas.css`, `[data-tt-messages-v2]`, inbox `lg:w-[min(100%,360px)]`, bounded viewport height.
2. **No auto-open** — Removed desktop auto-`replace` to first conversation (spec: no arbitrary read).
3. **Empty selection** — Improved `/messages` empty pane copy + tokens.
4. **V2 appearance** — Semantic surfaces for inbox, rows, composer field, bubbles (CSS overrides on thread).
5. **Story reply** — Owner-aware `storyReplyContextLabel`, larger preview, video play badge.
6. **Composer** — `keyboardSendStyle="shift-newline"` on web DM composer; V2 field tokens.

## Preserved (no change)

- Supabase RPCs, RLS, flags (`messageThreads` **not** enabled).
- `messagingBootstrapCache`, `conversationSessionCache`, realtime topics, optimistic send.
- Trade Rooms voice/LiveKit/moderation boundaries.
- Native iOS shell / global header.

## `messageThreads` / thread bootstrap

| Flag | Web default | iOS default |
|------|-------------|-------------|
| `messages` (inbox bootstrap) | ON | ON |
| `messageThreads` (thread bootstrap) | OFF | ON |

**Limitation (documented, not masked):** Web thread init still uses legacy multi-fetch path when `messageThreads` is OFF; mark-read differs from bootstrap path → unread edge cases until flag alignment (see `06-state-realtime.md` SM-031). **No flag enablement in this pass.**

## Story reply — remaining dependency

Full **dmReferencedStory** viewer (single story, no feed carousel, expired retention) requires **Stories / Feed viewer package** — not opened here. Current tap: `/story/{id}` fallback page.

## Tests

| Test | Result |
|------|--------|
| `lib/storyReplyMessage.test.ts` | **Passed** (2 tests) |

## Verification

| Check | Result |
|-------|--------|
| `npm run build` | **Failed** — unrelated TS in `PsychologyCoachChat.tsx` (`phase === "loading"`); Messages sources compiled. Incidental fix: export `ScorecardInsight` from `lib/scorecard/index.ts`. |
| Authenticated browser RTV | **Not run** |
| iOS ↔ web cross-device | **Not run** |
| Lint | Not run in agent |

## Files (primary)

- `app/(app)/messages/messagesV2Canvas.css`
- `app/(app)/messages/MessagesShell.tsx`
- `app/components/messages/MessagesDesktopInbox.tsx`
- `app/components/messages/MessagesConversationRow.tsx`
- `app/components/messages/StoryReplyPreviewRow.tsx`
- `lib/storyReplyMessage.ts`
- `app/(app)/messages/[id]/page.tsx` (scoped attrs, story label, composer)