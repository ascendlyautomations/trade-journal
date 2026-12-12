-- Release A — P4-11 only (private room metadata; invite deep links use rpc_v1_trade_room_invite_lookup).
-- P4-17 Realtime changes are excluded from Release A.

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