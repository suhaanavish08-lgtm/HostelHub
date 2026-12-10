# HostelHub – Smart Hostel Management System
About the Project

HostelHub is a web-based hostel management system designed to make hostel activities easier and more organized. It provides a single platform for students, wardens, and administrators to manage hostel-related information.
**Stack:** React 19 + Vite · JavaScript · Tailwind CSS 4 · React Router · Lucide icons · Recharts · **Supabase** (PostgreSQL, Auth, Storage, Realtime, Edge Functions).

Features
Student
View available hostels and rooms.
Apply for hostel accommodation.
Check application and room allocation status.
View fee details.
Raise complaints.

Warden

Manage hostel rooms and residents.

Review student applications.

Handle complaints and maintenance.

Manage visitors.

Admin

Manage students and wardens.

Manage hostels and rooms.

Assign wardens.

Manage fees and view reports.
---

## 1. Quick start

```bash
npm install
cp .env.example .env      # already filled in for the hostelhub project
npm run dev               # http://localhost:5173
```

`.env.example` already points to the **hostelhub** Supabase project (ref `lojmauiymjgtlfjecvzm`, region ap-south-1). The migrations, seed data, demo accounts, storage bucket and Edge Function are **already applied** to it.

### Demo accounts (already created)

All demo accounts share one password. It is **not stored in this repository**: ask the project owner, or set your own with the SQL in §6.

| Role | E-mail | What to try |
|---|---|---|
| Admin | `admin@hostelhub.demo` | Analytics, hostels & rooms, users, fees, reports |
| Warden (ABH) | `warden.abh@hostelhub.demo` | Approve Rohan's pending application, update Arjun's fan complaint |
| Warden (KCG + VSR) | `warden.kcg@hostelhub.demo` | Approve Meera's application, visitor log |
| Student (allocated) | `arjun@hostelhub.demo` | My room, roommate, paid fee, complaint in progress |
| Student (allocated) | `ananya@hostelhub.demo` | Resolved complaint with feedback |
| Student (**no room yet**) | `vikram@hostelhub.demo` | Test the full apply → approve → complain flow |

Other students: `rahul`, `karthik`, `sneha`, `rohan` (pending application), `meera` (pending application) – all `@hostelhub.demo`.

---

## 2. Supabase settings you must check once

In the Supabase dashboard of your project:

1. **Authentication → URL Configuration**
   - *Site URL*: `http://localhost:5173` (later: your deployed URL)
   - *Redirect URLs*: add `http://localhost:5173/**` and your deployed URL `https://your-site/**`.
   These are needed for the e-mail verification link and the reset-password link.
2. **Authentication → Emails.** Supabase's built-in e-mail sender is for testing only: it has a very low hourly limit and may only deliver to your project team's addresses. For real student sign-ups, set up custom SMTP (*Authentication → Emails → SMTP Settings*, e.g. Resend or Brevo free tier).
   For a quick classroom demo you can instead turn **off** *Confirm email* (Authentication → Sign In / Providers → Email). Registration then logs the student in immediately. The app handles both cases.

---

## 3. Setting up a brand-new Supabase project (if you start over)

1. Create a project at supabase.com.
2. **SQL Editor → run these files in order:**
   1. `supabase/migrations/20261210000001_schema.sql` – tables, constraints, indexes
   2. `supabase/migrations/20261210000002_functions.sql` – helper functions, triggers, workflow RPCs
   3. `supabase/migrations/20261210000003_rls.sql` – Row Level Security + privileges
   4. `supabase/migrations/20261210000004_storage_realtime.sql` – photo bucket, storage policies, realtime
   5. `supabase/seed.sql` – 3 hostels, 66 rooms, maintenance staff
   6. `supabase/demo_data.sql` – demo accounts + applications, complaints, fees (optional)
   (Or with the Supabase CLI: `supabase link` then `supabase db push`.)
3. **Edge Function** (lets the admin create warden accounts):
   `supabase functions deploy create-staff-user` – Supabase provides its secrets automatically.
4. Make yourself admin if you didn't run the demo data: register in the app, then in the SQL Editor run
   `update public.profiles set role = 'admin' where email = 'you@college.edu';`
5. Copy the project URL and anon/publishable key into `.env`.

---

## 4. Architecture

```
Browser (React)  ──supabase-js──►  Supabase
  pages/            calls            ├─ Auth           (login, e-mail verification, reset)
  services/  ─────────────────────►  ├─ PostgREST API  (tables + RPC functions, protected by RLS)
  hooks/useRealtime ◄──────────────  ├─ Realtime       (live complaint / application / notification updates)
                                     ├─ Storage        (private "complaint-images" bucket, signed URLs)
                                     └─ Edge Function  (create-staff-user, uses the service key on the server)
```

### Folder structure

