# iOS Private Media Integration Handoff (B1 — finalized)

**Last updated:** 2026-12-12 (B1 web completion)

---

## Flags

| Surface | Env / config | Default | Purpose |
|---------|----------------|---------|---------|
| Web new uploads | `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA=1` | off | Route sends to `dm-attachments` / `dm-audio` |
| Server new uploads (optional) | `TRADETRAXS_PRIVATE_DM_MEDIA=1` | off | Future server-initiated private uploads |
| **Read / sign** | *(none)* | always on | `POST /api/messaging/private-media/sign` uses registry + RLS; **not** gated by upload flag |

iOS: use remote config for **upload** only. **Always** implement sign + refresh for rows with `private_media_bucket` / `private_media_path`.

---

## Object path (required shape)

```
{scopeId}/{ownerUserId}/{uploadId}/media.{ext}
```

- DM: `scopeId` = `conversationId`
- Room private attachment: `scopeId` = `roomId`
- `storage.foldername()` uses **directory segments only** — final filename (`media.ext`) is required.

Buckets: `dm-attachments`, `dm-audio`, `room-attachments` (all private).

---

## Upload (DM image)

1. Build path as above.
2. Upload to bucket with user JWT (`cacheControl: 0`, `upsert: false`).
3. `rpc_v1_register_private_media_object` with `{ p_bucket, p_path, p_conversation_id, p_content_type }`.
4. Insert message with **`private_media_bucket` + `private_media_path` only** — no signed URL, no public URL.

Voice: same with `dm-audio` and `type: voice`.

---

## Read / playback

1. Read `private_media_bucket` / `private_media_path` from message row (thread RPC includes fields as of `20261216150000_messaging_private_media_rpc_projection.sql`).
2. `POST /api/messaging/private-media/sign`

```http
Authorization: Bearer <supabase_access_token>
Content-Type: application/json

{
  "bucket": "dm-attachments",
  "path": "<conversationId>/<ownerUserId>/<uploadId>/media.jpg",
  "conversationId": "<uuid>"
}
```

Room:

```json
{ "bucket": "room-attachments", "path": "...", "roomId": "<uuid>" }
```

3. Response `200`:

```json
{ "signedUrl": "https://…/object/sign/…", "expiresInSec": 900 }
```

4. Errors: `401`, `403` (not participant / unknown object), `400` (bad path), `502` (sign failure).
5. Refresh when ≤ **2 minutes** before expiry (web cache skew). On `403` from media fetch, re-sign once.

**Do not** fall back to `image_url` / `audio_url` when private refs are set.

---

## Caching & revocation (document for product)

- Signed URLs valid **900s**; Supabase cannot revoke early except by deleting the object.
- Leaked URL works until expiry; use short TTL + in-memory cache only.
- Clear cache on logout / account switch (web: `bumpPrivateMediaViewerGeneration` + `clearAllPrivateMediaSignedCache`).
- Ignore stale async sign responses when generation changes.

---

## Swift touchpoints (legacy App Store ~1.1)

| File | Today |
|------|--------|
| `OptimisticOutboundImageSupport.swift` | `screenshots` + `publicURL` |
| `ConversationViewModel.swift` | `message-audio` + `publicURL` |
| `DefaultImagePipeline.swift` | public object URLs only |

Ship dual-stack: if `private_media_path != nil` → sign API; else existing public URL path.

---

## Staging verification

- `npm run test:storage-phase4b-regression` (includes BFF sign HTTP when `TRADETRAXS_STAGING_APP_LOCAL_URL` or `TRADETRAXS_STAGING_APP_URL` set)
- Local: Next on `:3001` with **staging** `NEXT_PUBLIC_SUPABASE_URL` only (`vasclfbyzwlhngbiwiaq`)

---

## Private room attachments (web B1 follow-up)

- Bucket: `room-attachments` (private). Upload only when **both** `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA=1` and room `is_private=true`.
- Public community rooms continue `screenshots` public URLs (unchanged visibility).
- Register via `rpc_v1_register_private_media_object` with `p_room_id`; insert `room_messages.private_media_*` (no signed URL in DB).
- Display/sign: same BFF `POST /api/messaging/private-media/sign` with `roomId` scope.

---

## P4-17 — Private Realtime typing (coordination)

**Migration:** `20261217120000_messaging_social_p4_11_17.sql` — RLS on `realtime.messages` for Broadcast extension on topics `messages-{conversationId}` and `typing-room-{roomId}`.

**Web (staging):** set `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME=1`, call `supabase.realtime.setAuth(accessToken)` before subscribe, and use `private: true` on typing channels (`typingRealtimeChannelConfig`).

**iOS:** Mirror web — `RealtimeChannelV2` (or equivalent) with `isPrivate: true`, refreshed JWT via `realtime.setAuth`, same topic names. Ship behind remote config; **older builds** that keep public channels may still receive typing broadcasts until upgraded (documented residual exposure; not message content).

**Invite metadata (P4-11):** direct `rooms` SELECT by slug removed for non-members; use `rpc_v1_trade_room_invite_lookup(p_ref:)` for invite sheets / deep links (web already does).