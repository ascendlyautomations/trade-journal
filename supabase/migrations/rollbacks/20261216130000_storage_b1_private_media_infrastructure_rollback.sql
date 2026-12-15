-- Rollback B1 private media (staging emergency).

drop function if exists public.rpc_v1_authorize_private_media_read(text, text, uuid, uuid);
drop function if exists public.rpc_v1_register_private_media_object(text, text, uuid, uuid, text);

drop policy if exists dm_attachments_storage_select on storage.objects;
drop policy if exists dm_attachments_storage_insert on storage.objects;
drop policy if exists dm_attachments_storage_update on storage.objects;
drop policy if exists dm_attachments_storage_delete on storage.objects;
drop policy if exists dm_audio_storage_select on storage.objects;
drop policy if exists dm_audio_storage_insert on storage.objects;
drop policy if exists dm_audio_storage_update on storage.objects;
drop policy if exists dm_audio_storage_delete on storage.objects;
drop policy if exists room_attachments_storage_select on storage.objects;
drop policy if exists room_attachments_storage_insert on storage.objects;
drop policy if exists room_attachments_storage_update on storage.objects;
drop policy if exists room_attachments_storage_delete on storage.objects;

drop function if exists public.room_private_attachment_storage_write_allowed(text);
drop function if exists public.room_private_attachment_storage_allowed(text);
drop function if exists public.dm_private_attachment_storage_write_allowed(text);
drop function if exists public.dm_private_attachment_storage_allowed(text);
drop function if exists public.private_media_object_path_valid(text, text, uuid, uuid, uuid);
drop function if exists public.private_media_uuid_head_valid(text);

drop table if exists public.private_media_objects;

alter table public.messages
  drop column if exists private_media_bucket,
  drop column if exists private_media_path;
alter table public.room_messages
  drop column if exists private_media_bucket,
  drop column if exists private_media_path;

-- Buckets left in place (objects may exist); set public=false unchanged.