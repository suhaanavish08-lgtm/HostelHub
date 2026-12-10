-- =====================================================================
-- HostelHub – 1. Tables, constraints and indexes
-- =====================================================================
-- Every table uses UUID primary keys and timestamps.
-- Users live in Supabase's auth.users; public.profiles holds app data
-- (name, SRN, role ...) and shares the same id.
-- =====================================================================

-- ---------- profiles -------------------------------------------------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,          -- unique id (UUID)
  full_name      text not null default '',                                               -- person's name
  email          text not null,                                                          -- login e-mail (copied from auth.users)
  srn            text unique,                       -- Student Registration Number (students only)
  phone          text,                                                                   -- mobile number
  department     text,                                                                   -- e.g. Computer Science
  academic_year  int  check (academic_year between 1 and 5),                             -- year of study 1–5
  role           text not null default 'student' check (role in ('student', 'warden', 'admin')), -- student / warden / admin
  is_active      boolean not null default true,                                          -- false = account disabled by admin
  created_at     timestamptz not null default now(),                                     -- when the row was created
  updated_at     timestamptz not null default now()                                      -- last time the row changed
);
create index profiles_role_idx on public.profiles (role);

-- ---------- hostels --------------------------------------------------
create table public.hostels (
  id            uuid primary key default gen_random_uuid(),                              -- unique id (UUID)
  name          text not null unique,                                                    -- display name
  code          text not null unique,                                                    -- short code, e.g. ABH
  hostel_type   text not null check (hostel_type in ('boys', 'girls', 'co-ed')),         -- boys / girls / co-ed
  address       text,                                                                    -- where it is
  description   text,                                                                    -- free text
  total_floors  int  not null default 1 check (total_floors between 1 and 50),           -- number of floors
  facilities    text[] not null default '{}',                                            -- list like {Wi-Fi, Mess}
  created_at    timestamptz not null default now(),                                      -- when the row was created
  updated_at    timestamptz not null default now()                                       -- last time the row changed
);

-- ---------- rooms ----------------------------------------------------
-- "occupied" is only ever changed by the allocation trigger (see 0002),
-- and the CHECK constraint makes overbooking impossible at the DB level.
create table public.rooms (
  id            uuid primary key default gen_random_uuid(),                              -- unique id (UUID)
  hostel_id     uuid not null references public.hostels (id) on delete cascade,          -- which hostel (foreign key)
  room_number   text not null,                                                           -- e.g. ABH-101
  floor         int  not null check (floor >= 0),                                        -- 0 = ground floor
  room_type     text not null check (room_type in ('single', 'double', 'triple', 'quad')), -- single / double / triple / quad
  capacity      int  not null check (capacity between 1 and 8),                          -- number of beds
  occupied      int  not null default 0,                                                 -- beds taken – changed ONLY by the allocation trigger
  facilities    text[] not null default '{}',                                            -- list like {Wi-Fi, Mess}
  status        text not null default 'available' check (status in ('available', 'maintenance')), -- current state (see CHECK list)
  created_at    timestamptz not null default now(),                                      -- when the row was created
  updated_at    timestamptz not null default now(),                                      -- last time the row changed
  unique (hostel_id, room_number),
  constraint rooms_occupancy_check check (occupied >= 0 and occupied <= capacity)
);
create index rooms_hostel_idx on public.rooms (hostel_id);

-- ---------- hostel_assignments (warden ↔ hostel) ---------------------
create table public.hostel_assignments (
  id           uuid primary key default gen_random_uuid(),                               -- unique id (UUID)
  warden_id    uuid not null references public.profiles (id) on delete cascade,          -- the warden (a profile)
  hostel_id    uuid not null references public.hostels (id) on delete cascade,           -- which hostel (foreign key)
  assigned_by  uuid references public.profiles (id) on delete set null,                  -- admin who made the assignment
  created_at   timestamptz not null default now(),                                       -- when the row was created
  unique (warden_id, hostel_id)
);
create index hostel_assignments_hostel_idx on public.hostel_assignments (hostel_id);

