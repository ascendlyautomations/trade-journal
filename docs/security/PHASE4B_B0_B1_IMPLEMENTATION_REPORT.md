# Phase 4B — B0 + B1 Implementation Report (staging)

**Date:** 2026-12-12  
**Project:** `vasclfbyzwlhngbiwiaq` (staging only)  
**No production access, user media migration, commits, pushes, or deployments**

---

## Summary

| Phase | Status |
|-------|--------|
| **B0** legacy storage policy cleanup | Applied on staging |
| **B1** private media infrastructure + feature flag (default off) | Applied on staging |
| **B2–B4** | Not executed (inventory tooling only) |

**Storage regression:** run `6d503062` — **13 pass, 0 fail** (incl. BFF sign HTTP)  
**Phase 4A messaging regression:** run `b6359443` — **12 pass, 0 fail, 1 skip** (mark-read HTTP via local `:3001`)  
**Entitlement Phase 1:** `1873d33d` — **36 pass, 4 skip** (unchanged BFF skips except messaging mark-read)

---

## B0 — Changes

**Removed (S-01 / S-02):**

- `Allow reads` (`using (true)`)
- `Allow uploads` (`with check (true)`)
- `Allow uploads 1ym93gt_0` (anon INSERT into `screenshots`)
- `Public can view avatars` (`using (true)`)

**Added / updated:**

- `message_audio_storage_select_own`
- `bug_reports_storage_*` (private `bug-reports` bucket)
- `email_assets_storage_select`
- `screenshots_storage_path_owned_by_caller` + insert/update/delete policies supporting `{uid}/opt/`, `bug-reports/{uid}/`, `support/{uid}/`

**Bucket `public` flags:** unchanged (all 13 + 3 new private buckets in B1).

**Canonical migration:** `20261216120000_storage_b0_legacy_policy_cleanup.sql`  
**Rollback:** `supabase/migrations/rollbacks/20261216120000_storage_b0_legacy_policy_cleanup_rollback.sql`

### Before → after policy inventory (high level)

| Check | Before | After |
|-------|--------|-------|
| Global `Allow reads` | present | **removed** |
| Stranger `csv-support` download | allowed via API | **denied** (regression pass) |
| `support/{uid}/opt` screenshot upload | depended on `Allow uploads` | **allowed** via scoped policy |
| Public trade screenshot HTTP GET | 200 | **200** (unchanged) |

Full post-B0/B1 policy list: query `pg_policies` for `storage.objects` on staging (includes `dm_*` / `room_attachments_*`).

---

## B1 — Changes

**New private buckets:** `dm-attachments`, `dm-audio`, `room-attachments` (`public = false`, MIME/size limits on staging).

**DB:**

- `messages.private_media_bucket`, `messages.private_media_path`
- `room_messages.private_media_bucket`, `room_messages.private_media_path`
- `private_media_objects` registry (service-role table; RPC writes)

**RPCs:**

- `rpc_v1_register_private_media_object`
- `rpc_v1_authorize_private_media_read` (900s TTL hint)

**Storage RLS:** participant / room-member helpers on all CRUD for new buckets.

**Path fix:** `20261216140000_storage_b1_private_media_path_folder_fix.sql` — paths use **3 directory segments** + filename (`storage.foldername` semantics).

**Web (flag off by default):**

- `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA` — client upload + resolver
- `TRADETRAXS_PRIVATE_DM_MEDIA` — `POST /api/messaging/private-media/sign`
- Dual-stack DM image send in `app/(app)/messages/[id]/page.tsx`
- `lib/messaging/privateMediaResolver.ts`, signed URL cache + logout clear

**iOS:** [`PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md`](./PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md)

**Rollback:** `supabase/migrations/rollbacks/20261216130000_storage_b1_private_media_infrastructure_rollback.sql`

---

## Feature flag behavior

| Flag state | Upload | Sign API | Private object exposure |
|------------|--------|----------|---------------------------|
| Off (default) | Legacy `screenshots` / `message-audio` public URLs | 404 | RLS still denies non-members (regression `b1.private_rls_denies_stranger_rpc`) |
| On | `dm-attachments` + registry + DB path columns | 200 + 15 min signed URL | Same RLS |

---

## B2 readiness

- Script: `npm run staging:private-media-b2-inventory` (`private-media-b2-migrate.mjs`)
- **Dry-run only**; `--execute` blocked pending approval
- Outputs inventory JSON under `supabase/staging/artifacts/`

---

## Staging migrations applied (MCP)

1. `storage_b0_legacy_policy_cleanup`
2. `storage_b1_private_media_infrastructure`
3. `storage_b1_private_media_path_folder_fix` (function replace; repo file `20261216140000_…`)

---

## B1 completion (2026-12-12)

- **Web display:** `DmMessageMedia` + `useResolvedPrivateMedia` on DM thread; `RoomMessageMedia` export for room chat.
- **Reads:** private refs resolve via sign API **without** client upload flag; no public fallback when private refs set.
- **Cache:** generation bump on logout; stale async sign discarded.
- **Server sign:** always authorized via registry + participant/member RPCs.
- **RPC projection:** `20261216150000_messaging_private_media_rpc_projection.sql`
- **Bootstrap:** `003_wp000c` reconciled with B0 (legacy Allow reads/uploads removed).
- **HTTP:** `TRADETRAXS_STAGING_APP_LOCAL_URL=http://127.0.0.1:3001` + local Next (staging Supabase only).
- **B2 dry-run:** see inventory JSON under `supabase/staging/artifacts/private-media-b2-inventory-*.json`

### Signed URL / cache limitations

See [`PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md`](./PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md) — 900s TTL, no early revoke, in-memory cache only.

### Supabase security advisors (staging)

- **INFO:** `rls_enabled_no_policy` on `demo.*` tables (expected demo schema).
- **Remaining product:** public `screenshots` / `message-audio` for legacy DM (B2–B4).

## B2 inventory summary (staging dry-run)

| Metric | Count |
|--------|------:|
| DM image candidates (public screenshots URL) | 0 |
| DM voice candidates | 0 |
| Room attachment candidates | 0 |
| Already private refs | 0 |
| Messages scanned (with `conversation_id`) | 0 |
| Room messages scanned | 31 |
| Unique storage paths (hashed estimate) | 0 |
| Shared-with-trade/post (heuristic) | 0 |
| Manual review flags | 0 |

*Staging fixture DB has no historic DM media rows; production B2 inventory will differ.*

## Remaining blockers

1. **B2** backfill execution (separate approval)
2. **B3** `message-audio` / legacy public DM sunset
3. **Room UI:** wire `RoomMessageMedia` in `community/page.tsx` when room private uploads ship
4. **iOS:** implementation per handoff doc
5. **Entitlement BFF skips:** wire `TRADETRAXS_STAGING_APP_URL` for creator redeem / admin delete HTTP (optional)

---

## Production deployment dependencies

1. Deploy **Phase 4A** prod (participant secure helpers) before enabling private media sign routes in prod.
2. Deploy **B0** before relying on private-bucket RLS in prod.
3. Deploy **B1** schema + buckets; keep **flags off** until web/iOS dual-stack validated.
4. **B2+** only after explicit approval.

---

## Tests

```bash
npm run test:storage-phase4b-units
npm run test:storage-phase4b-regression
npm run test:messaging-social-phase4-regression
```