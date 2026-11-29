-- =============================================================================
-- Outlier audit: sticky trade post b78e413f + reel 5ca5e763 (read-only)
--
-- Confirmed prod facts (paste/verify):
--   23 unique trade post impressions / 88 total for this viewer
--   b78e413f: 37 impressions (42% of trade impressions)
--   focus frozen: 2026-11-29 07:55:15.589+00
--
-- Run as service role unless noted; impression joins in Parts 4+ need viewer auth
-- or substitute viewer_id from Part A in subqueries (no auth.uid()).
-- =============================================================================

-- ── Part A: Resolve viewer from focus post impression row ───────────────────
select
  i.viewer_id,
  count(*) filter (where i.content_kind = 'post') as trade_posts_with_impressions,
  sum(i.impression_count) filter (where i.content_kind = 'post') as trade_impression_events,
  max(i.impression_count) filter (
    where i.content_kind = 'post' and i.content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
  ) as focus_impression_count
from public.feed_content_impressions i
where i.content_kind = 'post'
  and exists (
    select 1 from public.feed_content_impressions f
    where f.content_kind = 'post'
      and f.content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
      and f.viewer_id = i.viewer_id
  )
group by i.viewer_id;

-- ── Part B: Post ↔ trade ↔ reel linkage (no auth) ─────────────────────────────
select
  p.id as post_id,
  p.trade_id as post_trade_id,
  p.user_id as post_author_id,
  p.created_at as post_created_at,
  r.id as reel_id,
  r.trade_id as reel_trade_id,
  r.user_id as reel_author_id,
  r.created_at as reel_created_at,
  (r.id = '5ca5e763-d58a-4c9b-8405-1b5e7a813ed0'::uuid) as is_target_reel,
  (p.id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid) as is_focus_post,
  (r.trade_id is not null and r.trade_id = p.trade_id) as reel_links_same_trade_as_post
from public.posts p
left join public.reels r
  on r.trade_id = p.trade_id
 and r.trade_id is not null
where p.id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
   or r.id = '5ca5e763-d58a-4c9b-8405-1b5e7a813ed0'::uuid
order by p.id, r.created_at desc;

-- Reel impression row (reel is NOT scored on All when trade_id is set — separate metric)
select
  i.viewer_id,
  i.content_kind,
  i.content_id,
  i.impression_count,
  r.trade_id as reel_trade_id,
  p.id as post_for_same_trade,
  p.id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid as post_is_focus
from public.feed_content_impressions i
join public.reels r on r.id = i.content_id
left join public.posts p on p.trade_id = r.trade_id
where i.content_kind = 'reel'
  and i.content_id = '5ca5e763-d58a-4c9b-8405-1b5e7a813ed0'::uuid;

-- ── Part C: Impression distribution vs pool membership (viewer-scoped) ─────────
with viewer as (
  select viewer_id
  from public.feed_content_impressions
  where content_kind = 'post'
    and content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
  limit 1
),
following as (
  select coalesce(array_agg(f.following_id), '{}'::uuid[]) as ids
  from public.followers f, viewer v
  where f.follower_id = v.viewer_id
),
trade_pool as (
  select p.id, p.created_at, p.trade_id
  from public.posts p, viewer v, following fg
  where p.user_id is distinct from v.viewer_id
    and (cardinality(fg.ids) = 0 or not (p.user_id = any (fg.ids)))
  order by p.created_at desc, p.id desc
  limit 321
)
select
  tp.id,
  tp.created_at,
  tp.id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid as is_focus,
  row_number() over (order by tp.created_at desc, tp.id desc) as chrono_rank_in_pool,
  i.impression_count,
  i.last_impressed_at,
  i.first_impressed_at
from trade_pool tp
left join public.feed_content_impressions i
  on i.viewer_id = (select viewer_id from viewer)
 and i.content_kind = 'post'
 and i.content_id = tp.id
order by chrono_rank_in_pool
limit 50;