-- ---------- applications ---------------------------------------------
create table public.applications (
  id               uuid primary key default gen_random_uuid(),                           -- unique id (UUID)
  student_id       uuid not null references public.profiles (id) on delete cascade,      -- the student (a profile)
  room_id          uuid not null references public.rooms (id) on delete cascade,         -- which room (foreign key)
  hostel_id        uuid not null references public.hostels (id) on delete cascade,       -- which hostel (foreign key)
  student_note     text,                                                                 -- student's message to the warden
  status           text not null default 'pending'                                       -- current state (see CHECK list)
                   check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  decision_reason  text,                                                                 -- warden's reason (required when rejecting)
  reviewed_by      uuid references public.profiles (id) on delete set null,              -- who approved/rejected
  reviewed_at      timestamptz,                                                          -- when it was reviewed
  created_at       timestamptz not null default now(),                                   -- when the row was created
  updated_at       timestamptz not null default now()                                    -- last time the row changed
);
-- A student can have only ONE pending application at a time.
create unique index applications_one_pending_per_student
  on public.applications (student_id) where status = 'pending';
create index applications_hostel_status_idx on public.applications (hostel_id, status);

-- ---------- allocations ----------------------------------------------
create table public.allocations (
  id              uuid primary key default gen_random_uuid(),                            -- unique id (UUID)
  student_id      uuid not null references public.profiles (id) on delete cascade,       -- the student (a profile)
  room_id         uuid not null references public.rooms (id) on delete restrict,         -- which room (foreign key)
  hostel_id       uuid not null references public.hostels (id) on delete restrict,       -- which hostel (foreign key)
  application_id  uuid references public.applications (id) on delete set null,           -- the application that led to this bed (if any)
  status          text not null default 'active' check (status in ('active', 'vacated')), -- current state (see CHECK list)
  allocated_by    uuid references public.profiles (id) on delete set null,               -- warden/admin who allocated
  start_date      date not null default current_date,                                    -- move-in date
  end_date        date,                                                                  -- move-out date (when vacated)
  created_at      timestamptz not null default now(),                                    -- when the row was created
  updated_at      timestamptz not null default now()                                     -- last time the row changed
);
-- A student can hold only ONE active bed.
create unique index allocations_one_active_per_student
  on public.allocations (student_id) where status = 'active';
create index allocations_room_idx on public.allocations (room_id) where status = 'active';
create index allocations_hostel_idx on public.allocations (hostel_id, status);

-- ---------- fee_structures (configured by admin) ---------------------
create table public.fee_structures (
  id           uuid primary key default gen_random_uuid(),                               -- unique id (UUID)
  hostel_id    uuid references public.hostels (id) on delete cascade,  -- null = all hostels
  title        text not null,                                                            -- short heading
  amount       numeric(10, 2) not null check (amount > 0),                               -- money in ₹ (always > 0)
  due_date     date not null,                                                            -- last date to pay
  description  text,                                                                     -- free text
  created_by   uuid references public.profiles (id) on delete set null,                  -- who created it
  created_at   timestamptz not null default now()                                        -- when the row was created
);

-- ---------- fees (one due per student) -------------------------------
create table public.fees (
  id            uuid primary key default gen_random_uuid(),                              -- unique id (UUID)
  student_id    uuid not null references public.profiles (id) on delete cascade,         -- the student (a profile)
  structure_id  uuid references public.fee_structures (id) on delete set null,           -- the fee structure it came from
  hostel_id     uuid references public.hostels (id) on delete set null,                  -- which hostel (foreign key)
  title         text not null,                                                           -- short heading
  amount        numeric(10, 2) not null check (amount > 0),                              -- money in ₹ (always > 0)
  due_date      date not null,                                                           -- last date to pay
  status        text not null default 'pending' check (status in ('pending', 'paid')),   -- current state (see CHECK list)
  paid_at       timestamptz,                                                             -- when it was paid
  created_at    timestamptz not null default now(),                                      -- when the row was created
  unique (student_id, structure_id)
);
create index fees_student_idx on public.fees (student_id, status);

