-- WP-000C: all baseline-verify storage buckets (production metadata, read-only MCP 2025-12-02).
-- Idempotent. No objects copied.
\set ON_ERROR_STOP on

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, null, null),
  ('screenshots', 'screenshots', true, null, null),
  ('profile_posts', 'profile_posts', true, null, null),
  ('stories', 'stories', false, null, null),
  ('reels', 'reels', true, null, null),
  ('csv-support', 'csv-support', false, null, null),
  ('message-audio', 'message-audio', true, null, null),
  (
    'draft-media',
    'draft-media',
    false,
    52428800,
    array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']
  ),
  (
    'demo-media',
    'demo-media',
    true,
    104857600,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm']
  ),
  ('bug-reports', 'bug-reports', false, null, null),
  ('email-assets', 'email-assets', true, null, null),
  ('group-avatars', 'group-avatars', true, null, null)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Optional production bucket (not in baseline verify list); policy SQL references it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ai-coach-attachments',
  'ai-coach-attachments',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

select 'wp000c_storage_buckets applied' as result;