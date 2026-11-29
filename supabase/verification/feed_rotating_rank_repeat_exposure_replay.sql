-- Offline replay: v2.1 (6-arg, count ignored) vs v2.2 (7-arg + impression_count).
-- Set timestamptz constants to match a production rank freeze; adjust as needed.

with params as (
  select
    timestamptz '2026-11-29 08:15:00+00' as frozen,
    'replay-session-seed'::text as seed
),
candidates as (
  select *
  from (
    values
      ('sticky_b78e', interval '8 hours', interval '1 microsecond', 37),
      ('runner_up', interval '10 hours', interval '1 microsecond', 6),
      ('mid_viewed', interval '24 hours', interval '2 hours', 12),
      ('stale_viewed', interval '24 hours', interval '96 hours', 12),
      ('brand_new_unseen', interval '1 hour', null::interval, 0)
  ) as t(label, age, since_view, impression_count)
),
scored as (
  select
    c.label,
    c.impression_count,
    p.frozen - c.age as created_at,
    case
      when c.since_view is null then null::timestamptz
      else p.frozen - c.since_view
    end as effective,
  (
    with age_h as (
      select greatest(0.0, extract(epoch from c.age) / 3600.0) as h
    ),
    view_h as (
      select greatest(
        0.0,
        coalesce(extract(epoch from c.since_view) / 3600.0, 0.0)
      ) as h
    )
    select
      24.0 * exp(-(select h from age_h) / 72.0)
      + case when c.since_view is null then 30.0 else 0.0 end
      - case
          when c.since_view is null then 0.0
          else 50.0 * exp(-(select h from view_h) / 36.0)
        end
  ) as score_v21_legacy,
    public._v2_feed_score(
      'post',
      ('00000000-0000-4000-8000-' || lpad(to_hex(hashtext(c.label)), 12, '0'))::uuid,
      p.frozen - c.age,
      case
        when c.since_view is null then null::timestamptz
        else p.frozen - c.since_view
      end,
      p.frozen,
      p.seed,
      case when c.since_view is null then null else c.impression_count end
    ) as score_v22
  from candidates c
  cross join params p
)
select
  label,
  impression_count,
  round(score_v21_legacy::numeric, 4) as before_score,
  round(score_v22::numeric, 4) as after_score,
  rank() over (order by score_v21_legacy desc) as rank_before,
  rank() over (order by score_v22 desc) as rank_after
from scored
order by rank_after;