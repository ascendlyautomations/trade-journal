-- Rollback Phase 2 admin security (restore Phase 1 denylist for demo admin RPCs; restore table grants).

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
    or p_proname like 'rpc_v1_admin%'
    or p_proname like 'rpc_v1_demo%'
    or p_proname like 'rpc_v1_ai_%';
$$;

revoke all on function public.rpc_v1_admin_demo(text, jsonb) from authenticated;
grant execute on function public.rpc_v1_admin_demo(text, jsonb) to service_role;

revoke all on function public.rpc_v1_admin_demo_media_refs() from authenticated;
grant execute on function public.rpc_v1_admin_demo_media_refs() to service_role;

drop function if exists public.admin_list_admin_user_ids();

grant insert, update, delete on table public.admin_users to authenticated;