-- ---------- payments -------------------------------------------------
create table public.payments (
  id               uuid primary key default gen_random_uuid(),                           -- unique id (UUID)
  fee_id           uuid not null references public.fees (id) on delete cascade,          -- which due was paid
  student_id       uuid not null references public.profiles (id) on delete cascade,      -- the student (a profile)
  amount           numeric(10, 2) not null check (amount > 0),                           -- money in ₹ (always > 0)
  method           text not null check (method in ('demo_upi', 'demo_card', 'cash', 'bank_transfer')), -- demo_upi / demo_card / cash / bank_transfer
  transaction_ref  text not null unique,                                                 -- unique receipt number (DEMO-… for demo payments)
  is_demo          boolean not null default true,                                        -- true = demonstration payment, no real money
  recorded_by      uuid references public.profiles (id) on delete set null,              -- who recorded it
  paid_at          timestamptz not null default now()                                    -- when it was paid
);
create index payments_student_idx on public.payments (student_id);

-- ---------- maintenance_staff ----------------------------------------
create table public.maintenance_staff (
  id              uuid primary key default gen_random_uuid(),                            -- unique id (UUID)
  hostel_id       uuid references public.hostels (id) on delete set null,                -- which hostel (foreign key)
  name            text not null,                                                         -- display name
  phone           text,                                                                  -- mobile number
  specialization  text not null default 'general'                                        -- trade: electrical, plumbing …
                  check (specialization in ('electrical', 'plumbing', 'carpentry', 'cleaning', 'internet', 'general')),
  is_active       boolean not null default true,                                         -- false = account disabled by admin
  created_at      timestamptz not null default now()                                     -- when the row was created
);

-- ---------- complaints -----------------------------------------------
create table public.complaints (
  id                 uuid primary key default gen_random_uuid(),                         -- unique id (UUID)
  student_id         uuid not null references public.profiles (id) on delete cascade,    -- the student (a profile)
  hostel_id          uuid not null references public.hostels (id) on delete cascade,     -- which hostel (foreign key)
  room_id            uuid references public.rooms (id) on delete set null,               -- which room (foreign key)
  title              text not null check (char_length(title) between 3 and 120),         -- short heading
  category           text not null                                                       -- type of problem
                     check (category in ('electrical', 'plumbing', 'carpentry', 'cleaning', 'internet', 'furniture', 'other')),
  description        text not null check (char_length(description) between 10 and 2000), -- free text
  priority           text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')), -- low / medium / high / urgent
  status             text not null default 'submitted'                                   -- current state (see CHECK list)
                     check (status in ('submitted', 'reviewed', 'assigned', 'in_progress', 'resolved')),
  assigned_staff_id  uuid references public.maintenance_staff (id) on delete set null,   -- maintenance person working on it
  resolution_notes   text,                                                               -- what was fixed
  feedback_rating    int check (feedback_rating between 1 and 5),                        -- student rating 1–5 after resolution
  feedback_comment   text,                                                               -- student's comment
  resolved_at        timestamptz,                                                        -- when it was resolved
  created_at         timestamptz not null default now(),                                 -- when the row was created
  updated_at         timestamptz not null default now()                                  -- last time the row changed
);
create index complaints_hostel_status_idx on public.complaints (hostel_id, status);
create index complaints_student_idx on public.complaints (student_id);

-- ---------- complaint_images -----------------------------------------
create table public.complaint_images (
  id            uuid primary key default gen_random_uuid(),                              -- unique id (UUID)
  complaint_id  uuid not null references public.complaints (id) on delete cascade,       -- which complaint
  storage_path  text not null unique,     -- path inside the "complaint-images" bucket
  file_name     text not null,                                                           -- original file name
  mime_type     text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')), -- image/jpeg, image/png or image/webp
  size_bytes    int  not null check (size_bytes > 0 and size_bytes <= 5242880),          -- file size (max 5 MB)
  uploaded_by   uuid not null references public.profiles (id) on delete cascade,         -- student who uploaded
  created_at    timestamptz not null default now()                                       -- when the row was created
);
create index complaint_images_complaint_idx on public.complaint_images (complaint_id);

