-- WP-000C: supabase_realtime membership from production catalog (read-only MCP 2025-12-02).
-- Does not add tables absent from production (e.g. profile_post_likes per client policy).
\set ON_ERROR_STOP on

do $$
declare
  t text;
  tables constant text[] := array[
    'account_payout_entries',
    'achievement_post_comments',
    'achievement_posts',
    'comment_likes',
    'comments',
    'conversation_participants',
    'conversations',
    'follow_requests',
    'followers',
    'follows',
    'likes',
    'message_comments',
    'message_deletions',
    'message_likes',
    'message_reactions',
    'messages',
    'notifications',
    'posts',
    'profile_post_comments',
    'profile_posts',
    'profiles',
    'reel_comments',
    'reel_likes',
    'reels',
    'room_live_broadcast_hands',
    'room_live_broadcast_invitations',
    'room_live_broadcast_session_blocks',
    'room_live_broadcast_speaker_grants',
    'room_live_broadcasts',
    'room_message_reactions',
    'room_messages',
    'room_presence',
    'story_likes',
    'trade_comments',
    'trade_likes',
    'trader_daily_check_ins',
    'trades',
    'user_analytics_state'
  ];
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise exception 'supabase_realtime publication missing on staging branch';
  end if;

  foreach t in array tables loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

select 'wp000c_realtime_publication applied' as result;