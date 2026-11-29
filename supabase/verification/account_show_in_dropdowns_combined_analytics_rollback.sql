-- =============================================================================
-- ROLLBACK: 20261129210000_account_show_in_dropdowns_combined_analytics.sql
-- (manually applied to production)
--
-- Restores last known-good dashboard V3 SQL after migration audit:
--   • analytics_dashboard_metrics_from_daily — only defined in
--     20260924120000_analytics_dashboard_v3_bootstrap.sql (no later redefinition).
--   • analytics_dashboard_trade_in_scope — same source; later migrations only
--     reference it, never replace it (until combined migration).
--
-- Run as a privileged role (function owner). Do not run from CI against prod.
-- Optional: DELETE manual migration row from supabase_migrations.schema_migrations
-- after successful rollback if you recorded one there.
-- =============================================================================

begin;

-- 1) Remove visibility → analytics revision trigger
drop trigger if exists accounts_bump_analytics_on_visibility_change on public.accounts;

drop function if exists public.accounts_bump_analytics_on_visibility_change();

-- 2) Restore trade scope (must not reference combined-aggregate helpers)
create or replace function public.analytics_dashboard_trade_in_scope(
  p_trade public.trades,
  p_account_id uuid default null
)
returns boolean
language sql
immutable
set search_path = public
as $$
  select
    p_trade.user_id is not null
    and lower(trim(coalesce(p_trade.mode, ''))) is distinct from 'backtest'
    and lower(trim(coalesce(p_trade.account_type, ''))) is distinct from 'backtest'
    and (
      p_account_id is null
      or (
        nullif(trim(coalesce(p_trade.account_id, '')), '') ~* '^[0-9a-f-]{36}$'
        and nullif(trim(p_trade.account_id), '')::uuid is not distinct from p_account_id
      )
    );
$$;

-- 3) Restore daily-stats preset rollup (All Accounts = all non-backtest rows)
create or replace function public.analytics_dashboard_metrics_from_daily(
  p_user_id uuid,
  p_start date,
  p_end date,
  p_account_id uuid default null
)
returns jsonb
language sql
stable
set search_path = public
as $$
  with rows as (
    select s.*
    from public.trade_daily_stats s
    where s.user_id = p_user_id
      and s.calendar_day between p_start and p_end
      and s.mode_effective is distinct from 'backtest'
      and (p_account_id is null or s.account_id is not distinct from p_account_id)
  )
  select public.analytics_dashboard_compose_metrics(
    coalesce(sum(r.trade_count), 0)::integer,
    coalesce(sum(r.win_count), 0)::integer,
    coalesce(sum(r.loss_count), 0)::integer,
    coalesce(sum(r.breakeven_count), 0)::integer,
    coalesce(sum(r.net_pnl), 0),
    coalesce(sum(r.gross_profit), 0),
    coalesce(sum(r.gross_loss), 0),
    coalesce(sum(r.long_count), 0)::integer,
    coalesce(sum(r.long_pnl), 0),
    coalesce(sum(r.short_count), 0)::integer,
    coalesce(sum(r.short_pnl), 0),
    coalesce(sum(r.sum_rr), 0),
    coalesce(sum(r.rr_count), 0)::integer,
    coalesce(sum(r.sum_hold_seconds), 0)::bigint,
    coalesce(sum(r.hold_count), 0)::integer,
    max(r.largest_win),
    min(r.largest_loss)
  )
  from rows r;
$$;

-- 4) Drop combined-analytics helpers (no remaining dependents after step 2)
drop function if exists public.analytics_dashboard_trade_in_combined_aggregate(public.trades);

drop function if exists public.analytics_dashboard_safe_account_uuid(text);

-- 5) Column comment (dropdown-only; from 20260827220000_account_public_insights_dropdown_payouts.sql)
comment on column public.accounts.show_in_account_dropdowns is
  'When false, account stays in Manage Accounts and history but is hidden from trade/account pickers.';

commit;

-- =============================================================================
-- POST-ROLLBACK VERIFICATION (read-only — run after COMMIT succeeds)
-- =============================================================================

-- A) Combined migration artifacts removed
select
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'analytics_dashboard_trade_in_combined_aggregate'
  ) as combined_aggregate_dropped,
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'analytics_dashboard_safe_account_uuid'
  ) as safe_account_uuid_dropped,
  not exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'accounts'
      and t.tgname = 'accounts_bump_analytics_on_visibility_change'
  ) as visibility_trigger_dropped,
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'accounts_bump_analytics_on_visibility_change'
  ) as visibility_trigger_fn_dropped;

-- B) trade_in_scope restored (immutable; no combined helper in body)
select
  p.proname,
  p.provolatile,
  pg_get_functiondef(p.oid) like '%analytics_dashboard_trade_in_combined_aggregate%'
    as still_references_combined_aggregate
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'analytics_dashboard_trade_in_scope';

-- C) metrics_from_daily restored (no accounts join / show_in filter)
select
  p.proname,
  pg_get_functiondef(p.oid) like '%show_in_account_dropdowns%'
    as still_filters_dropdown_visibility,
  pg_get_functiondef(p.oid) like '%left join public.accounts%'
    as still_joins_accounts
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'analytics_dashboard_metrics_from_daily';

-- D) Column comment
select
  col_description(
    'public.accounts'::regclass,
    (
      select attnum
      from pg_attribute
      where attrelid = 'public.accounts'::regclass
        and attname = 'show_in_account_dropdowns'
        and not attisdropped
    )
  ) as show_in_account_dropdowns_comment;

-- E) Behavioral parity for one owner (replace with a real user uuid)
-- Hidden-account trades must count toward All Accounts (in_scope_all = true);
-- explicit per-account scope unchanged (in_explicit_account = true even when hidden).
/*
with sample as (
  select
    t.id,
    t.user_id,
    a.id as account_uuid,
    a.show_in_account_dropdowns
  from public.trades t
  join public.accounts a
    on a.user_id = t.user_id
   and nullif(trim(coalesce(t.account_id::text, '')), '') ~* '^[0-9a-f-]{36}$'
   and a.id = nullif(trim(t.account_id::text), '')::uuid
  where t.user_id = '00000000-0000-0000-0000-000000000001'::uuid
  order by t.created_at desc
  limit 20
)
select
  s.id as trade_id,
  s.show_in_account_dropdowns,
  public.analytics_dashboard_trade_in_scope(t, null) as in_scope_all,
  public.analytics_dashboard_trade_in_scope(t, s.account_uuid) as in_explicit_account
from sample s
join public.trades t on t.id = s.id;
-- Expect every row: in_scope_all = true (non-backtest).
-- For rows where show_in_account_dropdowns = false: in_explicit_account still true.
*/

-- F) Optional: record migration version removed from tracking
-- select version, name from supabase_migrations.schema_migrations
-- where version = '20261129210000'
--    or name like '%account_show_in_dropdowns_combined_analytics%';