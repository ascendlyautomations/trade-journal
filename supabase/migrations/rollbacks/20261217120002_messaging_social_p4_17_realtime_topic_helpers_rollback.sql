-- Rollback P4-17 helper functions only. Does not drop realtime.messages policies (manual owner).
-- Re-apply forward migration or manual P4-17 after rollback if needed.

drop function if exists public.realtime_dm_conversation_id_from_topic(text);
drop function if exists public.realtime_typing_room_id_from_topic(text);