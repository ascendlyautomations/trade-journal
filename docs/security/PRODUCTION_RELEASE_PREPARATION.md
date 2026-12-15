# Production release preparation — reconciliation & assessment

**Scope:** Release planning only. No production queries executed. No git writes.  
**Staging ref:** `vasclfbyzwlhngbiwiaq` · **Production ref:** `fobudrkniacatvilbofw` (inventory only).

---

## Part 1 — Final targeted staging checks (pre–P4-17 manual)

### 1.1 Realtime subscription inventory

#### Web (Supabase JS `supabase.channel`)

| Surface | Topic pattern | Extensions | `private: true` today | P4-17 impact |
|---------|---------------|------------|----------------------|--------------|
| DM thread | `messages-{conversationId}` | **broadcast** (typing) + **postgres_changes** (`messages`, `message_reactions`) | Only when `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME=1` | **Broadcast** authorized by P4-17 policies; **postgres_changes** unchanged |
| Trade room typing | `typing-room-{roomId}` | **broadcast** (typing) | Same flag | Same |
| Messaging inbox / badges | `messaging-realtime-{userId}` | **postgres_changes** (`messages` INSERT unfiltered, `conversation_member_preferences`) | No | Low — not in P4-17 broadcast policy set |
| Notifications | `notif-shared-{userId}` | **postgres_changes** (`notifications`) | No | Low |
| Profile | `profile:{userId}:{suffix}` | **postgres_changes** (`profiles` UPDATE) | No | Low |
| Feed (self) | `feed-trade-posts-{userId}`, `feed-profile-posts-{userId}`, etc. | **postgres_changes** (per-table watches) | No | Low |
| Room live hub | `room-live-{roomId}` | **postgres_changes** (`room_messages`, `room_live_broadcasts`, reactions) + optional **presence** | No | **Gap:** presence not covered by current P4-17 SQL |
| Community unread | `community-unread-{userId}` | **postgres_changes** | No | Low |
| Broker import | `broker-trades-{userId}` | **postgres_changes** | No | Low |
| Social / comments / reel likes | per-feature topics | **postgres_changes** | No | Low |

**LiveKit / HTTP broadcast status** (`/api/livekit/broadcast/status`) is **not** Supabase Realtime — unaffected by P4-17.

#### Released iOS (Store ~1.1 lineage)

Per `RealtimeArchitecture.swift` and `SupabaseProviders.swift`:

| Kind | Typical use | Extension |
|------|-------------|-----------|
| `conversation` | DM inbox + thread `postgres_changes` | postgres_changes |
| `room` | Trade room messages `postgres_changes` | postgres_changes |
| `notifications` | Activity inbox | postgres_changes |
| `feed` | Feed engagement edges | postgres_changes |
| `profile` | Profile row updates | postgres_changes |
| `broadcast` | Room live session coordination (not DM typing topics) | broadcast / app-specific |

**No `typing-room-*` / `messages-*` broadcast topics** found in iOS TradeTraxs sources — typing indicators are primarily a **web** concern for P4-17.

### 1.2 Impact of disabling project-wide “Allow public access” (Realtime settings)

Supabase documents this setting in the context of **Broadcast** and **Presence** authorization via `realtime.messages` RLS. **`postgres_changes`** uses table publications + Postgres RLS on underlying tables, not the same broadcast authorization path.

| If you disable public access globally | Expected effect |
|--------------------------------------|-----------------|
| **DM/room typing (broadcast)** | Requires `private: true` on channel **and** matching P4-17 policies — **web** must ship flag + `realtime.setAuth` before disable |
| **Room presence (`room-live-*`)** | **Risk:** current P4-17 SQL does **not** authorize `presence` extension — presence may fail until separate policies added |
| **postgres_changes** (messages, room_messages, notifications, feed) | Should remain for **authenticated** clients if publications + table RLS unchanged — **must verify on staging** before prod |
| **iOS released build** | No DM typing broadcast — **postgres_changes** path should survive; verify inbox + room thread on staging after manual P4-17 |

