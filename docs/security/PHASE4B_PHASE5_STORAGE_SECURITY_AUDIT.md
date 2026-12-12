# Phase 4B / Phase 5 — Storage Security & Private Media Audit

**Scope:** Planning + read-only staging inspection (`vasclfbyzwlhngbiwiaq`).  
**No bucket changes, object deletion, production access, commits, pushes, or deployments.**

**Related:** [`PHASE4B_PRIVATE_MEDIA_MIGRATION_PLAN.md`](./PHASE4B_PRIVATE_MEDIA_MIGRATION_PLAN.md), [`MESSAGING_SOCIAL_PHASE4A_FOLLOWUP_REPORT.md`](./MESSAGING_SOCIAL_PHASE4A_FOLLOWUP_REPORT.md)

---

## Executive summary

| Severity | Finding | Count (themes) |
|----------|---------|----------------|
| **Critical** | DM / voice media in **public** buckets; **permanent public URLs** in `messages` | P4-02 |
| **Critical** | Legacy storage policies **`Allow reads` (`using (true)`)** and **`Allow uploads` (`with check (true)`)** negate per-bucket RLS for Storage API access | S-01 |
| **High** | Shared **`screenshots`** bucket mixes **public trade/social** and **private DM** objects; predictable `{userId}/opt/{ts}` paths | P4-02b |
| **High** | **`message-audio`** bucket `public = true`; no participant-scoped SELECT; path is `{userId}/{ts}.m4a` only | P4-02 |
| **Medium** | **`Allow uploads 1ym93gt_0`** allows **anon/public-role INSERT** into `screenshots` without folder ownership | S-02 |
| **Medium** | Bug/support/feedback screenshots stored under **`screenshots`** with public URLs | S-03 |
| **Low / deferred** | P4-11 room invite table enumeration; P4-17 public Realtime typing channels | Messaging |

**Controls that already work well:** private `stories` bucket + `story_storage_object_readable`; `draft-media` / `ai-coach-attachments` / `csv-support` owner-scoped policies; `group-avatars` **restrictive** write policies tied to group membership; guest read-only **restrictive** storage mutations; Phase 4A message-row RPC / RLS (metadata gate — does **not** fix URL leakage).

---

## 1. Complete storage inventory (staging, 2026-12-12)

Source: `storage.buckets` query on staging + `pg_policies` on `storage.objects` + repo bootstrap [`003_wp000c_storage_policies.sql`](../../supabase/staging/bootstrap/003_wp000c_storage_policies.sql) and migrations.

### 1.1 Bucket catalog

| Bucket | Public | Size / MIME limits | Intended content | Private user data? |
|--------|--------|-------------------|------------------|-------------------|
| `screenshots` | **yes** | none | Trade charts, achievements, DM images, room/broadcast chat images, bug-report images (path prefix), payouts | **Yes** (DM + some support) |
| `message-audio` | **yes** | none | DM + trade-room voice notes | **Yes** |
| `avatars` | yes | none | Profile avatars; **room-images** under `room-images/opt/` | Public profile |
| `profile_posts` | yes | none | Wall post images | Public social |
| `reels` | yes | none | Trade replay video | Public social |
| `stories` | **no** | none | Story media | Semi-private (audience rules) |
| `group-avatars` | yes | none | Group DM avatars `{conversationId}/opt/` | Group-scoped |
| `draft-media` | no | 50MB; image/video MIME | Composer drafts | User-private |
| `demo-media` | yes | 100MB; image/video | `demo/*` only | No |
| `csv-support` | no | none | Broker CSV uploads | User-private |
| `ai-coach-attachments` | no | 10MB; images | AI coach | User-private |
| `bug-reports` | no | none | (bucket exists; **web uploads to `screenshots`** today) | Should be private |
| `email-assets` | yes | none | Transactional email static assets | Public |

### 1.2 Effective policies (by bucket)

Policies are **permissive OR** unless noted **RESTRICTIVE**. Legacy global policies apply to **all buckets**.

#### Global (all buckets) — staging

| Policy | Cmd | Roles | Effect |
|--------|-----|-------|--------|
| **Allow reads** | SELECT | `public` | `using (true)` — **any principal can SELECT any object via Storage API** |
| **Allow uploads** | INSERT | `authenticated` | `with check (true)` — **upload to any bucket path** if RLS not blocked elsewhere |
| **guest_readonly_no_storage_*** | INSERT/UPDATE/DELETE | `authenticated` | **RESTRICTIVE** — blocks guest JWT mutations |

