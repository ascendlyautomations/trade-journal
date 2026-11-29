-- =============================================================================
-- PRE-MIGRATION replay (no feed_rank_impression_snapshots, no 7-arg requirement).
-- Run authenticated before deploying 20261129130000.
--
-- v2.2 score here assumes impression_count at rank freeze equals live row count
-- (what snapshots will store on the first page-1 rpc call for the full pool).
-- =============================================================================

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
  select kind, id, created_at
  from (
    select 'post'::text as kind, p.id, p.created_at
    from public.posts p, vars v
    where p.user_id is distinct from v.v_uid
      and not (p.user_id = any (v.v_block_peers))
      and (cardinality(v.v_following) = 0 or not (p.user_id = any (v.v_following)))
    order by p.created_at desc, p.id desc
    limit (select v.v_pool + 1 from vars v)
  ) t
),
pool as (
  select
    c.kind,
    c.id,
    c.created_at,
    public._v2_feed_effective_impressed_at(
      i.last_impressed_at, i.first_impressed_at, (select rank_frozen_at from vars)
    ) as effective_impressed_at,
    i.impression_count
  from cand c
  cross join vars v
  left join public.feed_content_impressions i
    on i.viewer_id = v.v_uid
   and i.content_kind = c.kind
   and i.content_id = c.id
),
scored as (
  select
    p.*,
    (select rank_frozen_at from vars) as v_frozen,
    (select v_seed from vars) as v_seed,
    public._v2_feed_score(
      p.kind, p.id, p.created_at, p.effective_impressed_at,
      (select rank_frozen_at from vars), (select v_seed from vars)
    ) as score_v21,
    (
      (24.0 * exp(-greatest(0, extract(epoch from ((select rank_frozen_at from vars) - p.created_at)) / 3600.0) / 72.0))
      + case when p.effective_impressed_at is null then 30.0 else 0.0 end
      - case
          when p.effective_impressed_at is null then 0.0
          else 50.0 * exp(
            -greatest(
              0,
              extract(epoch from (
                (select rank_frozen_at from vars)
                - least(p.effective_impressed_at, (select rank_frozen_at from vars))
              )) / 3600.0
            ) / 36.0
          )
        end
      - case
          when p.effective_impressed_at is null or coalesce(p.impression_count, 0) <= 0 then 0.0
          else
            least(22.0, 2.0 * greatest(coalesce(p.impression_count, 0) - 1, 0))
            * exp(
              -greatest(
                0,
                extract(epoch from (
                  (select rank_frozen_at from vars)
                  - least(p.effective_impressed_at, (select rank_frozen_at from vars))
                )) / 3600.0
              ) / 48.0
            )
        end
      + (
        abs(hashtext(
          coalesce((select v_seed from vars), '')
            || public._v2_feed_content_key(p.kind, p.id)
        ) % 1000) / 10000.0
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
),
focus_pair as (
  select
    max(score_v21) filter (where id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid) as sticky_v21,
    (select score_v21 from ranked where rank_v21 = 2 limit 1) as runner_v21,
    max(score_v22) filter (where id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid) as sticky_v22,
    (select score_v22 from ranked where rank_v22 = 2 limit 1) as runner_v22
  from ranked
)
select
  pool_size,
  round(sticky_v21::numeric, 6) as sticky_before,
  round(runner_v21::numeric, 6) as runner_before,
  (sticky_v21 > runner_v21) as sticky_wins_v21,
  round(sticky_v22::numeric, 6) as sticky_after,
  round(runner_v22::numeric, 6) as runner_after,
  (runner_v22 > sticky_v22) as runner_wins_v22
from focus_pair, (select pool_size from ranked limit 1) ps;