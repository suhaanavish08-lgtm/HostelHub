-- =====================================================================
-- HostelHub – 2. Helper functions, triggers and workflow RPCs
-- =====================================================================
-- Every write that involves business rules (allocating a bed, changing a
-- complaint's status, paying a fee ...) goes through a function here.
-- SECURITY DEFINER functions run with the owner's rights, so each one
-- checks the caller's role itself before doing anything.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 2.1 Role helpers (used by RLS policies)
-- ---------------------------------------------------------------------
create or replace function public.get_my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.get_my_role() = 'admin', false)
$$;

create or replace function public.is_warden_of(p_hostel uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.hostel_assignments ha
    join public.profiles p on p.id = ha.warden_id
    where ha.warden_id = auth.uid()
      and ha.hostel_id = p_hostel
      and p.role = 'warden'
      and p.is_active
  )
$$;

-- Admins manage every hostel, wardens only the ones assigned to them.
create or replace function public.can_manage_hostel(p_hostel uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_warden_of(p_hostel)
$$;

-- The hostel where the current student holds an active bed (or null).
create or replace function public.my_hostel_id()
returns uuid language sql stable security definer set search_path = public as $$
  select hostel_id from public.allocations
  where student_id = auth.uid() and status = 'active'
  limit 1
$$;

-- A warden may see a student's profile if that student applied to, or
-- lives in, one of the warden's hostels.
create or replace function public.warden_can_see_student(p_student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.get_my_role() = 'warden' and (
    exists (select 1 from public.allocations a
            where a.student_id = p_student and public.is_warden_of(a.hostel_id))
    or exists (select 1 from public.applications ap
               where ap.student_id = p_student and public.is_warden_of(ap.hostel_id))
  )
$$;

-- ---------------------------------------------------------------------
-- 2.2 Internal helpers (NOT callable from the browser)
-- ---------------------------------------------------------------------
create or replace function public._notify(
  p_user uuid, p_title text, p_message text, p_type text default 'info', p_link text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, title, message, type, link)
  values (p_user, p_title, p_message, p_type, p_link)
$$;

create or replace function public._notify_hostel_wardens(
  p_hostel uuid, p_title text, p_message text, p_type text, p_link text)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, title, message, type, link)
  select ha.warden_id, p_title, p_message, p_type, p_link
  from public.hostel_assignments ha
  where ha.hostel_id = p_hostel
$$;

-- ---------------------------------------------------------------------
-- 2.3 New user → profile (role is ALWAYS 'student')
-- ---------------------------------------------------------------------
-- Whatever a user puts in their sign-up metadata, they become a student.
-- Only an admin can later promote them (see admin_set_role).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, full_name, srn, phone, department, academic_year, role)
  values (
    new.id,
    new.email,
    coalesce(trim(meta ->> 'full_name'), ''),
    nullif(upper(trim(coalesce(meta ->> 'srn', ''))), ''),
    nullif(trim(coalesce(meta ->> 'phone', '')), ''),
    nullif(trim(coalesce(meta ->> 'department', '')), ''),
    case when (meta ->> 'academic_year') ~ '^[1-5]$' then (meta ->> 'academic_year')::int end,
    'student'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Is a SRN free? (used by the registration form before sign-up)
create or replace function public.is_srn_available(p_srn text)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where srn = upper(trim(p_srn)))
$$;

-- ---------------------------------------------------------------------
-- 2.4 Protect privileged profile columns
-- ---------------------------------------------------------------------
-- Users may edit their name/phone/department, but role, active status,
-- e-mail and an already-set SRN can only be changed by an admin (or from
-- the SQL editor, where auth.uid() is null).
create or replace function public.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.is_active is distinct from old.is_active
     or new.email is distinct from old.email
     or (old.srn is not null and new.srn is distinct from old.srn) then
    raise exception 'Only an administrator can change role, status, e-mail or SRN'
      using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ---------------------------------------------------------------------