**Recommended staging verification order (before prod):**

1. Apply P4-17 SQL (below) — **do not** disable public access yet.
2. Web: `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME=1` — confirm typing in DM + room.
3. Exercise notifications badge, feed refresh, room message insert, DM thread, room presence bar.
4. Only then disable “Allow public access”; repeat smoke. If presence breaks, add `presence` policies for `room-live-{uuid}` (room member check) before prod.

### 1.3 Reviewed manual SQL & configuration (P4-17)

**Canonical repo:** [`supabase/migrations/20261217120000_messaging_social_p4_11_17.sql`](../../supabase/migrations/20261217120000_messaging_social_p4_11_17.sql)  
**Operator copy:** [`supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql`](../../supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql)

**Steps:**

1. Confirm project = **`vasclfbyzwlhngbiwiaq`** (staging) in dashboard URL.
2. SQL Editor → run manual SQL file (owner role).
3. Verify:  
   `select policyname from pg_policies where schemaname = 'realtime' and tablename = 'messages';`  
   → 2 policies.
4. Realtime → Settings → after client smoke, disable **Allow public access**.
5. Web env: `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME=1`; redeploy or restart local Next with staging Supabase.

**iOS handoff:** [`PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md`](PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md) § P4-17 — optional future typing parity; not required for 1.1 DM/room message delivery.

### 1.4 B2 room-message RPC — trigger disable review

**Current implementation:** `rpc_v1_b2_apply_room_message_private_media_ref` disables `room_messages_before_update_guard` inside a subtransaction, updates media columns only (with identity guards on `room_id`, `user_id`, `content`, `created_at`), re-enables trigger; `EXCEPTION` path re-enables trigger.

| Concern | Assessment |
|---------|------------|
| **Privilege** | `REVOKE` from `PUBLIC`/`authenticated`; `GRANT` **service_role** only; fixture tag `b2-synthetic-{run_id}` required |
| **Scope** | Only `room-attachments` + registry row + content tag match |
| **Idempotency** | Returns `idempotent` when bucket/path unchanged |
| **Audit** | `b2_private_media_migration_audit` append-only |
| **Transaction safety** | Single RPC transaction; nested `BEGIN/EXCEPTION` around disable/update/enable |
| **Locking** | `SELECT … FOR UPDATE` on target row; **table-level trigger disable affects all concurrent `room_messages` updates cluster-wide** — short window but non-zero blast radius |
| **Trigger restoration** | `EXCEPTION` re-enables; **if backend session is killed mid-RPC**, trigger could remain disabled — **operational risk** |

**Preferred direction (no trigger disable):** For production B2 batches, replace disable/enable with **author-scoped update**:

- Subfunction `SECURITY INVOKER` that sets `request.jwt.claim.sub` to `room_messages.user_id` (Supabase pattern) and runs the narrow `UPDATE`, letting `room_messages_before_update_guard` treat the caller as the author (author may update own `image_url` / private fields).
- Service role remains the only entrypoint; no client callable RPC.

**Staging rehearsal:** Synthetic run `b33ff36c` — **5 migrated** including **room `applied`** via current RPC (acceptable for staging fixtures only). Production should adopt impersonation revision before batch jobs.

---

## Part 2 — Git reconciliation report (read-only)

### 2.1 Branch topology (snapshot)

| Branch | Tip (short) | Relation |
|--------|-------------|----------|
| `main` | `f6ecada8` | Production line (App Store 1.1 era) |
| `staging` | `1a8dee28` | **46 commits ahead** of `main` (unified web + native dev per RC-003 docs) |
| `feature/ios-modernization` | (local) | Parallel iOS workstream — merge-base with `staging` not fully enumerated here |
| Remote | `origin/main`, `origin/staging` absent as `staging` remote — **local `staging` only** |

