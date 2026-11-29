-- Copy-trade batch alignment for v2 rotating feed rank:
--   * one ranked trade candidate per copy batch (client batch-key parity)
--   * batch-aware impression penalties (any sibling post impression counts)
-- rpc_v1_feed_bootstrap is not modified.

begin;

drop function if exists public._patch_feed_v2_copy_trade_rank(oid);

-- ---------------------------------------------------------------------------
-- Batch key + representative helpers (parity with lib/copyTradePresentation.ts
-- and CopyTradePresentation.swift).
-- ---------------------------------------------------------------------------

-- entry_time is text; trade_date is date — mirrors client String(entry_time ?? trade_date).
create or replace function public._feed_copy_trade_entry_wire(
  p_entry_time text,
  p_trade_date date,
  p_fallback_created_at timestamptz
)
returns text
language sql
stable
as $$
  select trim(
    coalesce(
      nullif(btrim(coalesce(p_entry_time, '')), ''),
      case when p_trade_date is not null then p_trade_date::text end,
      to_char(timezone('utc', p_fallback_created_at), 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    )
  );
$$;

create or replace function public._feed_copy_trade_is_copy_traded(p_trade public.trades)
returns boolean
language sql
immutable
as $$
  select lower(trim(coalesce(p_trade.trade_mode, ''))) = 'copy_traded'
    or lower(trim(coalesce(p_trade.mode, ''))) in ('copy', 'copytraded', 'copy_traded');
$$;

create or replace function public._feed_copy_trade_participating_ids_csv(p_trade public.trades)
returns text
language sql
immutable
as $$
  with raw_ids as (
    select nullif(btrim(coalesce(p_trade.source_account_id::text, '')), '') as id
    union
    select nullif(btrim(coalesce(p_trade.account_id::text, '')), '')
    union
    select nullif(btrim(u::text), '')
    from unnest(coalesce(p_trade.copied_account_ids, '{}'::uuid[])) u
  )
  select coalesce(
    (select string_agg(id, ',' order by id) from raw_ids where id is not null),
    ''
  );
$$;

create or replace function public._feed_copy_trade_has_authoritative_stamp(p_trade public.trades)
returns boolean
language sql
immutable
as $$
  select nullif(btrim(coalesce(p_trade.source_account_id::text, '')), '') is not null
    and exists (
      select 1
      from unnest(coalesce(p_trade.copied_account_ids, '{}'::uuid[])) u
      where nullif(btrim(u::text), '') is not null
    );
$$;

create or replace function public._feed_copy_trade_batch_key(
  p_author_id uuid,
  p_trade public.trades,
  p_fallback_created_at timestamptz
)
returns text
language sql
stable
as $$
  select case
    when p_trade.id is null then null::text
    when not public._feed_copy_trade_is_copy_traded(p_trade) then null::text
    else (
      with meta as (
        select
          coalesce(p_trade.user_id, p_author_id) as user_id,
          coalesce(
            nullif(btrim(coalesce(p_trade.source_account_id::text, '')), ''),
            nullif(btrim(coalesce(p_trade.account_id::text, '')), '')
          ) as source_id,
          public._feed_copy_trade_participating_ids_csv(p_trade) as participating,
          lower(trim(coalesce(p_trade.ticker, ''))) as ticker,
          public._feed_copy_trade_entry_wire(
            p_trade.entry_time,
            p_trade.trade_date,
            p_fallback_created_at
          ) as entry_wire,
          to_char(
            timezone('utc', coalesce(p_trade.created_at, p_fallback_created_at)),
            'YYYY-MM-DD"T"HH24:MI:SS'
          ) as created_slice
      )
      select case
        when meta.user_id is null then null::text
        when public._feed_copy_trade_has_authoritative_stamp(p_trade) then
          case
            when coalesce(meta.entry_wire, '') = '' then null::text
            else meta.user_id::text || '|' || meta.source_id || '|' || meta.participating
              || '|' || meta.ticker || '|' || meta.entry_wire
          end
        else
          meta.user_id::text || '|' || coalesce(meta.source_id, '') || '|' || meta.participating
            || '|' || meta.ticker || '|' || meta.entry_wire || '|' || meta.created_slice
      end
      from meta
    )
  end;
$$;

comment on function public._feed_copy_trade_entry_wire(text, date, timestamptz) is
  'Copy-batch entry segment: raw entry_time text, else trade_date::text, else UTC post created_at (client parity).';

comment on function public._feed_copy_trade_batch_key(uuid, public.trades, timestamptz) is
  'Stable copy-trade batch key for feed rank (sibling posts share one key).';

revoke all on function public._feed_copy_trade_entry_wire(text, date, timestamptz) from public;
grant execute on function public._feed_copy_trade_entry_wire(text, date, timestamptz) to authenticated;

create or replace function public._feed_copy_trade_batch_key_for_post(p_post_id uuid)
returns text
language sql
stable
security invoker
set search_path = public
as $$
  select public._feed_copy_trade_batch_key(
    p.user_id,
    t,
    p.created_at
  )
  from public.posts p
  left join public.trades t on t.id = p.trade_id
  where p.id = p_post_id;
$$;

create or replace function public._feed_copy_trade_representative_rank(p_trade public.trades)
returns integer
language sql
immutable
as $$
  select case
    when p_trade.id is null then 1
    when nullif(btrim(coalesce(p_trade.source_account_id::text, '')), '')
      is not distinct from nullif(btrim(coalesce(p_trade.account_id::text, '')), '')
    then 0
    else 1
  end;
$$;

create or replace function public._v2_feed_candidate_effective_impressed_at(
  p_viewer uuid,
  p_kind text,
  p_content_id uuid,
  p_rank_frozen_at timestamptz
)
returns timestamptz
language sql
stable
security invoker
set search_path = public
as $$
  with batch_key as (
    select public._feed_copy_trade_batch_key_for_post(p_content_id) as key
    where lower(trim(coalesce(p_kind, ''))) = 'post'
  ),
  direct as (
    select public._v2_feed_effective_impressed_at(
      i.last_impressed_at,
      i.first_impressed_at,
      p_rank_frozen_at
    ) as effective_at
    from public.feed_content_impressions i
    where i.viewer_id = p_viewer
      and i.content_kind = lower(trim(p_kind))
      and i.content_id = p_content_id
  ),
  batch as (
    select public._v2_feed_effective_impressed_at(
      max(i.last_impressed_at),
      min(i.first_impressed_at),
      p_rank_frozen_at
    ) as effective_at
    from public.feed_content_impressions i
    inner join public.posts p on p.id = i.content_id
    inner join public.trades t on t.id = p.trade_id
    cross join batch_key bk
    where bk.key is not null
      and i.viewer_id = p_viewer
      and i.content_kind = 'post'
      and public._feed_copy_trade_batch_key(p.user_id, t, p.created_at) = bk.key
  ),
  other as (
    select public._v2_feed_effective_impressed_at(
      i.last_impressed_at,
      i.first_impressed_at,
      p_rank_frozen_at
    ) as effective_at
    from public.feed_content_impressions i
    where i.viewer_id = p_viewer
      and i.content_kind = lower(trim(p_kind))
      and i.content_id = p_content_id
      and lower(trim(coalesce(p_kind, ''))) <> 'post'
  )
  select coalesce(
    (select effective_at from batch),
    (select effective_at from direct),
    (select effective_at from other)
  );
$$;

comment on function public._v2_feed_candidate_effective_impressed_at(uuid, text, uuid, timestamptz) is
  'Frozen-session impression snapshot for v2 rank; trade posts aggregate sibling copy-batch post impressions.';

revoke all on function public._feed_copy_trade_batch_key(uuid, public.trades, timestamptz) from public;
grant execute on function public._feed_copy_trade_batch_key(uuid, public.trades, timestamptz) to authenticated;
revoke all on function public._feed_copy_trade_batch_key_for_post(uuid) from public;
grant execute on function public._feed_copy_trade_batch_key_for_post(uuid) to authenticated;
revoke all on function public._v2_feed_candidate_effective_impressed_at(uuid, text, uuid, timestamptz) from public;
grant execute on function public._v2_feed_candidate_effective_impressed_at(uuid, text, uuid, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- Patch rpc_v2_feed_bootstrap ranked CTEs (idempotent marker in function body).
-- ---------------------------------------------------------------------------

create or replace function public._patch_feed_v2_copy_trade_rank(p_oid oid)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_proname text;
  v_nargs smallint;
  v_is_definer boolean;
  src text;
  updated text;
  old_impression text := $old$
    left join lateral (
      select public._v2_feed_effective_impressed_at(
        i.last_impressed_at, i.first_impressed_at, v_frozen
      ) as effective_impressed_at
      from public.feed_content_impressions i
      where i.viewer_id = v_uid
        and i.content_kind = c.kind
        and i.content_id = c.id
    ) fi on not coalesce(v_guest, false)$old$;
  new_impression text := $new$
    left join lateral (
      select public._v2_feed_candidate_effective_impressed_at(
        v_uid, c.kind, c.id, v_frozen
      ) as effective_impressed_at
    ) fi on not coalesce(v_guest, false)$new$;
  old_trades text := $old_trades$
      select * from (
        select
          'post'::text as kind,
          p.id,
          p.user_id as author_id,
          p.created_at
        from public.posts p
        where v_include_trades
          and p.user_id is distinct from v_uid
          and (v_guest or not (p.user_id = any (v_block_peers)))
          and public._v1_feed_before_cursor(
            p.created_at, 'post', p.id,
            v_cursor_ts, v_cursor_kind, v_cursor_id, v_cursor_kind_rank, v_cursor_legacy
          )
          and (
            (v_scope = 'following' and p.user_id = any (v_following))
            or (v_scope = 'global' and (cardinality(v_following) = 0 or not (p.user_id = any (v_following))))
          )
          and (
            not v_guest
            or (
              exists (select 1 from public.trades_public_read tx where tx.id = p.trade_id)
              and exists (
                select 1 from public.profiles pr
                where pr.id = p.user_id and coalesce(pr.is_private, false) = false
              )
            )
          )
        order by p.created_at desc, p.id desc
        limit (v_pool + 1)
      ) trades_c$old_trades$;
  new_trades text := $new_trades$
      select * from (
        select
          'post'::text as kind,
          d.id,
          d.author_id,
          d.created_at
        from (
          select distinct on (coalesce(b.batch_key, 'post:' || b.id::text))
            b.id,
            b.author_id,
            b.created_at
          from (
            select
              p.id,
              p.user_id as author_id,
              p.created_at,
              public._feed_copy_trade_batch_key_for_post(p.id) as batch_key,
              case
                when t.id is not null then public._feed_copy_trade_representative_rank(t)
                else 1
              end as rep_rank
            from public.posts p
            left join public.trades t on t.id = p.trade_id
            where v_include_trades
              and p.user_id is distinct from v_uid
              and (v_guest or not (p.user_id = any (v_block_peers)))
              and public._v1_feed_before_cursor(
                p.created_at, 'post', p.id,
                v_cursor_ts, v_cursor_kind, v_cursor_id, v_cursor_kind_rank, v_cursor_legacy
              )
              and (
                (v_scope = 'following' and p.user_id = any (v_following))
                or (v_scope = 'global' and (cardinality(v_following) = 0 or not (p.user_id = any (v_following))))
              )
              and (
                not v_guest
                or (
                  exists (select 1 from public.trades_public_read tx where tx.id = p.trade_id)
                  and exists (
                    select 1 from public.profiles pr
                    where pr.id = p.user_id and coalesce(pr.is_private, false) = false
                  )
                )
              )
            order by p.created_at desc, p.id desc
            limit least(2000, greatest(v_pool * 4, v_pool + 1))
          ) b
          order by
            coalesce(b.batch_key, 'post:' || b.id::text),
            b.rep_rank,
            b.created_at desc,
            b.id desc
        ) d
      ) trades_c$new_trades$;
begin
  select p.proname, p.pronargs, coalesce(p.prosecdef, false)
    into v_proname, v_nargs, v_is_definer
  from pg_proc p
  where p.oid = p_oid;

  if not found then
    raise exception 'feed v2 copy-trade patch: oid % not found', p_oid;
  end if;

  if v_proname not in ('rpc_v2_feed_bootstrap', '_feed_rotating_v2_install_from_v1') then
    raise exception 'feed v2 copy-trade patch: unexpected target %.% (oid %)', v_proname, v_nargs, p_oid;
  end if;

  if v_is_definer then
    raise exception 'feed v2 copy-trade patch: % must be security invoker (pg_proc.prosecdef = false)', v_proname;
  end if;

  src := pg_get_functiondef(p_oid);
  if position('_v2_feed_candidate_effective_impressed_at' in src) > 0
     and position('limit least(2000, greatest(v_pool * 4, v_pool + 1))' in src) > 0
  then
    return false;
  end if;

  updated := src;
  if position('_v2_feed_candidate_effective_impressed_at' in updated) = 0 then
    if position(old_impression in updated) = 0 then
      raise exception 'feed v2 copy-trade patch: impression join anchor missing on oid %', p_oid;
    end if;
    updated := replace(updated, old_impression, new_impression);
  end if;

  if position('limit least(2000, greatest(v_pool * 4, v_pool + 1))' in updated) = 0 then
    if position(old_trades in updated) = 0 then
      raise exception 'feed v2 copy-trade patch: trades_c anchor missing on oid %', p_oid;
    end if;
    updated := replace(updated, old_trades, new_trades);
  end if;

  if updated = src then
    return false;
  end if;

  if v_proname = 'rpc_v2_feed_bootstrap' then
    if position('_v1_feed_reel_linked_trade_payload(rl.trade_id, v_guest)' in updated) = 0 then
      raise exception 'feed v2 copy-trade patch: linked-reel definer helper call missing';
    end if;
    if position('left join public.trades rt on rt.id = rl.trade_id' in updated) > 0 then
      raise exception 'feed v2 copy-trade patch: legacy invoker trades join (rt) must not remain';
    end if;
    if position('get_active_block_peer_ids()' in updated) = 0
       and position('users_have_active_block' in updated) = 0 then
    then
      raise exception 'feed v2 copy-trade patch: block peer filter was not preserved';
    end if;
  end if;

  execute updated;

  select coalesce(p.prosecdef, false)
    into v_is_definer
  from pg_proc p
  where p.oid = p_oid;

  if coalesce(v_is_definer, true) then
    raise exception 'feed v2 copy-trade patch: % must remain security invoker after apply', v_proname;
  end if;

  return true;
end;
$$;

do $apply$
declare
  bootstrap_oid oid;
  install_oid oid;
  bootstrap_def text;
  patched boolean;
begin
  select p.oid
    into bootstrap_oid
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'rpc_v2_feed_bootstrap'
    and p.pronargs = 7
    and coalesce(p.prosecdef, false) = false
  order by p.oid
  limit 1;

  if bootstrap_oid is null then
    raise exception 'rpc_v2_feed_bootstrap (7-arg, invoker) not found — apply feed rotating rank migrations first';
  end if;

  bootstrap_def := pg_get_functiondef(bootstrap_oid);

  if position('_v1_feed_reel_linked_trade_payload(rl.trade_id, v_guest)' in bootstrap_def) = 0 then
    raise exception 'rpc_v2_feed_bootstrap missing _v1_feed_reel_linked_trade_payload — apply 20261128260000 first';
  end if;

  if position('_v2_feed_candidate_effective_impressed_at' in bootstrap_def) > 0
     and position('limit least(2000, greatest(v_pool * 4, v_pool + 1))' in bootstrap_def) > 0
  then
    patched := false;
  else
    patched := public._patch_feed_v2_copy_trade_rank(bootstrap_oid);
    bootstrap_def := pg_get_functiondef(bootstrap_oid);
    if not patched
       and position('_v2_feed_candidate_effective_impressed_at' in bootstrap_def) = 0
    then
      raise exception 'feed v2 copy-trade rank patch did not apply';
    end if;
  end if;

  if coalesce(
    (select coalesce(p.prosecdef, false) from pg_proc p where p.oid = bootstrap_oid),
    true
  ) then
    raise exception 'rpc_v2_feed_bootstrap must remain security invoker (prosecdef=false)';
  end if;

  if position('_v1_feed_reel_linked_trade_payload(rl.trade_id, v_guest)' in pg_get_functiondef(bootstrap_oid)) = 0 then
    raise exception 'rpc_v2_feed_bootstrap linked-reel helper lost after copy-trade patch';
  end if;

  -- Installer template: optional; may embed install-time "security definer" guard strings (not prosecdef).
  select p.oid
    into install_oid
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = '_feed_rotating_v2_install_from_v1'
    and p.pronargs = 0
    and coalesce(p.prosecdef, false) = false
  order by p.oid
  limit 1;

  if install_oid is not null then
    begin
      if position('_v2_feed_candidate_effective_impressed_at' in pg_get_functiondef(install_oid)) = 0
         or position('limit least(2000, greatest(v_pool * 4, v_pool + 1))' in pg_get_functiondef(install_oid)) = 0
      then
        perform public._patch_feed_v2_copy_trade_rank(install_oid);
      end if;
    exception
      when sqlstate 'P0001' then
        if position('anchor missing' in sqlerrm) > 0 then
          null;
        else
          raise;
        end if;
    end;

    if coalesce(
      (select coalesce(p.prosecdef, false) from pg_proc p where p.oid = install_oid),
      true
    ) then
      raise exception '_feed_rotating_v2_install_from_v1 must remain security invoker';
    end if;
  end if;
end;
$apply$;

drop function if exists public._patch_feed_v2_copy_trade_rank(oid);

comment on function public.rpc_v2_feed_bootstrap(text, text, integer, text, text, timestamptz, text) is
  'Rotating feed bootstrap — rank + chrono scan cursors, frozen impression snapshot, copy-trade batch rank.';

commit;

-- =============================================================================
-- DEPLOYMENT (run in order; do not skip prior feed rank migrations)
-- =============================================================================
--
-- 1) Apply via Supabase CLI or dashboard SQL (this file only):
--      supabase db push
--    or migrate specific: supabase migration up
--
-- 2) Post-deploy read-only checks (SQL editor):
--
-- select p.prosecdef as security_definer,
--        position('_v2_feed_candidate_effective_impressed_at' in pg_get_functiondef(p.oid)) > 0
--          as batch_impressions,
--        position('limit least(2000, greatest(v_pool * 4, v_pool + 1))' in pg_get_functiondef(p.oid)) > 0
--          as batch_trade_cand,
--        position('_v1_feed_reel_linked_trade_payload(rl.trade_id, v_guest)' in pg_get_functiondef(p.oid)) > 0
--          as reel_helper
-- from pg_proc p
-- join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public' and p.proname = 'rpc_v2_feed_bootstrap' and p.pronargs = 7;
-- Expect: security_definer = false; batch_* and reel_helper = true.
--
-- 3) Smoke (authenticated JWT): Trades + All filters, pull refresh twice; copy batches
--    should not swap sibling post ids to the top. Confirm impressions:
--    select content_kind, content_id, last_impressed_at
--    from feed_content_impressions
--    where viewer_id = auth.uid()
--    order by last_impressed_at desc limit 20;
--
-- 4) Ship iOS/web clients with sibling-cache + tall-card impression updates in same release.