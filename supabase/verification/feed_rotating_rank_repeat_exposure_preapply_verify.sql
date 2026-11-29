-- POST-MIGRATION verify (requires 20261129130000 applied: 7-arg score + snapshots).
-- BEFORE migration use: feed_rotating_rank_repeat_exposure_predeploy_replay.sql
-- Replace session_seed when known (else viewer_id::text).

-- ── A) Function overload catalog (must be exactly two _v2_feed_score) ────────
select
  p.oid,
  p.pronargs,
  pg_get_function_identity_arguments(p.oid) as identity_args,
  pg_get_function_result(p.oid) as result_type
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = '_v2_feed_score'
order by p.pronargs;

-- ── B) All eligible Global/All candidates (same pool as parity audit) ──────
with ctx as (
  select
    i.viewer_id,
    timestamptz '2026-11-29 07:55:15.589+00' as rank_frozen_at,
    coalesce(nullif(trim('REPLACE_WITH_RANK_BOOTSTRAP_SESSION_UUID'::text), 'REPLACE_WITH_RANK_BOOTSTRAP_SESSION_UUID'), i.viewer_id::text) as v_seed
  from public.feed_content_impressions i
  where i.content_kind = 'post'
    and i.content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
  limit 1
),
vars as (
  select
    c.viewer_id as v_uid,
    c.rank_frozen_at,
    c.v_seed,
    'global'::text as v_scope,
    least(2000, greatest(20 * 16, 128))::integer as v_pool,
    coalesce((select array_agg(f.following_id) from public.followers f where f.follower_id = c.viewer_id), '{}'::uuid[]) as v_following,
    coalesce(public.get_active_block_peer_ids(), '{}'::uuid[]) as v_block_peers
  from ctx c
  where c.viewer_id is not distinct from auth.uid()
),
cand as (
  select kind, id, author_id, created_at
  from (
    select * from (
      select 'post'::text as kind, p.id, p.user_id as author_id, p.created_at
      from public.posts p, vars v
      where p.user_id is distinct from v.v_uid
        and not (p.user_id = any (v.v_block_peers))
        and (cardinality(v.v_following) = 0 or not (p.user_id = any (v.v_following)))
      order by p.created_at desc, p.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'profile_post'::text, pp.id, pp.user_id, pp.created_at
      from public.profile_posts pp, vars v
      where pp.user_id is distinct from v.v_uid
        and not (pp.user_id = any (v.v_block_peers))
        and (cardinality(v.v_following) = 0 or not (pp.user_id = any (v.v_following)))
      order by pp.created_at desc, pp.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'achievement_post'::text, ap.id, ap.user_id, ap.created_at
      from public.achievement_posts ap
      join public.achievements a on a.id = ap.achievement_id, vars v
      where ap.user_id is distinct from v.v_uid
        and not (ap.user_id = any (v.v_block_peers))
        and coalesce(a.is_public, true) = true
        and (cardinality(v.v_following) = 0 or not (ap.user_id = any (v.v_following)))
      order by ap.created_at desc, ap.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'reel'::text, r.id, r.user_id, r.created_at
      from public.reels r, vars v
      where r.user_id is distinct from v.v_uid
        and not (r.user_id = any (v.v_block_peers))
        and (cardinality(v.v_following) = 0 or not (r.user_id = any (v.v_following)))
        and r.trade_id is null
      order by r.created_at desc, r.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
  ) merged
),
pool as (
  select
    c.kind,
    c.id,
    c.created_at,
    lat.effective_impressed_at,
    lat.impression_count_raw,
    lat.last_impressed_at,
    lat.impression_count_raw as impression_count_rank
  from cand c
  cross join vars v
  left join lateral (
    select
      public._v2_feed_effective_impressed_at(
        i.last_impressed_at, i.first_impressed_at, v.rank_frozen_at
      ) as effective_impressed_at,
      i.impression_count as impression_count_raw,
      i.last_impressed_at
    from public.feed_content_impressions i
    where i.viewer_id = v.v_uid
      and i.content_kind = c.kind
      and i.content_id = c.id
    limit 1
  ) lat on true
),
scored as (
  select
    p.*,
    public._v2_feed_score(
      p.kind, p.id, p.created_at, p.effective_impressed_at,
      (select rank_frozen_at from vars), (select v_seed from vars)
    ) as score_v21,
    public._v2_feed_score(
      p.kind, p.id, p.created_at, p.effective_impressed_at,
      (select rank_frozen_at from vars), (select v_seed from vars),
      public._v2_feed_rank_impression_count(
        (select v_uid from vars),
        (select v_seed from vars),
        (select rank_frozen_at from vars),
        p.kind,
        p.id,
        p.impression_count_raw
      )
    ) as score_v22
  from pool p
),
ranked as (
  select
    count(*) over ()::int as pool_size,
    row_number() over (order by s.score_v21 desc, public._v1_feed_kind_rank(s.kind) desc, s.id desc) as rank_v21,
    row_number() over (order by s.score_v22 desc, public._v1_feed_kind_rank(s.kind) desc, s.id desc) as rank_v22,
    s.*
  from scored s
)
select
  pool_size,
  rank_v21,
  rank_v22,
  rank_v21 - rank_v22 as rank_delta,
  kind,
  id,
  id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid as is_focus,
  impression_count_raw,
  impression_count_rank,
  (last_impressed_at > (select rank_frozen_at from vars)) as last_after_freeze,
  round(score_v21::numeric, 6) as before_score,
  round(score_v22::numeric, 6) as after_score,
  round((score_v22 - score_v21)::numeric, 6) as delta
from ranked
order by rank_v22;

-- After B: filter rank_v21 <= 5 OR rank_v22 <= 5 to confirm head reorder (expect focus rank_v22 > rank_v21).

-- ── C) Repeat recovery vs lifetime count (focus post) ─────────────────────
select
  h as hours_since_view,
  round(
    public._v2_feed_score(
      'post',
      'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid,
      timestamptz '2026-11-29 07:55:15.589+00' - interval '8 hours',
      timestamptz '2026-11-29 07:55:15.589+00' - (h || ' hours')::interval,
      timestamptz '2026-11-29 07:55:15.589+00',
      'recovery-probe',
      37
    )::numeric,
    4
  ) as score_v22_at_h
from generate_series(0, 120, 12) as h;