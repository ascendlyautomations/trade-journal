# Production release manifest — full security program (Phases 1–4B)

**Planning only. No production changes from this document.**  
**Staging ref:** `vasclfbyzwlhngbiwiaq` · **Production ref:** `fobudrkniacatvilbofw` (separate project; verify URL before any apply).

---

## A. Independently deployable critical security (no iOS release required)

Ship via SQL migrations + web config only. Can hotfix production ahead of app store build.

| ID | Migration / change | Risk addressed |
|----|-------------------|----------------|
| **Phase 1** | `20261213120000_entitlement_security_phase1.sql` | Creator redeem service-role, profile INSERT guards, enforcement |
| **Phase 2** | `20261214120000_admin_security_phase2.sql` | Admin RPC isolation |
| **Phase 3** | `20261214140000_broker_security_phase3.sql` | Broker credential / sync isolation |
| **4A** | `20261215120000_messaging_social_security_phase4a.sql` + `20261215130000_messaging_social_phase4a_channel_lobby_split.sql` | DM stranger leak, room membership |
| **B0** | `20261216120000_storage_b0_legacy_policy_cleanup.sql` | S-01 legacy `using (true)` storage |
| **P4-11** | `20261217120000` § rooms_select_invite | Private room slug enumeration |

**Web-only follow-ups:** entitlement/admin/broker BFF routes (no migration).

**Rollback:** matching `supabase/migrations/rollbacks/` where present; P4-11 rollback = restore policy from `20261026120000_phase1_security_followup.sql` only if invite regression forces it.

---

## B. Requires coordinated web + iOS (dual-stack; flags default OFF)

| ID | Migration / change | iOS / client requirement |
|----|-------------------|------------------------|
| **B1** | `20261216130000` + `20261216140000` + `20261216150000` | Read `private_media_*`; sign BFF; **upload** behind remote config |
| **Room private media (web)** | Same B1 + community upload path | Room attachments + sign with `roomId` |
| **P4-17** | `realtime.messages` RLS (manual owner SQL on hosted) + `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME` | Private channel + `realtime.setAuth`; legacy typing exposure until upgrade |
| **B2** | `20261217130000` service RPCs (+ production-run id gate TBD) | Continue reading legacy public URLs until B4 |
| **B3** | `message-audio` / DM path `public = false` (not in repo yet) | Minimum app build per handoff |
| **B4** | Disable legacy public upload paths | Force upgrade or lose send (not history read) |

Handoff: [`PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md`](PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md)

---

## C. Migration dependency order (production)

Apply in this sequence; do not skip B0 before B1.

```
1.  20261212000000_trading_preferences_free_tier_enforcement.sql  (if not already prod)
2.  20261213120000_entitlement_security_phase1.sql                 Phase 1
3.  20261214120000_admin_security_phase2.sql                       Phase 2
4.  20261214140000_broker_security_phase3.sql                       Phase 3
5.  20261215120000_messaging_social_security_phase4a.sql            Phase 4A
6.  20261215130000_messaging_social_phase4a_channel_lobby_split.sql
7.  20261216120000_storage_b0_legacy_policy_cleanup.sql            B0
8.  20261216130000_storage_b1_private_media_infrastructure.sql    B1
9.  20261216140000_storage_b1_private_media_path_folder_fix.sql
10. 20261216150000_messaging_private_media_rpc_projection.sql
11. 20261217120000_messaging_social_p4_11_17.sql                    P4-11 + P4-17 helpers; P4-17 RLS = manual §D
12. 20261217130000_storage_b2_private_media_ref_migration.sql      B2 tooling (before batch job)
```

**Staging bootstrap:** reconcile `supabase/staging/bootstrap/003_wp000c_storage_policies.sql` after B0.

---

## D. P4-17 manual apply (hosted Supabase)

Cannot be applied via migration API without `realtime.messages` ownership.

**File:** [`supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql`](../../supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql)

**Steps:**

1. SQL Editor as owner on target project.
2. Run script (policies on `realtime.messages`).
3. Realtime settings → disable public channel access.
4. Verify policy count = 2 on `realtime.messages`.

---

## E. Web deployment order