-- Summary: viewed vs unviewed IN chrono pool (same CTEs as above — run in one batch with Part C)
-- (Re-run Part C block, then replace final SELECT with this aggregate.)
with viewer as (
  select viewer_id
  from public.feed_content_impressions
  where content_kind = 'post'
    and content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
  limit 1
),
following as (
  select coalesce(array_agg(f.following_id), '{}'::uuid[]) as ids
  from public.followers f, viewer v
  where f.follower_id = v.viewer_id
),
trade_pool as (
  select p.id
  from public.posts p, viewer v, following fg
  where p.user_id is distinct from v.viewer_id
    and (cardinality(fg.ids) = 0 or not (p.user_id = any (fg.ids)))
  order by p.created_at desc, p.id desc
  limit 321
)
select
  count(*) as trades_in_global_pool_321,
  count(*) filter (where i.content_id is not null) as with_impression_row,
  count(*) filter (where i.content_id is null) as without_impression_row,
  bool_or(tp.id = 'b78e413f-04c8-495d-be63-6ff7416c954a') as focus_in_pool
from trade_pool tp
left join public.feed_content_impressions i
  on i.viewer_id = (select viewer_id from viewer)
 and i.content_kind = 'post'
 and i.content_id = tp.id;

-- ── Part D: RLS / visibility for ranking read path (catalog) ────────────────
select
  c.relname,
  c.relrowsecurity as rls_enabled,
  pol.polname,
  pol.polcmd,
  pg_get_expr(pol.polqual, pol.polrelid) as using_expr
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policy pol on pol.polrelid = c.oid
where n.nspname = 'public'
  and c.relname in ('feed_content_impressions', 'posts', 'reels')
order by c.relname, pol.polname;

select
  p.proname,
  not p.prosecdef as rpc_v2_is_invoker,
  pg_get_functiondef(p.oid) like '%feed_content_impressions%' as bootstrap_reads_impressions,
  pg_get_functiondef(p.oid) like '%effective_impressed_at%' as uses_effective_impression
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'rpc_v2_feed_bootstrap';

-- Authenticated join smoke (run as viewer): rows visible = ranking input
-- select count(*) from feed_content_impressions where viewer_id = auth.uid();

-- ── Part E: Score replay at frozen time — all trade posts with impressions ───
with viewer as (
  select viewer_id
  from public.feed_content_impressions
  where content_kind = 'post'
    and content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
  limit 1
),
frozen as (
  select timestamptz '2026-11-29 07:55:15.589+00' as t
),
trade_impressed as (
  select i.content_id as post_id, p.created_at, i.impression_count,
         i.first_impressed_at, i.last_impressed_at,
         public._v2_feed_effective_impressed_at(
           i.last_impressed_at, i.first_impressed_at, (select t from frozen)
         ) as effective_at
  from public.feed_content_impressions i
  join public.posts p on p.id = i.content_id
  cross join viewer v
  where i.viewer_id = v.viewer_id
    and i.content_kind = 'post'
)
select
  ti.post_id,
  ti.post_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid as is_focus,
  ti.impression_count,
  ti.created_at,
  ti.effective_at,
  round(public._v2_feed_score(
    'post', ti.post_id, ti.created_at, ti.effective_at,
    (select t from frozen), (select viewer_id::text from viewer)
  )::numeric, 6) as score,
  round((24.0 * exp(
    -greatest(0, extract(epoch from ((select t from frozen) - ti.created_at)) / 3600.0) / 72.0
  ))::numeric, 4) as recency,
  case when ti.effective_at is null then 30 else 0 end as unseen_bonus,
  round((case when ti.effective_at is null then 0
    else 50.0 * exp(-greatest(0, extract(epoch from (
      (select t from frozen) - least(ti.effective_at, (select t from frozen))
    )) / 3600.0) / 36.0) end)::numeric, 4) as view_penalty
from trade_impressed ti
order by score desc, ti.created_at desc;

