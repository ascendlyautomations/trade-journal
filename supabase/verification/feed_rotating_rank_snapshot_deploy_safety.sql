-- POST-MIGRATION deploy safety checks (authenticated + service role sections noted).

-- 1) RLS: authenticated cannot see other viewers' snapshots
select
  relrowsecurity as rls_enabled,
  relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'feed_rank_impression_snapshots';

select
  polname,
  cmd,
  roles::text[],
  qual::text,
  with_check::text
from pg_policy pol
join pg_class c on c.oid = pol.polrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'feed_rank_impression_snapshots';

select
  has_table_privilege('authenticated', 'public.feed_rank_impression_snapshots', 'select') as auth_select,
  has_table_privilege('authenticated', 'public.feed_rank_impression_snapshots', 'insert') as auth_insert,
  has_table_privilege('authenticated', 'public.feed_rank_impression_snapshots', 'update') as auth_update,
  has_table_privilege('authenticated', 'public.feed_rank_impression_snapshots', 'delete') as auth_delete,
  has_table_privilege('anon', 'public.feed_rank_impression_snapshots', 'insert') as anon_insert,
  has_table_privilege('anon', 'public.feed_rank_impression_snapshots', 'delete') as anon_delete;

select
  has_function_privilege('authenticated', 'public._v2_feed_rank_impression_count(uuid, text, timestamptz, text, uuid, integer)', 'execute') as auth_snap_exec,
  has_function_privilege('anon', 'public._v2_feed_rank_impression_count(uuid, text, timestamptz, text, uuid, integer)', 'execute') as anon_snap_exec,
  has_function_privilege('authenticated', 'public._v2_feed_score(text, uuid, timestamptz, timestamptz, timestamptz, text, integer)', 'execute') as auth_score7_exec,
  has_function_privilege('anon', 'public._v2_feed_score(text, uuid, timestamptz, timestamptz, timestamptz, text, integer)', 'execute') as anon_score7_exec,
  has_function_privilege('anon', 'public.rpc_v2_feed_bootstrap(text, text, integer, text, text, timestamptz, text)', 'execute') as anon_v2_rpc_exec;

select
  p.provolatile = 'v' as v2_rpc_volatile,
  coalesce(p.prosecdef, false) as v2_rpc_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'rpc_v2_feed_bootstrap'
  and p.pronargs = 7;

-- Expect v2_rpc_volatile = true after 20261129140000_feed_v2_bootstrap_volatile_for_snapshots.sql
-- PostgREST regression: node supabase/verification/feed_rotating_rank_v2_postgrest_smoke.mjs

-- 2) Forged viewer call must fail — run in Supabase SQL editor as an AUTHENTICATED user JWT
-- (not service_role). Expect ERROR rank_impression_snapshot_viewer_mismatch:
-- select public._v2_feed_rank_impression_count(
--   '00000000-0000-0000-0000-000000000001'::uuid,
--   'probe', timezone('utc', now()), 'post', gen_random_uuid(), 1
-- );

-- 3) Concurrent idempotency: call twice, one row
-- (replace ids with a real impression row for your viewer)
-- with s as (
--   select public._v2_feed_rank_impression_count(v_uid, seed, frozen, kind, id, cnt) as a,
--          public._v2_feed_rank_impression_count(v_uid, seed, frozen, kind, id, cnt+99) as b
-- )
-- select a, b, a = b as stable from s;

-- 4) Pagination stability: same session seed/frozen, two synthetic calls should return identical snapshot count
-- Run page-1 rpc then page-2 rpc and compare feed_rank_impression_snapshots count for session.

-- 5) Retention (service role / sql editor only)
-- select public._v2_feed_purge_rank_impression_snapshots();