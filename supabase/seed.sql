-- =====================================================================
-- HostelHub – demonstration data (buildings, rooms, staff, notices)
-- Run AFTER the migrations. Safe to run more than once.
-- User accounts, applications, fees and complaints are created by
-- scripts/seed-demo.mjs (it needs the Auth admin API).
-- =====================================================================

insert into public.hostels (name, code, hostel_type, address, description, total_floors, facilities) values
  ('Aryabhata Boys Hostel', 'ABH', 'boys', 'North Campus, Block A',
   'Spacious boys hostel close to the engineering blocks and the central library.', 4,
   array['Wi-Fi', 'Mess', 'Laundry', 'Gym', 'Study Hall', '24x7 Security']),
  ('Kalpana Chawla Girls Hostel', 'KCG', 'girls', 'South Campus, Block C',
   'Secure girls hostel with biometric entry, a reading room and a rooftop garden.', 4,
   array['Wi-Fi', 'Mess', 'Laundry', 'Reading Room', 'Biometric Entry', 'CCTV']),
  ('Visvesvaraya Residency', 'VSR', 'co-ed', 'East Campus, near Gate 3',
   'Modern residency for senior students with single and double rooms and attached baths.', 3,
   array['Wi-Fi', 'Attached Bath', 'Air Conditioning', 'Mess', 'Power Backup'])
on conflict (code) do nothing;

-- Rooms: floors 0..(total_floors-1), 6 rooms per floor, mixed types.
insert into public.rooms (hostel_id, room_number, floor, room_type, capacity, facilities, status)
select h.id,
       h.code || '-' || f || lpad(n::text, 2, '0'),
       f,
       t.room_type,
       t.capacity,
       t.facilities,
       case when f = 0 and n = 6 then 'maintenance' else 'available' end
from public.hostels h
cross join generate_series(0, 3) f
cross join generate_series(1, 6) n
cross join lateral (
  select case
           when h.code = 'VSR' and n <= 3 then 'single'
           when n in (1, 2) then 'double'
           when n in (3, 4, 5) then 'triple'
           else 'quad' end as room_type
) rt
cross join lateral (
  select rt.room_type,
         case rt.room_type when 'single' then 1 when 'double' then 2 when 'triple' then 3 else 4 end as capacity,
         case rt.room_type
           when 'single' then array['Study Table', 'Wardrobe', 'Attached Bath', 'AC']
           when 'double' then array['Study Table', 'Wardrobe', 'Attached Bath']
           else array['Study Table', 'Wardrobe', 'Ceiling Fan'] end as facilities
) t
where f < h.total_floors
on conflict (hostel_id, room_number) do nothing;

insert into public.maintenance_staff (hostel_id, name, phone, specialization)
select h.id, s.name, s.phone, s.spec
from (values
  ('ABH', 'Ramesh Kumar',   '9845012301', 'electrical'),
  ('ABH', 'Suresh Gowda',   '9845012302', 'plumbing'),
  ('KCG', 'Lakshmi Devi',   '9845012303', 'cleaning'),
  ('KCG', 'Manjunath R',    '9845012304', 'electrical'),
  ('VSR', 'Prakash Shetty', '9845012305', 'carpentry')
) as s(code, name, phone, spec)
join public.hostels h on h.code = s.code
where not exists (select 1 from public.maintenance_staff m where m.name = s.name);

insert into public.maintenance_staff (hostel_id, name, phone, specialization)
select null, 'Campus IT Helpdesk', '08022334455', 'internet'
where not exists (select 1 from public.maintenance_staff where name = 'Campus IT Helpdesk');

insert into public.announcements (hostel_id, title, body, priority)
select null, 'Welcome to HostelHub',
       'Room applications, complaints, fees and notices are now all online. Keep your profile up to date.',
       'important'
where not exists (select 1 from public.announcements where title = 'Welcome to HostelHub');
