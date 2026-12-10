-- =====================================================================
-- HostelHub – 3. Row Level Security, column privileges, grants
-- =====================================================================
-- Rule of thumb used everywhere:
--   student → only their own rows
--   warden  → rows of hostels assigned to them   (is_warden_of / can_manage_hostel)
--   admin   → everything                          (is_admin)
-- Rows that need business rules are written through RPCs (0002), so
-- many tables simply have NO insert/update policy for browsers.
-- =====================================================================

alter table public.profiles            enable row level security;
alter table public.hostels             enable row level security;
alter table public.rooms               enable row level security;
alter table public.hostel_assignments  enable row level security;
alter table public.applications        enable row level security;
alter table public.allocations         enable row level security;
alter table public.fee_structures      enable row level security;
alter table public.fees                enable row level security;
alter table public.payments            enable row level security;
alter table public.maintenance_staff   enable row level security;
alter table public.complaints          enable row level security;
alter table public.complaint_images    enable row level security;
alter table public.complaint_history   enable row level security;
alter table public.announcements       enable row level security;
alter table public.notifications       enable row level security;
alter table public.visitors            enable row level security;
alter table public.contact_messages    enable row level security;

-- ---------- profiles --------------------------------------------------
create policy "profiles: read own, admin all, warden their students"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.warden_can_see_student(id));

-- Wardens/admins need to see each other's names in assignment lists.
create policy "profiles: staff can read staff"
  on public.profiles for select to authenticated
  using (role in ('warden', 'admin') and public.get_my_role() in ('warden', 'admin'));

create policy "profiles: update own (role is protected by trigger)"
  on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Column privileges: browsers can only ever edit these profile fields.
revoke update on public.profiles from anon, authenticated;
grant update (full_name, phone, department, academic_year, srn) on public.profiles to authenticated;
revoke insert, delete on public.profiles from anon, authenticated;

-- ---------- hostels ---------------------------------------------------
create policy "hostels: any signed-in user can read"
  on public.hostels for select to authenticated using (true);
create policy "hostels: admin insert" on public.hostels for insert to authenticated with check (public.is_admin());
create policy "hostels: admin update" on public.hostels for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "hostels: admin delete" on public.hostels for delete to authenticated using (public.is_admin());

-- ---------- rooms -----------------------------------------------------
create policy "rooms: any signed-in user can read"
  on public.rooms for select to authenticated using (true);
create policy "rooms: admin insert"
  on public.rooms for insert to authenticated with check (public.is_admin());
create policy "rooms: admin or hostel warden update"
  on public.rooms for update to authenticated
  using (public.can_manage_hostel(hostel_id)) with check (public.can_manage_hostel(hostel_id));
create policy "rooms: admin delete (only empty rooms)"
  on public.rooms for delete to authenticated using (public.is_admin() and occupied = 0);

-- "occupied" is never writable from the browser – only the allocation trigger changes it.
revoke insert, update on public.rooms from anon, authenticated;
grant insert (hostel_id, room_number, floor, room_type, capacity, facilities, status) on public.rooms to authenticated;
grant update (room_number, floor, room_type, capacity, facilities, status) on public.rooms to authenticated;

-- ---------- hostel_assignments ---------------------------------------
create policy "assignments: admin all, wardens see their own"
  on public.hostel_assignments for select to authenticated
  using (public.is_admin() or warden_id = auth.uid());
create policy "assignments: admin assigns wardens only"
  on public.hostel_assignments for insert to authenticated
  with check (public.is_admin()
              and exists (select 1 from public.profiles p where p.id = warden_id and p.role = 'warden'));
create policy "assignments: admin removes"
  on public.hostel_assignments for delete to authenticated using (public.is_admin());

-- ---------- applications (writes via apply_for_room / review_application) --
create policy "applications: own or managed hostel"
  on public.applications for select to authenticated
  using (student_id = auth.uid() or public.can_manage_hostel(hostel_id));

-- ---------- allocations (writes via RPC only) ------------------------
create policy "allocations: own or managed hostel"
  on public.allocations for select to authenticated
  using (student_id = auth.uid() or public.can_manage_hostel(hostel_id));

-- ---------- fee_structures / fees / payments -------------------------
create policy "fee_structures: admin read" on public.fee_structures for select to authenticated using (public.is_admin());
create policy "fee_structures: admin delete" on public.fee_structures for delete to authenticated using (public.is_admin());

create policy "fees: own or admin" on public.fees for select to authenticated
  using (student_id = auth.uid() or public.is_admin());
create policy "fees: admin delete unpaid" on public.fees for delete to authenticated
  using (public.is_admin() and status = 'pending');

create policy "payments: own or admin" on public.payments for select to authenticated
  using (student_id = auth.uid() or public.is_admin());

