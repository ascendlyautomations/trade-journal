-- =============================================================================
-- Production read-only audit — sticky post b78e413f (Global / All, limit 20)
--
-- Run Part 1–2 as any role. Parts 3–6 require JWT / SQL editor as that viewer
-- (auth.uid() must equal viewer_id on the focus impression row).
--
-- Known session values (your production read):
--   focus post:    b78e413f-04c8-495d-be63-6ff7416c954a
--   rank_frozen:   2026-11-29 07:55:15.589+00
--   effective_at:  2026-11-29 07:55:15.588999+00  (frozen − 1µs; last AFTER frozen)
--   session_seed:  paste from [FeedRotating] rank.bootstrap session=<UUID> into
--                 only the rpc_v2_feed_bootstrap(...) calls in Part 6 (two strings).
-- =============================================================================

-- ── Part 1: Deployed ranking function fingerprints ─────────────────────────
select
  p.proname,
  p.pronargs,
  p.prosecdef as security_definer,
  not p.prosecdef as security_invoker,
  pg_get_function_identity_arguments(p.oid) as identity_args,
  md5(pg_get_functiondef(p.oid)) as definition_md5,
  pg_get_functiondef(p.oid) like '%_v2_feed_effective_impressed_at%' as has_effective_impressed,
  pg_get_functiondef(p.oid) like '%pool as (%' as has_v2_pool_cte,
  pg_get_functiondef(p.oid) like '%_v2_feed_score%' as has_v2_score,
  pg_get_functiondef(p.oid) like '%v_pool%' as has_v_pool,
  pg_get_functiondef(p.oid) like '%v_block_peers%' as has_block_peers,
  pg_get_functiondef(p.oid) like '%r.trade_id is null%' as excludes_trade_linked_reels_on_all
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'rpc_v2_feed_bootstrap',
    'rpc_v1_feed_bootstrap',
    '_v2_feed_score',
    '_v2_feed_effective_impressed_at',
    '_v2_feed_before_rank_cursor',
    '_v1_feed_kind_rank'
  )
order by p.proname, p.pronargs;

-- Compare definition_md5 to a fresh DB that applied only repo migrations 015/030/10000.
-- Mismatch on rpc_v2 only ⇒ v2 clone drifted from v1 anchor (reel/block patches, etc.).

-- ── Part 2: Focus impression + effective branch (no auth required) ─────────
select
  i.viewer_id,
  i.content_kind,
  i.content_id,
  i.impression_count,
  i.first_impressed_at,
  i.last_impressed_at,
  timestamptz '2026-11-29 07:55:15.589+00' as rank_frozen_at,
  extract(
    epoch from (
      i.last_impressed_at - timestamptz '2026-11-29 07:55:15.589+00'
    )
  ) as last_minus_frozen_sec,
  i.last_impressed_at <= timestamptz '2026-11-29 07:55:15.589+00' as last_le_frozen,
  i.first_impressed_at < timestamptz '2026-11-29 07:55:15.589+00' as first_lt_frozen,
  public._v2_feed_effective_impressed_at(
    i.last_impressed_at,
    i.first_impressed_at,
    timestamptz '2026-11-29 07:55:15.589+00'
  ) as effective_impressed_at,
  public._v2_feed_score(
    'post',
    i.content_id,
    p.created_at,
    public._v2_feed_effective_impressed_at(
      i.last_impressed_at,
      i.first_impressed_at,
      timestamptz '2026-11-29 07:55:15.589+00'
    ),
    timestamptz '2026-11-29 07:55:15.589+00',
    i.viewer_id::text
  ) as focus_score_using_viewer_id_seed
from public.feed_content_impressions i
join public.posts p on p.id = i.content_id
where i.content_kind = 'post'
  and i.content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid;