-- 2.5 Keep rooms.occupied in sync with allocations
-- ---------------------------------------------------------------------
-- Browsers cannot write rooms.occupied (column privilege revoked in 0003).
-- It changes only here. If +1 would exceed capacity, the CHECK
-- constraint rooms_occupancy_check aborts the whole transaction.
create or replace function public.sync_room_occupancy()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'active' then
      update public.rooms set occupied = occupied + 1 where id = new.room_id;
    end if;
  elsif tg_op = 'UPDATE' then
    if old.status = 'active' then
      update public.rooms set occupied = occupied - 1 where id = old.room_id;
    end if;
    if new.status = 'active' then
      update public.rooms set occupied = occupied + 1 where id = new.room_id;
    end if;
  elsif tg_op = 'DELETE' then
    if old.status = 'active' then
      update public.rooms set occupied = occupied - 1 where id = old.room_id;
    end if;
  end if;
  return null;
end $$;

create trigger allocations_sync_occupancy
  after insert or update of status, room_id or delete on public.allocations
  for each row execute function public.sync_room_occupancy();

-- ---------------------------------------------------------------------
-- 2.6 Room allocation (the concurrency-safe core)
-- ---------------------------------------------------------------------
-- 1. SELECT ... FOR UPDATE locks the room row. If two wardens approve
--    the last bed at the same moment, the second waits for the first
--    to commit and then sees the updated "occupied" value.
-- 2. The partial unique index allocations_one_active_per_student stops
--    a student from getting two beds.
-- 3. rooms_occupancy_check (occupied <= capacity) is the final guard.
create or replace function public._allocate_bed(
  p_student uuid, p_room uuid, p_application uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_room public.rooms%rowtype;
  v_allocation uuid;
begin
  select * into v_room from public.rooms where id = p_room for update;   -- 🔒 lock
  if not found then
    raise exception 'Room not found';
  end if;
  if v_room.status <> 'available' then
    raise exception 'Room % is under maintenance', v_room.room_number;
  end if;
  if v_room.occupied >= v_room.capacity then
    raise exception 'Room % is already full (% of % beds taken)',
      v_room.room_number, v_room.occupied, v_room.capacity;
  end if;
  if exists (select 1 from public.allocations where student_id = p_student and status = 'active') then
    raise exception 'This student already has an active room allocation';
  end if;

  insert into public.allocations (student_id, room_id, hostel_id, application_id, allocated_by)
  values (p_student, v_room.id, v_room.hostel_id, p_application, auth.uid())
  returning id into v_allocation;

  perform public._notify(p_student, 'Room allocated',
    format('You have been allocated room %s. Welcome!', v_room.room_number),
    'application', '/student/my-room');
  return v_allocation;
end $$;

-- Student applies for a room.
create or replace function public.apply_for_room(p_room uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_room public.rooms%rowtype;
  v_id uuid;
  v_name text;
begin
  if public.get_my_role() is distinct from 'student' then
    raise exception 'Only students can apply for rooms';
  end if;
  if exists (select 1 from public.allocations where student_id = auth.uid() and status = 'active') then
    raise exception 'You already have a room allocated';
  end if;
  if exists (select 1 from public.applications where student_id = auth.uid() and status = 'pending') then
    raise exception 'You already have a pending application. Cancel it before applying again.';
  end if;

  select * into v_room from public.rooms where id = p_room;
  if not found then raise exception 'Room not found'; end if;
  if v_room.status <> 'available' then raise exception 'This room is under maintenance'; end if;
  if v_room.occupied >= v_room.capacity then raise exception 'This room is full'; end if;

  insert into public.applications (student_id, room_id, hostel_id, student_note)
  values (auth.uid(), p_room, v_room.hostel_id, nullif(trim(coalesce(p_note, '')), ''))
  returning id into v_id;

  select full_name into v_name from public.profiles where id = auth.uid();
  perform public._notify_hostel_wardens(v_room.hostel_id, 'New room application',
    format('%s applied for room %s', coalesce(nullif(v_name, ''), 'A student'), v_room.room_number),
    'application', '/warden/applications');
  return v_id;
end $$;

-- Student cancels their own pending application.
create or replace function public.cancel_application(p_application uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.applications
     set status = 'cancelled', decision_reason = 'Cancelled by student'
   where id = p_application and student_id = auth.uid() and status = 'pending';
  if not found then
    raise exception 'No pending application found to cancel';
  end if;
end $$;

-- Warden/admin approves or rejects an application.
create or replace function public.review_application(
  p_application uuid, p_decision text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_app public.applications%rowtype;
  v_room_no text;
begin
  select * into v_app from public.applications where id = p_application for update;
  if not found then raise exception 'Application not found'; end if;
  if not public.can_manage_hostel(v_app.hostel_id) then
    raise exception 'You are not allowed to review applications for this hostel' using errcode = '42501';
  end if;
  if v_app.status <> 'pending' then
    raise exception 'This application has already been %', v_app.status;
  end if;
  select room_number into v_room_no from public.rooms where id = v_app.room_id;

  if p_decision = 'approved' then
    perform public._allocate_bed(v_app.student_id, v_app.room_id, v_app.id);
    update public.applications
       set status = 'approved', decision_reason = nullif(trim(coalesce(p_reason, '')), ''),
           reviewed_by = auth.uid(), reviewed_at = now()
     where id = v_app.id;
  elsif p_decision = 'rejected' then
    if coalesce(trim(p_reason), '') = '' then
      raise exception 'Please give a reason for rejecting the application';
    end if;
    update public.applications
       set status = 'rejected', decision_reason = trim(p_reason),
           reviewed_by = auth.uid(), reviewed_at = now()
     where id = v_app.id;
    perform public._notify(v_app.student_id, 'Application rejected',
      format('Your application for room %s was rejected: %s', v_room_no, trim(p_reason)),
      'application', '/student/applications');
  else
    raise exception 'Decision must be approved or rejected';
  end if;
end $$;

-- Admin/warden allocates a bed directly (no application needed).
create or replace function public.allocate_room(p_student uuid, p_room uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_hostel uuid;
  v_id uuid;
begin
  select hostel_id into v_hostel from public.rooms where id = p_room;
  if v_hostel is null then raise exception 'Room not found'; end if;
  if not public.can_manage_hostel(v_hostel) then
    raise exception 'You are not allowed to allocate rooms in this hostel' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_student and role = 'student' and is_active) then
    raise exception 'Selected user is not an active student';
  end if;

  v_id := public._allocate_bed(p_student, p_room, null);

  update public.applications
     set status = 'cancelled', decision_reason = 'Room allocated directly by staff',
         reviewed_by = auth.uid(), reviewed_at = now()
   where student_id = p_student and status = 'pending';
  return v_id;
end $$;

-- Admin/warden vacates a bed (student moves out).
create or replace function public.vacate_allocation(p_allocation uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_alloc public.allocations%rowtype;
begin
  select * into v_alloc from public.allocations where id = p_allocation for update;
  if not found or v_alloc.status <> 'active' then
    raise exception 'Active allocation not found';
  end if;
  if not public.can_manage_hostel(v_alloc.hostel_id) then
    raise exception 'You are not allowed to manage this hostel' using errcode = '42501';
  end if;
  update public.allocations set status = 'vacated', end_date = current_date where id = p_allocation;
  perform public._notify(v_alloc.student_id, 'Room vacated',
    'Your room allocation has been closed by the hostel office.', 'application', '/student/my-room');
end $$;

-- The student's own room, hostel and roommates (names only, no phone).
create or replace function public.get_my_room()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'allocation_id', a.id,
    'start_date', a.start_date,
    'room', to_jsonb(r),
    'hostel', jsonb_build_object('id', h.id, 'name', h.name, 'code', h.code,
                                 'address', h.address, 'facilities', h.facilities),
    'roommates', coalesce((
      select jsonb_agg(jsonb_build_object('full_name', p.full_name, 'department', p.department,
                                          'academic_year', p.academic_year, 'email', p.email))
      from public.allocations a2
      join public.profiles p on p.id = a2.student_id
      where a2.room_id = a.room_id and a2.status = 'active' and a2.student_id <> a.student_id
    ), '[]'::jsonb),
    'wardens', coalesce((
      select jsonb_agg(jsonb_build_object('full_name', w.full_name, 'email', w.email, 'phone', w.phone))
      from public.hostel_assignments ha join public.profiles w on w.id = ha.warden_id
      where ha.hostel_id = a.hostel_id
    ), '[]'::jsonb)
  )
  from public.allocations a
  join public.rooms r on r.id = a.room_id
  join public.hostels h on h.id = a.hostel_id
  where a.student_id = auth.uid() and a.status = 'active'
$$;

-- ---------------------------------------------------------------------
-- 2.7 Complaints
-- ---------------------------------------------------------------------
-- The student's room is looked up automatically from their allocation.
create or replace function public.create_complaint(
  p_title text, p_category text, p_description text, p_priority text default 'medium')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_alloc public.allocations%rowtype;
  v_id uuid;
begin
  if public.get_my_role() is distinct from 'student' then
    raise exception 'Only students can raise complaints';
  end if;
  select * into v_alloc from public.allocations where student_id = auth.uid() and status = 'active';
  if not found then
    raise exception 'You need an allocated room before you can raise a complaint';
  end if;

  insert into public.complaints (student_id, hostel_id, room_id, title, category, description, priority)
  values (auth.uid(), v_alloc.hostel_id, v_alloc.room_id, trim(p_title), p_category, trim(p_description), p_priority)
  returning id into v_id;

  insert into public.complaint_history (complaint_id, status, note, changed_by)
  values (v_id, 'submitted', 'Complaint submitted', auth.uid());

  perform public._notify_hostel_wardens(v_alloc.hostel_id, 'New complaint',
    format('[%s] %s', upper(p_priority), trim(p_title)), 'complaint', '/warden/complaints/' || v_id);
  return v_id;
end $$;

-- Limit: at most 5 photographs per complaint.
create or replace function public.check_complaint_image_limit()
returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.complaint_images where complaint_id = new.complaint_id) >= 5 then
    raise exception 'A complaint can have at most 5 photographs';
  end if;
  return new;
end $$;

create trigger complaint_images_limit
  before insert on public.complaint_images
  for each row execute function public.check_complaint_image_limit();

-- Warden/admin moves a complaint forward along the timeline:
-- submitted → reviewed → assigned → in_progress → resolved
create or replace function public.update_complaint_status(
  p_complaint uuid, p_status text, p_note text default null, p_staff uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_c public.complaints%rowtype;
  v_order text[] := array['submitted', 'reviewed', 'assigned', 'in_progress', 'resolved'];
  v_old int;
  v_new int;
  v_staff uuid;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  select * into v_c from public.complaints where id = p_complaint for update;
  if not found then raise exception 'Complaint not found'; end if;
  if not public.can_manage_hostel(v_c.hostel_id) then
    raise exception 'You are not allowed to manage complaints for this hostel' using errcode = '42501';
  end if;

  v_old := array_position(v_order, v_c.status);
  v_new := array_position(v_order, p_status);
  if v_new is null then raise exception 'Unknown status %', p_status; end if;
  if v_new <= v_old then
    raise exception 'Status can only move forward (currently %)', v_c.status;
  end if;

  v_staff := coalesce(p_staff, v_c.assigned_staff_id);
  if v_new >= 3 and v_staff is null then
    raise exception 'Assign a maintenance staff member first';
  end if;
  if p_staff is not null and not exists (
      select 1 from public.maintenance_staff s
      where s.id = p_staff and s.is_active and (s.hostel_id is null or s.hostel_id = v_c.hostel_id)) then
    raise exception 'Selected staff member is not available for this hostel';
  end if;
  if p_status = 'resolved' and v_note is null then
    raise exception 'Please add resolution notes before resolving';
  end if;

  update public.complaints
     set status = p_status,
         assigned_staff_id = v_staff,
         resolution_notes = case when p_status = 'resolved' then v_note else resolution_notes end,
         resolved_at = case when p_status = 'resolved' then now() else resolved_at end
   where id = p_complaint;

  insert into public.complaint_history (complaint_id, status, note, changed_by)
  values (p_complaint, p_status, v_note, auth.uid());

  perform public._notify(v_c.student_id, 'Complaint update',
    format('"%s" is now %s', v_c.title, replace(p_status, '_', ' ')),
    'complaint', '/student/complaints/' || p_complaint);
end $$;

-- Student rates the work after the complaint is resolved.
create or replace function public.submit_complaint_feedback(
  p_complaint uuid, p_rating int, p_comment text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_rating not between 1 and 5 then raise exception 'Rating must be between 1 and 5'; end if;
  update public.complaints
     set feedback_rating = p_rating, feedback_comment = nullif(trim(coalesce(p_comment, '')), '')
   where id = p_complaint and student_id = auth.uid()
     and status = 'resolved' and feedback_rating is null;
  if not found then
    raise exception 'Feedback can only be given once, on your own resolved complaints';
  end if;
end $$;

-- Used by the storage policy: may the caller view this photo?
create or replace function public.can_view_complaint_image(p_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.complaint_images ci
    join public.complaints c on c.id = ci.complaint_id
    where ci.storage_path = p_path
      and (c.student_id = auth.uid() or public.can_manage_hostel(c.hostel_id))
  )
$$;

-- ---------------------------------------------------------------------
-- 2.8 Announcements → notify residents
-- ---------------------------------------------------------------------
create or replace function public.notify_announcement()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, title, message, type, link)
  select distinct a.student_id, 'New announcement', new.title, 'announcement', '/student/announcements'
  from public.allocations a
  where a.status = 'active' and (new.hostel_id is null or a.hostel_id = new.hostel_id);
  return new;
end $$;

create trigger announcements_notify
  after insert on public.announcements
  for each row execute function public.notify_announcement();

-- ---------------------------------------------------------------------
-- 2.9 Fees and payments
-- ---------------------------------------------------------------------
-- Issue a fee structure's dues to every current resident (idempotent:
-- a student never gets the same structure twice).
create or replace function public.apply_fee_structure(p_structure uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_fs public.fee_structures%rowtype;
  v_count int;
begin
  if not public.is_admin() then raise exception 'Only admins can issue fees' using errcode = '42501'; end if;
  select * into v_fs from public.fee_structures where id = p_structure;
  if not found then raise exception 'Fee structure not found'; end if;

  with issued as (
    insert into public.fees (student_id, structure_id, hostel_id, title, amount, due_date)
    select a.student_id, v_fs.id, a.hostel_id, v_fs.title, v_fs.amount, v_fs.due_date
    from public.allocations a
    where a.status = 'active' and (v_fs.hostel_id is null or a.hostel_id = v_fs.hostel_id)
    on conflict (student_id, structure_id) do nothing
    returning student_id
  ), notified as (
    insert into public.notifications (user_id, title, message, type, link)
    select student_id, 'New fee due',
           format('%s: ₹%s due on %s', v_fs.title, v_fs.amount, to_char(v_fs.due_date, 'DD Mon YYYY')),
           'fee', '/student/fees'
    from issued
    returning 1
  )
  select count(*) into v_count from notified;
  return v_count;
end $$;

create or replace function public.create_fee_structure(
  p_hostel uuid, p_title text, p_amount numeric, p_due date, p_description text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_count int;
begin
  if not public.is_admin() then raise exception 'Only admins can configure fees' using errcode = '42501'; end if;
  insert into public.fee_structures (hostel_id, title, amount, due_date, description, created_by)
  values (p_hostel, trim(p_title), p_amount, p_due, nullif(trim(coalesce(p_description, '')), ''), auth.uid())
  returning id into v_id;
  v_count := public.apply_fee_structure(v_id);
  return jsonb_build_object('structure_id', v_id, 'issued', v_count);
end $$;

-- DEMO payment: no money moves. It records a payment with a DEMO- reference.
create or replace function public.record_demo_payment(p_fee uuid, p_method text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_fee public.fees%rowtype;
  v_ref text := 'DEMO-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10));
begin
  if p_method not in ('demo_upi', 'demo_card') then raise exception 'Invalid demo payment method'; end if;
  select * into v_fee from public.fees where id = p_fee for update;
  if not found or v_fee.student_id <> auth.uid() then raise exception 'Fee not found'; end if;
  if v_fee.status = 'paid' then raise exception 'This fee is already paid'; end if;

  insert into public.payments (fee_id, student_id, amount, method, transaction_ref, is_demo, recorded_by)
  values (v_fee.id, v_fee.student_id, v_fee.amount, p_method, v_ref, true, auth.uid());
  update public.fees set status = 'paid', paid_at = now() where id = v_fee.id;
  perform public._notify(v_fee.student_id, 'Payment received',
    format('₹%s received for %s (ref %s)', v_fee.amount, v_fee.title, v_ref), 'fee', '/student/fees');
  return jsonb_build_object('transaction_ref', v_ref, 'amount', v_fee.amount);
end $$;

-- Admin records a cash / bank transfer paid at the office.
create or replace function public.record_offline_payment(p_fee uuid, p_method text, p_reference text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_fee public.fees%rowtype;
  v_ref text := coalesce(nullif(trim(coalesce(p_reference, '')), ''),
                         'OFF-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10)));
begin
  if not public.is_admin() then raise exception 'Only admins can record payments' using errcode = '42501'; end if;
  if p_method not in ('cash', 'bank_transfer') then raise exception 'Invalid payment method'; end if;
  select * into v_fee from public.fees where id = p_fee for update;
  if not found then raise exception 'Fee not found'; end if;
  if v_fee.status = 'paid' then raise exception 'This fee is already paid'; end if;

  insert into public.payments (fee_id, student_id, amount, method, transaction_ref, is_demo, recorded_by)
  values (v_fee.id, v_fee.student_id, v_fee.amount, p_method, v_ref, false, auth.uid());
  update public.fees set status = 'paid', paid_at = now() where id = v_fee.id;
  perform public._notify(v_fee.student_id, 'Payment recorded',
    format('₹%s for %s was recorded by the office', v_fee.amount, v_fee.title), 'fee', '/student/fees');
  return jsonb_build_object('transaction_ref', v_ref);
end $$;

-- ---------------------------------------------------------------------
-- 2.10 User administration
-- ---------------------------------------------------------------------
create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can change roles' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own role'; end if;
  if p_role not in ('student', 'warden', 'admin') then raise exception 'Invalid role'; end if;
  if p_role <> 'student' and exists (
      select 1 from public.allocations where student_id = p_user and status = 'active') then
    raise exception 'Vacate this user''s room before making them staff';
  end if;

  update public.profiles set role = p_role where id = p_user;
  if not found then raise exception 'User not found'; end if;
  if p_role <> 'warden' then
    delete from public.hostel_assignments where warden_id = p_user;
  end if;
  perform public._notify(p_user, 'Account role updated',
    format('An administrator set your role to %s. Please sign in again.', p_role), 'info', null);
end $$;

create or replace function public.admin_set_active(p_user uuid, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can change account status' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'You cannot deactivate yourself'; end if;
  update public.profiles set is_active = p_active where id = p_user;
  if not found then raise exception 'User not found'; end if;
end $$;

-- ---------------------------------------------------------------------
-- 2.11 Statistics (all computed live, nothing hard-coded)
-- ---------------------------------------------------------------------
-- Public numbers for the landing page (safe to show anonymously).
create or replace function public.public_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'hostels',  (select count(*) from public.hostels),
    'rooms',    (select count(*) from public.rooms),
    'beds',     (select coalesce(sum(capacity), 0) from public.rooms),
    'residents',(select count(*) from public.allocations where status = 'active'),
    'resolved', (select count(*) from public.complaints where status = 'resolved')
  )
$$;

-- Per-hostel numbers for the hostels the caller manages.
create or replace function public.get_hostel_stats()
returns table (
  hostel_id uuid, name text, code text, rooms bigint, beds bigint, occupied bigint,
  pending_applications bigint, open_complaints bigint,
  fees_pending numeric, fees_collected numeric)
language sql stable security definer set search_path = public as $$
  select h.id, h.name, h.code,
    (select count(*) from public.rooms r where r.hostel_id = h.id),
    (select coalesce(sum(r.capacity), 0) from public.rooms r where r.hostel_id = h.id),
    (select coalesce(sum(r.occupied), 0) from public.rooms r where r.hostel_id = h.id),
    (select count(*) from public.applications a where a.hostel_id = h.id and a.status = 'pending'),
    (select count(*) from public.complaints c where c.hostel_id = h.id and c.status <> 'resolved'),
    (select coalesce(sum(f.amount), 0) from public.fees f where f.hostel_id = h.id and f.status = 'pending'),
    (select coalesce(sum(f.amount), 0) from public.fees f where f.hostel_id = h.id and f.status = 'paid')
  from public.hostels h
  where public.can_manage_hostel(h.id)
  order by h.name
$$;

-- ---------------------------------------------------------------------
-- 2.12 Lock down internal functions
-- ---------------------------------------------------------------------
revoke execute on function public._notify(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public._notify_hostel_wardens(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public._allocate_bed(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.sync_room_occupancy() from public, anon, authenticated;
revoke execute on function public.notify_announcement() from public, anon, authenticated;
