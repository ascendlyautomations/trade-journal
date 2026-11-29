-- =============================================================================
-- PRE-APPLY / POST-APPLY VERIFY: 20261129220000_account_show_in_dropdowns_combined_analytics.sql
-- Read-only. Run manually in SQL editor — not from CI against production without review.
-- =============================================================================

-- A) Helpers present
select
  exists(
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'analytics_dashboard_safe_account_uuid'
  ) as safe_uuid_present,
  exists(
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'analytics_dashboard_trade_in_combined_aggregate'
  ) as combined_aggregate_present;

-- B) trade_in_scope uses combined aggregate for NULL account only
select
  p.proname,
  pg_get_functiondef(p.oid) like '%analytics_dashboard_trade_in_combined_aggregate%'
    as references_combined_aggregate
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'analytics_dashboard_trade_in_scope';

-- C) metrics_from_daily filters show_in_account_dropdowns when p_account_id IS NULL
select
  pg_get_functiondef(p.oid) like '%show_in_account_dropdowns%'
    as metrics_filters_dropdown_visibility
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'analytics_dashboard_metrics_from_daily';

-- D) Visibility revision trigger
select
  exists(
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'accounts'
      and t.tgname = 'accounts_bump_analytics_on_visibility_change'
      and not t.tgisinternal
  ) as visibility_bump_trigger_present;

-- E) Column comment (combined semantics)
select col_description(
  'public.accounts'::regclass,
  attnum
) as show_in_account_dropdowns_comment
from pg_attribute
where attrelid = 'public.accounts'::regclass
  and attname = 'show_in_account_dropdowns'
  and not attisdropped;

-- F) Sample combined aggregate (replace UUIDs; optional)
-- Orphan / missing account_id on trade → included
-- Known account with show_in_account_dropdowns = false → excluded from NULL-account scope
/*
select
  t.id,
  t.account_id,
  public.analytics_dashboard_trade_in_combined_aggregate(t) as in_combined,
  public.analytics_dashboard_trade_in_scope(t, null) as in_scope_all,
  public.analytics_dashboard_trade_in_scope(t, a.id) as in_explicit_account
from public.trades t
join public.accounts a on a.user_id = t.user_id
where t.user_id = '<owner_uuid>'
limit 20;
*/