#### `screenshots`

| Cmd | Policies | Path / auth |
|-----|----------|-------------|
| SELECT | Allow reads; Allow viewing 1ym93gt_0 | **Entire bucket** (public bucket + `using (bucket_id = screenshots)`) |
| INSERT | Allow uploads; Allow uploads 1ym93gt_0; screenshots_storage_insert_own | Own folder `(foldername)[1] = auth.uid()` **or** anon insert to bucket |
| UPDATE | screenshots_storage_update_own | Own folder |
| DELETE | screenshots_storage_delete_own | Own folder |

**HTTP GET** `/storage/v1/object/public/screenshots/*` — **no auth** (bucket public).

#### `message-audio`

| Cmd | Policies | Path / auth |
|-----|----------|-------------|
| SELECT | **Allow reads only** (no per-user SELECT policy) | World-readable via public URL; Storage API also wide open |
| INSERT/UPDATE/DELETE | message_audio_storage_*_own | `(foldername)[1] = auth.uid()` |

#### `avatars`

| Cmd | Notes |
|-----|--------|
| SELECT | Public can view avatars (`true`); Allow reads; bucket policies — **world read** |
| INSERT | Own uid folder **or** `room-images` prefix (trade room images) |
| UPDATE/DELETE | Own folder or room-images |

**Web:** [`tradeRoomImageUpload.ts`](../../lib/tradeRoomImageUpload.ts) → `avatars` + `room-images/opt/…`.

#### `profile_posts` / `reels`

Public read by design; insert/update/delete own folder. **`reels_storage_select`** / profile_posts public read policies.

#### `stories` (private bucket)

| SELECT | `stories_storage_select` + Allow reads | `story_storage_object_readable(name)` — owner, public-active story, follow/private rules |
| INSERT/DELETE | Own folder |

**Signed URLs:** web [`storySignedMedia.ts`](../../lib/storySignedMedia.ts) — default **3600s** TTL.

#### `group-avatars`

| SELECT | World read (anon + authenticated) |
| INSERT/UPDATE/DELETE | **RESTRICTIVE** + `group_avatar_storage_object_allowed` — group `conversation_id` + `is_conversation_participant` |

#### `draft-media`, `ai-coach-attachments`, `csv-support`

Owner-folder SELECT/INSERT/UPDATE/DELETE; csv admin SELECT via `admin_users`.

#### `demo-media`

SELECT only for `name ~~ 'demo/%'`.

#### `bug-reports` / `email-assets`

No bucket-specific policies on staging beyond global **Allow reads** / **Allow uploads**. `bug-reports` is private bucket but **Allow reads** still permits Storage API SELECT. `email-assets` is public HTTP.

### 1.3 Object ownership & path conventions

| Feature | Bucket | Path pattern | Ownership check |
|---------|--------|--------------|-----------------|
| Trade screenshot | `screenshots` | `{userId}/opt/{ts}.jpg` | INSERT own uid folder |
| DM image (web/iOS) | `screenshots` | `{userId}/opt/{ts}.jpg` | Same — **not conversation-scoped** |
| DM voice | `message-audio` | `{userId}/{ts}.m4a` | INSERT own uid folder |
| Room / broadcast image | `screenshots` | `{userId}/opt/…` or URL in `room_messages` | Uploader folder |
| Room banner image | `avatars` | `room-images/opt/…` | Special insert policy |
| Group avatar | `group-avatars` | `{conversationUuid}/opt/…` | Participant helper |
| Story | `stories` | `{userId}/…` | RLS + signed URL |
| Reel | `reels` | `{userId}/…` | Own folder write |
| Profile post | `profile_posts` | `{userId}/…` | Own folder write |
| Bug report image | `screenshots` | `bug-reports/{userId}/opt/…` | Own folder (still public URL) |
| AI coach | `ai-coach-attachments` | `{userId}/…` | Own folder |

### 1.4 Web dependencies (representative)

