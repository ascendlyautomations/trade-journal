-- P4-17 manual apply (Supabase hosted staging: vasclfbyzwlhngbiwiaq)
-- Run in Dashboard → SQL Editor as project owner / postgres role.
-- Prerequisite: public helpers already applied (realtime_*_from_topic functions).
-- After apply: Project Settings → Realtime → disable "Allow public access" for private channels.

alter table if exists realtime.messages enable row level security;

drop policy if exists realtime_typing_broadcast_select_members on realtime.messages;
create policy realtime_typing_broadcast_select_members
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and (
      (
        (select realtime.topic()) like 'typing-room-%'
        and public.is_active_room_member(
          public.realtime_typing_room_id_from_topic((select realtime.topic())),
          auth.uid()
        )
      )
      or (
        (select realtime.topic()) like 'messages-%'
        and public.is_conversation_participant_secure(
          public.realtime_dm_conversation_id_from_topic((select realtime.topic())),
          auth.uid()
        )
      )
    )
  );

drop policy if exists realtime_typing_broadcast_insert_members on realtime.messages;
create policy realtime_typing_broadcast_insert_members
  on realtime.messages
  for insert
  to authenticated
  with check (
    extension = 'broadcast'
    and (
      (
        (select realtime.topic()) like 'typing-room-%'
        and public.is_active_room_member(
          public.realtime_typing_room_id_from_topic((select realtime.topic())),
          auth.uid()
        )
      )
      or (
        (select realtime.topic()) like 'messages-%'
        and public.is_conversation_participant_secure(
          public.realtime_dm_conversation_id_from_topic((select realtime.topic())),
          auth.uid()
        )
      )
    )
  );

-- Verification (read-only):
-- select policyname from pg_policies where schemaname = 'realtime' and tablename = 'messages';