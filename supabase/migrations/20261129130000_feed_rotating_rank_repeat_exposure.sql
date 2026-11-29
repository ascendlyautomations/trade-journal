-- Rotating feed v2.2: bounded repeat-exposure penalty with frozen impression snapshots.
-- Does not touch rpc_v1 or impression ingest. Patches rpc_v2 pool/score only.
--
-- Formula (effective impression at p_rank_frozen_at; count from session snapshot):
--   R = 24*exp(-age_hours/72)
--   unseen_bonus = 30 when effective is null else 0
--   view_penalty = 50*exp(-hours_since_view/36) when effective set else 0
--   repeat_penalty = min(22, 2*max(count-1,0))*exp(-hours_since_view/48) when effective set
--   score = R + unseen_bonus - view_penalty - repeat_penalty + session_jitter
--
-- Marker: feed_rotating_rank_repeat_exposure_v3

begin;

-- Exact impression_count at rank session open (stable for pagination; not recomputed from live row).
create table if not exists public.feed_rank_impression_snapshots (
  viewer_id uuid not null references auth.users (id) on delete cascade,
  session_seed text not null,
  rank_frozen_at timestamptz not null,
  content_kind text not null,
  content_id uuid not null,
  impression_count integer not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint feed_rank_impression_snapshots_kind_check check (
    content_kind in ('post', 'profile_post', 'achievement_post', 'reel')
  ),
  constraint feed_rank_impression_snapshots_pkey primary key (
    viewer_id, session_seed, rank_frozen_at, content_kind, content_id
  )
);

create index if not exists feed_rank_impression_snapshots_viewer_created_idx
  on public.feed_rank_impression_snapshots (viewer_id, created_at desc);

comment on table public.feed_rank_impression_snapshots is
  'Per rank-session frozen impression_count for v2 repeat penalty (one row per content at session open).';

alter table public.feed_rank_impression_snapshots enable row level security;

drop policy if exists feed_rank_impression_snapshots_select_own on public.feed_rank_impression_snapshots;
create policy feed_rank_impression_snapshots_select_own
  on public.feed_rank_impression_snapshots
  for select
  to authenticated
  using (viewer_id = auth.uid());

revoke all on table public.feed_rank_impression_snapshots from public;
grant select on table public.feed_rank_impression_snapshots to authenticated;
revoke insert, update, delete on table public.feed_rank_impression_snapshots from authenticated;
revoke insert, update, delete on table public.feed_rank_impression_snapshots from anon;

create or replace function public._v2_feed_rank_impression_count(
  p_viewer_id uuid,
  p_session_seed text,
  p_rank_frozen_at timestamptz,
  p_kind text,
  p_content_id uuid,
  p_live_count integer
)
returns integer
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
  v_uid uuid := auth.uid();
  v_seed text := coalesce(nullif(trim(p_session_seed), ''), '');
  v_frozen timestamptz := p_rank_frozen_at;
begin
  if p_live_count is null then
    return null;
  end if;

  if v_uid is null or v_frozen is null then
    return greatest(p_live_count, 1);
  end if;

  if v_uid is distinct from p_viewer_id then
    raise exception 'rank_impression_snapshot_viewer_mismatch' using errcode = '42501';
  end if;

  select s.impression_count
  into v_count
  from public.feed_rank_impression_snapshots s
  where s.viewer_id = p_viewer_id
    and s.session_seed = v_seed
    and s.rank_frozen_at = v_frozen
    and s.content_kind = p_kind
    and s.content_id = p_content_id;

  if found then
    return v_count;
  end if;

  insert into public.feed_rank_impression_snapshots (
    viewer_id,
    session_seed,
    rank_frozen_at,
    content_kind,
    content_id,
    impression_count
  )
  values (
    p_viewer_id,
    v_seed,
    v_frozen,
    p_kind,
    p_content_id,
    greatest(p_live_count, 1)
  )
  on conflict (
    viewer_id, session_seed, rank_frozen_at, content_kind, content_id
  ) do nothing;

  select s.impression_count
  into v_count
  from public.feed_rank_impression_snapshots s
  where s.viewer_id = p_viewer_id
    and s.session_seed = v_seed
    and s.rank_frozen_at = v_frozen
    and s.content_kind = p_kind
    and s.content_id = p_content_id;

  return coalesce(v_count, greatest(p_live_count, 1));
end;
$$;

comment on function public._v2_feed_rank_impression_count(uuid, text, timestamptz, text, uuid, integer) is
  'Return impression_count frozen at rank session open; insert live count on first touch per session.';

