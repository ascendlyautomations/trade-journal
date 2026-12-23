-- Trading account settings: sync denormalized trade labels after rename without widening
-- authenticated SELECT on trades.account_id (20260930163000 journal privacy).
-- Also re-allow authenticated EXECUTE on rpc_v1_product_events_ingest (narrow Phase 1 denylist).

-- ---------------------------------------------------------------------------
-- rpc_v1_sync_trades_account_denormalized — owner account + trade label sync
-- ---------------------------------------------------------------------------

create or replace function public.rpc_v1_sync_trades_account_denormalized(
  p_account_id uuid,
  p_account_name text,
  p_account_size text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_trade_count int := 0;
  v_name text := nullif(trim(coalesce(p_account_name, '')), '');
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if p_account_id is null then
    raise exception 'account_id_required' using errcode = '22023';
  end if;

  if v_name is null then
    raise exception 'account_name_required' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.accounts a
    where a.id = p_account_id
      and a.user_id = v_uid
  ) then
    raise exception 'account_not_found' using errcode = '42501';
  end if;

  update public.trades t
  set
    account_name = v_name,
    account_size = case
      when p_account_size is null or trim(coalesce(p_account_size, '')) = '' then t.account_size
      else nullif(trim(p_account_size), '')
    end
  where t.user_id = v_uid
    and nullif(trim(t.account_id::text), '') = p_account_id::text;

  get diagnostics v_trade_count = row_count;

  update public.profiles p
  set
    locked_account_name = v_name,
    locked_account_size = case
      when p_account_size is null or trim(coalesce(p_account_size, '')) = '' then p.locked_account_size
      else nullif(trim(p_account_size), '')
    end
  where p.id = v_uid
    and nullif(trim(p.locked_account_id::text), '') = p_account_id::text;

  return jsonb_build_object('updated_trades', v_trade_count);
end;
$$;

comment on function public.rpc_v1_sync_trades_account_denormalized(uuid, text, text) is
  'Owner-only: after account rename, refresh denormalized trades.account_name/account_size and locked showcase profile fields. Does not expose account_number.';

revoke all on function public.rpc_v1_sync_trades_account_denormalized(uuid, text, text) from public;
grant execute on function public.rpc_v1_sync_trades_account_denormalized(uuid, text, text) to authenticated;
grant execute on function public.rpc_v1_sync_trades_account_denormalized(uuid, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Free view-only accounts: allow metadata-only trade label sync (not journal edits)
-- ---------------------------------------------------------------------------

create or replace function public.trades_enforce_account_can_add_trades()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  acct_user uuid;
  acct_can_add boolean;
  uid uuid;
  acct_id text;
  slots_pro boolean;
begin
  if public.rate_limit_is_service_role() then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  -- Metadata-only unlink when deleting a copy trading group (no journal field changes).
  if tg_op = 'UPDATE'
     and old.copy_trading_group_id is not null
     and new.copy_trading_group_id is null
     and (to_jsonb(old) - 'copy_trading_group_id')
         = (to_jsonb(new) - 'copy_trading_group_id')
  then
    return new;
  end if;

  -- Denormalized account label sync when a trading account is renamed in settings.
  if tg_op = 'UPDATE'
     and (to_jsonb(old) - 'account_name' - 'account_size')
         = (to_jsonb(new) - 'account_name' - 'account_size')
  then
    return new;
  end if;

  if tg_op = 'DELETE' then
    uid := old.user_id;
    acct_id := nullif(trim(old.account_id::text), '');
  else
    uid := new.user_id;
    acct_id := nullif(trim(new.account_id::text), '');
  end if;

  if acct_id is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  select a.user_id, a.can_add_trades
  into acct_user, acct_can_add
  from public.accounts a
  where a.id::text = acct_id;

  if acct_user is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if acct_user is distinct from uid then
    raise exception 'ACCOUNT_OWNERSHIP_MISMATCH';
  end if;

  slots_pro := public.profile_trade_slots_pro_for_user(uid);

  if slots_pro then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if not public.free_plan_limits_enforced() then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if public.free_plan_trade_slots_pending(uid) then
    raise exception 'ACCOUNT_SLOT_SELECTION_REQUIRED';
  end if;

  if acct_can_add is not true then
    raise exception 'ACCOUNT_READ_ONLY';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

comment on function public.trades_enforce_account_can_add_trades() is
  'Enforces Free trade-slot write rules. Allows copy_trading_group_id-only unlink and account_name/account_size denormalized sync.';

-- ---------------------------------------------------------------------------
-- Product analytics ingest: restore authenticated EXECUTE (security invoker RPC)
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
  'Phase 1 EXECUTE denylist for authenticated. rpc_v1_product_events_ingest and demo admin RPCs stay granted.';

revoke all on function public.rpc_v1_product_events_ingest(jsonb) from public;
grant execute on function public.rpc_v1_product_events_ingest(jsonb) to authenticated;
grant execute on function public.rpc_v1_product_events_ingest(jsonb) to service_role;