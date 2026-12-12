-- Emergency rollback: restores S-01 legacy policies removed in B0.
-- Re-run screenshots insert/update/delete policies from 003_wp000c if path helper breaks uploads.

drop function if exists public.screenshots_storage_path_owned_by_caller(text);

create policy "Allow reads"
  on storage.objects as permissive for select to public using (true);

create policy "Allow uploads"
  on storage.objects as permissive for insert to authenticated with check (true);

create policy "Allow uploads 1ym93gt_0"
  on storage.objects as permissive for insert to public
  with check ((bucket_id = 'screenshots'::text));

create policy "Public can view avatars"
  on storage.objects as permissive for select to public using (true);

drop policy if exists message_audio_storage_select_own on storage.objects;
drop policy if exists bug_reports_storage_insert_own on storage.objects;
drop policy if exists bug_reports_storage_select_own on storage.objects;
drop policy if exists bug_reports_storage_select_admin on storage.objects;
drop policy if exists bug_reports_storage_delete_own on storage.objects;
drop policy if exists email_assets_storage_select on storage.objects;

-- Restore pre-B0 screenshots policies (uid-root paths only):
drop policy if exists screenshots_storage_insert_own on storage.objects;
create policy screenshots_storage_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists screenshots_storage_update_own on storage.objects;
create policy screenshots_storage_update_own
  on storage.objects for update to authenticated
  using (
    bucket_id = 'screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists screenshots_storage_delete_own on storage.objects;
create policy screenshots_storage_delete_own
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );