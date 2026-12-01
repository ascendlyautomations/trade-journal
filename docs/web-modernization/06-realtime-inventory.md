# Audit 06 — Realtime Subscription Inventory

**Date:** 2025-11-30  
**Method:** ripgrep `supabase.channel` / `postgres_changes` + file reads (**S**)

**Policy:** `lib/realtimePublicationPolicy.ts` — `stories`, profile/achievement post likes watches **disabled**; new tables require publication review (**backend change = blocked**).

---

## Summary

| Metric | Value | Verify |
|--------|-------|--------|
| Distinct postgres_changes channel patterns | **17 file locations** | S |
| Shared / ref-counted | `notificationRealtime.ts` only | S |
| Feed concurrent channels (max per user) | **5** on `/feed` | S |
| iOS model | `RealtimeHub` single owner | native-ios ARCHITECTURE §10 |
| LiveKit | Separate from Supabase RT | S |

**ST-010:** Web is **distributed** (per-screen), not hub-centralized. Duplicate risk on feed + profile reel likes **ST-011**.

---

## Inventory table

| ID | Owner file | Topic pattern | Table(s) | Filter | Scope | Cleanup | iOS analog |
|----|------------|---------------|----------|--------|-------|---------|------------|
| RT-001 | `lib/notificationRealtime.ts` | `notif-shared-${userId}` | `notifications` | `user_id=eq.*` | **Global** (ref-count) | remove when listeners=0 | Session notifications |
| RT-002 | `lib/UserProfileProvider.tsx` | profile topic **S** | `profiles` | self id | **Global** session | on sign-out | Entitlements/profile |
| RT-003 | `lib/useBrokerImportedTradesRealtime.ts` | `broker-trades-${userId}` | `trades` | `user_id=eq.*` | **Global** bridge | effect cleanup | Broker import |
| RT-004 | `app/(app)/feed/page.tsx` | `feed-trade-posts-${userId}` | trade posts | user-scoped | Screen | effect cleanup | Feed inserts |
| RT-005 | same | `feed-profile-posts-${userId}` | profile posts | | Screen | same | |
| RT-006 | same | `feed-achievement-posts-${userId}` | achievement posts | | Screen | same | |
| RT-007 | same | `feed-reels-${userId}` | reels | | Screen | same | |
| RT-008 | same | `feed-reel-likes-${userId}` | reel likes | | Screen | same | |
| RT-009 | `app/profile/[id]/page.tsx` | `profile-reel-likes-${profileId}` | reel likes | profile | Screen | cleanup | Detail likes |
| RT-010 | `lib/useCommentLikes.ts` | per-hook topic | comment likes | comment ids | Component | cleanup | Detail likes |
| RT-011 | `app/components/TradeSocialLayer.tsx` | trade social topic | posts/likes/comments | trade id | Component | cleanup | Trade detail social |
| RT-012 | `app/(app)/messages/MessagesShell.tsx` | inbox topic **S** | conversations/messages | user | Inbox mounted | stale sweep + remove | Inbox |
| RT-013 | `app/(app)/messages/[id]/page.tsx` | thread topic **S** | messages, members, etc. | conversation | Thread mounted | stale sweep | DM thread |
| RT-014 | `lib/communityRoomLiveChannel.ts` | `room-live-${roomId}` | `room_messages`, reactions, broadcast rows | room_id | Active room | removeChannel | Room messages |
| RT-015 | `app/community/page.tsx` | typing topic **S** | broadcast/typing | community | Community page | ref cleanup | Rooms typing |
| RT-016 | `lib/communityRoomUnread.ts` | `community-unread-${userId}` | room read state | user | Module singleton | visibility + cleanup | Badge |
| RT-017 | `lib/useActiveStories.ts` | — | **stories** | — | **None** (disabled) | N/A | Stories (other path) |

### Non–postgres_changes

| ID | Owner | Transport | Notes |
|----|-------|-----------|-------|
| RT-LK-001 | `tradeRoomBroadcastStore.ts` | LiveKit `RoomEvent.*` | Broadcast AV |
| RT-LK-002 | `tradeRoomLiveVoiceStore.ts` | LiveKit | Voice channels |
| RT-LK-003 | `roomRealtimePresence.ts` | Supabase Presence on room channel | Attached in RT-014 |

---

## Lifecycle patterns (verified)

**Good:**

- `notificationRealtime` — listener ref-count, one channel per user.
- `communityRoomLiveChannel` — removes duplicate topics before subscribe.
- Messages thread/shell — removes stale channels with same topic before resubscribe (`realtimeChannelTopic.ts`).

**Risky:**

- **Feed mounts 5 channels** simultaneously — acceptable if lifetime = feed route, but cost on mobile data **ST-011** **M**.
- **Broker trades** global filter on all trade events — filters client-side to broker imports **S**; still receives all trade events **ST-012**.
- **Profile reel likes** vs **feed reel likes** — overlapping table, different filters **ST-011**.

---

## Reconnection & fallback

| Pattern | Location |
|---------|----------|
| Supabase client auto-reconnect | Default SDK **A** |
| `channel.subscribe(async (status) =>` | `communityRoomLiveChannel.ts` **S** |
| Visibility-based poll | `communityRoomUnread.ts`, messages shell, broadcast store **S** |
| No global reconnect coordinator | **ST-013** |

**Polling fallbacks:** Broadcast visibility poll in `tradeRoomBroadcastStore.ts` **S** — not full data polling.

---

## Recommended ownership (documentation only)

| Domain | Target owner | Notes |
|--------|--------------|-------|
| Notifications | Keep `notificationRealtime` | Extend pattern |
| Session profile | Keep in UserProfileProvider or move to `profileRealtimeCoordinator` | Low priority |
| Feed inserts/likes | **FeedRealtimeManager** (module, not React) | Merge RT-004–008 with ref-count |
| Broker trades | Keep global bridge | Consider server filter if publication allows — **blocked** without backend |
| Messaging | **MessagingRealtimeCoordinator** per conversation + inbox | Dedupe RT-012/013 rules |
| Rooms | Keep `communityRoomLiveChannel` | Already shared helper |

**Central RealtimeHub clone?** **Not justified wholesale** — browser screens unmount; iOS retains tabs. Hybrid: **global session channels** (RT-001–003, profile) + **feature coordinators** with ref-count (**ST-014**).

---

## Duplicate detection (runtime)

**Not measured** in Audit 06. RTV procedure:

1. Staging login; DevTools → Network → WS frames filter `phx` / realtime.
2. Navigate feed → count parallel channel joins (**acceptance:** ≤6 including notifications).
3. Open DM thread → inbox channel should teardown or coexist per product spec **M**.
4. `supabase.getChannels().length` via console on community room **M**.

---

## Corresponding iOS subscriptions

See `native-ios/ARCHITECTURE.md` §10 lifetime table. Web generally matches **intent** but not **lifetime** (web tears down on route leave; iOS uses grace periods **A**).