-- P4-17 (forward-only): Realtime Broadcast topic parsers for membership RLS on realtime.messages.
-- Policies are applied manually on hosted Supabase (see supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql).
-- Production already applied P4-11 via 20261217120001; staging applied helpers under ledger name p4_17_realtime_topic_helpers.

create or replace function public.realtime_dm_conversation_id_from_topic(p_topic text)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when p_topic like 'messages-%'
      and length(p_topic) > 9
      and substring(p_topic from 10) ~* '^[0-9a-f-]{36}$'
    then substring(p_topic from 10)::uuid
    else null
  end;
$$;

revoke all on function public.realtime_dm_conversation_id_from_topic(text) from public;
grant execute on function public.realtime_dm_conversation_id_from_topic(text) to authenticated;

create or replace function public.realtime_typing_room_id_from_topic(p_topic text)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when p_topic like 'typing-room-%'
      and length(p_topic) > 12
      and substring(p_topic from 13) ~* '^[0-9a-f-]{36}$'
    then substring(p_topic from 13)::uuid
    else null
  end;
$$;

revoke all on function public.realtime_typing_room_id_from_topic(text) from public;
grant execute on function public.realtime_typing_room_id_from_topic(text) to authenticated;

comment on function public.realtime_dm_conversation_id_from_topic(text) is
  'P4-17: parse UUID from Realtime broadcast topic messages-{conversationId}.';
comment on function public.realtime_typing_room_id_from_topic(text) is
  'P4-17: parse UUID from Realtime broadcast topic typing-room-{roomId}.';