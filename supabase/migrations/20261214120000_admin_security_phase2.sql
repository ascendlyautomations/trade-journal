-- Phase 2 — Administrator remediation (demo RPC EXECUTE, admin_users grants, admin id listing).

-- ---------------------------------------------------------------------------
-- P2-F3: Allow authenticated EXECUTE on admin-gated Demo RPCs (in-function auth.uid() check).
-- Narrow Phase 1 denylist; do not re-open other rpc_v1_admin% surfaces.
-- ---------------------------------------------------------------------------

create or replace function public.entitlement_phase1_function_authenticated_denied(p_proname text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select
    p_proname in (
      'redeem_creator_access_code',
      'enroll_early_access',
      'rpc_v1_product_events_ingest',
      'rpc_v1_analytics_shadow_compare_range',
      'list_account_deletions_due_for_permanent_delete',
      'account_deletion_still_due',
      'profile_is_pro_user',
      'free_plan_limits_enforced',
      'launch_access_grant_applies'
    )
    or (
      p_proname like 'rpc_v1_admin%'
      and p_proname not in ('rpc_v1_admin_demo', 'rpc_v1_admin_demo_media_refs')
    )
    or p_proname like 'rpc_v1_demo%'
    or p_proname like 'rpc_v1_ai_%';
$$;

comment on function public.entitlement_phase1_function_authenticated_denied(text) is
  'Phase 1 EXECUTE denylist for authenticated. Demo admin RPCs (rpc_v1_admin_demo*) stay granted with in-function admin_users gate.';

revoke all on function public.rpc_v1_admin_demo(text, jsonb) from public, anon;
grant execute on function public.rpc_v1_admin_demo(text, jsonb) to authenticated;
grant execute on function public.rpc_v1_admin_demo(text, jsonb) to service_role;

revoke all on function public.rpc_v1_admin_demo_media_refs() from public, anon;
grant execute on function public.rpc_v1_admin_demo_media_refs() to authenticated;
grant execute on function public.rpc_v1_admin_demo_media_refs() to service_role;

-- ---------------------------------------------------------------------------
-- P2-F4: Admin UI — enumerate administrator user ids (admin-only).
-- ---------------------------------------------------------------------------

create or replace function public.admin_list_admin_user_ids()
returns setof uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from public.admin_users au where au.user_id = uid) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  return query
  select au.user_id
  from public.admin_users au;
end;
$$;

revoke all on function public.admin_list_admin_user_ids() from public;
grant execute on function public.admin_list_admin_user_ids() to authenticated;

comment on function public.admin_list_admin_user_ids() is
  'Returns all admin_users.user_id values for bulk-delete guardrails in admin UI.';

-- ---------------------------------------------------------------------------
-- P2-F2: Defense in depth — authenticated clients must not mutate admin_users.
-- ---------------------------------------------------------------------------

revoke insert, update, delete on table public.admin_users from authenticated;