-- Apple custom subscription offer code redemption statistics (not commission payouts).

create table if not exists public.apple_offer_code_redemption_daily (
  id uuid primary key default gen_random_uuid(),
  report_date date not null,
  offer_code text not null default '',
  subscription_apple_id text not null,
  subscription_name text,
  territory text not null,
  offer_reference_name text,
  app_apple_id text,
  redemptions integer not null check (redemptions >= 0),
  affiliate_id uuid references public.affiliates (id) on delete set null,
  synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint apple_offer_code_redemption_daily_uidx
    unique (report_date, offer_code, subscription_apple_id, territory)
);

create index if not exists apple_offer_code_redemption_daily_affiliate_idx
  on public.apple_offer_code_redemption_daily (affiliate_id);

create index if not exists apple_offer_code_redemption_daily_code_idx
  on public.apple_offer_code_redemption_daily (lower(offer_code));

comment on table public.apple_offer_code_redemption_daily is
  'Daily Apple SUBSCRIPTION_OFFER_CODE_REDEMPTION report rows; statistics only — not payable commission ledger.';

create table if not exists public.apple_offer_code_sync_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null check (status in ('running', 'success', 'partial', 'error')),
  trigger_kind text not null default 'cron'
    check (trigger_kind in ('cron', 'manual_backfill', 'manual_daily')),
  from_report_date date,
  to_report_date date,
  days_attempted integer not null default 0,
  days_with_data integer not null default 0,
  rows_upserted integer not null default 0,
  error_message text
);

create index if not exists apple_offer_code_sync_runs_started_idx
  on public.apple_offer_code_sync_runs (started_at desc);

alter table public.apple_offer_code_redemption_daily enable row level security;
alter table public.apple_offer_code_sync_runs enable row level security;

drop policy if exists apple_offer_code_redemption_daily_select on public.apple_offer_code_redemption_daily;
create policy apple_offer_code_redemption_daily_select
  on public.apple_offer_code_redemption_daily
  for select
  to authenticated
  using (
    exists (select 1 from public.admin_users au where au.user_id = auth.uid())
    or affiliate_id in (
      select a.id from public.affiliates a where a.user_id = auth.uid()
    )
  );

drop policy if exists apple_offer_code_sync_runs_select_admin on public.apple_offer_code_sync_runs;
create policy apple_offer_code_sync_runs_select_admin
  on public.apple_offer_code_sync_runs
  for select
  to authenticated
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

