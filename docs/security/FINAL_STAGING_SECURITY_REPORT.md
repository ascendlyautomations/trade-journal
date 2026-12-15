# Final staging security remediation report

**Date:** 2026-12-12  
**Environment:** Staging only (`vasclfbyzwlhngbiwiaq`). No production changes, commits, pushes, or deployments.

---

## Executive summary

| Workstream | Status | Notes |
|------------|--------|--------|
| Room private media (web) | **Done (code)** | `RoomMessageMedia` wired via `RoomMessageContent`; private uploads for `is_private` rooms behind existing DM upload flag |
| Account-switch cache isolation | **Verified** | `tearDownScopedCachesForUser` on user change + `privateMediaSignedCache` unit tests |
| B2 synthetic rehearsal | **Partial** | Fixtures seeded; **4 DM** rows migrated; **1** missing object; **1** shared-path dedupe; room row blocked by `room_messages` update guard via service role |
| P4-11 private room metadata | **Repo + tests** | Migration in tree; **not applied** to hosted staging (apply blocked); slug enumeration regression **fails** on live DB until applied |
| P4-17 private typing Realtime | **Repo + web** | Migration + `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME`; **realtime.messages** RLS apply blocked on hosted project |
| HTTP regressions | **Run** | See §Test matrix |
| Production manifest | **Done** | `FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md` |

---

## 1. Room private media

**Behavior**

- **Public rooms:** unchanged — `screenshots` public URL uploads.
- **Private rooms:** when `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA=1`, image/voice use `room-attachments` + `private_media_*` columns; display via shared sign BFF (`roomId` scope).
- **Select shape:** `ROOM_MESSAGE_SELECT_SHAPE` includes `private_media_bucket` / `private_media_path`.

**Authorization (staging B1 regression — existing DM paths; room bucket same RLS family)**

- Member sign/read, stranger/banned/former-participant deny: covered by `storage-phase4b-security-regression` (DM buckets); extend with flagged manual pass for private room thread recommended.

---

## 2. Account-switch isolation

- `UserProfileProvider` calls `tearDownScopedCachesForUser(previousUserId)` when `previousUserId !== nextUserId` (non-demo).
- `clearAllPrivateMediaSignedCache` bumps viewer generation and clears entries.
- **Regression:** `npm run test:private-media-signed-cache` — **2 pass**.

---

## 3. B2 synthetic migration rehearsal

**Commands**

```bash
npm run staging:private-media-b2-fixtures-seed
node supabase/staging/scripts/private-media-b2-migrate.mjs --fixture-run-id=<runId>
node supabase/staging/scripts/private-media-b2-migrate.mjs --fixture-run-id=<runId> --execute-fixtures-only
```

**Rehearsal run `e84ef943` (execute)**

| Outcome | Count |
|---------|------:|
| Migrated (messages) | 4 |
| Already private (skipped) | 1 |
| Missing object (skipped) | 1 |
| Idempotent shared-path reuse | 1 |
| Room message update error | 1 (`room_message_update_denied`) |

**Blocker:** Service-role `room_messages` update hits `room_messages_before_update_guard`. Production B2 must use owner JWT, SECURITY DEFINER migration RPC, or guarded service path.

**Idempotency:** Second `--execute-fixtures-only` — no duplicate copies (`already_private` only).

**Global B2:** Staging inventory remains **0** historical candidates; production backfill **not** executed.

---

## 4. P4-11 / P4-17

**P4-11** — `20261217120000_messaging_social_p4_11_17.sql` narrows `rooms_select_invite` to owner/member; invites use `rpc_v1_trade_room_invite_lookup(p_ref:)`.

- Contract: `test:prelaunch-adversarial` — **pass** (reads migration file).
- Staging HTTP: `p4_11.invite_lookup_rpc_ok` **pass**; `p4_11.private_slug_direct_select_denied` **fail** until migration applied on hosted DB.

**P4-17** — Realtime RLS on `realtime.messages` (broadcast) + web `typingRealtimeChannelConfig()` + `realtime.setAuth`.

- **Legacy exposure:** Clients without `private: true` keep public typing topics until upgraded (documented in iOS handoff).
- **Apply blocker:** Supabase MCP `apply_migration` / `execute_sql` refused or failed (`must be owner of table messages` for `realtime.messages`).

---

## 5. Test matrix

| Suite | Pass | Fail | Skip / N/A | Notes |
|-------|-----:|-----:|-----------:|-------|
| `test:storage-phase4b-regression` | 13 | 0 | 0 | BFF sign with `TRADETRAXS_STAGING_APP_LOCAL_URL=http://127.0.0.1:3001` |
| `test:messaging-social-phase4-regression` | 13 | 1 | 1 | Fail: P4-11 slug scan (DB policy); skip: guest showcase |
| `test:entitlement-phase1-regression` | 36 | 0 | 4 | BFF admin/creator/AI/apple — **deferred** (no app URL in script) |
| `test:broker-phase3-regression` | 4 | 0 | 4 | BFF/rate-limit — **deferred** |
| `test:storage-phase4b-units` | 2 | 0 | 0 | |
| `test:private-media-signed-cache` | 2 | 0 | 0 | |
| `test:prelaunch-adversarial` | 9 | 2 | 0 | **Deferred** B2/B3: public `message-audio` / legacy DM public upload paths until backfill |

**Administrator BFF / creator redeem:** Not skipped for convenience when local Next is available — entitlement script still **defers** (wiring TODO: `resolveStagingAppBaseUrl` for delete/redeem routes).

---

## 6. Remaining blockers (production release)

1. Apply `20261217120000_messaging_social_p4_11_17.sql` on staging → verify P4-11 regression green → iOS invite smoke.
2. Apply Realtime policies (dashboard/owner) and enable private channels in Realtime settings; set `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME=1` on staging web.
3. B2: implement service-safe `room_messages` ref updates (or user-JWT migration worker).
4. Product approval for prod feature flags and B2 scope on real rows.

---

## 7. Recommended production release sequence

See **`FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md`** — migration order 4A → B0 → B1 → path/RPC fixes → P4-11/17, flags off by default, iOS dual-stack + invite RPC, B2 after synthetic + shared-object review queue.

---

## Artifacts (this session)

- Storage regression: `supabase/staging/artifacts/storage-phase4b-regression-42748626.json`
- Messaging regression: `supabase/staging/artifacts/messaging-social-phase4-regression-*.json` (latest after owner fix)
- B2 fixtures: `supabase/staging/artifacts/private-media-b2-fixtures-e84ef943.json`
- B2 rehearsal: `supabase/staging/artifacts/private-media-b2-rehearsal-e84ef943-*.json`