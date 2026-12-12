-- Rollback channel/lobby split (restores weaker lobby OR — staging emergency only).

drop policy if exists "messages_select_lobby_authenticated" on public.messages;
create policy "messages_select_lobby_authenticated"
  on public.messages for select to authenticated
  using (channel is not null);

drop policy if exists "messages_select_own" on public.messages;
create policy "messages_select_own"
  on public.messages for select to authenticated
  using (sender_id = auth.uid() or user_id = auth.uid());

-- Restore pre-split RPC/secure helper from 20261215120000 rollback notes manually if needed.