-- ---------- maintenance_staff ----------------------------------------
create policy "staff: signed-in users can read"
  on public.maintenance_staff for select to authenticated using (true);
create policy "staff: admin, or warden for own hostel, can add"
  on public.maintenance_staff for insert to authenticated
  with check (public.is_admin() or (hostel_id is not null and public.is_warden_of(hostel_id)));
create policy "staff: admin, or warden for own hostel, can update"
  on public.maintenance_staff for update to authenticated
  using (public.is_admin() or (hostel_id is not null and public.is_warden_of(hostel_id)))
  with check (public.is_admin() or (hostel_id is not null and public.is_warden_of(hostel_id)));

-- ---------- complaints (writes via RPC) ------------------------------
create policy "complaints: own or managed hostel"
  on public.complaints for select to authenticated
  using (student_id = auth.uid() or public.can_manage_hostel(hostel_id));

-- ---------- complaint_images -----------------------------------------
create policy "complaint_images: own or managed hostel"
  on public.complaint_images for select to authenticated
  using (exists (select 1 from public.complaints c
                 where c.id = complaint_id
                   and (c.student_id = auth.uid() or public.can_manage_hostel(c.hostel_id))));

-- A student can attach photos only to their own, unresolved complaint,
-- and only with a storage path inside their own folder.
create policy "complaint_images: student attaches to own complaint"
  on public.complaint_images for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and storage_path like auth.uid()::text || '/' || complaint_id::text || '/%'
    and exists (select 1 from public.complaints c
                where c.id = complaint_id and c.student_id = auth.uid() and c.status <> 'resolved'));

-- ---------- complaint_history ----------------------------------------
create policy "complaint_history: own or managed hostel"
  on public.complaint_history for select to authenticated
  using (exists (select 1 from public.complaints c
                 where c.id = complaint_id
                   and (c.student_id = auth.uid() or public.can_manage_hostel(c.hostel_id))));

-- ---------- announcements --------------------------------------------
create policy "announcements: readable by the right audience"
  on public.announcements for select to authenticated
  using (hostel_id is null
         or public.is_admin()
         or public.is_warden_of(hostel_id)
         or hostel_id = public.my_hostel_id());
create policy "announcements: admin anywhere, warden in own hostel"
  on public.announcements for insert to authenticated
  with check (created_by = auth.uid()
              and (public.is_admin() or (hostel_id is not null and public.is_warden_of(hostel_id))));
create policy "announcements: author or admin can delete"
  on public.announcements for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

-- ---------- notifications --------------------------------------------
create policy "notifications: own" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications: mark own read" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications: delete own" on public.notifications for delete to authenticated using (user_id = auth.uid());
revoke insert, update on public.notifications from anon, authenticated;
grant update (is_read) on public.notifications to authenticated;

-- ---------- visitors -------------------------------------------------
create policy "visitors: managed hostel, or the student being visited"
  on public.visitors for select to authenticated
  using (public.can_manage_hostel(hostel_id) or student_id = auth.uid());
create policy "visitors: warden/admin log entry"
  on public.visitors for insert to authenticated
  with check (public.can_manage_hostel(hostel_id) and recorded_by = auth.uid());
create policy "visitors: warden/admin log exit"
  on public.visitors for update to authenticated
  using (public.can_manage_hostel(hostel_id)) with check (public.can_manage_hostel(hostel_id));

-- ---------- contact_messages -----------------------------------------
create policy "contact: anyone can send" on public.contact_messages for insert to anon, authenticated with check (true);
create policy "contact: admin reads"     on public.contact_messages for select to authenticated using (public.is_admin());
create policy "contact: admin deletes"   on public.contact_messages for delete to authenticated using (public.is_admin());

-- ---------- Function privileges ---------------------------------------
-- Postgres lets PUBLIC (everyone, including anon) execute new functions by
-- default. Reset that: signed-in users may call the RPCs, anonymous
-- visitors only the two landing/registration helpers, and nobody may call
-- the internal "_" helpers directly.
revoke execute on all functions in schema public from public, anon;
grant  execute on all functions in schema public to authenticated;
revoke execute on function public._notify(uuid, text, text, text, text) from authenticated;
revoke execute on function public._notify_hostel_wardens(uuid, text, text, text, text) from authenticated;
revoke execute on function public._allocate_bed(uuid, uuid, uuid) from authenticated;
grant  execute on function public.public_stats() to anon;
grant  execute on function public.is_srn_available(text) to anon;
-- Trigger functions run automatically; they never need to be called as an API.
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.sync_room_occupancy() from authenticated;
revoke execute on function public.notify_announcement() from authenticated;
revoke execute on function public.protect_profile_columns() from authenticated;
revoke execute on function public.set_updated_at() from authenticated;
revoke execute on function public.check_complaint_image_limit() from authenticated;