| Surface | Bucket / URL | Files |
|---------|--------------|-------|
| DM images | `screenshots` + `/object/public/screenshots/` | [`app/(app)/messages/[id]/page.tsx`](../../app/(app)/messages/[id]/page.tsx), [`RoomSharedContentCard.tsx`](../../app/components/messages/RoomSharedContentCard.tsx) |
| DM voice | `message-audio` public URL | [`lib/voiceMessage.ts`](../../lib/voiceMessage.ts) |
| Trade / feed screenshots | `screenshots` public | [`feedPostHelpers.ts`](../../app/components/feed/feedPostHelpers.ts), trade detail pages |
| Room chat upload | `screenshots` | [`app/community/page.tsx`](../../app/community/page.tsx) |
| Room image | `avatars` / `room-images` | [`tradeRoomImageUpload.ts`](../../lib/tradeRoomImageUpload.ts) |
| Group avatar | `group-avatars` | messages page group avatar handler |
| Stories | private + signed | [`storySignedMedia.ts`](../../lib/storySignedMedia.ts) |
| Reels / posts | public | [`lib/reels.ts`](../../lib/reels.ts), [`publishProfilePost.ts`](../../lib/publishProfilePost.ts) |
| Avatars | public | [`profileAvatarUrl.ts`](../../lib/profileAvatarUrl.ts) |
| AI coach | signed server-side | [`lib/server/ai/aiAttachmentStorage.ts`](../../lib/server/ai/aiAttachmentStorage.ts) (30 min) |
| Admin CSV | signed | [`lib/adminCsvSupport.ts`](../../lib/adminCsvSupport.ts) (3600s) |

### 1.5 Native iOS dependencies (repo target **1.1** / `MARKETING_VERSION`)

| Surface | Behavior |
|---------|----------|
| Storage delivery | **`/storage/v1/object/public/` only** — [`DefaultImagePipeline.swift`](../../native-ios/TradeTraxs/TradeTraxs/Data/Images/DefaultImagePipeline.swift), [`SupabaseProviders.publicURL`](../../native-ios/TradeTraxs/TradeTraxs/Data/Supabase/SupabaseProviders.swift) |
| DM images | Upload `screenshots` → persist **full public URL** in message — [`OptimisticOutboundImageSupport.swift`](../../native-ios/TradeTraxs/TradeTraxs/Features/Messages/Conversation/OptimisticOutboundImageSupport.swift) |
| DM voice | Upload `message-audio` → `publicURL` → `audio_url` — [`ConversationViewModel.swift`](../../native-ios/TradeTraxs/TradeTraxs/Features/Messages/Conversation/ConversationViewModel.swift) |
| Trade rooms voice/images | Same buckets — [`RoomConversationViewModel.swift`](../../native-ios/TradeTraxs/TradeTraxs/Features/TradeRooms/Conversation/RoomConversationViewModel.swift) |
| Stories | Private bucket helpers + signed path support — [`StoryStoragePathSupport.swift`](../../native-ios/TradeTraxs/TradeTraxs/Data/Media/StoryStoragePathSupport.swift) |
| Caching | Long-lived public URLs; local optimistic image store for in-flight sends |

**Released App Store builds** at **1.1** share this contract: DM/room attachment playback assumes **stable public URLs** in SQLite/cache.

### 1.6 Upload size & content-type

- Enforced primarily **client-side** (`prepareImageForUpload`, iOS `MediaImagePreparation`).
- Bucket-level: `draft-media`, `demo-media`, `ai-coach-attachments` have `file_size_limit` / `allowed_mime_types` on staging.
- `screenshots` / `message-audio`: **no** server MIME enforcement.

### 1.7 Signed URL usage & expiration

| Use case | TTL | Who mints |
|----------|-----|-----------|
| Stories | 3600s default | Client (`createSignedUrl`) after RLS allows |
| AI coach attachments | 1800s | Server (`service` client) |
| Admin CSV | 3600s | Server |
| DM / voice | **None today** — permanent public URLs | — |

**Revocation:** Supabase signed URLs are valid until expiry; **no instant revoke**. Public URLs remain valid until object deleted or bucket made private. DM uploads set **`cacheControl: 31536000`** (web) — CDN/browser may cache aggressively.

### 1.8 Service-role access paths

- Staging regression / fixtures (`supabase/staging/scripts/*`).
- User deletion storage sweep ([`deleteUserStorage.ts`](../../lib/deleteUserStorage.ts)) — lists/removes by user folder (service or elevated client).
- AI coach / admin signed URL minting.
- Storage **bypasses RLS** with service role — must never be exposed to browsers; BFF must enforce app authorization before signing.

