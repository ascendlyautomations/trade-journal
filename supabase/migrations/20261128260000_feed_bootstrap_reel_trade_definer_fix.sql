-- Fix 42501 on rpc_v1_feed_bootstrap / rpc_v2_feed_bootstrap: reel items must not
-- LEFT JOIN public.trades or pass a trades composite under SECURITY INVOKER.
-- Mirrors _v1_feed_post_trade_payload (definer read + viewer rules).

begin;

-- ---------------------------------------------------------------------------
-- Reel clip overlay trade JSON (id-only entry; SECURITY DEFINER reads trades).
-- Output matches feed_reel_linked_trade_summary_json from 20261128250000.
-- ---------------------------------------------------------------------------

create or replace function public._v1_feed_reel_linked_trade_payload(
  p_trade_id uuid,
  p_guest boolean
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_trade public.trades%rowtype;
begin
  if p_trade_id is null then
    return null;
  end if;

  select * into v_trade
  from public.trades t
  where t.id = p_trade_id;

  if v_trade.id is null then
    return null;
  end if;

  if public.viewer_has_block_with(v_trade.user_id) then
    return null;
  end if;

  if not public.profile_is_visible_to_viewer(v_trade.user_id) then
    return null;
  end if;

  if coalesce(p_guest, false) then
    if coalesce(v_trade.is_public, false) = false then
      return null;
    end if;
    if not exists (
      select 1
      from public.profiles pr
      where pr.id = v_trade.user_id
        and coalesce(pr.is_private, false) = false
    ) then
      return null;
    end if;
  elsif auth.uid() is distinct from v_trade.user_id
    and not (
      coalesce(v_trade.is_public, false)
      and public.profile_viewer_can_view_trades(v_trade.user_id)
    )
  then
    return null;
  end if;

  return jsonb_strip_nulls(
    jsonb_build_object(
      'id', v_trade.id,
      'user_id', v_trade.user_id,
      'public_description', v_trade.public_description,
      'is_public', v_trade.is_public,
      'ticker', v_trade.ticker,
      'direction', v_trade.direction,
      'pnl', v_trade.pnl,
      'rr', v_trade.rr,
      'realized_rr', v_trade.realized_rr,
      'points', v_trade.points,
      'contracts', v_trade.contracts,
      'entry_time', public.analytics_wire_trade_timestamp_utc(v_trade.entry_time),
      'exit_time', public.analytics_wire_trade_timestamp_utc(v_trade.exit_time)
    )
  );
end;
$$;

comment on function public._v1_feed_reel_linked_trade_payload(uuid, boolean) is
  'Feed reel linked-trade overlay JSON. SECURITY DEFINER reads trades; enforces blocks, profile visibility, and public/follower trade rules.';

revoke all on function public._v1_feed_reel_linked_trade_payload(uuid, boolean) from public;
grant execute on function public._v1_feed_reel_linked_trade_payload(uuid, boolean) to anon, authenticated;

-- Invoker must not call row-typed trade summary from feed RPC (42501 on column grants).
revoke all on function public.feed_reel_linked_trade_summary_json(public.trades) from public;

comment on function public.feed_reel_linked_trade_summary_json(public.trades) is
  'Deprecated for feed bootstrap callers. Use _v1_feed_reel_linked_trade_payload(trade_id, guest).';

-- ---------------------------------------------------------------------------
-- Patch rpc_v1_feed_bootstrap + rpc_v2_feed_bootstrap (idempotent).
-- ---------------------------------------------------------------------------

create or replace function public._patch_feed_bootstrap_reel_trade_definer(p_oid oid)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  src text;
  updated text;
  new_trades_expr text := $new$
              'trades', case when rl.trade_id is null then null else public._v1_feed_reel_linked_trade_payload(rl.trade_id, v_guest) end$new$;
  broken_overlay text := $broken$
              'trades', case when rt.id is null then null else public.feed_reel_linked_trade_summary_json(rt) end$broken$;
  legacy_inline text := $legacy$
              'trades', case when rt.id is null then null else jsonb_build_object(
                'id', rt.id,
                'public_description', rt.public_description,
                'is_public', rt.is_public,
                'ticker', rt.ticker,
                'direction', rt.direction,
                'pnl', rt.pnl,
                'rr', rt.rr
              ) end$legacy$;
  join_line text := E'      left join public.trades rt on rt.id = rl.trade_id\n';
begin
  select pg_get_functiondef(p_oid) into src;
  if src is null then
    return false;
  end if;

  updated := src;

  if position('_v1_feed_reel_linked_trade_payload(rl.trade_id, v_guest)' in updated) = 0 then
    if position(broken_overlay in updated) > 0 then
      updated := replace(updated, broken_overlay, new_trades_expr);
    elsif position(legacy_inline in updated) > 0 then
      updated := replace(updated, legacy_inline, new_trades_expr);
    else
      return false;
    end if;
  end if;

  if position(join_line in updated) > 0 then
    updated := replace(updated, join_line, '');
  end if;

  if position('left join public.trades rt on rt.id = rl.trade_id' in updated) > 0 then
    updated := replace(
      updated,
      'left join public.trades rt on rt.id = rl.trade_id',
      ''
    );
  end if;

  if updated = src then
    -- Already patched (helper present, join absent).
    if position('_v1_feed_reel_linked_trade_payload(rl.trade_id, v_guest)' in src) > 0
       and position('left join public.trades rt on rt.id = rl.trade_id' in src) = 0
       and position('feed_reel_linked_trade_summary_json(rt)' in src) = 0
       and (
         position('get_active_block_peer_ids()' in src) > 0
         or position('users_have_active_block' in src) > 0
       )
    then
      return true;
    end if;
    return false;
  end if;

  if position('feed_reel_linked_trade_summary_json(rt)' in updated) > 0 then
    raise exception 'feed bootstrap patch left feed_reel_linked_trade_summary_json(rt)';
  end if;
  if position('left join public.trades rt on rt.id = rl.trade_id' in updated) > 0 then
    raise exception 'feed bootstrap patch left trades rt join';
  end if;

  -- Block filtering evolved: batched get_active_block_peer_ids + v_block_peers (20261027120000+),
  -- or legacy per-row users_have_active_block on older installs. Reel rt join removal must not
  -- touch either path.
  if position('get_active_block_peer_ids()' in updated) = 0
     and position('users_have_active_block' in updated) = 0 then
    raise exception 'feed bootstrap block filter was not preserved';
  end if;
  if position('get_active_block_peer_ids()' in updated) > 0
     and position('v_block_peers' in updated) = 0 then
    raise exception 'feed bootstrap block filter was not preserved (v_block_peers missing)';
  end if;

  if position('security definer' in lower(updated)) > 0 then
    raise exception 'feed bootstrap patch must keep rpc security invoker';
  end if;

  execute updated;
  return true;
end;
$$;

do $apply$
declare
  fn record;
  patched int := 0;
  v1_oid oid;
  v1_prosecdef boolean;
begin
  select p.oid, p.prosecdef
    into v1_oid, v1_prosecdef
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'rpc_v1_feed_bootstrap'
    and p.pronargs = 4
  order by p.oid
  limit 1;

  if v1_oid is null then
    raise exception 'rpc_v1_feed_bootstrap (4-arg) not found';
  end if;
  if coalesce(v1_prosecdef, false) then
    raise exception 'rpc_v1_feed_bootstrap must be security invoker before patch';
  end if;

  for fn in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('rpc_v1_feed_bootstrap', 'rpc_v2_feed_bootstrap')
      and p.pronargs in (4, 7)
  loop
    if public._patch_feed_bootstrap_reel_trade_definer(fn.oid) then
      patched := patched + 1;
    end if;
  end loop;

  if patched = 0 then
    if not exists (
      select 1
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname = 'rpc_v1_feed_bootstrap'
        and p.pronargs = 4
        and position(
          '_v1_feed_reel_linked_trade_payload(rl.trade_id, v_guest)' in pg_get_functiondef(p.oid)
        ) > 0
        and position(
          'left join public.trades rt on rt.id = rl.trade_id' in pg_get_functiondef(p.oid)
        ) = 0
    ) then
      raise exception 'feed bootstrap reel trade definer patch did not apply';
    end if;
  end if;

  select p.prosecdef into v1_prosecdef
  from pg_proc p
  where p.oid = v1_oid;

  if coalesce(v1_prosecdef, false) then
    raise exception 'rpc_v1_feed_bootstrap must remain security invoker after patch';
  end if;
end;
$apply$;

drop function if exists public._patch_feed_bootstrap_reel_trade_definer(oid);

commit;

-- =============================================================================
-- MANUAL VERIFICATION (read-only + smoke; run after migration in SQL editor)
-- =============================================================================
--
-- 1) Helper exists, definer, execute granted to authenticated only via grant list:
--
-- select p.proname,
--        p.prosecdef as security_definer,
--        pg_get_function_identity_arguments(p.oid) as args,
--        has_function_privilege('authenticated', p.oid, 'execute') as auth_exec,
--        has_function_privilege('anon', p.oid, 'execute') as anon_exec
-- from pg_proc p
-- join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public'
--   and p.proname in (
--     '_v1_feed_reel_linked_trade_payload',
--     'rpc_v1_feed_bootstrap',
--     'rpc_v2_feed_bootstrap'
--   )
-- order by 1;
--
-- Expect: _v1_feed_reel_linked_trade_payload security_definer = true;
--         rpc_v1/v2 security_definer = false; auth_exec/anon_exec true on helper + RPCs.
--
-- 2) RPC bodies no longer join public.trades for reel overlay; block peers intact:
--
-- select p.proname,
--        position('left join public.trades rt on rt.id = rl.trade_id' in pg_get_functiondef(p.oid)) > 0 as has_rt_join,
--        position('_v1_feed_reel_linked_trade_payload(rl.trade_id, v_guest)' in pg_get_functiondef(p.oid)) > 0 as uses_definer,
--        position('feed_reel_linked_trade_summary_json(rt)' in pg_get_functiondef(p.oid)) > 0 as has_broken_helper,
--        position('get_active_block_peer_ids()' in pg_get_functiondef(p.oid)) > 0 as has_block_peers,
--        position('v_block_peers' in pg_get_functiondef(p.oid)) > 0 as has_v_block_peers
-- from pg_proc p
-- join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public'
--   and p.proname in ('rpc_v1_feed_bootstrap', 'rpc_v2_feed_bootstrap');
--
-- Expect: has_rt_join = false; uses_definer = true; has_broken_helper = false;
--         has_block_peers = true; has_v_block_peers = true (current feed installs).
--
-- 3) Authenticated smoke (as signed-in user JWT in Supabase SQL or app):
--
-- select (public.rpc_v1_feed_bootstrap('following', 'all', 8, null) -> 'contract_version') is not null as v1_ok;
-- select jsonb_array_length(
--   coalesce(public.rpc_v1_feed_bootstrap('following', 'all', 8, null) -> 'data' -> 'items', '[]'::jsonb)
-- ) >= 0 as v1_items_array;
--
-- 4) Private trade protection on helper (service role sets up rows; run as non-owner):
--
-- -- Given trade T owned by user A, is_public = false, linked on user A public reel:
-- -- As user B (not follower): expect null overlay
-- select public._v1_feed_reel_linked_trade_payload(T, false) is null as hides_private_from_stranger;
--
-- -- As user A (owner): expect non-null with realized_rr key when set
-- select (public._v1_feed_reel_linked_trade_payload(T, false) ? 'realized_rr') as owner_sees_overlay;
--
-- 5) Row-typed helper not callable by authenticated (regression guard):
--
-- select has_function_privilege('authenticated', 'public.feed_reel_linked_trade_summary_json(public.trades)', 'execute') as row_helper_exec;
-- Expect: false.