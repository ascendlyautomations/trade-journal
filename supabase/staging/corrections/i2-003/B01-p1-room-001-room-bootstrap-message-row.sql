-- I2-003 / B01 — P1-ROOM-001 Room message row read authorization
-- Class: Shared security correction (promote to supabase/migrations/ after PO approval).
-- Preserves: rpc signature, return shape, profile visibility predicate, nested bootstrap callers.
-- Authoritative read model: room_messages SELECT RLS + rpc_v1_room_bootstrap gate
--   (is_active_room_member OR can_read_trade_room_messages).
\set ON_ERROR_STOP on

BEGIN;

CREATE OR REPLACE FUNCTION public.rpc_v1_room_bootstrap_message_row(p_message_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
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
      SELECT jsonb_build_object(
        'username', pr.username,
        'avatar_url', pr.avatar_url
      )
      FROM public.profiles pr
      WHERE pr.id = m.user_id
    ),
    'room_message_reactions', coalesce(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', r.id,
            'message_id', r.message_id,
            'user_id', r.user_id,
            'reaction', r.reaction
          )
          ORDER BY r.created_at ASC, r.id ASC
        )
        FROM public.room_message_reactions r
        WHERE r.message_id = m.id
      ),
      '[]'::jsonb
    )
  )
  FROM public.room_messages m
  WHERE m.id = p_message_id
    AND (
      public.is_active_room_member(m.room_id, auth.uid())
      OR public.can_read_trade_room_messages(m.room_id)
    )
    AND public.profile_is_visible_to_viewer(m.user_id);
$$;

COMMENT ON FUNCTION public.rpc_v1_room_bootstrap_message_row(uuid) IS
  'Single room message projection for bootstrap/RTV. Requires active membership or public open-join read access; author must be visible to viewer.';

REVOKE ALL ON FUNCTION public.rpc_v1_room_bootstrap_message_row(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rpc_v1_room_bootstrap_message_row(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.rpc_v1_room_bootstrap_message_row(uuid) TO authenticated;

COMMIT;

-- Verification (requires I2-004 private-room message fixtures for full matrix):
-- Positive: active member fetches message in private room (expect row).
-- Positive: non-member, public open-join room (expect row).
-- Negative: non-member, private room (expect null / empty — same as missing id).
-- Negative: removed member (left_at set).
-- Negative: blocked author (profile_is_visible_to_viewer false).
-- npm run verify:c2-room-message-row (after fixture anchor exists).

-- Rollback containment (DO NOT deploy to prod — restores IDOR gap):
-- Replace WHERE clause with only profile_is_visible_to_viewer (pre-B01 state from 20261109143000).