---

## 2. Private media remediation architecture (P4-02)

**Principle:** Do **not** set `screenshots.public = false` globally. Split **intentionally public** trade/social objects from **conversation-private** media.

### 2.1 Target architecture

```mermaid
flowchart LR
  subgraph public_surfaces [Public surfaces]
    T[Trade screenshots]
    F[Feed / posts / reels]
  end
  subgraph private_dm [Private conversation media]
    DMI[dm-attachments bucket]
    DMV[dm-voice bucket or prefix]
  end
  public_surfaces --> screenshots_public[(screenshots or trade-media-public)]
  private_dm --> dm_private[(private buckets)]
  Client -->|participant JWT| BFF[BFF sign / storage RLS]
  BFF -->|createSignedUrl short TTL| dm_private
  Client -->|legacy public URL| screenshots_public
```

1. **New private buckets** (names TBD): e.g. `dm-attachments`, keep or rename `message-audio` as private `dm-voice`.
2. **Path metadata:** `{conversationId}/{messageId|uuid}.{ext}` (or `{conversationId}/{senderId}/{uuid}`) so storage RLS can call `is_conversation_participant_secure(conversation_id, auth.uid())` (requires **Phase 4A helpers on prod** for BFF/signing).
3. **DB:** Store `storage_bucket` + `storage_path` (or normalized ref) on `messages`; retain `legacy_public_url` / full URL column during migration for old rows.
4. **Read path:**
   - **New rows:** client requests **signed URL** via authenticated BFF or Supabase `createSignedUrl` after participant RLS passes.
   - **Legacy rows:** continue resolving existing public URLs until backfill completes (sunset date — **approval required**).
5. **Write path:** INSERT policies require participant + path prefix matches active `conversation_id` for that send; no cross-conversation upload.
6. **Former participants:** membership check at sign time → **no new URLs** after leave; existing signed URLs expire (default **15–60 min**; stories use 60 min). Leaked legacy public URLs remain until backfill + optional object delete after grace period.
7. **Room chat media:** parallel tree using `is_active_room_member` — may stay on `screenshots` with **room-scoped path** `room-images` already on `avatars` for some flows; unify in Phase 5 room attachment bucket if needed.

### 2.2 Migration phases (aligned with existing plan)

| Phase | Action |
|-------|--------|
| **B0** | Drop/replace **S-01/S-02** legacy policies in a dedicated migration (staging first). |
| **B1** | Dual-stack upload to private buckets; clients understand signed URLs; feature flag. |
| **B2** | Backfill copy + DB rewrite; **do not delete** public objects until verification. |
| **B3** | `message-audio.public = false`; block **new** public DM paths into `screenshots` (enforce via app + insert policy). |
| **B4** | Sunset legacy public reads (bucket/path exception list for trade IDs only). |

### 2.3 Multi-feature `screenshots` reconciliation

Objects referenced from trades, feed, DMs, rooms, bug reports share one bucket:

- **Heuristic backfill:** conversation message + URL host matches project + path `{uid}/opt/` + not referenced from `trades.image_url` / public post tables.
- **Bug reports:** move to `bug-reports` bucket + admin-only read (signed).
- **Manual quarantine:** ambiguous objects stay public until classified.

### 2.4 Public copies & cache cleanup

- Document all URLs in DB columns (`messages.image_url`, `audio_url`, `room_messages`, etc.).
- After private copy: update row; run job to **invalidate CDN** if fronted (project-specific).
- iOS: disk cache keyed by URL — new signed URLs = cache miss (acceptable).
- Communicate **hard sunset** for legacy public DM URLs (App Store update + min version).

### 2.5 Rollback

1. Re-enable dual-read (legacy public column).
2. Feature-flag private upload off.
3. Bucket `public = true` only for buckets toggled in B3 (staging).
4. Keep `legacy_public_url` one release cycle.

---

## 3. Released iOS compatibility assessment

