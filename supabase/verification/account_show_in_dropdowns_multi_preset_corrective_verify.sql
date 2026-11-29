-- =============================================================================
-- POST-APPLY VERIFY: 20261129230000_analytics_dashboard_multi_preset_combined_visibility.sql
-- Read-only except section H (optional transaction; roll back).
-- Subject user: ab111d17-2a24-4296-b587-f2bac542207d (nick12343@gmail.com)
-- Tradovate account: f7561b06-2e3c-4488-bca6-1ce579ba243f
-- =============================================================================

-- A) multi_preset_bundles includes combined visibility filter
select
  pg_get_functiondef(p.oid) like '%show_in_account_dropdowns%'
    as multi_preset_filters_dropdown_visibility
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'analytics_dashboard_metrics_multi_preset_bundles';

-- B) All five presets: multi_preset vs metrics_from_daily parity (combined scope)
with uid as (
  select 'ab111d17-2a24-4296-b587-f2bac542207d'::uuid as user_id
),
multi as (
  select public.analytics_dashboard_metrics_multi_preset_bundles(
    (select user_id from uid),
    public.analytics_dashboard_as_of_et(),
    null
  ) as bundles
),
presets as (
  select unnest(array['d7', 'd30', 'd90', 'ytd', 'all']::text[]) as preset
),
bounds as (
  select
    p.preset,
    b.start_day,
    b.end_day
  from presets p
  cross join lateral public.analytics_dashboard_preset_bounds(
    public.analytics_dashboard_as_of_et(),
    p.preset
  ) b
)
select
  b.preset,
  (m.bundles->b.preset->'metrics'->>'trade_count')::int as multi_trade_count,
  (public.analytics_dashboard_metrics_from_daily(
    (select user_id from uid),
    b.start_day,
    b.end_day,
    null
  )->>'trade_count')::int as daily_trade_count,
  (m.bundles->b.preset->'metrics'->>'net_pnl')::numeric as multi_net_pnl,
  (public.analytics_dashboard_metrics_from_daily(
    (select user_id from uid),
    b.start_day,
    b.end_day,
    null
  )->>'net_pnl')::numeric as daily_net_pnl,
  (
    m.bundles->b.preset->'metrics'
    = public.analytics_dashboard_metrics_from_daily(
      (select user_id from uid),
      b.start_day,
      b.end_day,
      null
    )
  ) as metrics_json_equal
from bounds b
cross join multi m
order by array_position(array['d7', 'd30', 'd90', 'ytd', 'all']::text[], b.preset);

-- C) Combined All Accounts — all hidden (expected 0 trades, $0 P&L on every preset)
select
  preset_key,
  (bundle->'metrics'->>'trade_count')::int as trade_count,
  (bundle->'metrics'->>'net_pnl')::numeric as net_pnl
from (
  select
    key as preset_key,
    value as bundle
  from jsonb_each(
    public.analytics_dashboard_metrics_multi_preset_bundles(
      'ab111d17-2a24-4296-b587-f2bac542207d'::uuid,
      public.analytics_dashboard_as_of_et(),
      null
    )
  )
) t
order by array_position(array['d7', 'd30', 'd90', 'ytd', 'all']::text[], preset_key);

-- Expect every row: trade_count = 0, net_pnl = 0

-- D) Explicit Tradovate scope unchanged (expected 2 trades, -$290 net on presets that include those days)
select
  preset_key,
  (bundle->'metrics'->>'trade_count')::int as trade_count,
  (bundle->'metrics'->>'net_pnl')::numeric as net_pnl
from (
  select
    key as preset_key,
    value as bundle
  from jsonb_each(
    public.analytics_dashboard_metrics_multi_preset_bundles(
      'ab111d17-2a24-4296-b587-f2bac542207d'::uuid,
      public.analytics_dashboard_as_of_et(),
      'f7561b06-2e3c-4488-bca6-1ce579ba243f'::uuid
    )
  )
) t
order by array_position(array['d7', 'd30', 'd90', 'ytd', 'all']::text[], preset_key);

-- Expect d30/d90/ytd/all (and d7 if trades fall in window): trade_count >= 2 on spanning presets, net_pnl = -290

-- E) Bootstrap-equivalent combined d30 snapshot (what rpc_v1_analytics_dashboard_bootstrap_v3 ships)
select
  (public.analytics_dashboard_metrics_multi_preset_bundles(
    'ab111d17-2a24-4296-b587-f2bac542207d'::uuid,
    public.analytics_dashboard_as_of_et(),
    null
  )->'d30'->'metrics') as bootstrap_d30_combined_metrics;

-- Expect: trade_count 0, net_pnl 0

-- F) Revision bumped for owners with hidden accounts (subject user included)
select user_id, revision, updated_at
from public.user_analytics_state
where user_id = 'ab111d17-2a24-4296-b587-f2bac542207d';

-- G) Cross-check raw trades vs combined eligibility (unchanged Stage 2 semantics)
select
  count(*) as total_trades,
  count(*) filter (where public.analytics_dashboard_trade_in_combined_aggregate(t)) as combined_visible,
  coalesce(sum(t.pnl) filter (where public.analytics_dashboard_trade_in_combined_aggregate(t)), 0) as combined_pnl
from public.trades t
where t.user_id = 'ab111d17-2a24-4296-b587-f2bac542207d'
  and lower(trim(coalesce(t.mode, ''))) is distinct from 'backtest';

-- Expect: combined_visible = 0, combined_pnl = 0

-- H) Optional: combined aggregate when ONLY Tradovate is visible (use transaction; do not commit)
/*
begin;
update public.accounts
set show_in_account_dropdowns = true
where id = 'f7561b06-2e3c-4488-bca6-1ce579ba243f'
  and user_id = 'ab111d17-2a24-4296-b587-f2bac542207d';
update public.accounts
set show_in_account_dropdowns = false
where user_id = 'ab111d17-2a24-4296-b587-f2bac542207d'
  and id <> 'f7561b06-2e3c-4488-bca6-1ce579ba243f';

select
  (public.analytics_dashboard_metrics_multi_preset_bundles(
    'ab111d17-2a24-4296-b587-f2bac542207d'::uuid,
    public.analytics_dashboard_as_of_et(),
    null
  )->'d30'->'metrics'->>'trade_count')::int as combined_trade_count,
  (public.analytics_dashboard_metrics_multi_preset_bundles(
    'ab111d17-2a24-4296-b587-f2bac542207d'::uuid,
    public.analytics_dashboard_as_of_et(),
    null
  )->'d30'->'metrics'->>'net_pnl')::numeric as combined_net_pnl;

-- Expect: 2 and -290
rollback;
*/