1. Deploy API routes (sign, admin, broker, creator redeem) — compatible with flags **off**.
2. Apply DB migrations through step 11 (P4-11 live before relying on invite RPC-only on web — web already uses `rpc_v1_trade_room_invite_lookup`).
3. Enable staging flags for validation:
   - `TRADETRAXS_PRIVATE_DM_MEDIA` / `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA`
   - `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME` (after P4-17 manual)
4. Production flags: product approval per surface.

---

## F. Feature flags

| Flag | Default prod | Purpose |
|------|--------------|---------|
| `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA` | off | Private DM + private room uploads |
| `TRADETRAXS_PRIVATE_DM_MEDIA` | off | Server upload gate |
| `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME` | off | Private typing channels |

Sign/read paths are **not** gated by upload flags (registry + membership).

---

## G. B2 / B3 / B4 (historical media)

1. **Inventory:** `npm run staging:private-media-b2-inventory` (read-only).
2. **Synthetic rehearsal:** `staging:private-media-b2-fixtures-seed` → `--fixture-run-id=… --execute-fixtures-only` (staging only).
3. **Production batch:** extend RPC fixture gate with approved `p_run_id` namespace; never run global `--execute` without sign-off.
4. **B3:** set `message-audio` private; keep `screenshots` split (trades/feed).
5. **B4:** iOS min version + sunset legacy public upload code paths.

**Rollback:** `rpc_v1_b2_rollback_room_message_private_media_ref`; DM rows via audit + manual SQL; restore public URLs from audit table.

---

## H. Rollback procedures (summary)

| Layer | Action |
|-------|--------|
| Flags | Disable all `TRADETRAXS_*` / `NEXT_PUBLIC_*` private media & typing |
| B1 | Rollback migration in `rollbacks/` — only if no private refs in prod |
| B0 | Emergency only — restores S-01 class exposure |
| P4-11 | Restore legacy `rooms_select_invite` if iOS invite break |
| P4-17 | Drop `realtime.messages` policies; re-enable public realtime access |

---

## I. Read-only production assessment procedure (separate approval)

Run **after** read-only credentials approved. **Do not** mutate.

```sql
-- 1) Entitlement enforcement
select entitlement_enforcement_enabled from app_monetization_settings where id = 1;

-- 2) Legacy storage policies (S-01)
select policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and (qual::text ilike '%true%' or with_check::text ilike '%true%');

-- 3) DM public media footprint
select count(*) from messages
where conversation_id is not null
  and private_media_path is null
  and (image_url ilike '%/object/public/screenshots/%'
    or audio_url ilike '%/object/public/message-audio/%');

-- 4) Private room enumeration policy
select pg_get_expr(polqual, polrelid)
from pg_policy
where polrelid = 'public.rooms'::regclass and polname = 'rooms_select_invite';

-- 5) Realtime typing authorization
select count(*) from pg_policies
where schemaname = 'realtime' and tablename = 'messages';

-- 6) Admin surface
select count(*) from admin_users;
```

Compare results to staging manifest expectations before scheduling apply window.

---

## J. Staging verification commands (regression)

```bash
export TRADETRAXS_STAGING_APP_LOCAL_URL=http://127.0.0.1:3001
# Local Next must use staging NEXT_PUBLIC_SUPABASE_URL only.

npm run test:entitlement-phase1-regression
npm run test:broker-phase3-regression
npm run test:messaging-social-phase4-regression
npm run test:storage-phase4b-regression
npm run test:prelaunch-adversarial
npm run test:private-media-signed-cache

# B2 synthetic only:
npm run staging:private-media-b2-fixtures-seed
node supabase/staging/scripts/private-media-b2-migrate.mjs --fixture-run-id=<runId> --execute-fixtures-only
```

**Explicit skips (expected):** guest showcase DM; Apple JWS sync; B3 adversarial bucket test; broker rate-limit burst optional.

---

## K. Remaining production risks

- Legacy public DM/room URLs until B2 complete.
- Public typing on pre-P4-17 iOS builds.
- Global `screenshots` bucket shared with trades — never set entire bucket private.
- `realtime.messages` policies require owner execution in each environment.

---

## L. Recommended release sequence

1. **Hotfix track:** Phase 1 → 2 → 3 → 4A → B0 → P4-11 (web deploy alongside).
2. **App-coordinated track:** B1 web + iOS dual-stack (flags off) → enable staging flags → P4-17 manual + typing flag → B2 pilot cohort → B3 → B4.
3. **Post-release:** read-only assessment (§I) → inventory → approved B2 batch.