-- ── Part F: Global / All full pool rank at frozen (explains #1 vs other kinds)
with viewer as (
  select viewer_id
  from public.feed_content_impressions
  where content_kind = 'post'
    and content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
  limit 1
),
frozen as (
  select timestamptz '2026-11-29 07:55:15.589+00' as rank_frozen_at
),
vars as (
  select
    v.viewer_id as v_uid,
    f.rank_frozen_at,
    v.viewer_id::text as v_seed,
    least(2000, greatest(20 * 16, 128))::integer as v_pool,
    coalesce(
      (select array_agg(f2.following_id) from public.followers f2 where f2.follower_id = v.viewer_id),
      '{}'::uuid[]
    ) as v_following,
    '{}'::uuid[] as v_block_peers
  from viewer v
  cross join frozen f
),
cand as (
  select kind, id, created_at from (
    select * from (
      select 'post'::text as kind, p.id, p.created_at
      from public.posts p, vars v
      where p.user_id is distinct from v.v_uid
        and (cardinality(v.v_following) = 0 or not (p.user_id = any (v.v_following)))
      order by p.created_at desc, p.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'profile_post'::text, pp.id, pp.created_at
      from public.profile_posts pp, vars v
      where pp.user_id is distinct from v.v_uid
        and (cardinality(v.v_following) = 0 or not (pp.user_id = any (v.v_following)))
      order by pp.created_at desc, pp.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'achievement_post'::text, ap.id, ap.created_at
      from public.achievement_posts ap
      join public.achievements a on a.id = ap.achievement_id, vars v
      where ap.user_id is distinct from v.v_uid
        and coalesce(a.is_public, true) = true
        and (cardinality(v.v_following) = 0 or not (ap.user_id = any (v.v_following)))
      order by ap.created_at desc, ap.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'reel'::text, r.id, r.created_at
      from public.reels r, vars v
      where r.user_id is distinct from v.v_uid
        and (cardinality(v.v_following) = 0 or not (r.user_id = any (v.v_following)))
        and r.trade_id is null
      order by r.created_at desc, r.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
  ) merged
),
scored as (
  select
    c.kind,
    c.id,
    c.created_at,
    public._v2_feed_effective_impressed_at(
      i.last_impressed_at, i.first_impressed_at, (select rank_frozen_at from frozen)
    ) as effective_at,
    i.impression_count,
    public._v2_feed_score(
      c.kind, c.id, c.created_at,
      public._v2_feed_effective_impressed_at(
        i.last_impressed_at, i.first_impressed_at, (select rank_frozen_at from frozen)
      ),
      (select rank_frozen_at from frozen),
      (select v_seed from vars)
    ) as score
  from cand c
  cross join vars
  left join public.feed_content_impressions i
    on i.viewer_id = (select v_uid from vars)
   and i.content_kind = c.kind
   and i.content_id = c.id
),
ranked as (
  select
    row_number() over (
      order by s.score desc, public._v1_feed_kind_rank(s.kind) desc, s.id desc
    ) as rn,
    s.*
  from scored s
)
select
  rn,
  kind,
  id,
  id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid as is_focus_post,
  impression_count,
  effective_at is null as unseen_for_rank,
  round(score::numeric, 6) as score,
  created_at
from ranked
where rn <= 25
order by rn;

-- ── Part G: Ordering override check (deployed function text only) ───────────
select
  case
    when pg_get_functiondef(p.oid) ~* 'ranked as\s*\([^)]+\)\s*,\s*page as'
      and pg_get_functiondef(p.oid) not like '%order by p.rn%ranked%resort%'
    then 'page selects from ranked by rn only — no post-score reorder in SQL'
    else 'inspect rpc_v2_feed_bootstrap body manually'
  end as ordering_verdict
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'rpc_v2_feed_bootstrap';

-- impression_count is NOT referenced in _v2_feed_score (confirm)
select
  pg_get_functiondef(p.oid) like '%impression_count%' as score_uses_impression_count
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = '_v2_feed_score';