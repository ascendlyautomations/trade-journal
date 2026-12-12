-- Phase 1 entitlement security: creator redeem hardening, profile INSERT guards,
-- privileged UPDATE depth, RPC EXECUTE allowlist reconciliation, default privileges.
-- Staging prerequisite snapshot: entitlement-phase1-pre-migration-grants.json

-- ---------------------------------------------------------------------------
-- Helpers: privileged profile field change detection
-- ---------------------------------------------------------------------------

create or replace function public.profiles_privileged_fields_changed(
  p_old public.profiles,
  p_new public.profiles
)
returns boolean
language sql
immutable
set search_path = public
as $$
  select
    p_old.is_pro is distinct from p_new.is_pro
    or p_old.creator_access is distinct from p_new.creator_access
    or p_old.creator_code is distinct from p_new.creator_code
    or p_old.creator_granted_at is distinct from p_new.creator_granted_at
    or p_old.is_beta_tester is distinct from p_new.is_beta_tester
    or p_old.use_free_tier is distinct from p_new.use_free_tier
    or p_old.trial_end is distinct from p_new.trial_end
    or p_old.has_used_csv_import is distinct from p_new.has_used_csv_import
    or p_old.last_csv_import_at is distinct from p_new.last_csv_import_at
    or p_old.subscription_status is distinct from p_new.subscription_status
    or p_old.stripe_customer_id is distinct from p_new.stripe_customer_id
    or p_old.stripe_price_id is distinct from p_new.stripe_price_id
    or p_old.billing_interval is distinct from p_new.billing_interval
    or p_old.cancel_at_period_end is distinct from p_new.cancel_at_period_end
    or p_old.cancel_at is distinct from p_new.cancel_at
    or p_old.current_period_end is distinct from p_new.current_period_end
    or p_old.referral_earnings is distinct from p_new.referral_earnings
    or p_old.referral_count is distinct from p_new.referral_count
    or p_old.is_banned is distinct from p_new.is_banned
    or p_old.banned_by is distinct from p_new.banned_by
    or p_old.banned_at is distinct from p_new.banned_at
    or p_old.banned_reason is distinct from p_new.banned_reason
    or p_old.is_hidden_from_community is distinct from p_new.is_hidden_from_community
    or p_old.early_access_status is distinct from p_new.early_access_status
    or p_old.early_access_campaign_id is distinct from p_new.early_access_campaign_id
    or p_old.early_access_enrollment_source is distinct from p_new.early_access_enrollment_source
    or p_old.early_access_enrolled_at is distinct from p_new.early_access_enrolled_at
    or p_old.early_access_started_at is distinct from p_new.early_access_started_at
    or p_old.early_access_ends_at is distinct from p_new.early_access_ends_at
    or p_old.lifetime_access_source is distinct from p_new.lifetime_access_source
    or p_old.lifetime_access_granted_at is distinct from p_new.lifetime_access_granted_at
    or p_old.referred_by is distinct from p_new.referred_by;
$$;

comment on function public.profiles_privileged_fields_changed(public.profiles, public.profiles) is
  'True when billing, entitlement, moderation, or referral attribution columns differ.';

create or replace function public.profiles_assert_safe_insert_privileged_defaults(
  p_row public.profiles
)
returns void
language plpgsql
immutable
set search_path = public
as $$
declare
  v_referred text := upper(trim(coalesce(p_row.referred_by, '')));
  v_beta_referral boolean := v_referred = 'TRAXBETA';
begin
  if coalesce(p_row.is_pro, false) then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if coalesce(p_row.creator_access, false) then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if coalesce(p_row.creator_code, '') <> '' then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if p_row.creator_granted_at is not null then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if coalesce(p_row.is_beta_tester, false) and not v_beta_referral then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if coalesce(p_row.use_free_tier, false) then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if p_row.trial_end is not null then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if coalesce(p_row.has_used_csv_import, false) then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if p_row.last_csv_import_at is not null then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if p_row.subscription_status is not null
     and lower(trim(p_row.subscription_status::text)) not in ('inactive', '') then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if p_row.stripe_customer_id is not null
     or p_row.stripe_price_id is not null
     or p_row.billing_interval is not null then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if coalesce(p_row.cancel_at_period_end, false) then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if p_row.cancel_at is not null or p_row.current_period_end is not null then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if coalesce(p_row.referral_earnings, 0) <> 0
     or coalesce(p_row.referral_count, 0) <> 0 then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if coalesce(p_row.is_banned, false)
     or p_row.banned_by is not null
     or p_row.banned_at is not null
     or coalesce(p_row.banned_reason, '') <> '' then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if coalesce(p_row.is_hidden_from_community, false) then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if p_row.early_access_status is not null
     or p_row.early_access_campaign_id is not null
     or p_row.early_access_enrollment_source is not null
     or p_row.early_access_enrolled_at is not null
     or p_row.early_access_started_at is not null
     or p_row.early_access_ends_at is not null then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if p_row.lifetime_access_source is not null
     or p_row.lifetime_access_granted_at is not null then
    raise exception 'Protected profile fields cannot be modified.';
  end if;
end;
$$;

