-- WP-000C: storage.objects RLS aligned to production catalog (read-only MCP 2025-12-02).
-- Includes legacy dashboard policies still present in production.
\set ON_ERROR_STOP on
-- storage.objects RLS is platform-owned; policies only.

drop policy if exists "Allow authenticated uploads to profile posts" on storage.objects;
create policy "Allow authenticated uploads to profile posts"
  on storage.objects
  as permissive
  for insert
  to public
  with check (((bucket_id = 'profile_posts'::text) AND (auth.uid() IS NOT NULL)))
;

drop policy if exists "Allow authenticated uploads to stories" on storage.objects;
create policy "Allow authenticated uploads to stories"
  on storage.objects
  as permissive
  for insert
  to public
  with check (((bucket_id = 'stories'::text) AND (auth.uid() IS NOT NULL)))
;

drop policy if exists "Allow avatar uploads" on storage.objects;
create policy "Allow avatar uploads"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check ((bucket_id = 'avatars'::text))
;

drop policy if exists "Allow avatar viewing" on storage.objects;
create policy "Allow avatar viewing"
  on storage.objects
  as permissive
  for select
  to public
  using ((bucket_id = 'avatars'::text))
;

-- S-01 legacy policies removed in 20261216120000_storage_b0_legacy_policy_cleanup.sql
-- (Allow reads / Allow uploads / Allow uploads 1ym93gt_0 / Public can view avatars).

