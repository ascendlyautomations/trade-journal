-- WP-000C: keep outbound DB integrations inert on staging (schema parity, no prod secrets).
\set ON_ERROR_STOP on

-- Config tables: SELECT only for app roles; writes require superuser / PO-authorized staging wiring.
revoke insert, update, delete on private.livekit_outbox_processor_config from public, anon, authenticated, service_role;
revoke insert, update, delete on private.weekly_report_push_config from public, anon, authenticated, service_role;
grant select on private.livekit_outbox_processor_config to postgres, service_role;
grant select on private.weekly_report_push_config to postgres, service_role;

-- Prevent service-role/admin wiring of prod BFF URLs into private config via definer RPC.
revoke all on function public.set_weekly_report_push_config(text, text) from public;
revoke all on function public.set_weekly_report_push_config(text, text) from anon, authenticated, service_role;

-- Unschedule pg_cron if present (staging branch may lack pg_cron).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobid is not null;
  end if;
exception
  when undefined_table or undefined_function then
    null;
end $$;

-- Broker pulls remain off (idempotent with post-restore hardening).
update public.broker_integration_account_sync set auto_sync_enabled = false where auto_sync_enabled is true;
update public.broker_integration_connections set listener_status = 'stopped' where listener_status is distinct from 'stopped';

select 'wp000c_staging_integration_isolation applied' as result;