| Capability | App Store ~**1.1** | After secure migration |
|------------|-------------------|-------------------------|
| DM image display | Full public URL in DB → `DefaultImagePipeline` public fetch | Needs **signed URL** or authenticated download helper |
| Voice playback | `AVPlayer` + public `audio_url` | Same — signed URL refresh on thread open |
| Upload | Writes public URL to DB | Upload to private bucket; store path + fetch signed URL for optimistic UI |
| Offline / cache | Public URL stable | TTL refresh; document offline behavior (**approval**) |
| Trade / feed | Unaffected if `screenshots` stays public for trades | No change |

**Conclusion:** **iOS app update is required** before turning off public access for **new** DM/voice media. **Cannot** keep unauthorized public access indefinitely; acceptable interim: **legacy URLs only** for pre-migration rows during bounded sunset, while **new** uploads go private (dual-stack).

**Trade-offs for approval:**

| Option | Security | Compatibility |
|--------|----------|---------------|
| Dual-stack + sunset | Strong for new data | Old App Store builds lose **new** DM media until upgrade |
| Delay bucket tighten until ≥X% on new build | Weaker interim | Smoother rollout |
| Keep public DM forever | **Unacceptable** | Full legacy compat |

---

## 4. Deferred messaging privacy (implementation plans)

### P4-11 — Private room metadata (`rooms_select_invite`)

- **Problem:** Authenticated users can `SELECT` all private slugged community rooms ([`rooms_select_invite`](../../supabase/staging/artifacts/.schema_application_staging_apply.sql)).
- **Plan:** Narrow policy to `owner_user_id = auth.uid() OR is_active_room_member(id, auth.uid())`; route invite links through **`rpc_v1_trade_room_invite_lookup`** (already used on web — [`tradeRoomInviteLookup.ts`](../../lib/tradeRoomInviteLookup.ts)).
- **iOS:** Confirm released build uses RPC for invite preview (not table scan); if legacy uses PostgREST `rooms` filter by slug, ship **compat RPC** response shape before policy tighten.
- **Rollout:** Staging policy migration → regression slug-scan test → production with feature flag on RPC path.

### P4-17 — Private Realtime typing

- **Problem:** Public channels `messages-{conversationId}` / `typing-room-{roomId}` ([`messages/[id]/page.tsx`](../../app/(app)/messages/[id]/page.tsx), [`community/page.tsx`](../../app/community/page.tsx)) — subscribe without membership proof.
- **Plan:** Enable Supabase **private channels** + Realtime Authorization (JWT claims: `conversation_id` / `room_id` membership via same functions as Phase 4A).
- **iOS / web:** Ship clients that request private channel config; **fallback:** server rejects broadcast send without membership; older clients may lose typing indicators before upgrade (low risk).
- **Coordination:** Deploy Realtime auth + RPC helpers with Phase 4A prod; typing can follow in same train as 4B if QA capacity allows.

---

## 5. Regression test plan (staging, synthetic)

**Script:** extend pattern from [`messaging-social-phase4-security-regression.mjs`](../../supabase/staging/scripts/messaging-social-phase4-security-regression.mjs) → propose `storage-phase4b-security-regression.mjs`.

| ID | Scenario | Pass criteria |
|----|----------|---------------|
| `dm.media.participant_signed_read` | A uploads private object; B in conv | B obtains signed URL or authorized GET; body loads |
| `dm.media.stranger_denied` | C not in conv | Sign/GET 403; no bytes |
| `dm.media.former_participant_denied` | B leaves conv | No new signed URL |
| `dm.media.expired_signed` | Wait TTL+skew | GET 403/401 |
| `dm.media.legacy_public_compat` | Legacy public URL row | Participant read works during dual-stack |
| `dm.media.cross_user_upload_denied` | C uploads to A's path / other conv prefix | INSERT denied |
| `dm.media.overwrite_denied` | C upsert on A's object | UPDATE/INSERT denied |
| `dm.media.delete_denied` | C delete A's object | DELETE denied |
| `trade.screenshot.public_read` | Public trade image URL | Anonymous GET 200 |
| `feed.post.public_read` | `profile_posts` object | Anonymous GET 200 |
| `voice.public_bucket_regression` | Pre-migration public voice URL | Document only until B3 |
| `storage.legacy_allow_reads_removed` | After B0 migration | Unauthenticated `storage.from().download()` on private bucket **fails** |
| `room.media.member_read` | Room member | Read OK |
| `room.media.nonmember_denied` | Stranger | Denied |

**Fixtures:** disposable users A/B/C; synthetic 1×1 PNG / tiny WAV; service role for setup only; **never** service role on assertion requests.

