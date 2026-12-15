-- B1 follow-up: storage.foldername() excludes the filename; paths use 3 folder segments.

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