```
src/
  lib/supabase.js        Supabase configuration (the only client)
  contexts/              AuthContext (who is logged in), ToastContext (pop-up messages)
  hooks/                 useFetch, useRealtime, useTable (search/sort/pages), useManagedHostels
  services/              one file per area – every Supabase call lives here
  utils/                 constants, formatting, validation, CSV export, friendly errors
  layouts/               DashboardLayout (sidebar + top bar), AuthLayout, navigation.js
  components/ui/         Button, inputs, Card/StatCard, Modal/ConfirmDialog, badges, DataTable
  components/…           landing sections, RoomCard, RoomForm, ImageUploader, ComplaintTimeline, charts
  pages/auth/            Login, Register, CheckEmail, ForgotPassword, ResetPassword
  pages/student/         Overview, RoomExplorer, MyApplications, MyRoom, Fees, Complaints, NewComplaint
  pages/warden/          WardenOverview
  pages/admin/           Analytics, HostelsRooms, Users, WardenAssignments, Fees, Reports, ContactMessages
  pages/shared/          pages used by several roles (ComplaintDetail, ManageApplications, Residents, …)
supabase/
  migrations/            SQL schema, functions, RLS, storage
  seed.sql, demo_data.sql
  functions/create-staff-user/
tests/db.test.mjs        85 automated database tests (run: npm run test:db)
```

Every source file has a comment on nearly every line explaining what it does. The design is intentionally simple – a warm cream theme with orange accents (Inter + Instrument Serif fonts) and no animation library – so the code stays easy to read.

### Roles and who can do what

| | Student | Warden | Admin |
|---|---|---|---|
| Register themselves | ✅ | ❌ created/promoted by admin | ❌ created/promoted by admin |
| See rooms | all | all | all |
| Applications | apply / cancel own | review **own hostels** | review all |
| Allocate / vacate | – | own hostels | all |
| Complaints | create own + photos, feedback | manage own hostels, see photos | all |
| Fees | view & pay own (demo) | – | configure, record payments, reports |
| Announcements | read | post to own hostels | post anywhere |

---

## 5. Database design (16 tables)

`profiles` (1–1 with `auth.users`) · `hostels` · `rooms` · `hostel_assignments` (warden ↔ hostel) · `applications` · `allocations` · `fee_structures` · `fees` · `payments` · `maintenance_staff` · `complaints` · `complaint_images` · `complaint_history` · `announcements` · `notifications` · `visitors` · plus `contact_messages` for the landing-page form.

All primary keys are UUIDs; every table has timestamps, foreign keys, CHECK constraints and indexes.

### How overbooking is prevented (good exam question!)

Approving an application calls the database function `review_application`, which calls `_allocate_bed`:

1. `SELECT … FROM rooms WHERE id = … FOR UPDATE` **locks the room row**. If two wardens approve the last bed at the same moment, the second one waits until the first transaction finishes, then sees the updated count and gets "Room is already full".
2. A partial **unique index** `allocations(student_id) WHERE status = 'active'` stops one student from getting two beds.
3. `rooms.occupied` is updated only by a trigger, browsers have **no permission** to write that column, and the CHECK constraint `occupied <= capacity` is the final safety net.

The whole function runs as one transaction: if anything fails, nothing is saved.

### Security

- **RLS is enabled on every table.** Policies use helper functions: `is_admin()`, `is_warden_of(hostel)`, `can_manage_hostel(hostel)`.
- **Students can never make themselves admin.** The sign-up trigger always creates `role = 'student'` (ignoring anything sent from the browser), and browsers may only update `full_name, phone, department, academic_year, srn`. Role changes go through `admin_set_role`, which checks that the caller is an admin.
- **Workflow writes go through RPC functions** that check the caller's role (apply, approve, complain, pay …). Tables like `allocations`, `payments` and `notifications` have no insert policy at all.
- **Complaint photos** live in a **private** bucket under `<student-id>/<complaint-id>/…`. Storage policies let a student upload only into their own folder. Only the owner, that hostel's wardens and admins can read a photo, and the app shows it through **signed URLs** that expire after 1 hour. File type (JPG/PNG/WebP) and size (5 MB) are checked in the browser, the bucket and the database.
- The **service-role key is never in the frontend**: only the Edge Function uses it, on Supabase's servers.

### Demo payments

Payments are a **clearly labelled demonstration**: no card or UPI details are collected and no money moves. `record_demo_payment` stores a payment with a `DEMO-…` reference and `is_demo = true`. Admins can also record real cash/bank payments made at the office.

---

## 6. Testing

```bash
npm run test:db     # 85 tests: runs all migrations on PGlite (real Postgres in WebAssembly)
npm run build       # production build
```

The database tests cover RLS isolation between students and between wardens of different hostels, role protection, overbooking prevention, complaint photo rules, storage policies, the status timeline, fees and payments, announcements and visitors.

### Workflows to try in the app
1. `vikram` → Explore rooms → apply → `warden.abh` (or the relevant warden) approves → Vikram's *My room* updates live.
2. `arjun` → New complaint with photos → `warden.abh` opens it, sees the photos, assigns staff, moves it to Resolved → Arjun sees each step live and rates the fix.
3. `admin` → Hostels & rooms → add a hostel and rooms → Users → promote someone to warden → Warden assignments → Analytics.
4. `admin` → Fees → Configure fee → `arjun` → Fees → **Pay (demo)** → admin sees the payment and can export CSV.

Before a public demo, change the demo password:
```sql
update auth.users set encrypted_password = extensions.crypt('NEW-PASSWORD', extensions.gen_salt('bf'))
where email like '%@hostelhub.demo';
```

---

## 7. Deployment (Vercel or Netlify)

1. Push this repo to GitHub.
2. Import it in Vercel/Netlify. Build command `npm run build`, output folder `dist`.
3. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. **Single-page app routing:** `vercel.json` and `public/_redirects` are included so URLs like `/student/rooms` work on refresh.
5. Add the deployed URL to Supabase *Authentication → URL Configuration* (Site URL + Redirect URLs).