### 2.2 Working tree (critical)

- **Branch:** `staging`
- **~120+ modified** tracked files (large V2 UI / monetization surface — not all security).
- **Security + Phase 1–4B mostly untracked (`??`):**
  - All `202612*.sql` security migrations + `rollbacks/`
  - `docs/security/*`, staging regression scripts, private media web layer
  - Contract tests (`*Migration.contract.test.ts`, `prelaunchAdversarial` edits)
- **Must not commit:** `supabase/staging/.env.local` (gitignored; contains DB credentials), `supabase/staging/artifacts/*` (gitignored except `.gitignore`), `supabase/.temp/`

### 2.3 Migration & rollback inventory (repo)

| Migration | Rollback file |
|-----------|---------------|
| `20261213120000_entitlement_security_phase1.sql` | yes |
| `20261214120000_admin_security_phase2.sql` | yes |
| `20261214140000_broker_security_phase3.sql` | yes |
| `20261215120000_messaging_social_security_phase4a.sql` | yes |
| `20261215130000_messaging_social_phase4a_channel_lobby_split.sql` | yes |
| `20261216120000_storage_b0_legacy_policy_cleanup.sql` | yes |
| `20261216130000_storage_b1_private_media_infrastructure.sql` | yes |
| `20261217120000_messaging_social_p4_11_17.sql` | partial (P4-11 in public; P4-17 manual) |
| `20261217130000_storage_b2_private_media_ref_migration.sql` | **no dedicated rollback yet** |

**Staging-only SQL (not prod migrations):**  
`supabase/staging/corrections/*`, `supabase/staging/bootstrap/009_entitlement_phase1_function_execute_allowlist.sql`, `supabase/staging/manual/P4-17_*.sql`

**Staging DB state vs repo:** MCP-applied migrations may appear as ad hoc names (`p4_11_rooms_select_invite_staging`, etc.) — reconcile with `apply-forward-migrations.sh` / `schema_migrations` before prod.

### 2.4 iOS modernization branch conflict risk

- Security migrations are **new files** — unlikely textual conflict with iOS modernization unless same paths edited.
- **High conflict risk:** `native-ios/`, `lib/database.types.ts`, `app/community/page.tsx`, monetization/V2 CSS (both branches touch presentation).
- **Strategy:** Land **Release A** migrations + server/web auth on `staging` first (minimal iOS changes). Merge **ios-modernization** after Release A tag; rebase private media (Release B) on top.

### 2.5 Safe checkpoint & merge strategy (no git commands executed)

1. **Snapshot:** User manual backup / `git stash` not advised for this volume — prefer **new branch** `release/security-a-prep` from current `staging` working tree when ready.
2. **Commit slices (proposed):**
   - **Commit 1 — Release A DB:** migrations `131`–`151300` + rollbacks + contract tests + staging regressions (entitlement, admin, broker, messaging 4a).
   - **Commit 2 — Release A web/server:** guarded mark-read, entitlement guards, broker hold ownership, dm RPC consumers (no private media UI).
   - **Commit 3 — Release B DB:** B0, B1, P4-11/17, B2 RPC migration file.
   - **Commit 4 — Release B app:** private media web, community/DM integration, docs, staging B2 scripts.
   - **Exclude:** `supabase/staging/artifacts/`, `.env.local`, unrelated V2 monetization unless explicitly scoped.
3. **Merge to `main`:** Release A first (tag `security-release-a`); soak; Release B behind flags + iOS build.
4. **Do not** push until CI + staging regressions green per manifest.

---

## Part 3 — Read-only production assessment procedure

**Do not run until separately approved.** Use read-only DB role or dashboard SQL editor with **SELECT-only** discipline. Production ref: **`fobudrkniacatvilbofw`**.

### 3.1 Preflight