drop policy if exists "Allow users to delete own profile posts" on storage.objects;
create policy "Allow users to delete own profile posts"
  on storage.objects
  as permissive
  for delete
  to public
  using (((bucket_id = 'profile_posts'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "Allow users to delete own stories" on storage.objects;
create policy "Allow users to delete own stories"
  on storage.objects
  as permissive
  for delete
  to public
  using (((bucket_id = 'stories'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "Allow viewing 1ym93gt_0" on storage.objects;
create policy "Allow viewing 1ym93gt_0"
  on storage.objects
  as permissive
  for select
  to public
  using ((bucket_id = 'screenshots'::text))
;

drop policy if exists "Public read access for profile posts" on storage.objects;
create policy "Public read access for profile posts"
  on storage.objects
  as permissive
  for select
  to public
  using ((bucket_id = 'profile_posts'::text))
;

drop policy if exists "Users can upload avatars" on storage.objects;
create policy "Users can upload avatars"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((auth.uid())::text = (storage.foldername(name))[1]))
;

drop policy if exists "ai_coach_attachments_insert_own" on storage.objects;
create policy "ai_coach_attachments_insert_own"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((bucket_id = 'ai-coach-attachments'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only())))
;

drop policy if exists "ai_coach_attachments_select_own" on storage.objects;
create policy "ai_coach_attachments_select_own"
  on storage.objects
  as permissive
  for select
  to authenticated
  using (((bucket_id = 'ai-coach-attachments'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "avatars_storage_delete_own" on storage.objects;
create policy "avatars_storage_delete_own"
  on storage.objects
  as permissive
  for delete
  to authenticated
  using (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "avatars_storage_insert_own" on storage.objects;
create policy "avatars_storage_insert_own"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "avatars_storage_insert_room_images" on storage.objects;
create policy "avatars_storage_insert_room_images"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = 'room-images'::text)))
;

drop policy if exists "avatars_storage_update_own" on storage.objects;
create policy "avatars_storage_update_own"
  on storage.objects
  as permissive
  for update
  to authenticated
  using (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "avatars_storage_update_room_images" on storage.objects;
create policy "avatars_storage_update_room_images"
  on storage.objects
  as permissive
  for update
  to authenticated
  using (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = 'room-images'::text)))
;

drop policy if exists "csv_support_storage_delete_own" on storage.objects;
create policy "csv_support_storage_delete_own"
  on storage.objects
  as permissive
  for delete
  to authenticated
  using (((bucket_id = 'csv-support'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "csv_support_storage_insert_own" on storage.objects;
create policy "csv_support_storage_insert_own"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((bucket_id = 'csv-support'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "csv_support_storage_select_admin" on storage.objects;
create policy "csv_support_storage_select_admin"
  on storage.objects
  as permissive
  for select
  to authenticated
  using (((bucket_id = 'csv-support'::text) AND (EXISTS ( SELECT 1
   FROM admin_users au
  WHERE (au.user_id = auth.uid())))))
;

drop policy if exists "csv_support_storage_select_own" on storage.objects;
create policy "csv_support_storage_select_own"
  on storage.objects
  as permissive
  for select
  to authenticated
  using (((bucket_id = 'csv-support'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "demo_media_public_read" on storage.objects;
create policy "demo_media_public_read"
  on storage.objects
  as permissive
  for select
  to anon, authenticated
  using (((bucket_id = 'demo-media'::text) AND (name ~~ 'demo/%'::text)))
;

drop policy if exists "draft_media_delete_own" on storage.objects;
create policy "draft_media_delete_own"
  on storage.objects
  as permissive
  for delete
  to authenticated
  using (((bucket_id = 'draft-media'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only())))
;

drop policy if exists "draft_media_insert_own" on storage.objects;
create policy "draft_media_insert_own"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((bucket_id = 'draft-media'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only())))
;

drop policy if exists "draft_media_select_own" on storage.objects;
create policy "draft_media_select_own"
  on storage.objects
  as permissive
  for select
  to authenticated
  using (((bucket_id = 'draft-media'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only())))
;

drop policy if exists "draft_media_update_own" on storage.objects;
create policy "draft_media_update_own"
  on storage.objects
  as permissive
  for update
  to authenticated
  using (((bucket_id = 'draft-media'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only())))
  with check (((bucket_id = 'draft-media'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only())))
;

drop policy if exists "group_avatars_storage_delete_participant" on storage.objects;
create policy "group_avatars_storage_delete_participant"
  on storage.objects
  as permissive
  for delete
  to authenticated
  using (((bucket_id = 'group-avatars'::text) AND (NOT guest_session_is_read_only()) AND group_avatar_storage_object_allowed(name)))
;

drop policy if exists "group_avatars_storage_insert_participant" on storage.objects;
create policy "group_avatars_storage_insert_participant"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((bucket_id = 'group-avatars'::text) AND (NOT guest_session_is_read_only()) AND group_avatar_storage_object_allowed(name)))
;

drop policy if exists "group_avatars_storage_select" on storage.objects;
create policy "group_avatars_storage_select"
  on storage.objects
  as permissive
  for select
  to anon, authenticated
  using ((bucket_id = 'group-avatars'::text))
;

drop policy if exists "group_avatars_storage_update_participant" on storage.objects;
create policy "group_avatars_storage_update_participant"
  on storage.objects
  as permissive
  for update
  to authenticated
  using (((bucket_id = 'group-avatars'::text) AND (NOT guest_session_is_read_only()) AND group_avatar_storage_object_allowed(name)))
  with check (((bucket_id = 'group-avatars'::text) AND (NOT guest_session_is_read_only()) AND group_avatar_storage_object_allowed(name)))
;

drop policy if exists "guest_readonly_no_storage_delete" on storage.objects;
create policy "guest_readonly_no_storage_delete"
  on storage.objects
  as restrictive
  for delete
  to authenticated
  using ((NOT guest_session_is_read_only()))
;

drop policy if exists "guest_readonly_no_storage_insert" on storage.objects;
create policy "guest_readonly_no_storage_insert"
  on storage.objects
  as restrictive
  for insert
  to authenticated
  with check ((NOT guest_session_is_read_only()))
;

drop policy if exists "guest_readonly_no_storage_update" on storage.objects;
create policy "guest_readonly_no_storage_update"
  on storage.objects
  as restrictive
  for update
  to authenticated
  using ((NOT guest_session_is_read_only()))
  with check ((NOT guest_session_is_read_only()))
;

drop policy if exists "message_audio_storage_delete_own" on storage.objects;
create policy "message_audio_storage_delete_own"
  on storage.objects
  as permissive
  for delete
  to authenticated
  using (((bucket_id = 'message-audio'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "message_audio_storage_insert_own" on storage.objects;
create policy "message_audio_storage_insert_own"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((bucket_id = 'message-audio'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "message_audio_storage_update_own" on storage.objects;
create policy "message_audio_storage_update_own"
  on storage.objects
  as permissive
  for update
  to authenticated
  using (((bucket_id = 'message-audio'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "profile_posts_storage_insert" on storage.objects;
create policy "profile_posts_storage_insert"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((bucket_id = 'profile_posts'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "reels_storage_delete_own" on storage.objects;
create policy "reels_storage_delete_own"
  on storage.objects
  as permissive
  for delete
  to public
  using (((bucket_id = 'reels'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "reels_storage_insert" on storage.objects;
create policy "reels_storage_insert"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((bucket_id = 'reels'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "reels_storage_select" on storage.objects;
create policy "reels_storage_select"
  on storage.objects
  as permissive
  for select
  to public
  using ((bucket_id = 'reels'::text))
;

drop policy if exists "reels_storage_update_own" on storage.objects;
create policy "reels_storage_update_own"
  on storage.objects
  as permissive
  for update
  to public
  using (((bucket_id = 'reels'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

create or replace function public.screenshots_storage_path_owned_by_caller(p_name text)
returns boolean
language sql
stable
set search_path = public
as $$
  select case
    when (storage.foldername(p_name))[1] = auth.uid()::text then true
    when (storage.foldername(p_name))[1] = 'bug-reports'
      and (storage.foldername(p_name))[2] = auth.uid()::text then true
    when (storage.foldername(p_name))[1] = 'support'
      and (storage.foldername(p_name))[2] = auth.uid()::text then true
    else false
  end;
$$;

drop policy if exists "screenshots_storage_delete_own" on storage.objects;
create policy "screenshots_storage_delete_own"
  on storage.objects
  as permissive
  for delete
  to authenticated
  using (
    bucket_id = 'screenshots'
    and not guest_session_is_read_only()
    and public.screenshots_storage_path_owned_by_caller(name)
  );

drop policy if exists "screenshots_storage_insert_own" on storage.objects;
create policy "screenshots_storage_insert_own"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (
    bucket_id = 'screenshots'
    and not guest_session_is_read_only()
    and public.screenshots_storage_path_owned_by_caller(name)
  );

drop policy if exists "screenshots_storage_update_own" on storage.objects;
create policy "screenshots_storage_update_own"
  on storage.objects
  as permissive
  for update
  to authenticated
  using (
    bucket_id = 'screenshots'
    and not guest_session_is_read_only()
    and public.screenshots_storage_path_owned_by_caller(name)
  )
  with check (
    bucket_id = 'screenshots'
    and not guest_session_is_read_only()
    and public.screenshots_storage_path_owned_by_caller(name)
  );

drop policy if exists message_audio_storage_select_own on storage.objects;
create policy message_audio_storage_select_own
  on storage.objects for select to authenticated
  using (
    bucket_id = 'message-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "stories_storage_insert" on storage.objects;
create policy "stories_storage_insert"
  on storage.objects
  as permissive
  for insert
  to authenticated
  with check (((bucket_id = 'stories'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])))
;

drop policy if exists "stories_storage_select" on storage.objects;
create policy "stories_storage_select"
  on storage.objects
  as permissive
  for select
  to anon, authenticated
  using (((bucket_id = 'stories'::text) AND story_storage_object_readable(name)))
;

select 'wp000c_storage_policies applied' as result;
