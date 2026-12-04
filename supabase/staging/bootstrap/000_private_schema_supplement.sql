-- WP-000B staging supplement: production pg_dump was scoped to public + demo only.
-- Private schema DDL is referenced by application triggers/functions but omitted from export.
-- Sourced from repo migrations (no pg_cron schedules; no config rows; no production URLs).
\set ON_ERROR_STOP on

create schema if not exists private;

create table if not exists private.livekit_outbox_processor_config (
  id smallint primary key check (id = 1),
  bff_process_url text not null,
  bearer_secret text not null,
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table private.livekit_outbox_processor_config is
  'Single-row LiveKit outbox processor config (staging: leave empty; dispatch functions no-op without row).';

create table if not exists private.weekly_report_push_config (
  id smallint primary key check (id = 1),
  bff_url text not null,
  bearer_secret text not null,
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table private.weekly_report_push_config is
  'Single-row weekly report push config (staging: leave empty).';

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to postgres, service_role;
revoke all on table private.livekit_outbox_processor_config from public, anon, authenticated;
grant select on table private.livekit_outbox_processor_config to postgres, service_role;
revoke all on table private.weekly_report_push_config from public, anon, authenticated;
grant select on table private.weekly_report_push_config to postgres, service_role;

create or replace function private.livekit_outbox_http_dispatch(p_body jsonb)
returns bigint
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_url text;
  v_secret text;
  v_request_id bigint;
begin
  select c.bff_process_url, c.bearer_secret
  into v_url, v_secret
  from private.livekit_outbox_processor_config c
  where c.id = 1;

  if v_url is null or v_secret is null or length(trim(v_url)) = 0 then
    return null;
  end if;

  select net.http_post(
    url := trim(v_url),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    body := coalesce(p_body, '{}'::jsonb)
  )
  into v_request_id;

  return v_request_id;
end;
$$;

revoke all on function private.livekit_outbox_http_dispatch(jsonb) from public, anon, authenticated;

create or replace function private.trg_room_livekit_outbox_after_insert_dispatch()
returns trigger
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.livekit_outbox_http_dispatch(
    jsonb_build_object(
      'outboxId', new.id::text,
      'source', 'pg_trigger'
    )
  );
  return new;
end;
$$;

create or replace function private.livekit_outbox_cron_retry()
returns void
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.livekit_outbox_http_dispatch(
    jsonb_build_object('source', 'pg_cron')
  );
end;
$$;

revoke all on function private.livekit_outbox_cron_retry() from public, anon, authenticated;

create or replace function private.livekit_broadcast_disconnect_http_dispatch(p_body jsonb)
returns bigint
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_base_url text;
  v_secret text;
  v_url text;
  v_request_id bigint;
begin
  select c.bff_process_url, c.bearer_secret
  into v_base_url, v_secret
  from private.livekit_outbox_processor_config c
  where c.id = 1;

  if v_base_url is null or v_secret is null or length(trim(v_base_url)) = 0 then
    return null;
  end if;

  v_url := regexp_replace(trim(v_base_url), '/process-outbox/?$', '/process-broadcast-disconnect');

  select net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    body := coalesce(p_body, '{}'::jsonb)
  )
  into v_request_id;

  return v_request_id;
end;
$$;

revoke all on function private.livekit_broadcast_disconnect_http_dispatch(jsonb) from public, anon, authenticated;

create or replace function private.livekit_broadcast_disconnect_cron()
returns void
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.livekit_broadcast_disconnect_http_dispatch(
    jsonb_build_object('source', 'pg_cron')
  );
end;
$$;

revoke all on function private.livekit_broadcast_disconnect_cron() from public, anon, authenticated;

create or replace function private.weekly_report_push_http_dispatch()
returns bigint
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_url text;
  v_secret text;
  v_request_id bigint;
begin
  select c.bff_url, c.bearer_secret
  into v_url, v_secret
  from private.weekly_report_push_config c
  where c.id = 1;

  if v_url is null
    or v_secret is null
    or length(trim(v_url)) = 0
    or length(trim(v_secret)) = 0
  then
    return null;
  end if;

  select net.http_get(
    url := trim(v_url),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || trim(v_secret)
    ),
    timeout_milliseconds := 70000
  )
  into v_request_id;

  return v_request_id;
end;
$$;

revoke all on function private.weekly_report_push_http_dispatch() from public, anon, authenticated;

select 'private_schema_supplement applied' as result;