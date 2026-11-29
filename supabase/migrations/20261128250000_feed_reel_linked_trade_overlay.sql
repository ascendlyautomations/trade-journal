-- Reel-linked trade embeds for feed bootstrap: points, execution timestamps, realized_rr (clip overlay parity).

create or replace function public.trade_summary_json(
  p_trade public.trades,
  p_viewer_id uuid default null
)
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  select jsonb_strip_nulls(
    jsonb_build_object(
      'summary_schema', 'trade_summary_v1',
      'id', p_trade.id,
      'user_id', p_trade.user_id,
      'ticker', p_trade.ticker,
      'direction', p_trade.direction,
      'pnl', p_trade.pnl,
      'rr', p_trade.rr,
      'realized_rr', p_trade.realized_rr,
      'points', p_trade.points,
      'contracts', p_trade.contracts,
      'entry_time', public.analytics_wire_trade_timestamp_utc(p_trade.entry_time),
      'exit_time', public.analytics_wire_trade_timestamp_utc(p_trade.exit_time),
      'entry_price', p_trade.entry_price,
      'exit_price', p_trade.exit_price,
      'created_at', to_char(
        p_trade.created_at at time zone 'utc',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
      ),
      'is_public', coalesce(p_trade.is_public, false),
      'public_description', p_trade.public_description,
      'note_preview', public.trade_summary_note_preview(p_trade, p_viewer_id),
      'image_url', p_trade.image_url,
      'image_crop', p_trade.image_crop,
      'image_display_mode', p_trade.image_display_mode,
      'mode', p_trade.mode,
      'account_type', p_trade.account_type,
      'trade_mode', p_trade.trade_mode,
      'duration_seconds', p_trade.duration_seconds,
      'duration_text', p_trade.duration_text
    )
  );
$$;

comment on function public.trade_summary_json(public.trades, uuid) is
  'Phase 8B canonical TradeSummary wire object for list/card surfaces (includes realized_rr).';

create or replace function public.feed_reel_linked_trade_summary_json(p_trade public.trades)
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  select jsonb_strip_nulls(
    jsonb_build_object(
      'id', p_trade.id,
      'user_id', p_trade.user_id,
      'public_description', p_trade.public_description,
      'is_public', p_trade.is_public,
      'ticker', p_trade.ticker,
      'direction', p_trade.direction,
      'pnl', p_trade.pnl,
      'rr', p_trade.rr,
      'realized_rr', p_trade.realized_rr,
      'points', p_trade.points,
      'contracts', p_trade.contracts,
      'entry_time', public.analytics_wire_trade_timestamp_utc(p_trade.entry_time),
      'exit_time', public.analytics_wire_trade_timestamp_utc(p_trade.exit_time)
    )
  );
$$;

comment on function public.feed_reel_linked_trade_summary_json(public.trades) is
  'Linked trade payload embedded on feed reel items (clip overlay fields, public visibility enforced upstream).';

create or replace function public._patch_feed_bootstrap_reel_linked_trade_json(p_oid oid)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  src text;
  updated text;
  old_block text := $old$
              'trades', case when rt.id is null then null else jsonb_build_object(
                'id', rt.id,
                'public_description', rt.public_description,
                'is_public', rt.is_public,
                'ticker', rt.ticker,
                'direction', rt.direction,
                'pnl', rt.pnl,
                'rr', rt.rr
              ) end$old$;
  new_block text := $new$
              'trades', case when rt.id is null then null else public.feed_reel_linked_trade_summary_json(rt) end$new$;
begin
  select pg_get_functiondef(p_oid) into src;
  if src is null then
    return false;
  end if;
  if position('feed_reel_linked_trade_summary_json(rt)' in src) > 0 then
    return true;
  end if;
  if position(old_block in src) = 0 then
    return false;
  end if;
  updated := replace(src, old_block, new_block);
  execute updated;
  return true;
end;
$$;

do $$
declare
  fn record;
begin
  for fn in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('rpc_v1_feed_bootstrap', 'rpc_v2_feed_bootstrap')
  loop
    perform public._patch_feed_bootstrap_reel_linked_trade_json(fn.oid);
  end loop;
end;
$$;

drop function if exists public._patch_feed_bootstrap_reel_linked_trade_json(oid);