-- Pre/post deploy: trade_summary_json session field + profile tab V2 parity.
-- Run after applying 20261129150000_trade_summary_json_session_field.sql

\set sample_profile_id 'e57ffb8f-e16f-4f64-8f10-018405cf2f97'

-- 1) Helper emits session when trade.session is set
select
  (public.trade_summary_json(t, null) ? 'session') as has_session_key,
  public.trade_summary_json(t, null)->>'session' as session_value
from public.trades t
where t.user_id = :'sample_profile_id'::uuid
  and coalesce(t.is_public, false)
  and nullif(trim(coalesce(t.session, '')), '') is not null
order by t.created_at desc
limit 3;

-- 2) Profile tab V2 items include session (same count as trades with stored session)
with v2 as (
  select public.rpc_v1_profile_tab_trades_v2(:'sample_profile_id'::uuid, 100, null) as j
),
items as (
  select elem
  from v2, jsonb_array_elements(v2.j->'data'->'items') elem
),
tagged as (
  select count(*)::int as n
  from public.trades t
  where t.user_id = :'sample_profile_id'::uuid
    and coalesce(t.is_public, false)
    and nullif(trim(coalesce(t.session, '')), '') is not null
)
select
  (select count(*) from items where elem ? 'session') as v2_items_with_session_key,
  (select count(*) from items) as v2_item_count,
  (select n from tagged) as db_public_trades_with_session,
  (
    select public.rpc_v1_profile_statistics_bootstrap(:'sample_profile_id'::uuid)
      ->'data'->'modes'->'all'->>'session_total'
  ) as stats_bootstrap_session_total;

-- Expect: v2_items_with_session_key = db_public_trades_with_session (when all public rows tagged).