**Web/iOS manual checklist:** upload DM image, voice record, open thread, background/foreground, cache clear — post client implementation.

---

## 6. Production readiness

### 6.1 Deployment ordering

| Step | Dependency |
|------|------------|
| Phase **4A** prod (DM RPC / RLS) | Required before **prod** BFF/storage policies that call `is_conversation_participant_secure` |
| Phase **4B** staging | **Can proceed now** — independent of prod 4A |
| Phase **4B** prod | After 4A prod + **iOS/web** dual-stack release |
| **B0** policy cleanup | Before relying on private bucket RLS |
| P4-11 / P4-17 | Can ship after 4A prod; coordinate with App Store typing/invite flows |

### 6.2 Read-only production verification plan (requires explicit approval to execute)

1. **Schema drift:** Compare applied migrations vs repo `20261215120000` + `20261215130000` + future 4B migration IDs (no data access).
2. **Bucket flags:** Confirm `screenshots` / `message-audio` `public = true` (baseline); document.
3. **RPC smoke (synthetic):** Create throwaway users + conversation in **prod** only with ops approval; verify `rpc_v1_conversation_thread_message_row` denies stranger (mirrors staging).
4. **Storage spot-check:** Anonymous HTTP GET on **known-nonexistent** path returns 404 — no object enumeration.
5. **No** broad prod object listing or user media sampling without legal/ops sign-off.

---

## 7. Estimated implementation scope

| Workstream | Effort (eng-weeks, rough) | Notes |
|------------|---------------------------|-------|
| B0 legacy policy removal + restrictive defaults | 0.5–1 | High risk — full regression |
| B1 private buckets + RLS + BFF sign endpoint | 2–3 | Web + API |
| B1 iOS + Android signed URL client | 2–3 | **Gating** for B3 |
| B2 backfill job + monitoring | 1–2 | Large storage volume risk |
| B3 bucket tighten + sunset enforcement | 0.5 | Behind metrics |
| Regression automation | 1 | Staging script + CI optional |
| P4-11 / P4-17 | 1–2 each | Cross-client |
| **Total (P4-02 core)** | **~6–10** | Parallelizable web/iOS |

---

## 8. Decisions requiring approval

1. **Bucket split names** — `dm-attachments` vs conversation-prefixed paths in one bucket.
2. **Signed URL TTL** — 15 vs 60 min; iOS background refresh behavior.
3. **Legacy public DM URL sunset date** — hard cutoff vs indefinite read for old rows.
4. **Whether room/broadcast media moves with DM in B1** or Phase 5 follow-up.
5. **B0 timing** — remove `Allow reads` / `Allow uploads` globally (may affect unknown clients).
6. **Minimum iOS version** to enforce private-only new uploads.
7. **CDN / cacheControl** strategy for private media (no long `max-age` on signed responses).

---

## 9. Confirmed findings (ranked)

1. **Critical — P4-02:** DM images and voice use **public buckets** and **permanent public URLs**; knowledge of URL = access regardless of Phase 4A RPC gates.
2. **Critical — S-01:** `Allow reads` / `Allow uploads` **global permissive policies** on `storage.objects` (staging matches bootstrap SQL).
3. **High — P4-02b:** Single `screenshots` bucket conflates public trade assets and private chats; DM paths are guessable given uid + timestamp leak.
4. **High — S-02:** Public-role INSERT into `screenshots` without ownership (`Allow uploads 1ym93gt_0`).
5. **Medium — S-03:** Sensitive bug/support images stored as **public** `screenshots` URLs.
6. **Medium — P4-11 / P4-17:** Messaging metadata / typing (coordinate with storage rollout).
7. **Low:** `email-assets` / `demo-media` intentionally public; `group-avatars` world-readable by design.

---

## 10. Existing controls that work correctly

- Phase **4A** conversation message-row / thread authorization (metadata no longer leaks to strangers on staging).
- **Stories** private bucket + readable helper + signed client fetch.
- **Draft / AI coach / CSV** owner-scoped private buckets (undermined for API only until S-01 fixed).
- **Group avatar** participant-scoped writes (reads still public HTTP).
- **Guest** read-only restrictive storage mutation blocks.
- **Storage DELETE/UPDATE own folder** on `screenshots` / `message-audio` (does not protect read).