-- Upsert batch from service role sync (idempotent per report day + dimensions).
create or replace function public.upsert_apple_offer_code_redemption_rows(
  p_rows jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb;
  v_count integer := 0;
  v_offer_code text;
  v_affiliate_id uuid;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    return 0;
  end if;

  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_offer_code := coalesce(trim(v_row ->> 'offer_code'), '');
    v_affiliate_id := null;
    if v_offer_code <> '' then
      select a.id
      into v_affiliate_id
      from public.affiliates a
      where lower(trim(coalesce(a.code, ''))) = lower(v_offer_code)
      limit 1;
    end if;

    insert into public.apple_offer_code_redemption_daily (
      report_date,
      offer_code,
      subscription_apple_id,
      subscription_name,
      territory,
      offer_reference_name,
      app_apple_id,
      redemptions,
      affiliate_id,
      synced_at,
      updated_at
    )
    values (
      (v_row ->> 'report_date')::date,
      v_offer_code,
      trim(v_row ->> 'subscription_apple_id'),
      nullif(trim(v_row ->> 'subscription_name'), ''),
      upper(trim(v_row ->> 'territory')),
      nullif(trim(v_row ->> 'offer_reference_name'), ''),
      nullif(trim(v_row ->> 'app_apple_id'), ''),
      greatest(0, coalesce((v_row ->> 'redemptions')::integer, 0)),
      v_affiliate_id,
      coalesce((v_row ->> 'synced_at')::timestamptz, now()),
      now()
    )
    on conflict on constraint apple_offer_code_redemption_daily_uidx
    do update set
      subscription_name = excluded.subscription_name,
      offer_reference_name = excluded.offer_reference_name,
      app_apple_id = excluded.app_apple_id,
      redemptions = excluded.redemptions,
      affiliate_id = excluded.affiliate_id,
      synced_at = excluded.synced_at,
      updated_at = now();

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.upsert_apple_offer_code_redemption_rows(jsonb) from public;
grant execute on function public.upsert_apple_offer_code_redemption_rows(jsonb) to service_role;

create or replace function public.admin_affiliate_redemption_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.admin_users au where au.user_id = auth.uid()) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  return coalesce(
    (
      select jsonb_agg(row order by (row ->> 'affiliate_code'))
      from (
        select jsonb_build_object(
          'affiliate_id', a.id,
          'affiliate_code', a.code,
          'user_id', a.user_id,
          'stripe_redemptions', coalesce(s.cnt, 0),
          'apple_redemptions', coalesce(ap.cnt, 0),
          'total_redemptions', coalesce(s.cnt, 0) + coalesce(ap.cnt, 0),
          'is_active', coalesce(a.is_active, true)
        ) as row
        from public.affiliates a
        left join (
          select referrer_user_id as user_id, count(*)::integer as cnt
          from public.referrals
          group by referrer_user_id
        ) s on s.user_id = a.user_id
        left join (
          select affiliate_id, sum(redemptions)::integer as cnt
          from public.apple_offer_code_redemption_daily
          where affiliate_id is not null
          group by affiliate_id
        ) ap on ap.affiliate_id = a.id
        where a.code is not null
      ) q
    ),
    '[]'::jsonb
  );
end;
$$;

revoke all on function public.admin_affiliate_redemption_stats() from public;
grant execute on function public.admin_affiliate_redemption_stats() to authenticated;

create or replace function public.affiliate_redemption_stats_for_user(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_affiliate_id uuid;
  v_code text;
  v_stripe integer := 0;
  v_apple integer := 0;
begin
  if auth.uid() is distinct from p_user_id then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  select a.id, a.code
  into v_affiliate_id, v_code
  from public.affiliates a
  where a.user_id = p_user_id
    and coalesce(a.is_active, true) = true
  limit 1;

  if v_affiliate_id is null then
    return jsonb_build_object(
      'affiliate_code', null,
      'stripe_redemptions', 0,
      'apple_redemptions', 0,
      'total_redemptions', 0,
      'apple_last_synced_at', public.apple_offer_code_last_successful_sync_at()
    );
  end if;

  select count(*)::integer
  into v_stripe
  from public.referrals r
  where r.referrer_user_id = p_user_id;

  select coalesce(sum(d.redemptions), 0)::integer
  into v_apple
  from public.apple_offer_code_redemption_daily d
  where d.affiliate_id = v_affiliate_id;

  return jsonb_build_object(
    'affiliate_code', v_code,
    'stripe_redemptions', v_stripe,
    'apple_redemptions', v_apple,
    'total_redemptions', v_stripe + v_apple,
    'apple_last_synced_at', public.apple_offer_code_last_successful_sync_at()
  );
end;
$$;

create or replace function public.apple_offer_code_last_successful_sync_at()
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select r.finished_at
  from public.apple_offer_code_sync_runs r
  where r.status in ('success', 'partial')
    and r.finished_at is not null
  order by r.finished_at desc
  limit 1;
$$;

revoke all on function public.affiliate_redemption_stats_for_user(uuid) from public;
grant execute on function public.affiliate_redemption_stats_for_user(uuid) to authenticated;

revoke all on function public.apple_offer_code_last_successful_sync_at() from public;
grant execute on function public.apple_offer_code_last_successful_sync_at() to authenticated;

comment on function public.admin_affiliate_redemption_stats() is
  'Admin: Stripe referral attributions + Apple offer code redemptions per affiliate (not commissions).';

comment on function public.affiliate_redemption_stats_for_user(uuid) is
  'Affiliate-facing redemption stats for approved member; includes last Apple sync timestamp.';