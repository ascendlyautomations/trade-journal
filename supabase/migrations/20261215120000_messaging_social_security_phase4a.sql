-- Phase 4A — Messaging & social authorization (participant gates, room hardening).

-- ---------------------------------------------------------------------------
-- P4-03 — Participant gate helper (must exist before RPC/policy DDL references it)
-- ---------------------------------------------------------------------------

create or replace function public.is_conversation_participant_secure(
  p_conversation_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then false
    when p_user_id is distinct from auth.uid() then false
    else exists (
      select 1
      from public.conversation_participants cp
      where cp.conversation_id = p_conversation_id
        and cp.user_id = p_user_id
    )
  end;
$$;

revoke all on function public.is_conversation_participant_secure(uuid, uuid) from public;
grant execute on function public.is_conversation_participant_secure(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- P4-01 / P4-18 — DM message-row RPC participant authorization
-- ---------------------------------------------------------------------------

create or replace function public.rpc_v1_conversation_thread_message_row(p_message_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', m.id,
    'conversation_id', m.conversation_id,
    'sender_id', m.sender_id,
    'sender_anonymized', coalesce(m.sender_anonymized, false),
    'content', m.content,
    'created_at', case
      when m.created_at is null then null
      else to_char(timezone('utc', m.created_at), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    end,
    'seen_by', coalesce(m.seen_by, '{}'::uuid[]),
    'type', m.type,
    'trade_id', m.trade_id,
    'post_id', m.post_id,
    'profile_post_id', m.profile_post_id,
    'achievement_post_id', m.achievement_post_id,
    'reel_id', m.reel_id,
    'parent_message_id', m.parent_message_id,
    'deleted_for_everyone', coalesce(m.deleted_for_everyone, false),
    'image_url', m.image_url,
    'audio_url', m.audio_url,
    'audio_duration_ms', m.audio_duration_ms,
    'is_system', coalesce(m.is_system, false),
    'profiles', case
      when m.sender_id is null then null
      else (
        select jsonb_build_object(
          'username', pr.username,
          'avatar_url', pr.avatar_url
        )
        from public.profiles pr
        where pr.id = m.sender_id
      )
    end,
    'message_reactions', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', r.id,
            'message_id', r.message_id,
            'user_id', r.user_id,
            'reaction', r.reaction
          )
          order by r.created_at asc, r.id asc
        )
        from public.message_reactions r
        where r.message_id = m.id
      ),
      '[]'::jsonb
    )
  )
  from public.messages m
  where m.id = p_message_id
    and auth.uid() is not null
    and not public.guest_session_is_read_only()
    and (
      (
        m.conversation_id is not null
        and public.is_conversation_participant_secure(m.conversation_id, auth.uid())
      )
      or (
        m.conversation_id is null
        and m.channel is not null
      )
    );
$$;

comment on function public.rpc_v1_conversation_thread_message_row(uuid) is
  'Thread/RTV projection: participant for conversation rows; lobby only when conversation_id is null.';

revoke all on function public.rpc_v1_conversation_thread_message_row(uuid) from public;
revoke execute on function public.rpc_v1_conversation_thread_message_row(uuid) from anon;
grant execute on function public.rpc_v1_conversation_thread_message_row(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- P4-10 — Room message-row RPC (canonical B01)
-- ---------------------------------------------------------------------------

create or replace function public.rpc_v1_room_bootstrap_message_row(p_message_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', m.id,
    'room_id', m.room_id,
    'user_id', m.user_id,
    'seen_by', coalesce(m.seen_by, '[]'::jsonb),
    'pinned', coalesce(m.pinned, false),
    'section_id', m.section_id,
    'parent_message_id', m.parent_message_id,
    'type', m.type,
    'trade_id', m.trade_id,
    'content', m.content,
    'image_url', m.image_url,
    'audio_url', m.audio_url,
    'audio_duration_ms', m.audio_duration_ms,
    'created_at', case
      when m.created_at is null then null
      else to_char(timezone('utc', m.created_at), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    end,
    'trades', case
      when m.trade_id is null then null
      else jsonb_build_object('id', m.trade_id)
    end,
    'profiles', (
      select jsonb_build_object(
        'username', pr.username,
        'avatar_url', pr.avatar_url
      )
      from public.profiles pr
      where pr.id = m.user_id
    ),
    'room_message_reactions', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', r.id,
            'message_id', r.message_id,
            'user_id', r.user_id,
            'reaction', r.reaction
          )
          order by r.created_at asc, r.id asc
        )
        from public.room_message_reactions r
        where r.message_id = m.id
      ),
      '[]'::jsonb
    )
  )
  from public.room_messages m
  where m.id = p_message_id
    and (
      public.is_active_room_member(m.room_id, auth.uid())
      or public.can_read_trade_room_messages(m.room_id)
    )
    and public.profile_is_visible_to_viewer(m.user_id);