-- ── Part 3: Candidate pool coverage (exact v2 cand, Global / All) ──────────
with session_ctx as (
  select
    i.viewer_id as v_uid,
    timestamptz '2026-11-29 07:55:15.589+00' as rank_frozen_at
  from public.feed_content_impressions i
  where i.content_kind = 'post'
    and i.content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
  limit 1
),
vars as (
  select
    s.v_uid,
    s.rank_frozen_at,
    'global'::text as v_scope,
    'all'::text as v_filter,
    least(2000, greatest(20 * 16, 128))::integer as v_pool,
    coalesce(
      (select array_agg(f.following_id) from public.followers f where f.follower_id = s.v_uid),
      '{}'::uuid[]
    ) as v_following,
    coalesce(
      (select public.get_active_block_peer_ids() where s.v_uid = auth.uid()),
      '{}'::uuid[]
    ) as v_block_peers
  from session_ctx s
  where s.v_uid = auth.uid()
),
cand as (
  select kind, id, author_id, created_at
  from (
    select * from (
      select 'post'::text as kind, p.id, p.user_id as author_id, p.created_at
      from public.posts p, vars v
      where p.user_id is distinct from v.v_uid
        and not (p.user_id = any (v.v_block_peers))
        and (v.v_scope = 'global'
          and (cardinality(v.v_following) = 0 or not (p.user_id = any (v.v_following))))
      order by p.created_at desc, p.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'profile_post'::text, pp.id, pp.user_id, pp.created_at
      from public.profile_posts pp, vars v
      where pp.user_id is distinct from v.v_uid
        and not (pp.user_id = any (v.v_block_peers))
        and (v.v_scope = 'global'
          and (cardinality(v.v_following) = 0 or not (pp.user_id = any (v.v_following))))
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
        and (v.v_scope = 'global'
          and (cardinality(v.v_following) = 0 or not (ap.user_id = any (v.v_following))))
      order by ap.created_at desc, ap.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'reel'::text, r.id, r.user_id, r.created_at
      from public.reels r, vars v
      where r.user_id is distinct from v.v_uid
        and not (r.user_id = any (v.v_block_peers))
        and (v.v_scope = 'global'
          and (cardinality(v.v_following) = 0 or not (r.user_id = any (v.v_following))))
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
    fi.effective_impressed_at
  from cand c
  cross join vars v
  left join lateral (
    select public._v2_feed_effective_impressed_at(
      i.last_impressed_at, i.first_impressed_at, v.rank_frozen_at
    ) as effective_impressed_at
    from public.feed_content_impressions i
    where i.viewer_id = v.v_uid
      and i.content_kind = c.kind
      and i.content_id = c.id
  ) fi on true
)
select
  kind,
  count(*) as in_pool,
  count(*) filter (where effective_impressed_at is null) as rank_unseen,
  count(*) filter (where effective_impressed_at is not null) as rank_viewed,
  round(100.0 * count(*) filter (where effective_impressed_at is null) / nullif(count(*), 0), 1) as pct_unseen
from pool
group by kind
union all
select
  '**total**'::text,
  count(*),
  count(*) filter (where effective_impressed_at is null),
  count(*) filter (where effective_impressed_at is not null),
  round(100.0 * count(*) filter (where effective_impressed_at is null) / nullif(count(*), 0), 1)
from pool
order by kind;

-- ── Part 4: Full rank replay + score decomposition (matches v2 ORDER BY) ─────
with session_ctx as (
  select
    i.viewer_id as v_uid,
    'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid as focus_post_id,
    timestamptz '2026-11-29 07:55:15.589+00' as rank_frozen_at,
    i.viewer_id::text as v_seed
  from public.feed_content_impressions i
  where i.content_kind = 'post'
    and i.content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
  limit 1
),
vars as (
  select
    s.*,
    'global'::text as v_scope,
    'all'::text as v_filter,
    least(2000, greatest(20 * 16, 128))::integer as v_pool,
    coalesce(
      (select array_agg(f.following_id) from public.followers f where f.follower_id = s.v_uid),
      '{}'::uuid[]
    ) as v_following,
    coalesce(
      (select public.get_active_block_peer_ids() where s.v_uid = auth.uid()),
      '{}'::uuid[]
    ) as v_block_peers
  from session_ctx s
  where s.v_uid = auth.uid()
),
cand as (
  select kind, id, author_id, created_at
  from (
    select * from (
      select 'post'::text as kind, p.id, p.user_id as author_id, p.created_at
      from public.posts p, vars v
      where p.user_id is distinct from v.v_uid
        and not (p.user_id = any (v.v_block_peers))
        and (v.v_scope = 'global'
          and (cardinality(v.v_following) = 0 or not (p.user_id = any (v.v_following))))
      order by p.created_at desc, p.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'profile_post'::text, pp.id, pp.user_id, pp.created_at
      from public.profile_posts pp, vars v
      where pp.user_id is distinct from v.v_uid
        and not (pp.user_id = any (v.v_block_peers))
        and (v.v_scope = 'global'
          and (cardinality(v.v_following) = 0 or not (pp.user_id = any (v.v_following))))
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
        and (v.v_scope = 'global'
          and (cardinality(v.v_following) = 0 or not (ap.user_id = any (v.v_following))))
      order by ap.created_at desc, ap.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'reel'::text, r.id, r.user_id, r.created_at
      from public.reels r, vars v
      where r.user_id is distinct from v.v_uid
        and not (r.user_id = any (v.v_block_peers))
        and (v.v_scope = 'global'
          and (cardinality(v.v_following) = 0 or not (r.user_id = any (v.v_following))))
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
    fi.effective_impressed_at,
    fi.last_impressed_at
  from cand c
  cross join vars v
  left join lateral (
    select
      i.last_impressed_at,
      public._v2_feed_effective_impressed_at(
        i.last_impressed_at, i.first_impressed_at, v.rank_frozen_at
      ) as effective_impressed_at
    from public.feed_content_impressions i
    where i.viewer_id = v.v_uid
      and i.content_kind = c.kind
      and i.content_id = c.id
  ) fi on true
),
scored as (
  select
    p.*,
    public._v2_feed_score(
      p.kind, p.id, p.created_at, p.effective_impressed_at,
      (select rank_frozen_at from vars), (select v_seed from vars)
    ) as score
  from pool p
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
  r.rn,
  r.kind,
  r.id,
  r.id = (select focus_post_id from vars) as is_focus,
  r.created_at,
  round(r.score::numeric, 6) as score,
  r.effective_impressed_at,
  r.last_impressed_at,
  round(
    (24.0 * exp(-greatest(0, extract(epoch from ((select rank_frozen_at from vars) - r.created_at)) / 3600.0) / 72.0))::numeric,
    4
  ) as recency,
  case when r.effective_impressed_at is null then 30 else 0 end as unseen_bonus,
  round(
    (case when r.effective_impressed_at is null then 0
      else 50.0 * exp(
        -greatest(
          0,
          extract(
            epoch from (
              (select rank_frozen_at from vars)
              - least(r.effective_impressed_at, (select rank_frozen_at from vars))
            )
          ) / 3600.0
        ) / 36.0
      )
    end)::numeric,
    4
  ) as view_penalty,
  public._v1_feed_kind_rank(r.kind) as kind_tiebreak
from ranked r
where r.rn <= 35
order by r.rn;

-- ── Part 5: Can any UNSEEN pool member beat focus on score? (head-to-head) ───
with session_ctx as (
  select
    i.viewer_id as v_uid,
    'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid as focus_post_id,
    timestamptz '2026-11-29 07:55:15.589+00' as rank_frozen_at,
    i.viewer_id::text as v_seed
  from public.feed_content_impressions i
  where i.content_kind = 'post'
    and i.content_id = 'b78e413f-04c8-495d-be63-6ff7416c954a'::uuid
  limit 1
),
vars as (
  select
    s.*,
    'global'::text as v_scope,
    least(2000, greatest(20 * 16, 128))::integer as v_pool,
    coalesce(
      (select array_agg(f.following_id) from public.followers f where f.follower_id = s.v_uid),
      '{}'::uuid[]
    ) as v_following,
    coalesce(
      (select public.get_active_block_peer_ids() where s.v_uid = auth.uid()),
      '{}'::uuid[]
    ) as v_block_peers
  from session_ctx s
  where s.v_uid = auth.uid()
),
cand as (
  select kind, id, created_at
  from (
    select * from (
      select 'post'::text as kind, p.id, p.created_at
      from public.posts p, vars v
      where p.user_id is distinct from v.v_uid
        and not (p.user_id = any (v.v_block_peers))
        and (cardinality(v.v_following) = 0 or not (p.user_id = any (v.v_following)))
      order by p.created_at desc, p.id desc
      limit (select v.v_pool + 1 from vars v)
    ) t
    union all
    select * from (
      select 'profile_post'::text, pp.id, pp.created_at
      from public.profile_posts pp, vars v
      where pp.user_id is distinct from v.v_uid
        and not (pp.user_id = any (v.v_block_peers))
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
        and not (ap.user_id = any (v.v_block_peers))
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
        and not (r.user_id = any (v.v_block_peers))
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
    public._v2_feed_score(
      c.kind, c.id, c.created_at,
      public._v2_feed_effective_impressed_at(
        i.last_impressed_at, i.first_impressed_at,
        (select rank_frozen_at from vars)
      ),
      (select rank_frozen_at from vars),
      (select v_seed from vars)
    ) as score,
    public._v2_feed_effective_impressed_at(
      i.last_impressed_at, i.first_impressed_at,
      (select rank_frozen_at from vars)
    ) as effective
  from cand c
  cross join vars v
  left join public.feed_content_impressions i
    on i.viewer_id = v.v_uid
   and i.content_kind = c.kind
   and i.content_id = c.id
),
focus as (
  select score from scored where id = (select focus_post_id from vars)
)
select
  s.kind,
  s.id,
  round(s.score::numeric, 6) as score,
  s.effective is null as unseen_for_rank,
  round((s.score - (select score from focus))::numeric, 6) as score_minus_focus,
  s.score > (select score from focus) as beats_focus
from scored s
where s.effective is null
order by s.score desc
limit 15;

-- ── Part 6: Live rpc_v2 page order (paste session UUID from rank.bootstrap) ──
-- Replace BOTH session string literals below with the same UUID from iOS logs.
select
  t.ordinality as server_rn,
  elem ->> 'kind' as kind,
  (elem ->> 'id')::uuid as id,
  elem ->> 'created_at' as created_at
from jsonb_array_elements(
  public.rpc_v2_feed_bootstrap(
    'global',
    'all',
    20,
    null,
    'PASTE_RANK_BOOTSTRAP_SESSION_UUID_HERE',
    timestamptz '2026-11-29 07:55:15.589+00',
    null
  ) -> 'data' -> 'items'
) with ordinality as t(elem, ordinality)
order by t.ordinality;