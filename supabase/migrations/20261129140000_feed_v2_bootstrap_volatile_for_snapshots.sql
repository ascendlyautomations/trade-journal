-- rpc_v2_feed_bootstrap was cloned from STABLE rpc_v1; repeat-exposure snapshots INSERT via
-- _v2_feed_rank_impression_count. PostgREST runs STABLE/IMMUTABLE RPCs in a read-only transaction
-- (PostgreSQL 25006) even on POST. Volatility-only fix — no body, grants, or ranking changes.

do $guard$
declare
  v_def text;
begin
  select pg_get_functiondef(p.oid)
    into v_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'rpc_v2_feed_bootstrap'
    and p.pronargs = 7
    and coalesce(p.prosecdef, false) = false
  order by p.oid
  limit 1;

  if v_def is null then
    raise exception 'rpc_v2_feed_bootstrap (7-arg security invoker) not found';
  end if;

  if position('feed_rotating_rank_repeat_exposure_v3' in v_def) = 0 then
    raise exception 'rpc_v2_feed_bootstrap missing feed_rotating_rank_repeat_exposure_v3 — apply 20261129130000 first';
  end if;
  raise notice 'feed_v2_bootstrap_volatile: patching rpc_v2_feed_bootstrap (7-arg)';
end;
$guard$;

alter function public.rpc_v2_feed_bootstrap(
  text,
  text,
  integer,
  text,
  text,
  timestamptz,
  text
) volatile;

do $verify$
begin
  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'rpc_v2_feed_bootstrap'
      and p.pronargs = 7
      and coalesce(p.prosecdef, false) = false
      and p.provolatile = 'v'
  ) then
    raise exception 'rpc_v2_feed_bootstrap (7-arg security invoker) must be VOLATILE after patch';
  end if;
end;
$verify$;

comment on function public.rpc_v2_feed_bootstrap(text, text, integer, text, text, timestamptz, text) is
  'Rotating feed bootstrap v2.2 — snapshot impression_count + repeat penalty. VOLATILE for PostgREST read-write tx. v1 unchanged.';

notify pgrst, 'reload schema';