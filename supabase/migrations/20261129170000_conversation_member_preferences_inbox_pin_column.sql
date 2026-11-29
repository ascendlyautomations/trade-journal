-- Per-user inbox pin (DM + group). Client reads/writes via conversation_member_preferences only.
-- Does not alter messaging RPCs or conversations.is_pinned.

alter table public.conversation_member_preferences
  add column if not exists is_pinned boolean not null default false;

create index if not exists conversation_member_preferences_pinned_idx
  on public.conversation_member_preferences (user_id, conversation_id)
  where is_pinned = true;

comment on column public.conversation_member_preferences.is_pinned is
  'Viewer-local inbox pin. No row or false means unpinned for that user.';