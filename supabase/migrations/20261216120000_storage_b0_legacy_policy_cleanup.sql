-- B0: Remove S-01 legacy storage policies; narrow replacements. Bucket visibility unchanged.

-- message-audio: authenticated read own folder (legacy bucket; public HTTP unchanged).
drop policy if exists message_audio_storage_select_own on storage.objects;
create policy message_audio_storage_select_own
  on storage.objects for select to authenticated
  using (
    bucket_id = 'message-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- bug-reports bucket (private): owner + admin read.
drop policy if exists bug_reports_storage_insert_own on storage.objects;
create policy bug_reports_storage_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'bug-reports'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not guest_session_is_read_only()
  );

drop policy if exists bug_reports_storage_select_own on storage.objects;
create policy bug_reports_storage_select_own
  on storage.objects for select to authenticated
  using (
    bucket_id = 'bug-reports'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists bug_reports_storage_select_admin on storage.objects;
create policy bug_reports_storage_select_admin
  on storage.objects for select to authenticated
  using (
    bucket_id = 'bug-reports'
    and exists (select 1 from admin_users au where au.user_id = auth.uid())
  );

drop policy if exists bug_reports_storage_delete_own on storage.objects;
create policy bug_reports_storage_delete_own
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'bug-reports'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not guest_session_is_read_only()
  );

-- email-assets (public bucket): scoped SELECT for Storage API.
drop policy if exists email_assets_storage_select on storage.objects;
create policy email_assets_storage_select
  on storage.objects for select to public
  using (bucket_id = 'email-assets');

-- screenshots: support bug-reports/{uid}/ and support/{uid}/ prefixed paths (legacy Allow uploads deps).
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

comment on function public.screenshots_storage_path_owned_by_caller(text) is
  'True when screenshots object path is under the caller uid or bug-reports|support/{caller uid}.';

drop policy if exists screenshots_storage_insert_own on storage.objects;
create policy screenshots_storage_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'screenshots'
    and not guest_session_is_read_only()
    and public.screenshots_storage_path_owned_by_caller(name)
  );

drop policy if exists screenshots_storage_update_own on storage.objects;
create policy screenshots_storage_update_own
  on storage.objects for update to authenticated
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

drop policy if exists screenshots_storage_delete_own on storage.objects;
create policy screenshots_storage_delete_own
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'screenshots'
    and not guest_session_is_read_only()
    and public.screenshots_storage_path_owned_by_caller(name)
  );

-- Remove S-01 / S-02 legacy policies (exact names from production catalog).
drop policy if exists "Allow reads" on storage.objects;
drop policy if exists "Allow uploads" on storage.objects;
drop policy if exists "Allow uploads 1ym93gt_0" on storage.objects;
drop policy if exists "Public can view avatars" on storage.objects;