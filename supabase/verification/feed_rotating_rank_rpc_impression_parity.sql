-- =============================================================================
-- ONE standalone query — rpc_v2 parity + impression join (Global / All, limit 20)
--
-- Run as the viewer JWT (auth.uid() = owner of b78e impressions).
-- Replace session_seed in ctx (same line as rank.bootstrap session=…).
--
-- Interpreting results:
--   • calc_rank vs returned_rank must match (rank_parity = true) or SQL ≠ RPC body.
--   • scored_as_unseen = false on b78e but impression_count > 0 ⇒ join + penalty path.
--   • is_reported_no_impression rows: unseen_bonus = 30, effective null; if score > b78e
--     but calc_rank > b78e rank ⇒ ordering or wrong viewer/session.
--   • lateral_rows null + impression_count set ⇒ lateral join failed (RLS / invoker).
--   • score_if_direct_table_effective > score and lateral empty ⇒ RLS on lateral path.
-- =============================================================================

with ctx as (
  select
    i.viewer_id,
    timestamptz '2026-11-29 07:55:15.589+00' as rank_frozen_at,
    'REPLACE_WITH_RANK_BOOTSTRAP_SESSION_UUID'::text as session_seed
  from public.feed_content_impressions i
  where i.content_kind = 'post'
    and i.content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
  limit 1
),
preflight as (
  select
    c.viewer_id,
    auth.uid() as auth_uid,
    (c.viewer_id is not distinct from auth.uid()) as auth_matches_viewer,
    c.rank_frozen_at,
    coalesce(nullif(trim(c.session_seed), 'REPLACE_WITH_RANK_BOOTSTRAP_SESSION_UUID'), c.viewer_id::text) as v_seed,
    (select count(*)::int from public.feed_content_impressions fi where fi.viewer_id = auth.uid()) as impression_rows_visible,
    (select not p.prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'rpc_v2_feed_bootstrap' limit 1) as rpc_v2_invoker
  from ctx c
),
vars as (
  select
    p.viewer_id as v_uid,
    p.rank_frozen_at as v_frozen,
    p.v_seed,
    false as v_guest,
    'global'::text as v_scope,
    20::integer as v_limit,
    least(2000, greatest(20 * 16, 128))::integer as v_pool,
    coalesce((select array_agg(f.following_id) from public.followers f where f.follower_id = p.viewer_id), '{}'::uuid[]) as v_following,
    coalesce(public.get_active_block_peer_ids(), '{}'::uuid[]) as v_block_peers
  from preflight p
  where p.auth_matches_viewer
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
    lat.last_impressed_at,
    lat.first_impressed_at,
    lat.effective_impressed_at,
    (lat.i_id is not null) as lateral_matched
  from cand c
  cross join vars v
  left join lateral (
    select
      i.content_id as i_id,
      i.last_impressed_at,
      i.first_impressed_at,
      public._v2_feed_effective_impressed_at(
        i.last_impressed_at, i.first_impressed_at, v.v_frozen
      ) as effective_impressed_at
    from public.feed_content_impressions i
    where i.viewer_id = v.v_uid
      and i.content_kind = c.kind
      and i.content_id = c.id
    limit 1
  ) lat on not coalesce(v.v_guest, false)
),
scored as (
  select
    p.*,
    public._v2_feed_score(
      p.kind, p.id, p.created_at, p.effective_impressed_at,
      (select v_frozen from vars), (select v_seed from vars)
    ) as score
  from pool p
),
ranked as (
  select
    row_number() over (
      order by s.score desc, public._v1_feed_kind_rank(s.kind) desc, s.id desc
    ) as calc_rank,
    s.*
  from scored s
),
page as (
  select * from ranked where calc_rank <= (select v_limit from vars)
),
rpc_items as (
  select
    t.ordinality as returned_rank,
    (t.elem ->> 'kind') as kind,
    (t.elem ->> 'id')::uuid as id
  from vars v
  cross join lateral (
    select public.rpc_v2_feed_bootstrap(
      'global', 'all', 20, null,
      v.v_seed, v.v_frozen, null
    ) as payload
  ) r
  cross join lateral jsonb_array_elements(r.payload -> 'data' -> 'items') with ordinality as t(elem, ordinality)
)
select
  pf.auth_matches_viewer,
  pf.impression_rows_visible,
  pf.rpc_v2_invoker,
  pf.v_seed as session_seed_used,
  pf.rank_frozen_at,
  ri.returned_rank,
  pg.calc_rank,
  (ri.returned_rank is not distinct from pg.calc_rank) as rank_parity,
  pg.kind,
  pg.id,
  (pg.id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid) as is_focus,
  (pg.id in (
    'c3d70e6b-882e-423b-8321-94aa2f88686e'::uuid,
    'd8cfde96-e6f2-4187-b555-f9e273553da2'::uuid,
    '06458763-5e09-4e49-b821-8753f85fbe58'::uuid
  )) as is_reported_no_impression,
  pg.created_at,
  pg.lateral_matched,
  pg.impression_count,
  pg.last_impressed_at,
  pg.first_impressed_at,
  pg.effective_impressed_at,
  (pg.effective_impressed_at is null) as scored_as_unseen,
  round(pg.recency::numeric, 4) as recency,
  pg.unseen_bonus,
  round(pg.view_penalty::numeric, 4) as view_penalty,
  round(pg.jitter::numeric, 6) as session_jitter,
  round(pg.score::numeric, 6) as score,
  round(pg.score_direct::numeric, 6) as score_if_direct_table_effective
from (
  select
    pg.*,
    fi.impression_count,
    (24.0 * exp(-greatest(0, extract(epoch from ((select v_frozen from vars) - pg.created_at)) / 3600.0) / 72.0)) as recency,
    case when pg.effective_impressed_at is null then 30 else 0 end as unseen_bonus,
    case when pg.effective_impressed_at is null then 0
      else 50.0 * exp(-greatest(0, extract(epoch from (
        (select v_frozen from vars) - least(pg.effective_impressed_at, (select v_frozen from vars))
      )) / 3600.0) / 36.0) end as view_penalty,
    (
      abs(hashtext(coalesce((select v_seed from vars), '') || public._v2_feed_content_key(pg.kind, pg.id)) % 1000)
    ) / 10000.0 as jitter,
    public._v2_feed_score(
      pg.kind, pg.id, pg.created_at,
      public._v2_feed_effective_impressed_at(
        fi.last_impressed_at, fi.first_impressed_at, (select v_frozen from vars)
      ),
      (select v_frozen from vars), (select v_seed from vars)
    ) as score_direct
  from page pg
  left join public.feed_content_impressions fi
    on fi.viewer_id = (select v_uid from vars)
   and fi.content_kind = pg.kind
   and fi.content_id = pg.id
) pg
cross join preflight pf
left join rpc_items ri on ri.kind = pg.kind and ri.id = pg.id
order by coalesce(ri.returned_rank, pg.calc_rank, 999);