- [ ] Confirm URL / project ref in connection string matches **production**, not staging.
- [ ] Use aggregate queries only; no `SELECT` of `messages.content`, `broker_integration_connections.credentials_ciphertext`, or signed URLs.
- [ ] Save results to secure runbook (not public repo).

### 3.2 Migration history

```sql
select version, name, created_at
from supabase_migrations.schema_migrations
order by version;
```

Compare to Release A / B manifest (§4). Flag missing `20261213*` – `20261215*` on prod.

### 3.3 RPC definitions & grants (metadata)

```sql
select p.proname,
       pg_get_function_identity_arguments(p.oid) as args,
       p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'redeem_creator_access_code',
    'admin_list_users',
    'rpc_v1_admin_demo',
    'rpc_v1_dm_message_row',
    'rpc_v1_room_bootstrap_message_row',
    'rpc_v1_broker_integration_status',
    'rpc_v1_authorize_private_media_read',
    'rpc_v1_trade_room_invite_lookup'
  )
order by 1;

select grantee, privilege_type, routine_name
from information_schema.role_routine_grants
where routine_schema = 'public'
  and routine_name in ('redeem_creator_access_code', 'admin_list_users')
order by routine_name, grantee;
```

### 3.4 Entitlement & subscription

```sql
select entitlement_enforcement_enabled
from app_monetization_settings where id = 1;

select count(*) filter (where is_pro = true) as pro_profiles,
       count(*) as total_profiles
from profiles;
```

### 3.5 Administrator authorization

```sql
select count(*) as admin_count from admin_users;

select polname, pg_get_expr(polqual, polrelid) as qual
from pg_policy
where polrelid = 'public.admin_users'::regclass;
```

### 3.6 Broker credentials & ownership

```sql
-- Counts only — no ciphertext
select status, count(*) from broker_integration_connections group by 1;

select count(*) from pg_policies
where schemaname = 'public' and tablename = 'broker_integration_connections';
```

### 3.7 DM & room authorization

```sql
select proname from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and proname like '%dm_message%' or proname like '%room_bootstrap_message%';

-- Policy names only for messages / room_messages
select tablename, policyname, cmd
from pg_policies
where schemaname = 'public' and tablename in ('messages', 'room_messages', 'conversation_participants', 'room_members')
order by 1, 2;
```

### 3.8 Storage & buckets

```sql
select id, name, public from storage.buckets
where id in ('screenshots', 'message-audio', 'dm-attachments', 'dm-audio', 'room-attachments')
order by id;

select policyname, cmd
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;
```

Flag any policy with `qual` / `with_check` literally `true` (S-01 class).

### 3.9 Private room enumeration

```sql
select pg_get_expr(polqual, polrelid)
from pg_policy
where polrelid = 'public.rooms'::regclass and polname = 'rooms_select_invite';
```

Expect owner/member-only on prod after Release A; broad slug predicate = **Release A blocker**.

### 3.10 Realtime authorization

```sql
select count(*) as realtime_msg_policies
from pg_policies
where schemaname = 'realtime' and tablename = 'messages';

select tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
  and tablename in ('messages', 'room_messages', 'notifications', 'conversation_member_preferences')
order by 1;
```

### 3.11 Historical media migration counts (aggregate)

```sql
select count(*) as legacy_dm_images
from messages
where conversation_id is not null
  and private_media_path is null
  and image_url ilike '%/object/public/screenshots/%';

select count(*) as legacy_dm_audio
from messages
where conversation_id is not null
  and private_media_path is null
  and audio_url ilike '%/object/public/message-audio/%';

select count(*) as legacy_room_images
from room_messages
where private_media_path is null
  and image_url ilike '%/object/public/%';

select count(*) as already_private_registry from private_media_objects;
```

### 3.12 Post-run checklist

- [ ] No credential or PII exports stored in git.
- [ ] Gaps documented vs Release A/B requirements.
- [ ] Go/no-go meeting with explicit approval for apply window.

---

## Part 4 — Release A vs Release B

### Release A — Critical security (backward-compatible; no new iOS binary required)

