-- Project private media refs through DM message-row RPC (thread hydration / realtime).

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
    'private_media_bucket', m.private_media_bucket,
    'private_media_path', m.private_media_path,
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