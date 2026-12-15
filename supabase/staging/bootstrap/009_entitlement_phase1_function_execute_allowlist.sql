-- Replaces the blanket GRANT in 007_p2_001_staging_api_hardening.sql (line 92).
-- Staging only (vasclfbyzwlhngbiwiaq). Idempotent when entitlement_security_phase1 migration applied.
\set ON_ERROR_STOP on

\echo 'Applying entitlement phase 1 function EXECUTE allowlist (replaces 007 GRANT EXECUTE ON ALL)...'

-- If the forward migration has not been applied yet, this still removes the 007 blanket grant
-- and reconciles using the same denylist helpers defined in entitlement_security_phase1.

do $$
begin
  if to_regprocedure('public.entitlement_phase1_function_authenticated_denied(text)') is null then
    raise exception 'Missing entitlement_phase1 helpers — apply migration 20261213120000_entitlement_security_phase1 first';
  end if;
end $$;

do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig, p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);

    if not public.entitlement_phase1_function_authenticated_denied(r.proname) then
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;

    if public.entitlement_phase1_function_anon_allowed(r.proname) then
      execute format('grant execute on function %s to anon', r.sig);
    end if;
  end loop;
end $$;

select 'entitlement_phase1_function_execute_allowlist applied' as result;