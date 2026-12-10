-- =====================================================================
-- HostelHub – 4. Storage bucket for complaint photos + Realtime
-- =====================================================================

-- Private bucket: files are only reachable through short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('complaint-images', 'complaint-images', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Path convention:  <student uuid>/<complaint uuid>/<random>.<ext>
-- Students upload only into their own top-level folder.
create policy "complaint-images: students upload to own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'complaint-images'
              and (storage.foldername(name))[1] = auth.uid()::text);

-- The owner, the hostel's wardens and admins can read (= create signed URLs).
create policy "complaint-images: owner, wardens and admins read"
  on storage.objects for select to authenticated
  using (bucket_id = 'complaint-images'
         and ((storage.foldername(name))[1] = auth.uid()::text
              or public.can_view_complaint_image(name)));

-- The owner can delete (used to clean up if saving the complaint fails).
create policy "complaint-images: owner deletes"
  on storage.objects for delete to authenticated
  using (bucket_id = 'complaint-images'
         and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Realtime --------------------------------------------------
-- Realtime respects RLS, so each user only receives rows they can read.
alter publication supabase_realtime add table
  public.notifications,
  public.complaints,
  public.complaint_history,
  public.applications,
  public.allocations,
  public.announcements;
