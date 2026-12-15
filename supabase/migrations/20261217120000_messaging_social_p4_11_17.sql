-- P4-11: narrow private room metadata SELECT (invite deep links use rpc_v1_trade_room_invite_lookup).
-- P4-17: membership-authorized private Realtime typing channels (Broadcast extension).

-- =============================================================================
-- P4-11 — rooms_select_invite
-- =============================================================================

drop policy if exists "rooms_select_invite" on public.rooms;

create policy "rooms_select_invite"
  on public.rooms
  for select
  to authenticated
  using (
    owner_user_id = auth.uid()
    or public.is_active_room_member(id, auth.uid())
  );

comment on policy "rooms_select_invite" on public.rooms is
  'Owner/member room metadata only. Invite deep links must use rpc_v1_trade_room_invite_lookup(slug).';

-- =============================================================================
-- P4-17 — Realtime Broadcast typing (messages-{conversationId}, typing-room-{roomId})
-- =============================================================================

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

comment on policy realtime_typing_broadcast_select_members on realtime.messages is
  'P4-17: receive typing broadcasts only on DM/room topics where caller is an active participant/member.';
comment on policy realtime_typing_broadcast_insert_members on realtime.messages is
  'P4-17: send typing broadcasts only on authorized DM/room topics.';