**Database (order):**

1. `20261213120000_entitlement_security_phase1.sql`
2. `20261214120000_admin_security_phase2.sql`
3. `20261214140000_broker_security_phase3.sql`
4. `20261215120000_messaging_social_security_phase4a.sql`
5. `20261215130000_messaging_social_phase4a_channel_lobby_split.sql`
6. `20261216120000_storage_b0_legacy_policy_cleanup.sql`
7. P4-11 section of `20261217120000` (or standalone apply)

**Web/API:** guarded mark-read, AI entitlement fail-closed, broker sync ownership, creator redeem BFF, admin delete BFF (already on staging regressions).

**Flags:** none required for core auth fixes.

**iOS:** Invite deep links must use `rpc_v1_trade_room_invite_lookup` after P4-11 (released app already paths through RPC on newer web; **verify iOS** invite flow).

### Release B — Private media & client compatibility

**Database:**

1. `20261216130000` + `161400` + `161500` (B1)
2. P4-17 manual `realtime.messages` + optional presence policies
3. `20261217130000` (B2 RPC tooling)
4. Future B3/B4 migrations (bucket `public = false`, etc.)

**Web:** private media components, sign BFF, typing `private: true`, flags.

**iOS:** Dual-stack read + sign; upload flag; optional typing; min version for B4.

**Ops:** B2 batch jobs with service RPC (prefer author-impersonation revision); no user-media migration without approval.

---

## Part 5 — Deployment & rollback sequence

### Release A

1. Read-only prod assessment (§3) → sign-off.
2. Maintenance window optional (DDL mostly policy/RPC).
3. Apply migrations 1–7 in order; run bootstrap grant scripts if needed on staging pattern.
4. Deploy web API routes (no private media).
5. Smoke: entitlement, admin, broker, messaging 4a regressions against **prod** (read-only RPC tests only) or staging mirror.
6. **Rollback:** per `supabase/migrations/rollbacks/` in reverse order; redeploy previous web.

### Release B

1. Release A live + stable.
2. Apply B1 migrations; deploy web with flags **OFF**.
3. Ship iOS build with dual-stack read (App Store).
4. Enable staging flags → prod canary.
5. Manual P4-17 + disable public realtime access (after presence policy gap closed or accepted).
6. B2 synthetic prod rehearsal → approved batch.
7. B3/B4 per product.

**Rollback B:** disable flags; B1 rollback migration only if zero private refs in prod.

---

## Part 6 — Released iOS compatibility risks

| Change | Risk to 1.1 / current store build |
|--------|-----------------------------------|
| P4-11 narrow room SELECT | **Low** if invite uses `rpc_v1_trade_room_invite_lookup` |
| 4A DM RPC | **Low** — tightens server; old clients already use RPC |
| B0 storage | **Medium** — path uploads that relied on `using(true)` may fail |
| B1 private media | **Low** with dual-stack until B4; old rows still public URLs |
| P4-17 typing | **None** on iOS if no broadcast typing topics |
| B3 message-audio private | **High** without iOS update — defer until min version |

---

## Part 7 — Decisions requiring approval

1. **P4-17:** Disable global public Realtime access — yes/no; presence policy extension for `room-live-*`?
2. **B2:** Approve trigger-disable RPC for prod vs require author-impersonation revision first?
3. **Release A to prod:** Window + entitlement enforcement flag state on prod?
4. **B2 scope:** Approved run-id namespace and shared-object manual review queue threshold?
5. **Git:** Split commits vs single security mega-commit; what to do with unrelated V2 dirty files on `staging`?
6. **Production assessment:** Approval to run §3 queries read-only on `fobudrkniacatvilbofw`.

---

## Related documents

- [FINAL_STAGING_BLOCKER_RESOLUTION_REPORT.md](FINAL_STAGING_BLOCKER_RESOLUTION_REPORT.md)
- [FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md](FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md)