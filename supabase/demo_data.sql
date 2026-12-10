-- =====================================================================
-- HostelHub – demo accounts + demo records
-- Run in Supabase → SQL Editor AFTER migrations and seed.sql.
-- It creates 11 demo logins and then uses the app's own workflow
-- functions (apply, approve, complain, pay ...) to create realistic data.
-- Safe to re-run: it stops if the demo admin already exists.
-- =====================================================================

-- Helper: create a confirmed e-mail/password user (only if missing).
create or replace function pg_temp.demo_user(p_email text, p_password text, p_meta jsonb)
returns uuid language plpgsql as $$
declare
  v_id uuid;                                                          -- id of the user
begin
  select id into v_id from auth.users where email = p_email;          -- already there?
  if v_id is not null then return v_id; end if;                       -- yes → reuse it
  v_id := gen_random_uuid();                                          -- new user id
  insert into auth.users (                                            -- the login itself
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new)
  values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),          -- bcrypt hash, never plain text
    now(),                                                            -- e-mail already verified
    '{"provider":"email","providers":["email"]}', p_meta, now(), now(),
    '', '', '', '');                                                  -- GoTrue expects '' not NULL
  insert into auth.identities (                                       -- links the login to "email" provider
    id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), v_id, v_id::text, 'email',
    jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true),
    now(), now(), now());
  return v_id;                                                        -- profile row is made by our trigger
end $$;

-- Helper: pretend to be a user so the workflow functions see auth.uid().
create or replace function pg_temp.act_as(p_user uuid)
returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

do $$
declare
  pw  text := 'CHANGE-ME-before-running';     -- ⚠ choose your own demo password (never commit the real one)
  dom text := '@hostelhub.demo';               -- demo e-mail domain
  admin_id uuid; w_abh uuid; w_kcg uuid;       -- staff
  s1 uuid; s2 uuid; s3 uuid; s4 uuid; s5 uuid; s6 uuid; s7 uuid; s8 uuid;  -- students
  abh uuid; kcg uuid; vsr uuid;                -- hostels
  app uuid; c uuid; fee uuid;                  -- scratch ids
  st_elec uuid; st_it uuid; st_kcg uuid;       -- maintenance staff