-- ---------- complaint_history (status timeline) ----------------------
create table public.complaint_history (
  id            uuid primary key default gen_random_uuid(),                              -- unique id (UUID)
  complaint_id  uuid not null references public.complaints (id) on delete cascade,       -- which complaint
  status        text not null,                                                           -- current state (see CHECK list)
  note          text,                                                                    -- optional comment shown on the timeline
  changed_by    uuid references public.profiles (id) on delete set null,                 -- who changed the status
  created_at    timestamptz not null default now()                                       -- when the row was created
);
create index complaint_history_complaint_idx on public.complaint_history (complaint_id, created_at);

-- ---------- announcements --------------------------------------------
create table public.announcements (
  id          uuid primary key default gen_random_uuid(),                                -- unique id (UUID)
  hostel_id   uuid references public.hostels (id) on delete cascade,  -- null = everyone
  title       text not null check (char_length(title) between 3 and 150),                -- short heading
  body        text not null,                                                             -- the announcement text
  priority    text not null default 'normal' check (priority in ('normal', 'important', 'urgent')), -- low / medium / high / urgent
  created_by  uuid references public.profiles (id) on delete set null,                   -- who created it
  created_at  timestamptz not null default now()                                         -- when the row was created
);
create index announcements_hostel_idx on public.announcements (hostel_id, created_at desc);

-- ---------- notifications --------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),                                -- unique id (UUID)
  user_id     uuid not null references public.profiles (id) on delete cascade,           -- who receives the notification
  title       text not null,                                                             -- short heading
  message     text not null,                                                             -- notification / message text
  type        text not null default 'info',   -- application | complaint | fee | announcement | info
  link        text,                                                                      -- page to open when clicked
  is_read     boolean not null default false,                                            -- has the user seen it?
  created_at  timestamptz not null default now()                                         -- when the row was created
);
create index notifications_user_idx on public.notifications (user_id, is_read, created_at desc);

-- ---------- visitors -------------------------------------------------
create table public.visitors (
  id            uuid primary key default gen_random_uuid(),                              -- unique id (UUID)
  hostel_id     uuid not null references public.hostels (id) on delete cascade,          -- which hostel (foreign key)
  student_id    uuid references public.profiles (id) on delete set null,                 -- the student (a profile)
  visitor_name  text not null,                                                           -- visitor's name
  relation      text,                                                                    -- e.g. Father, Friend
  phone         text,                                                                    -- mobile number
  purpose       text,                                                                    -- reason for the visit
  entry_time    timestamptz not null default now(),                                      -- when they came in
  exit_time     timestamptz,                                                             -- when they left (null = still inside)
  recorded_by   uuid references public.profiles (id) on delete set null,                 -- who recorded it
  constraint visitors_exit_after_entry check (exit_time is null or exit_time >= entry_time)
);
create index visitors_hostel_idx on public.visitors (hostel_id, entry_time desc);

-- ---------- contact_messages (landing page form) ---------------------
create table public.contact_messages (
  id          uuid primary key default gen_random_uuid(),                                -- unique id (UUID)
  name        text not null check (char_length(name) between 2 and 100),                 -- display name
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),               -- login e-mail (copied from auth.users)
  message     text not null check (char_length(message) between 10 and 2000),            -- notification / message text
  created_at  timestamptz not null default now()                                         -- when the row was created
);

-- ---------- updated_at helper ----------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_updated_at     before update on public.profiles     for each row execute function public.set_updated_at();
create trigger hostels_updated_at      before update on public.hostels      for each row execute function public.set_updated_at();
create trigger rooms_updated_at        before update on public.rooms        for each row execute function public.set_updated_at();
create trigger applications_updated_at before update on public.applications for each row execute function public.set_updated_at();
create trigger allocations_updated_at  before update on public.allocations  for each row execute function public.set_updated_at();
create trigger complaints_updated_at   before update on public.complaints   for each row execute function public.set_updated_at();
