-- B1: Private DM / room media buckets, registry, signing RPCs. Feature flag enforced in app layer.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'dm-attachments',
    'dm-attachments',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
  ),
  (
    'dm-audio',
    'dm-audio',
    false,
    5242880,
    array['audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/aac']
  ),
  (
    'room-attachments',
    'room-attachments',
    false,
    15728640,
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'audio/mp4', 'audio/mpeg']
  )
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

alter table public.messages
  add column if not exists private_media_bucket text,
  add column if not exists private_media_path text;

alter table public.room_messages
  add column if not exists private_media_bucket text,
  add column if not exists private_media_path text;

comment on column public.messages.private_media_bucket is
  'When set with private_media_path, media is in a private bucket; clients must sign at read time (no signed URL stored).';
comment on column public.messages.private_media_path is
  'Object path within private_media_bucket.';

create table if not exists public.private_media_objects (
  id uuid primary key default gen_random_uuid(),
  bucket text not null,
  object_path text not null,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete set null,
  room_id uuid references public.rooms (id) on delete set null,
  message_id uuid,
  content_type text,
  created_at timestamptz not null default now(),
  constraint private_media_objects_bucket_path_unique unique (bucket, object_path),
  constraint private_media_objects_bucket_allowed check (
    bucket = any (array['dm-attachments', 'dm-audio', 'room-attachments']::text[])
  ),
  constraint private_media_objects_scope check (
    conversation_id is not null or room_id is not null
  )
);

create index if not exists private_media_objects_conversation_idx
  on public.private_media_objects (conversation_id);
create index if not exists private_media_objects_room_idx
  on public.private_media_objects (room_id);

alter table public.private_media_objects enable row level security;

drop policy if exists private_media_objects_select_none on public.private_media_objects;
create policy private_media_objects_select_none
  on public.private_media_objects for select to authenticated using (false);

revoke all on table public.private_media_objects from anon, authenticated;
grant select, insert, update, delete on table public.private_media_objects to service_role;

create or replace function public.private_media_uuid_head_valid(p_text text)
returns boolean
language sql
immutable
as $$
  select p_text ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$';
$$;

create or replace function public.private_media_object_path_valid(
  p_bucket text,
  p_path text,
  p_owner uuid,
  p_conversation_id uuid,
  p_room_id uuid
)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  parts text[];
  head text;
  owner_seg text;
begin
  if p_path is null or btrim(p_path) = '' then
    return false;
  end if;
  parts := storage.foldername(p_path);
  -- storage.foldername returns directory segments only (filename excluded).
  if array_length(parts, 1) is distinct from 3 then
    return false;
  end if;
  head := parts[1];
  owner_seg := parts[2];
  if owner_seg::uuid is distinct from p_owner then
    return false;
  end if;
  if p_bucket in ('dm-attachments', 'dm-audio') then
    if p_conversation_id is null then
      return false;
    end if;
    return head::uuid = p_conversation_id and public.private_media_uuid_head_valid(head);
  end if;
  if p_bucket = 'room-attachments' then
    if p_room_id is null then return false; end if;
    return head::uuid = p_room_id and public.private_media_uuid_head_valid(head);
  end if;
  return false;
end;
$$;

create or replace function public.dm_private_attachment_storage_allowed(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from (select (storage.foldername(p_object_name))[1] as conv) x
    where public.private_media_uuid_head_valid(x.conv)
      and public.is_conversation_participant_secure(x.conv::uuid, auth.uid())
  );
$$;

create or replace function public.dm_private_attachment_storage_write_allowed(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from (
      select
        (storage.foldername(p_object_name))[1] as conv,
        (storage.foldername(p_object_name))[2] as owner_seg
    ) x
    where public.private_media_uuid_head_valid(x.conv)
      and x.owner_seg = auth.uid()::text
      and public.is_conversation_participant_secure(x.conv::uuid, auth.uid())
      and not guest_session_is_read_only()
  );
$$;

create or replace function public.room_private_attachment_storage_allowed(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from (select (storage.foldername(p_object_name))[1] as rid) x
    where public.private_media_uuid_head_valid(x.rid)
      and public.is_active_room_member(x.rid::uuid, auth.uid())
  );
$$;

create or replace function public.room_private_attachment_storage_write_allowed(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from (
      select
        (storage.foldername(p_object_name))[1] as rid,
        (storage.foldername(p_object_name))[2] as owner_seg
    ) x
    where public.private_media_uuid_head_valid(x.rid)
      and x.owner_seg = auth.uid()::text
      and public.is_active_room_member(x.rid::uuid, auth.uid())
      and not guest_session_is_read_only()
  );
$$;

-- dm-attachments
drop policy if exists dm_attachments_storage_select on storage.objects;
create policy dm_attachments_storage_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'dm-attachments'
    and public.dm_private_attachment_storage_allowed(name)
  );

drop policy if exists dm_attachments_storage_insert on storage.objects;
create policy dm_attachments_storage_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'dm-attachments'
    and public.dm_private_attachment_storage_write_allowed(name)
  );

drop policy if exists dm_attachments_storage_update on storage.objects;
create policy dm_attachments_storage_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'dm-attachments'
    and public.dm_private_attachment_storage_write_allowed(name)
  )
  with check (
    bucket_id = 'dm-attachments'
    and public.dm_private_attachment_storage_write_allowed(name)
  );

