-- =============================================================================
-- ROLLBACK for 20261129130000_feed_rotating_rank_repeat_exposure.sql
-- Run manually in SQL editor (service role). Does NOT drop impression ingest.
-- Restores pre-29130000 v2.1 scoring and rpc_v2 pool/score body.
-- =============================================================================

begin;

-- 1) Unpatch rpc_v2_feed_bootstrap (7-arg, security invoker)
create or replace function public._rollback_v2_feed_rank_repeat_exposure(p_oid oid)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  src text;
  updated text;
  new_score text := $s2$
      public._v2_feed_score(
        p.kind, p.id, p.created_at, p.effective_impressed_at, v_frozen, v_seed,
        public._v2_feed_rank_impression_count(
          v_uid, v_seed, v_frozen, p.kind, p.id, p.impression_count
        )
      ) as score$s2$;
  old_score text := $s1$
      public._v2_feed_score(
        p.kind, p.id, p.created_at, p.effective_impressed_at, v_frozen, v_seed
      ) as score$s1$;
  new_lat text := $new$
      select
        public._v2_feed_effective_impressed_at(
          i.last_impressed_at, i.first_impressed_at, v_frozen
        ) as effective_impressed_at,
        i.impression_count
      from public.feed_content_impressions i$new$;
  old_lat text := $old$
      select public._v2_feed_effective_impressed_at(
        i.last_impressed_at, i.first_impressed_at, v_frozen
      ) as effective_impressed_at
      from public.feed_content_impressions i$old$;
  new_pool_cols text := $c2$
      fi.effective_impressed_at,
      fi.impression_count
    from cand c$c2$;
  old_pool_cols text := $c1$
      fi.effective_impressed_at
    from cand c$c1$;
begin
  select pg_get_functiondef(p_oid) into src;
  if src is null then
    return false;
  end if;

  if position('_v2_feed_rank_impression_count' in src) = 0 then
    return true;
  end if;

  updated := src;
  updated := replace(updated, new_score, old_score);
  if position(new_lat in updated) > 0 then
    updated := replace(updated, new_lat, old_lat);
  end if;
  if position(new_pool_cols in updated) > 0 then
    updated := replace(updated, new_pool_cols, old_pool_cols);
  end if;
  updated := regexp_replace(
    updated,
    '-- feed_rotating_rank_repeat_exposure_v[0-9]+\n',
    '',
    'g'
  );
  execute updated;
  return true;
end;
$$;

do $rollback$
declare
  v_oid oid;
begin
  select p.oid into v_oid
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'rpc_v2_feed_bootstrap'
    and p.pronargs = 7
    and coalesce(p.prosecdef, false) = false
  order by p.oid
  limit 1;

  if v_oid is null then
    raise exception 'rpc_v2_feed_bootstrap (7-arg invoker) not found';
  end if;

  if not public._rollback_v2_feed_rank_repeat_exposure(v_oid) then
    raise exception 'rpc_v2 rollback patch failed';
  end if;
end;
$rollback$;

drop function if exists public._rollback_v2_feed_rank_repeat_exposure(oid);

comment on function public.rpc_v2_feed_bootstrap(text, text, integer, text, text, timestamptz, text) is
  'Rotating feed bootstrap — rank + chrono scan cursors, frozen impression snapshot. v1 unchanged.';

-- 2) Restore v2.1 _v2_feed_score (6-arg only)
drop function if exists public._v2_feed_score(
  text, uuid, timestamptz, timestamptz, timestamptz, text, integer
);

create or replace function public._v2_feed_score(
  p_kind text,
  p_id uuid,
  p_created_at timestamptz,
  p_last_impressed_at timestamptz,
  p_rank_frozen_at timestamptz,
  p_session_seed text
)
returns double precision
language sql
stable
as $$
  with frozen as (
    select coalesce(p_rank_frozen_at, timezone('utc', now())) as ts
  ),
  parts as (
    select
      greatest(
        0.0,
        extract(epoch from ((select ts from frozen) - p_created_at)) / 3600.0
      ) as age_hours,
      case
        when p_last_impressed_at is null then null::double precision
        else greatest(
          0.0,
          extract(
            epoch from (
              (select ts from frozen) - least(p_last_impressed_at, (select ts from frozen))
            )
          ) / 3600.0
        )
      end as hours_since_view,
      public._v2_feed_content_key(p_kind, p_id) as content_key
  )
  select
    (24.0 * exp(-parts.age_hours / 72.0))
    + case when p_last_impressed_at is null then 30.0 else 0.0 end
    - case
        when p_last_impressed_at is null then 0.0
        else 50.0 * exp(-coalesce(parts.hours_since_view, 0.0) / 36.0)
      end
    + (
      (abs(hashtext(coalesce(nullif(trim(p_session_seed), ''), '') || parts.content_key)) % 1000)
      / 10000.0
    )
  from parts;
$$;

comment on function public._v2_feed_score(text, uuid, timestamptz, timestamptz, timestamptz, text) is
  'Frozen-session feed rank score: newer and unseen higher; recently viewed penalized with time decay; light session jitter.';

revoke all on function public._v2_feed_score(text, uuid, timestamptz, timestamptz, timestamptz, text) from public;
grant execute on function public._v2_feed_score(text, uuid, timestamptz, timestamptz, timestamptz, text) to authenticated;

-- 3) Drop repeat-exposure snapshot stack
drop function if exists public._v2_feed_purge_rank_impression_snapshots(interval, interval);
drop function if exists public._v2_feed_rank_impression_count(uuid, text, timestamptz, text, uuid, integer);

drop policy if exists feed_rank_impression_snapshots_select_own on public.feed_rank_impression_snapshots;
drop table if exists public.feed_rank_impression_snapshots;

commit;

-- Verify after rollback:
-- select position('_v2_feed_rank_impression_count' in pg_get_functiondef(p.oid))
-- from pg_proc p join pg_namespace n on n.oid=p.pronamespace
-- where proname='rpc_v2_feed_bootstrap' and pronargs=7;
-- expect 0
-- select count(*) from pg_proc where proname='_v2_feed_score'; expect 1 (6-arg only)