comment on function public.profiles_assert_safe_insert_privileged_defaults(public.profiles) is
  'Raises when an INSERT carries non-default billing or entitlement fields. OAuth/signup safe defaults only.';

-- ---------------------------------------------------------------------------
-- F1: Creator redeem — service role only + re-apply grants
-- ---------------------------------------------------------------------------

create or replace function public.redeem_creator_access_code(
  p_code text,
  p_user_id uuid
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text := upper(trim(coalesce(p_code, '')));
  invite public.creator_access_codes%rowtype;
  used_count int;
  granted_at timestamptz := now();
begin
  if not public.rate_limit_is_service_role() then
    raise exception 'FORBIDDEN'
      using errcode = '42501',
            hint = 'Creator access redemption must run via the application backend.';
  end if;

  if p_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if normalized = '' then
    return 'invalid';
  end if;

  select * into invite
  from public.creator_access_codes c
  where c.code = normalized
  for update;

  if not found
     or invite.is_active is not true
     or (invite.expires_at is not null and invite.expires_at <= now()) then
    return 'invalid';
  end if;

  if exists (
    select 1 from public.creator_code_redemptions r
    where r.code = normalized and r.user_id = p_user_id
  ) or exists (
    select 1 from public.profiles p
    where p.id = p_user_id
      and (
        coalesce(p.creator_access, false) = true
        or upper(trim(coalesce(p.creator_code, ''))) = normalized
      )
  ) then
    update public.profiles
    set
      creator_access = true,
      creator_code = coalesce(
        nullif(upper(trim(coalesce(creator_code, ''))), ''),
        normalized
      ),
      creator_granted_at = coalesce(creator_granted_at, granted_at),
      is_pro = true
    where id = p_user_id;
    return 'already';
  end if;

  select count(*)::int into used_count
  from public.creator_code_redemptions r
  where r.code = normalized;

  if coalesce(used_count, 0) >= invite.max_redemptions then
    return 'exhausted';
  end if;

  update public.profiles
  set
    creator_access = true,
    creator_code = normalized,
    creator_granted_at = granted_at,
    is_pro = true
  where id = p_user_id;

  if not found then
    return 'no_profile';
  end if;

  insert into public.creator_code_redemptions (code, user_id, redeemed_at)
  values (normalized, p_user_id, granted_at)
  on conflict (code, user_id) do nothing;

  update public.accounts
  set can_add_trades = true
  where user_id = p_user_id;

  return 'ok';
end;
$$;

revoke all on function public.redeem_creator_access_code(text, uuid) from public;
grant execute on function public.redeem_creator_access_code(text, uuid) to service_role;

comment on function public.redeem_creator_access_code(text, uuid) is
  'Service-role redeem of a creator invite code. Returns ok | already | exhausted | no_profile | invalid.';

-- ---------------------------------------------------------------------------
-- F1 / F3: Profile UPDATE — non-owner privileged changes blocked
-- ---------------------------------------------------------------------------

create or replace function public.profiles_reject_privileged_self_update()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if public.rate_limit_is_service_role() then
    return new;
  end if;

  if exists (
    select 1
    from public.admin_users au
    where au.user_id = auth.uid()
  ) then
    return new;
  end if;

  if public.profiles_privileged_fields_changed(old, new)
     and (auth.uid() is null or auth.uid() <> old.id) then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if auth.uid() is null or auth.uid() <> old.id then
    return new;
  end if;

  if new.referred_by is distinct from old.referred_by then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.is_pro is distinct from old.is_pro then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.creator_access is distinct from old.creator_access then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.creator_code is distinct from old.creator_code then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.creator_granted_at is distinct from old.creator_granted_at then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.is_beta_tester is distinct from old.is_beta_tester then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.use_free_tier is distinct from old.use_free_tier then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.trial_end is distinct from old.trial_end then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.has_used_csv_import is distinct from old.has_used_csv_import then
    if coalesce(old.has_used_csv_import, false) = true then
      raise exception 'Protected profile fields cannot be modified.';
    end if;
    if coalesce(new.has_used_csv_import, false) = false then
      raise exception 'Protected profile fields cannot be modified.';
    end if;
  end if;

  if new.last_csv_import_at is distinct from old.last_csv_import_at then
    if old.last_csv_import_at is not null
       and (
         new.last_csv_import_at is null
         or new.last_csv_import_at <= old.last_csv_import_at
       ) then
      raise exception 'Protected profile fields cannot be modified.';
    end if;
  end if;

  if new.subscription_status is distinct from old.subscription_status then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.stripe_customer_id is distinct from old.stripe_customer_id then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.stripe_price_id is distinct from old.stripe_price_id then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.billing_interval is distinct from old.billing_interval then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.cancel_at_period_end is distinct from old.cancel_at_period_end then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.cancel_at is distinct from old.cancel_at then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.current_period_end is distinct from old.current_period_end then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.referral_earnings is distinct from old.referral_earnings then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.referral_count is distinct from old.referral_count then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.is_banned is distinct from old.is_banned then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.banned_by is distinct from old.banned_by then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.banned_at is distinct from old.banned_at then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.banned_reason is distinct from old.banned_reason then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.is_hidden_from_community is distinct from old.is_hidden_from_community then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.early_access_status is distinct from old.early_access_status then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.early_access_campaign_id is distinct from old.early_access_campaign_id then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.early_access_enrollment_source is distinct from old.early_access_enrollment_source then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.early_access_enrolled_at is distinct from old.early_access_enrolled_at then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.early_access_started_at is distinct from old.early_access_started_at then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.early_access_ends_at is distinct from old.early_access_ends_at then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.lifetime_access_source is distinct from old.lifetime_access_source then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  if new.lifetime_access_granted_at is distinct from old.lifetime_access_granted_at then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  return new;
end;
$$;

-- F3: Profile INSERT hard reject
create or replace function public.profiles_reject_privileged_self_insert()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if public.rate_limit_is_service_role() then
    return new;
  end if;

  if exists (
    select 1
    from public.admin_users au
    where au.user_id = auth.uid()
  ) then
    return new;
  end if;

  if auth.uid() is not null and auth.uid() <> new.id then
    raise exception 'Protected profile fields cannot be modified.';
  end if;

  perform public.profiles_assert_safe_insert_privileged_defaults(new);
  return new;
end;
$$;

drop trigger if exists profiles_protect_privileged_insert_trigger on public.profiles;
create trigger profiles_protect_privileged_insert_trigger
  before insert on public.profiles
  for each row
  execute function public.profiles_reject_privileged_self_insert();

comment on function public.profiles_reject_privileged_self_insert() is
  'Blocks authenticated profile INSERT with billing, entitlement, or moderation fields. Service role/admin exempt.';

-- F3: Remove permissive legacy INSERT policies (staging drift safe)
drop policy if exists "Allow insert" on public.profiles;
drop policy if exists "Allow insert for signup" on public.profiles;

-- F3: Column-level INSERT — billing columns not insertable by clients
revoke insert (
  is_pro,
  creator_access,
  creator_code,
  creator_granted_at,
  subscription_status,
  stripe_customer_id,
  stripe_price_id,
  billing_interval,
  cancel_at_period_end,
  cancel_at,
  current_period_end,
  trial_end,
  use_free_tier,
  is_banned,
  banned_by,
  banned_at,
  banned_reason,
  is_hidden_from_community,
  early_access_status,
  early_access_campaign_id,
  early_access_enrollment_source,
  early_access_enrolled_at,
  early_access_started_at,
  early_access_ends_at,
  lifetime_access_source,
  lifetime_access_granted_at,
  referral_earnings,
  referral_count,
  has_used_csv_import,
  last_csv_import_at
) on table public.profiles from authenticated, anon;

-- ---------------------------------------------------------------------------
-- F2: RPC EXECUTE allowlist (deny service/integration/admin helpers)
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
    or p_proname like 'rpc_v1_admin%'
    or p_proname like 'rpc_v1_demo%'
    or p_proname like 'rpc_v1_ai_%';
$$;

comment on function public.entitlement_phase1_function_authenticated_denied(text) is
  'Phase 1 EXECUTE denylist for authenticated role. traxpro_assert_feature_access stays granted so INVOKER analytics RPCs work.';

create or replace function public.entitlement_phase1_function_anon_allowed(p_proname text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select
    p_proname in (
      'profile_is_visible_to_viewer',
      'profile_reader_row',
      'profile_public_header_stats',
      'rpc_v1_profile_bootstrap',
      'rpc_v1_profile_account_insights',
      'rpc_v1_leaderboard_bootstrap',
      'rpc_v1_leaderboard_curve',
      'rpc_v1_explore_bootstrap',
      'rpc_v1_public_room_guest_bootstrap',
      'rpc_v1_public_room_guest_message_row',
      'rpc_v1_trade_rooms_home_bootstrap',
      'rpc_v1_trade_room_discovery',
      'rpc_v1_search_trade_rooms',
      'leaderboard_v1_is_payout_achievement',
      'leaderboard_v1_normalize_category',
      'story_is_publicly_active',
      'story_storage_object_readable',
      'viewer_has_seen_story',
      'is_public_trade_room',
      'profile_is_eligible_for_public_discovery'
    )
    or p_proname like 'rpc_v1_leaderboard%'
    or p_proname like 'leaderboard_v1_%'
    or p_proname like 'rpc_v1_public_%';
$$;

do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig, p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);

    if not public.entitlement_phase1_function_authenticated_denied(r.proname) then
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;

    if public.entitlement_phase1_function_anon_allowed(r.proname) then
      execute format('grant execute on function %s to anon', r.sig);
    end if;
  end loop;
end $$;

-- F2: Default privileges — new functions are not public executable
alter default privileges in schema public
  revoke execute on functions from public;

alter default privileges in schema public
  revoke execute on functions from anon;

alter default privileges in schema public
  revoke execute on functions from authenticated;

alter default privileges in schema public
  grant execute on functions to service_role;

-- Re-assert enroll early access service-only (body already checks service role)
revoke all on function public.enroll_early_access(uuid, text, text) from public;
grant execute on function public.enroll_early_access(uuid, text, text) to service_role;