drop policy if exists dm_attachments_storage_delete on storage.objects;
create policy dm_attachments_storage_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'dm-attachments'
    and public.dm_private_attachment_storage_write_allowed(name)
  );

-- dm-audio (same conversation membership)
drop policy if exists dm_audio_storage_select on storage.objects;
create policy dm_audio_storage_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'dm-audio'
    and public.dm_private_attachment_storage_allowed(name)
  );

drop policy if exists dm_audio_storage_insert on storage.objects;
create policy dm_audio_storage_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'dm-audio'
    and public.dm_private_attachment_storage_write_allowed(name)
  );

drop policy if exists dm_audio_storage_update on storage.objects;
create policy dm_audio_storage_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'dm-audio'
    and public.dm_private_attachment_storage_write_allowed(name)
  )
  with check (
    bucket_id = 'dm-audio'
    and public.dm_private_attachment_storage_write_allowed(name)
  );

drop policy if exists dm_audio_storage_delete on storage.objects;
create policy dm_audio_storage_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'dm-audio'
    and public.dm_private_attachment_storage_write_allowed(name)
  );

-- room-attachments
drop policy if exists room_attachments_storage_select on storage.objects;
create policy room_attachments_storage_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'room-attachments'
    and public.room_private_attachment_storage_allowed(name)
  );

drop policy if exists room_attachments_storage_insert on storage.objects;
create policy room_attachments_storage_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'room-attachments'
    and public.room_private_attachment_storage_write_allowed(name)
  );

drop policy if exists room_attachments_storage_update on storage.objects;
create policy room_attachments_storage_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'room-attachments'
    and public.room_private_attachment_storage_write_allowed(name)
  )
  with check (
    bucket_id = 'room-attachments'
    and public.room_private_attachment_storage_write_allowed(name)
  );

drop policy if exists room_attachments_storage_delete on storage.objects;
create policy room_attachments_storage_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'room-attachments'
    and public.room_private_attachment_storage_write_allowed(name)
  );

create or replace function public.rpc_v1_register_private_media_object(
  p_bucket text,
  p_path text,
  p_conversation_id uuid default null,
  p_room_id uuid default null,
  p_content_type text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if guest_session_is_read_only() then
    raise exception 'guest_readonly' using errcode = '42501';
  end if;
  if p_bucket not in ('dm-attachments', 'dm-audio', 'room-attachments') then
    raise exception 'invalid bucket' using errcode = '22023';
  end if;
  if not public.private_media_object_path_valid(
    p_bucket, p_path, v_uid, p_conversation_id, p_room_id
  ) then
    raise exception 'invalid path' using errcode = '22023';
  end if;
  if p_bucket in ('dm-attachments', 'dm-audio') then
    if not public.is_conversation_participant_secure(p_conversation_id, v_uid) then
      raise exception 'not a conversation participant' using errcode = '42501';
    end if;
  else
    if not public.is_active_room_member(p_room_id, v_uid) then
      raise exception 'not a room member' using errcode = '42501';
    end if;
  end if;

  insert into public.private_media_objects (
    bucket, object_path, owner_user_id, conversation_id, room_id, content_type
  )
  values (
    p_bucket, p_path, v_uid, p_conversation_id, p_room_id, nullif(btrim(p_content_type), '')
  )
  on conflict (bucket, object_path) do update set
    content_type = coalesce(excluded.content_type, private_media_objects.content_type)
  returning id into v_id;

  return v_id;
end;
$$;

comment on function public.rpc_v1_register_private_media_object(text, text, uuid, uuid, text) is
  'Register a private media object after storage upload. Path shape: {scopeId}/{ownerUserId}/{fileId}.ext';

revoke all on function public.rpc_v1_register_private_media_object(text, text, uuid, uuid, text) from public;
grant execute on function public.rpc_v1_register_private_media_object(text, text, uuid, uuid, text) to authenticated;

-- Signing returns metadata only; clients use createSignedUrl with user JWT or BFF mints URL.
create or replace function public.rpc_v1_authorize_private_media_read(
  p_bucket text,
  p_path text,
  p_conversation_id uuid default null,
  p_room_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.private_media_objects%rowtype;
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if p_bucket not in ('dm-attachments', 'dm-audio', 'room-attachments') then
    raise exception 'invalid bucket' using errcode = '22023';
  end if;

  select * into v_row
  from public.private_media_objects o
  where o.bucket = p_bucket and o.object_path = p_path;

  if not found then
    raise exception 'unknown object' using errcode = '42501';
  end if;

  if p_bucket in ('dm-attachments', 'dm-audio') then
    if not public.is_conversation_participant_secure(coalesce(p_conversation_id, v_row.conversation_id), v_uid) then
      raise exception 'not a conversation participant' using errcode = '42501';
    end if;
  else
    if not public.is_active_room_member(coalesce(p_room_id, v_row.room_id), v_uid) then
      raise exception 'not a room member' using errcode = '42501';
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'bucket', v_row.bucket,
    'path', v_row.object_path,
    'expires_in', 900
  );
end;
$$;

revoke all on function public.rpc_v1_authorize_private_media_read(text, text, uuid, uuid) from public;
grant execute on function public.rpc_v1_authorize_private_media_read(text, text, uuid, uuid) to authenticated;