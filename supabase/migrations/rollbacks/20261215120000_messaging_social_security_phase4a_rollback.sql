-- Rollback Phase 4A messaging/social authorization (restores pre-4A gaps — staging only).

drop trigger if exists messages_before_insert_linked_content_guard on public.messages;
drop function if exists public.messages_before_insert_linked_content_guard();
drop function if exists public.messages_assert_linked_content_share_allowed(uuid, uuid, uuid, uuid, uuid);

drop trigger if exists messages_before_insert_system_guard on public.messages;
drop function if exists public.messages_before_insert_system_guard();

drop table if exists public.dm_push_notify_ledger;

revoke execute on function public.users_have_active_block_with_peer(uuid) from authenticated;
drop function if exists public.users_have_active_block_with_peer(uuid);
grant execute on function public.users_have_active_block(uuid, uuid) to authenticated;

-- messages_select_own: restore pre-4A (author without participant requirement)
drop policy if exists "messages_select_own" on public.messages;
create policy "messages_select_own"
  on public.messages
  for select
  to authenticated
  using (sender_id = auth.uid() or user_id = auth.uid());

-- room_messages_insert_member: restore without is_banned (re-apply 20260908170000 body manually if needed)
-- room_messages_before_update_guard: restore 20260908220000 fail-open tail
-- RPC bodies: restore from 20260911120000 (DM) and 20261109143000 (room weak gate)