revoke all on function public._v2_feed_rank_impression_count(uuid, text, timestamptz, text, uuid, integer) from public;
grant execute on function public._v2_feed_rank_impression_count(uuid, text, timestamptz, text, uuid, integer) to authenticated;
grant execute on function public._v2_feed_rank_impression_count(uuid, text, timestamptz, text, uuid, integer) to anon;

drop function if exists public._v2_feed_impression_count_at_rank(integer, timestamptz, timestamptz, timestamptz);

create or replace function public._v2_feed_score(
  p_kind text,
  p_id uuid,
  p_created_at timestamptz,
  p_last_impressed_at timestamptz,
  p_rank_frozen_at timestamptz,
  p_session_seed text,
  p_impression_count integer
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
      public._v2_feed_content_key(p_kind, p_id) as content_key,
      greatest(coalesce(p_impression_count, 0), 0)::double precision as imp_count
  )
  select
    (24.0 * exp(-parts.age_hours / 72.0))
    + case when p_last_impressed_at is null then 30.0 else 0.0 end
    - case
        when p_last_impressed_at is null then 0.0
        else 50.0 * exp(-coalesce(parts.hours_since_view, 0.0) / 36.0)
      end
    - case
        when p_last_impressed_at is null or parts.imp_count <= 0.0 then 0.0
        else
          least(
            22.0,
            2.0 * greatest(parts.imp_count - 1.0, 0.0)
          )
          * exp(-coalesce(parts.hours_since_view, 0.0) / 48.0)
      end
    + (
      (abs(hashtext(coalesce(nullif(trim(p_session_seed), ''), '') || parts.content_key)) % 1000)
      / 10000.0
    )
  from parts;
$$;

comment on function public._v2_feed_score(
  text, uuid, timestamptz, timestamptz, timestamptz, text, integer
) is
  'Frozen-session feed rank v2.2: unseen boost, view decay, bounded linear repeat-exposure.';

drop function if exists public._v2_feed_score(text, uuid, timestamptz, timestamptz, timestamptz, text);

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

revoke all on function public._v2_feed_score(
  text, uuid, timestamptz, timestamptz, timestamptz, text, integer
) from public;
grant execute on function public._v2_feed_score(
  text, uuid, timestamptz, timestamptz, timestamptz, text, integer
) to authenticated;
grant execute on function public._v2_feed_score(
  text, uuid, timestamptz, timestamptz, timestamptz, text, integer
) to anon;

revoke all on function public._v2_feed_score(
  text, uuid, timestamptz, timestamptz, timestamptz, text
) from public;
grant execute on function public._v2_feed_score(
  text, uuid, timestamptz, timestamptz, timestamptz, text
) to authenticated;
grant execute on function public._v2_feed_score(
  text, uuid, timestamptz, timestamptz, timestamptz, text
) to anon;

-- ---------------------------------------------------------------------------
-- Patch rpc_v2_feed_bootstrap pool + scored CTE (idempotent).
-- ---------------------------------------------------------------------------

create or replace function public._patch_v2_feed_rank_repeat_exposure(p_oid oid)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  src text;
  updated text;
  old_lat text := $old$
      select public._v2_feed_effective_impressed_at(
        i.last_impressed_at, i.first_impressed_at, v_frozen
      ) as effective_impressed_at
      from public.feed_content_impressions i$old$;
  new_lat text := $new$
      select
        public._v2_feed_effective_impressed_at(
          i.last_impressed_at, i.first_impressed_at, v_frozen
        ) as effective_impressed_at,
        i.impression_count
      from public.feed_content_impressions i$new$;
  old_pool_cols text := $c1$
      fi.effective_impressed_at
    from cand c$c1$;
  new_pool_cols text := $c2$
      fi.effective_impressed_at,
      fi.impression_count
    from cand c$c2$;
  old_score text := $s1$
      public._v2_feed_score(
        p.kind, p.id, p.created_at, p.effective_impressed_at, v_frozen, v_seed
      ) as score$s1$;
  new_score text := $s2$
      public._v2_feed_score(
        p.kind, p.id, p.created_at, p.effective_impressed_at, v_frozen, v_seed,
        public._v2_feed_rank_impression_count(
          v_uid, v_seed, v_frozen, p.kind, p.id, p.impression_count
        )
      ) as score$s2$;
