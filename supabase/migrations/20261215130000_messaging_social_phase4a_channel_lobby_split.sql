-- Phase 4A follow-up — DM RPC/RLS: conversation rows must not bypass via non-null channel (e.g. default 'random').

-- ---------------------------------------------------------------------------
-- is_conversation_participant_secure: only evaluate membership for auth.uid()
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

-- ---------------------------------------------------------------------------
-- P4-01 — DM message-row: lobby path only when conversation_id IS NULL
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

-- ---------------------------------------------------------------------------
-- RLS — lobby SELECT must not include conversation-scoped rows
-- ---------------------------------------------------------------------------

drop policy if exists "messages_select_lobby_authenticated" on public.messages;

create policy "messages_select_lobby_authenticated"
  on public.messages
  for select
  to authenticated
  using (
    conversation_id is null
    and channel is not null
  );

comment on policy "messages_select_lobby_authenticated" on public.messages is
  'Public lobby only — never rows with conversation_id set (avoids channel-default DM leak).';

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

-- ---------------------------------------------------------------------------
-- P4-05 — Preserve App Store block RPC signature; forbid arbitrary pair oracle
-- ---------------------------------------------------------------------------

create or replace function public.users_have_active_block(
  p_user_a uuid,
  p_user_b uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then false
    when auth.uid() is distinct from p_user_a and auth.uid() is distinct from p_user_b then false
    else exists (
      select 1
      from public.user_blocks ub
      where (ub.blocker_id = p_user_a and ub.blocked_id = p_user_b)
         or (ub.blocker_id = p_user_b and ub.blocked_id = p_user_a)
    )
  end;
$$;

revoke all on function public.users_have_active_block(uuid, uuid) from public;
grant execute on function public.users_have_active_block(uuid, uuid) to authenticated;