begin
  if exists (select 1 from auth.users where email = 'admin' || dom) then
    raise notice 'Demo data already present – nothing to do.';
    return;
  end if;

  -- 1. Accounts (every sign-up becomes a student via handle_new_user) --------
  admin_id := pg_temp.demo_user('admin' || dom, pw, '{"full_name":"Dr. Anil Kumar","phone":"9880011001"}');
  w_abh := pg_temp.demo_user('warden.abh' || dom, pw, '{"full_name":"Rajesh Nair","phone":"9880011002"}');
  w_kcg := pg_temp.demo_user('warden.kcg' || dom, pw, '{"full_name":"Sunita Rao","phone":"9880011003"}');
  s1 := pg_temp.demo_user('arjun' || dom,  pw, '{"full_name":"Arjun Mehta","srn":"R23CS001","phone":"9900000001","department":"Computer Science","academic_year":"2"}');
  s2 := pg_temp.demo_user('rahul' || dom,  pw, '{"full_name":"Rahul Verma","srn":"R23EC014","phone":"9900000002","department":"Electronics & Communication","academic_year":"2"}');
  s3 := pg_temp.demo_user('karthik' || dom,pw, '{"full_name":"Karthik S","srn":"R22ME031","phone":"9900000003","department":"Mechanical","academic_year":"3"}');
  s4 := pg_temp.demo_user('ananya' || dom, pw, '{"full_name":"Ananya Iyer","srn":"R23IS007","phone":"9900000004","department":"Information Science","academic_year":"2"}');
  s5 := pg_temp.demo_user('sneha' || dom,  pw, '{"full_name":"Sneha Patil","srn":"R24CS052","phone":"9900000005","department":"Computer Science","academic_year":"1"}');
  s6 := pg_temp.demo_user('rohan' || dom,  pw, '{"full_name":"Rohan Das","srn":"R24CV009","phone":"9900000006","department":"Civil","academic_year":"1"}');
  s7 := pg_temp.demo_user('meera' || dom,  pw, '{"full_name":"Meera Nair","srn":"R23AI021","phone":"9900000007","department":"Artificial Intelligence & ML","academic_year":"2"}');
  s8 := pg_temp.demo_user('vikram' || dom, pw, '{"full_name":"Vikram Joshi","srn":"R25CS003","phone":"9900000008","department":"Computer Science","academic_year":"1"}');

  -- 2. Promote staff (allowed here because the SQL editor has no auth.uid()) --
  update public.profiles set role = 'admin'  where id = admin_id;
  update public.profiles set role = 'warden' where id in (w_abh, w_kcg);

  select id into abh from public.hostels where code = 'ABH';
  select id into kcg from public.hostels where code = 'KCG';
  select id into vsr from public.hostels where code = 'VSR';
  insert into public.hostel_assignments (warden_id, hostel_id, assigned_by) values
    (w_abh, abh, admin_id), (w_kcg, kcg, admin_id), (w_kcg, vsr, admin_id);

  -- 3. Applications → approvals (real workflow functions) -------------------
  perform pg_temp.act_as(s1); app := public.apply_for_room((select id from rooms where room_number = 'ABH-001'), 'Prefer a room near the library');
  perform pg_temp.act_as(w_abh); perform public.review_application(app, 'approved', 'Welcome to ABH!');
  perform pg_temp.act_as(s2); app := public.apply_for_room((select id from rooms where room_number = 'ABH-001'), 'Same room as Arjun please');
  perform pg_temp.act_as(w_abh); perform public.review_application(app, 'approved', null);
  perform pg_temp.act_as(s3); app := public.apply_for_room((select id from rooms where room_number = 'ABH-103'), null);
  perform pg_temp.act_as(w_abh); perform public.review_application(app, 'approved', null);
  perform pg_temp.act_as(s4); app := public.apply_for_room((select id from rooms where room_number = 'KCG-101'), 'Ground floor preferred');
  perform pg_temp.act_as(w_kcg); perform public.review_application(app, 'approved', null);
  perform pg_temp.act_as(s5); app := public.apply_for_room((select id from rooms where room_number = 'KCG-101'), null);
  perform pg_temp.act_as(w_kcg); perform public.review_application(app, 'approved', null);
  -- pending ones for the warden to review in the demo
  perform pg_temp.act_as(s6); perform public.apply_for_room((select id from rooms where room_number = 'ABH-202'), 'First-year student, need a triple room');
  perform pg_temp.act_as(s7); perform public.apply_for_room((select id from rooms where room_number = 'KCG-203'), 'Would like a room with friends from AI-ML');
  -- s8 (Vikram) has nothing yet: use him to test the full flow yourself.

  -- 4. Fees (admin) and one demo payment each ------------------------------
  perform pg_temp.act_as(admin_id);
  perform public.create_fee_structure(abh, 'Hostel Fee – Even Semester 2027', 42000, '2027-01-15', 'Room rent for Jan–Jun 2027');
  perform public.create_fee_structure(kcg, 'Hostel Fee – Even Semester 2027', 45000, '2027-01-15', 'Room rent for Jan–Jun 2027');
  perform public.create_fee_structure(null, 'Mess Fee – December 2026', 3800, '2026-12-05', 'Monthly mess charges');
  perform pg_temp.act_as(s1);
  select id into fee from public.fees where student_id = s1 and title like 'Hostel Fee%';
  perform public.record_demo_payment(fee, 'demo_upi');
  perform pg_temp.act_as(s4);
  select id into fee from public.fees where student_id = s4 and title like 'Mess Fee%';
  perform public.record_demo_payment(fee, 'demo_card');

  -- 5. Complaints moving through the timeline ------------------------------
  select id into st_elec from public.maintenance_staff where name = 'Ramesh Kumar';
  select id into st_it   from public.maintenance_staff where name = 'Campus IT Helpdesk';
  select id into st_kcg  from public.maintenance_staff where name = 'Manjunath R';

  perform pg_temp.act_as(s1);
  c := public.create_complaint('Ceiling fan not working', 'electrical',
        'The ceiling fan in our room stopped working yesterday night. It hums but does not spin.', 'high');
  perform pg_temp.act_as(w_abh);
  perform public.update_complaint_status(c, 'reviewed', 'Checked – capacitor likely faulty');
  perform public.update_complaint_status(c, 'assigned', 'Electrician assigned', st_elec);
  perform public.update_complaint_status(c, 'in_progress', 'Replacement part ordered');

  perform pg_temp.act_as(s3);
  perform public.create_complaint('Bathroom tap leaking', 'plumbing',
        'The tap in the attached bathroom keeps dripping and the floor stays wet all day.', 'medium');

  perform pg_temp.act_as(s4);
  c := public.create_complaint('Wi-Fi keeps disconnecting', 'internet',
        'Wi-Fi on the first floor disconnects every few minutes, making online classes difficult.', 'high');
  perform pg_temp.act_as(w_kcg);
  perform public.update_complaint_status(c, 'reviewed', null);
  perform public.update_complaint_status(c, 'assigned', 'IT helpdesk informed', st_it);
  perform public.update_complaint_status(c, 'in_progress', null);
  perform public.update_complaint_status(c, 'resolved', 'Access point on floor 1 replaced and tested');
  perform pg_temp.act_as(s4);
  perform public.submit_complaint_feedback(c, 5, 'Fixed within a day, thank you!');

  perform pg_temp.act_as(s5);
  perform public.create_complaint('Study chair is broken', 'furniture',
        'One leg of the study chair is cracked and the chair wobbles when I sit on it.', 'low');

  -- 6. Announcements & visitors ---------------------------------------------
  insert into public.announcements (hostel_id, title, body, priority, created_by) values
    (abh, 'Water supply maintenance on Saturday',
     'Water supply will be off from 10 AM to 1 PM on Saturday for tank cleaning. Please store water in advance.', 'important', w_abh),
    (kcg, 'Hostel Day celebrations',
     'Hostel Day will be held on 20 December in the courtyard. Cultural event registrations close on 15 December.', 'normal', w_kcg);

  insert into public.visitors (hostel_id, student_id, visitor_name, relation, phone, purpose, entry_time, exit_time, recorded_by) values
    (abh, s1, 'Suresh Mehta', 'Father', '9812345670', 'Dropped off winter clothes', now() - interval '2 days 3 hours', now() - interval '2 days 2 hours', w_abh),
    (kcg, s4, 'Lakshmi Iyer', 'Mother', '9812345671', 'Weekend visit', now() - interval '40 minutes', null, w_kcg);

  raise notice 'Demo data created.';
end $$;

-- Quick check
select role, count(*) from public.profiles group by role order by role;
