-- Rollback P4-11 rooms_select_invite to pre–Release A production predicate (assessment snapshot).

drop policy if exists "rooms_select_invite" on public.rooms;

create policy "rooms_select_invite"
  on public.rooms
  for select
  to authenticated
  using (
    (owner_user_id is null)
    or (
      (slug is not null)
      and (coalesce(is_private, false) = true)
      and (coalesce(room_kind, 'community'::text) = 'community'::text)
    )
  );