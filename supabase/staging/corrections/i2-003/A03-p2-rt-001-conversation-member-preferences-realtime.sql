-- I2-003 / A03 — P2-RT-001 conversation_member_preferences realtime publication
-- Class: Staging configuration (idempotent; safe on production if table missing from publication).
-- RLS already restricts SELECT to user_id = auth.uid() — realtime cannot deliver other users' rows.
-- Forward migration 20261129170000 adds is_pinned column only; publication is separate.
\set ON_ERROR_STOP on

BEGIN;

ALTER TABLE public.conversation_member_preferences REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'conversation_member_preferences'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_member_preferences;
    END IF;
  END IF;
END $$;

COMMIT;

-- Verification (dual-session — manual / I2-004):
-- Device A: open conversation (read cursor advanced).
-- Device B: same user — unread badge / last_read_* updates on device A via dm-read channel.
-- Negative: user A realtime subscription must not receive user B preference rows (RLS).

-- Rollback:
-- ALTER PUBLICATION supabase_realtime DROP TABLE public.conversation_member_preferences;