begin
  select pg_get_functiondef(p_oid) into src;
  if src is null then
    return false;
  end if;

  if position('feed_rotating_rank_repeat_exposure_v3' in src) > 0 then
    return true;
  end if;

  updated := src;

  if position('_v2_feed_rank_impression_count' in updated) > 0 then
    if position('feed_rotating_rank_repeat_exposure_v3' in updated) = 0 then
      updated := regexp_replace(
        updated,
        'feed_rotating_rank_repeat_exposure_v[0-9]+',
        'feed_rotating_rank_repeat_exposure_v3',
        'g'
      );
      updated := regexp_replace(
        updated,
        '(?i)^create or replace function public\.rpc_v2_feed_bootstrap',
        E'-- feed_rotating_rank_repeat_exposure_v3\nCREATE OR REPLACE FUNCTION public.rpc_v2_feed_bootstrap',
        1
      );
      execute updated;
    end if;
    return true;
  end if;

  if position('_v2_feed_impression_count_at_rank' in updated) > 0 then
    updated := regexp_replace(
      updated,
      'public\._v2_feed_impression_count_at_rank\(\s*p\.impression_count,\s*p\.first_impressed_at,\s*p\.last_impressed_at,\s*v_frozen\s*\)',
      'public._v2_feed_rank_impression_count(v_uid, v_seed, v_frozen, p.kind, p.id, p.impression_count)',
      'g'
    );
    updated := replace(updated, 'fi.first_impressed_at,', '');
    updated := replace(updated, 'fi.last_impressed_at,', '');
    updated := replace(updated, 'p.first_impressed_at,', '');
    updated := replace(updated, 'p.last_impressed_at,', '');
  elsif position('p.impression_count' in updated) > 0
        and position('case' in updated) > 0
        and position('last_impressed_at > v_frozen' in updated) > 0 then
    updated := regexp_replace(
      updated,
      'case\s+when p\.last_impressed_at is not null and p\.last_impressed_at > v_frozen\s+then greatest\(1, coalesce\(p\.impression_count, 1\) - 1\)\s+else p\.impression_count\s+end',
      'public._v2_feed_rank_impression_count(v_uid, v_seed, v_frozen, p.kind, p.id, p.impression_count)',
      'g'
    );
  else
    if position(old_lat in updated) = 0 then
      raise exception 'v2 repeat-exposure patch: lateral impression anchor not found';
    end if;
    updated := replace(updated, old_lat, new_lat);
    if position(new_pool_cols in updated) = 0 then
      if position(old_pool_cols in updated) = 0 then
        raise exception 'v2 repeat-exposure patch: pool columns anchor not found';
      end if;
      updated := replace(updated, old_pool_cols, new_pool_cols);
    end if;
    if position(old_score in updated) = 0 then
      raise exception 'v2 repeat-exposure patch: scored _v2_feed_score anchor not found';
    end if;
    updated := replace(updated, old_score, new_score);
  end if;

  if position('feed_rotating_rank_repeat_exposure_v3' in updated) = 0 then
    updated := regexp_replace(
      updated,
      '(?i)^create or replace function public\.rpc_v2_feed_bootstrap',
      E'-- feed_rotating_rank_repeat_exposure_v3\nCREATE OR REPLACE FUNCTION public.rpc_v2_feed_bootstrap',
      1
    );
  end if;

  execute updated;
  return true;
end;
$$;

do $apply$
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
    raise notice 'rpc_v2_feed_bootstrap (7-arg invoker) not found — skip repeat-exposure patch';
    return;
  end if;

  perform public._patch_v2_feed_rank_repeat_exposure(v_oid);
end;
$apply$;

drop function if exists public._patch_v2_feed_rank_repeat_exposure(oid);

-- Retention: drop stale sessions only (never rank_frozen_at within active_guard).
create or replace function public._v2_feed_purge_rank_impression_snapshots(
  p_older_than interval default interval '14 days',
  p_active_guard interval default interval '48 hours'
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_deleted integer;
  v_cutoff_active timestamptz := timezone('utc', now()) - p_active_guard;
  v_cutoff_age timestamptz := timezone('utc', now()) - p_older_than;
begin
  delete from public.feed_rank_impression_snapshots s
  where s.rank_frozen_at < v_cutoff_active
    and s.created_at < v_cutoff_age;
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

comment on function public._v2_feed_purge_rank_impression_snapshots(interval, interval) is
  'Purge rank impression snapshots older than p_older_than, excluding rank_frozen_at within p_active_guard.';

revoke all on function public._v2_feed_purge_rank_impression_snapshots(interval, interval) from public;

comment on function public.rpc_v2_feed_bootstrap(text, text, integer, text, text, timestamptz, text) is
  'Rotating feed bootstrap v2.2 — snapshot impression_count + repeat penalty. v1 unchanged.';

commit;