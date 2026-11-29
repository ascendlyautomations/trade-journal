-- Corrective: compact Dashboard V3 bootstrap KPI presets (multi_preset_bundles) must
-- honor show_in_account_dropdowns for combined (p_account_id IS NULL) scopes, matching
-- analytics_dashboard_metrics_from_daily (20261129220000).

-- V3 aggregate builder audit (trade_daily_stats → combined All Accounts KPIs):
--   analytics_dashboard_metrics_from_daily          — filtered (20261129220000)
--   analytics_dashboard_metrics_preset_bundle       — delegates to metrics_from_daily (OK)
--   analytics_dashboard_preset_bundle               — delegates to metrics_from_daily (OK)
--   analytics_dashboard_metrics_multi_preset_bundles  — fixed here (was bypass)
--   analytics_dashboard_equity_block                — trades + trade_in_scope (OK)
--   analytics_dashboard_distributions_block         — trades + trade_in_scope (OK)
--   analytics_dashboard_insights_block              — trades + trade_in_scope (OK)
--   rpc_v1_analytics_dashboard_bootstrap_v3         — uses multi_preset_bundles (OK after fix)
-- Non-V3 note: rpc_v1_analytics_daily_range_bootstrap still reads trade_daily_stats without
--   combined visibility (calendar custom range); out of scope for this corrective.

create or replace function public.analytics_dashboard_metrics_multi_preset_bundles(
  p_user_id uuid,
  p_as_of date,
  p_account_id uuid default null
)
returns jsonb
language sql
stable
set search_path = public
as $$
  with preset_keys as (
    select unnest(array['d7', 'd30', 'd90', 'ytd', 'all']::text[]) as preset
  ),
  bounds as (
    select
      pk.preset,
      b.start_day,
      b.end_day
    from preset_keys pk
    cross join lateral public.analytics_dashboard_preset_bounds(p_as_of, pk.preset) b
  ),
  bounds_all as (
    select ba.start_day, ba.end_day
    from public.analytics_dashboard_preset_bounds(p_as_of, 'all') ba
  ),
  source as (
    select s.*
    from public.trade_daily_stats s
    left join public.accounts a
      on a.id = s.account_id
     and a.user_id = p_user_id
    cross join bounds_all ba
    where s.user_id = p_user_id
      and s.calendar_day between ba.start_day and ba.end_day
      and s.mode_effective is distinct from 'backtest'
      and (
        (
          p_account_id is not null
          and s.account_id is not distinct from p_account_id
        )
        or (
          p_account_id is null
          and (
            s.account_id is null
            or coalesce(a.show_in_account_dropdowns, true)
          )
        )
      )
  ),
  agg as (
    select
      b.preset,
      b.start_day,
      b.end_day,
      public.analytics_dashboard_compose_metrics(
        coalesce(sum(s.trade_count), 0)::integer,
        coalesce(sum(s.win_count), 0)::integer,
        coalesce(sum(s.loss_count), 0)::integer,
        coalesce(sum(s.breakeven_count), 0)::integer,
        coalesce(sum(s.net_pnl), 0),
        coalesce(sum(s.gross_profit), 0),
        coalesce(sum(s.gross_loss), 0),
        coalesce(sum(s.long_count), 0)::integer,
        coalesce(sum(s.long_pnl), 0),
        coalesce(sum(s.short_count), 0)::integer,
        coalesce(sum(s.short_pnl), 0),
        coalesce(sum(s.sum_rr), 0),
        coalesce(sum(s.rr_count), 0)::integer,
        coalesce(sum(s.sum_hold_seconds), 0)::bigint,
        coalesce(sum(s.hold_count), 0)::integer,
        max(s.largest_win),
        min(s.largest_loss)
      ) as metrics
    from bounds b
    left join source s
      on s.calendar_day between b.start_day and b.end_day
    group by b.preset, b.start_day, b.end_day
  )
  select coalesce(
    jsonb_object_agg(
      a.preset,
      jsonb_build_object(
        'preset', a.preset,
        'start', a.start_day,
        'end', a.end_day,
        'metrics', a.metrics
      )
      order by array_position(array['d7', 'd30', 'd90', 'ytd', 'all']::text[], a.preset)
    ),
    '{}'::jsonb
  )
  from agg a;
$$;

comment on function public.analytics_dashboard_metrics_multi_preset_bundles(uuid, date, uuid) is
  'Dashboard V3 internal — five preset metric bundles from one trade_daily_stats scan per account scope. Combined (null account) excludes show_in_account_dropdowns = false; explicit account and orphan daily grains unchanged.';

-- Clients may hold compact bootstrap KPIs computed before this fix; bump revision via
-- existing user_analytics_state mechanism (same as visibility toggle).
do $$
declare
  v_user_id uuid;
begin
  for v_user_id in
    select distinct a.user_id
    from public.accounts a
    where a.user_id is not null
      and coalesce(a.show_in_account_dropdowns, true) = false
  loop
    perform public.analytics_bump_user_revision(v_user_id);
  end loop;
end;
$$;