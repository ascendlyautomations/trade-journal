-- B2 synthetic / service-only media reference migration helpers.
-- Does not weaken room_messages_before_update_guard for normal clients.

-- Audit log (service-role readable; no client policies)
create table if not exists public.b2_private_media_migration_audit (
  id uuid primary key default gen_random_uuid(),
  run_id text not null,
  table_name text not null check (table_name in ('messages', 'room_messages')),
  row_id uuid not null,
  action text not null check (action in ('apply', 'rollback')),
  fixture_tag text not null,
  old_image_url text,
  old_audio_url text,
  old_private_media_bucket text,
  old_private_media_path text,
  new_private_media_bucket text,
  new_private_media_path text,
  created_at timestamptz not null default now()
);

create index if not exists b2_private_media_migration_audit_run_idx
  on public.b2_private_media_migration_audit (run_id, created_at desc);

alter table public.b2_private_media_migration_audit enable row level security;

drop policy if exists b2_private_media_migration_audit_none on public.b2_private_media_migration_audit;
create policy b2_private_media_migration_audit_none
  on public.b2_private_media_migration_audit for all to authenticated using (false);

comment on table public.b2_private_media_migration_audit is
  'Service-role audit for B2 synthetic/production media ref migrations.';

-- room_messages_before_update_guard is NOT modified here.
-- Service-only RPCs temporarily disable that trigger for scoped media-ref updates.

create or replace function public.rpc_v1_b2_apply_room_message_private_media_ref(
  p_message_id uuid,
  p_run_id text,
  p_fixture_tag text,
  p_bucket text,
  p_path text,
  p_clear_image_url boolean default true,
  p_clear_audio_url boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.room_messages%rowtype;
  v_tag text := trim(coalesce(p_fixture_tag, ''));
  v_run text := trim(coalesce(p_run_id, ''));
begin
  if v_run = '' or v_tag = '' or v_tag <> 'b2-synthetic-' || v_run then
    raise exception 'b2_invalid_fixture_tag' using errcode = '22023';
  end if;

  if p_bucket is null or p_path is null or p_bucket <> 'room-attachments' then
    raise exception 'b2_invalid_destination' using errcode = '22023';
  end if;

  select * into v_row from public.room_messages where id = p_message_id for update;
  if not found then
    raise exception 'b2_message_not_found' using errcode = 'P0002';
  end if;

  if v_row.content not like '%' || v_tag || '%' then
    raise exception 'b2_fixture_tag_mismatch' using errcode = '42501';
  end if;

  if v_row.private_media_bucket = p_bucket and v_row.private_media_path = p_path then
    return jsonb_build_object('status', 'idempotent', 'message_id', p_message_id);
  end if;

  if not exists (
    select 1 from public.private_media_objects o
    where o.bucket = p_bucket and o.object_path = p_path and o.room_id = v_row.room_id
  ) then
    raise exception 'b2_registry_missing' using errcode = 'P0001';
  end if;

  insert into public.b2_private_media_migration_audit (
    run_id, table_name, row_id, action, fixture_tag,
    old_image_url, old_audio_url, old_private_media_bucket, old_private_media_path,
    new_private_media_bucket, new_private_media_path
  ) values (
    v_run, 'room_messages', p_message_id, 'apply', v_tag,
    v_row.image_url, v_row.audio_url, v_row.private_media_bucket, v_row.private_media_path,
    p_bucket, p_path
  );

  begin
    alter table public.room_messages disable trigger room_messages_before_update_guard;

    update public.room_messages
    set
      private_media_bucket = p_bucket,
      private_media_path = p_path,
      image_url = case when p_clear_image_url then null else image_url end,
      audio_url = case when p_clear_audio_url then null else audio_url end
    where id = p_message_id
      and room_id = v_row.room_id
      and user_id = v_row.user_id
      and content = v_row.content
      and created_at = v_row.created_at;

    alter table public.room_messages enable trigger room_messages_before_update_guard;
  exception
    when others then
      alter table public.room_messages enable trigger room_messages_before_update_guard;
      raise;
  end;

  return jsonb_build_object('status', 'applied', 'message_id', p_message_id);
end;
$$;

create or replace function public.rpc_v1_b2_rollback_room_message_private_media_ref(
  p_message_id uuid,
  p_run_id text,
  p_fixture_tag text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.room_messages%rowtype;
  v_audit public.b2_private_media_migration_audit%rowtype;
  v_tag text := trim(coalesce(p_fixture_tag, ''));
  v_run text := trim(coalesce(p_run_id, ''));
begin
  if v_run = '' or v_tag = '' or v_tag <> 'b2-synthetic-' || v_run then
    raise exception 'b2_invalid_fixture_tag' using errcode = '22023';
  end if;

  select * into v_row from public.room_messages where id = p_message_id for update;
  if not found then
    raise exception 'b2_message_not_found' using errcode = 'P0002';
  end if;

  select * into v_audit
  from public.b2_private_media_migration_audit
  where row_id = p_message_id
    and run_id = v_run
    and action = 'apply'
  order by created_at desc
  limit 1;

  if not found then
    return jsonb_build_object('status', 'noop', 'message_id', p_message_id);
  end if;

  insert into public.b2_private_media_migration_audit (
    run_id, table_name, row_id, action, fixture_tag,
    old_image_url, old_audio_url, old_private_media_bucket, old_private_media_path,
    new_private_media_bucket, new_private_media_path
  ) values (
    v_run, 'room_messages', p_message_id, 'rollback', v_tag,
    v_row.image_url, v_row.audio_url, v_row.private_media_bucket, v_row.private_media_path,
    v_audit.old_private_media_bucket, v_audit.old_private_media_path
  );

  begin
    alter table public.room_messages disable trigger room_messages_before_update_guard;

    update public.room_messages
    set
      private_media_bucket = v_audit.old_private_media_bucket,
      private_media_path = v_audit.old_private_media_path,
      image_url = v_audit.old_image_url,
      audio_url = v_audit.old_audio_url
    where id = p_message_id
      and room_id = v_row.room_id
      and user_id = v_row.user_id
      and content = v_row.content
      and created_at = v_row.created_at;

    alter table public.room_messages enable trigger room_messages_before_update_guard;
  exception
    when others then
      alter table public.room_messages enable trigger room_messages_before_update_guard;
      raise;
  end;

  return jsonb_build_object('status', 'rolled_back', 'message_id', p_message_id);
end;
$$;

revoke all on function public.rpc_v1_b2_apply_room_message_private_media_ref(
  uuid, text, text, text, text, boolean, boolean
) from public;
revoke all on function public.rpc_v1_b2_rollback_room_message_private_media_ref(uuid, text, text) from public;
grant execute on function public.rpc_v1_b2_apply_room_message_private_media_ref(
  uuid, text, text, text, text, boolean, boolean
) to service_role;
grant execute on function public.rpc_v1_b2_rollback_room_message_private_media_ref(uuid, text, text) to service_role;