$$;

comment on function public.rpc_v1_room_bootstrap_message_row(uuid) is
  'Room message projection. Requires membership or public open-join read; author visible to viewer.';

revoke all on function public.rpc_v1_room_bootstrap_message_row(uuid) from public;
revoke execute on function public.rpc_v1_room_bootstrap_message_row(uuid) from anon;
grant execute on function public.rpc_v1_room_bootstrap_message_row(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- P4-03 — Former participants: SELECT only while still a participant (lobby unchanged)
-- ---------------------------------------------------------------------------

drop policy if exists "messages_select_conversation_participant" on public.messages;

create policy "messages_select_conversation_participant"
  on public.messages
  for select
  to authenticated
  using (
    conversation_id is not null
    and public.is_conversation_participant_secure(conversation_id, auth.uid())
  );

drop policy if exists "messages_select_own" on public.messages;

create policy "messages_select_own"
  on public.messages
  for select
  to authenticated
  using (
    (
      conversation_id is null
      and channel is not null
      and (sender_id = auth.uid() or user_id = auth.uid())
    )
    or (
      conversation_id is not null
      and (sender_id = auth.uid() or user_id = auth.uid())
      and public.is_conversation_participant_secure(conversation_id, auth.uid())
    )
  );

comment on policy "messages_select_own" on public.messages is
  'Author read for lobby or active conversation membership (leave group removes participant access).';

-- ---------------------------------------------------------------------------
-- P4-05 — Block oracle: caller-scoped peer check only
-- ---------------------------------------------------------------------------

create or replace function public.users_have_active_block_with_peer(p_peer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null or p_peer_id is null then false
    when auth.uid() = p_peer_id then false
    else public.users_have_active_block(auth.uid(), p_peer_id)
  end;
$$;

comment on function public.users_have_active_block_with_peer(uuid) is
  'Bidirectional block check between auth.uid() and p_peer_id (no arbitrary pair oracle).';

revoke all on function public.users_have_active_block_with_peer(uuid) from public;
grant execute on function public.users_have_active_block_with_peer(uuid) to authenticated;

-- Replaced in 20261215130000: users_have_active_block retains EXECUTE with caller-in-pair guard (App Store RPC).

-- ---------------------------------------------------------------------------
-- P4-06 — System message insert gate (leave-group RPC sets session marker)
-- ---------------------------------------------------------------------------

create or replace function public.messages_before_insert_system_guard()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if coalesce(new.is_system, false) is not true then
    return new;
  end if;

  if coalesce(current_setting('app.allow_system_message', true), '') = '1' then
    return new;
  end if;

  raise exception 'system messages require authorized server path'
    using errcode = '42501';
end;
$$;

drop trigger if exists messages_before_insert_system_guard on public.messages;

create trigger messages_before_insert_system_guard
  before insert on public.messages
  for each row
  execute function public.messages_before_insert_system_guard();

create or replace function public.rpc_v1_leave_group_conversation(p_conversation_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_deleted int;
  v_display text;
  v_content text;
begin
  if v_uid is null then
    raise exception 'Not authenticated'
      using errcode = '28000';
  end if;

  if public.guest_session_is_read_only() then
    raise exception 'Guest sessions cannot leave conversations'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.conversations c
    where c.id = p_conversation_id
      and coalesce(c.is_group, false) is true
  ) then
    raise exception 'Not a group conversation'
      using errcode = 'P0001';
  end if;

  if not public.is_conversation_participant(p_conversation_id, v_uid) then
    return jsonb_build_object('status', 'already_left');
  end if;

  perform pg_advisory_xact_lock(
    hashtext('leave_group:' || p_conversation_id::text || ':' || v_uid::text)
  );

  select coalesce(nullif(trim(p.username), ''), 'Someone')
    into v_display
  from public.profiles p
  where p.id = v_uid;

  if v_display is null then
    v_display := 'Someone';
  end if;

  v_content := v_display || ' left the group';

  delete from public.conversation_participants cp
  where cp.conversation_id = p_conversation_id
    and cp.user_id = v_uid;

  get diagnostics v_deleted = row_count;

  if v_deleted = 0 then
    return jsonb_build_object('status', 'already_left');
  end if;

  perform set_config('app.allow_system_message', '1', true);

  insert into public.messages (
    conversation_id,
    content,
    sender_id,
    is_system,
    channel
  )
  values (
    p_conversation_id,
    v_content,
    null,
    true,
    null
  );

  return jsonb_build_object('status', 'left');
end;
$$;

-- ---------------------------------------------------------------------------
-- P4-07 — Linked social content shares (owner-only attachment IDs)
-- ---------------------------------------------------------------------------

create or replace function public.messages_assert_linked_content_share_allowed(
  p_sender_id uuid,
  p_post_id uuid,
  p_profile_post_id uuid,
  p_achievement_post_id uuid,
  p_reel_id uuid
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if p_post_id is null
     and p_profile_post_id is null
     and p_achievement_post_id is null
     and p_reel_id is null then
    return;
  end if;

  if p_sender_id is null or p_sender_id is distinct from auth.uid() then
    raise exception 'linked content share requires authenticated sender'
      using errcode = '42501';
  end if;

  if p_post_id is not null
     and not exists (
       select 1 from public.posts p
       where p.id = p_post_id and p.user_id = auth.uid()
     ) then
    raise exception 'you can only share posts you own'
      using errcode = '42501';
  end if;

  if p_profile_post_id is not null
     and not exists (
       select 1 from public.profile_posts pp
       where pp.id = p_profile_post_id and pp.user_id = auth.uid()
     ) then
    raise exception 'you can only share profile posts you own'
      using errcode = '42501';
  end if;

  if p_achievement_post_id is not null
     and not exists (
       select 1 from public.achievement_posts ap
       where ap.id = p_achievement_post_id and ap.user_id = auth.uid()
     ) then
    raise exception 'you can only share achievement posts you own'
      using errcode = '42501';
  end if;

  if p_reel_id is not null
     and not exists (
       select 1 from public.reels r
       where r.id = p_reel_id and r.user_id = auth.uid()
     ) then
    raise exception 'you can only share reels you own'
      using errcode = '42501';
  end if;
end;
$$;

create or replace function public.messages_before_insert_linked_content_guard()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  perform public.messages_assert_linked_content_share_allowed(
    new.sender_id,
    new.post_id,
    new.profile_post_id,
    new.achievement_post_id,
    new.reel_id
  );
  return new;
end;
$$;

drop trigger if exists messages_before_insert_linked_content_guard on public.messages;

create trigger messages_before_insert_linked_content_guard
  before insert on public.messages
  for each row
  execute function public.messages_before_insert_linked_content_guard();

-- ---------------------------------------------------------------------------
-- P4-12 — Room message UPDATE fail-closed for non-members
-- ---------------------------------------------------------------------------

create or replace function public.room_messages_before_update_guard()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if tg_op <> 'UPDATE' then
    return new;
  end if;

  if old.user_id = auth.uid() then
    if old.pinned is distinct from new.pinned
       and not public.can_manage_trade_room(new.room_id, auth.uid()) then
      raise exception 'only room owner may change pinned';
    end if;
    return new;
  end if;

  if public.can_manage_trade_room(new.room_id, auth.uid()) then
    if old.room_id is distinct from new.room_id
       or old.user_id is distinct from new.user_id
       or old.content is distinct from new.content
       or old.image_url is distinct from new.image_url
       or old.trade_id is distinct from new.trade_id
       or old.section_id is distinct from new.section_id
       or old.type is distinct from new.type
       or old.pinned_trade_id is distinct from new.pinned_trade_id
       or old.created_at is distinct from new.created_at
    then
      raise exception 'room owner may only pin or mark seen on others'' messages';
    end if;
    return new;
  end if;

  if public.is_active_room_member(new.room_id, auth.uid()) then
    if old.room_id is distinct from new.room_id
       or old.user_id is distinct from new.user_id
       or old.content is distinct from new.content
       or old.image_url is distinct from new.image_url
       or old.trade_id is distinct from new.trade_id
       or old.section_id is distinct from new.section_id
       or old.type is distinct from new.type
       or old.pinned is distinct from new.pinned
       or old.pinned_trade_id is distinct from new.pinned_trade_id
       or old.created_at is distinct from new.created_at
    then
      raise exception 'members may only update seen_by on others'' messages';
    end if;
    return new;
  end if;

  raise exception 'room_message_update_denied: not an active room member'
    using errcode = '42501';
end;
$$;

-- ---------------------------------------------------------------------------
-- P4-13 — Banned users cannot insert room messages
-- ---------------------------------------------------------------------------

drop policy if exists "room_messages_insert_member" on public.room_messages;

create policy "room_messages_insert_member"
  on public.room_messages
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and public.is_active_room_member(room_id, auth.uid())
    and not exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and coalesce(p.is_banned, false)
    )
    and public.room_message_insert_allowed(
      room_id,
      section_id,
      auth.uid(),
      type,
      trade_id,
      image_url,
      audio_url
    )
  );

-- ---------------------------------------------------------------------------
-- P4-09 — DM push notify idempotency ledger (service-role only)
-- ---------------------------------------------------------------------------

create table if not exists public.dm_push_notify_ledger (
  message_id uuid primary key references public.messages (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.dm_push_notify_ledger enable row level security;

revoke all on table public.dm_push_notify_ledger from anon, authenticated;