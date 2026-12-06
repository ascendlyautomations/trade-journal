# C2-003 — DM read realtime parity (web)

## Client

- **Module:** `lib/messaging/messagingRealtimeSession.ts`
- **Ownership:** one Supabase channel per signed-in user (`messaging-realtime-{userId}`), retained from `UserProfileProvider` whenever `messages` or `messageThreads` backend-v2 flags are on.
- **Inbox INSERT:** `messages` inserts → local bootstrap + session badge patch (nav badges while Messages is unmounted).
- **DM read:** `conversation_member_preferences` `INSERT`/`UPDATE` with `user_id=eq.{viewer}` → `patchMessagingInboxAfterThreadRead` (parity with iOS `dm-read:{userID}`).
- **Echo guard:** `isConversationReadMarkInFlightOrRecent` skips redundant read-cursor handling after local `mark_conversation_read`.
- **Reconnect:** debounced `loadMessagingBootstrapForUser({ force: true })` refreshes aggregate unread.
- **Logout / switch:** `resetMessagingRealtimeSession` on S2 cache clear.

## Database dependency (staging verified 2026-12-04)

Cross-device read sync **requires** `public.conversation_member_preferences` in publication `supabase_realtime`.

Staging project `vasclfbyzwlhngbiwiaq` currently publishes `messages` only (not `conversation_member_preferences`). Until a forward migration adds:

```sql
alter publication supabase_realtime add table public.conversation_member_preferences;
```

web and iOS `dm-read` postgres_changes watches will not receive live read-cursor events (reconnect bootstrap reconcile is the fallback).

RLS is already correct: `conversation_member_prefs_select_self` (`user_id = auth.uid()`).