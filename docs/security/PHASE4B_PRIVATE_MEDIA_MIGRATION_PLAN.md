# Phase 4B — Private DM / Voice Media Migration Plan (planning only)

**Status:** Planning document — **no bucket visibility changes** without approval.  
**Driver:** P4-02 — public `screenshots` and `message-audio` buckets allow URL-based reads without app auth.  
**Full inventory & Phase 5 scope:** [`PHASE4B_PHASE5_STORAGE_SECURITY_AUDIT.md`](./PHASE4B_PHASE5_STORAGE_SECURITY_AUDIT.md) (2026-12-12 staging read-only).

---

## Goals

- Move **DM images** and **DM voice notes** to non-public storage with **authorized reads** (signed URLs or authenticated storage API).
- **Avoid regressions** for public social surfaces, trade screenshots, trade-room attachments, and **released iOS** clients that embed `/object/public/...` URLs in local DB/history.

---

## Inventory (dependencies)

| Surface | Bucket / path pattern | Current visibility | Consumers |
|---------|----------------------|-------------------|-----------|
| DM images | `screenshots` `{userId}/opt/{timestamp}.*` | Public | `messages.image_url`, web thread, iOS Messaging |
| DM voice | `message-audio` | Public | `messages.audio_url` |
| Trade / journal screenshots | `screenshots` (trade flows) | Public | Trades, feed cards, profile |
| Public posts / reels | `screenshots`, other media buckets | Public | Feed bootstrap, CDN transforms |
| Trade room chat media | Room message `image_url` / attachments | Mixed | Community UI, room bootstrap |
| Historical rows | DB columns store full public URLs | — | Backfill required before tightening bucket |

---

## Proposed phases (future approval)

### B1 — Read path dual-stack

1. Upload new DM media to **`dm-attachments`** (private) while leaving legacy public URLs readable.
2. BFF or storage RLS policy: only **conversation participants** (or service role) can `createSignedUrl` for objects keyed by `conversation_id` / owner.
3. Web + iOS: prefer signed URL helper when `image_url` / `audio_url` is private-scheme or bucket id is non-public.

### B2 — Backfill & URL rewrite

1. Job lists `messages` with public DM URLs (heuristic: conversation row + URL matches `screenshots` + not referenced from public post tables).
2. Copy objects to private bucket; update rows to storage path or short-lived signed URL template marker.
3. **Do not delete** source objects until verify pass + rollback window.

### B3 — Bucket tightening

1. Only after B2 coverage ≥ agreed threshold: set `message-audio` `public = false`.
2. **Do not** make global `screenshots` private without splitting trade/public vs DM prefixes (separate bucket or path-based policies).

### B4 — iOS compatibility

1. Ship app version that handles both URL shapes **before** disabling public reads for new uploads.
2. Document minimum iOS version; older builds retain read access to legacy public URLs until TTL/backfill completes.

---

## Authorization model (target)

- **Signed URLs:** short TTL (e.g. 15–60 minutes), regenerated on thread open; cache in memory only.
- **Storage RLS:** object metadata includes `conversation_id` or `owner_user_id`; SELECT aligned with `is_conversation_participant`.
- **Trade room attachments:** separate policy tree (`is_active_room_member`).

---

## Rollback

1. Re-enable `public = true` on affected buckets (staging first).
2. Stop private upload path in feature flag; clients fall back to existing public URL builder.
3. DB: keep `legacy_public_url` column or JSON metadata during transition for one release cycle.

---

## Verification (when executed)

- Synthetic DM image/voice: participant read OK; stranger GET 403/404.
- Public trade screenshot unchanged.
- Feed/post media unchanged.
- iOS regression: thread history, voice playback, share sheet.

---

## B0 — prerequisite (storage platform)

Remove legacy **`Allow reads` (`using (true)`)** and **`Allow uploads` (`with check (true)`)** on `storage.objects` before trusting private-bucket RLS. See audit finding **S-01**.

## Open decisions (need product approval)

- TTL and offline caching behavior for signed URLs on iOS.
- Whether to split `screenshots` into `screenshots-public` vs `screenshots-private` vs conversation-scoped bucket.
- Retention of legacy public URLs indefinitely vs hard sunset date.
- **B0** policy removal window and unknown-client risk.
- Minimum iOS version (**1.1** currently depends on permanent public URLs for DM/voice).