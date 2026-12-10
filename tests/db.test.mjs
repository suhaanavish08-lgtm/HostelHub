// Database workflow tests.
// Runs the real migrations on PGlite (Postgres compiled to WebAssembly) with a
// tiny stub of Supabase's `auth` and `storage` schemas, then exercises every
// workflow as different users so Row Level Security is actually enforced.
//
//   npm run test:db
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const db = new PGlite()
let passed = 0
let failed = 0

function ok(cond, name) {
  if (cond) { passed++; console.log('  ✔', name) }
  else { failed++; console.log('  ✘', name) }
}
async function expectError(promise, pattern, name) {
  try { await promise; ok(false, `${name} (expected an error)`) }
  catch (e) { ok(pattern.test(e.message), `${name}  → "${e.message}"`) }
}

// Run a query as a signed-in user (or anon when id is null).
async function as(userId, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.query(userId ? 'set local role authenticated' : 'set local role anon')
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? ''])
    return tx.query(sql, params)
  })
}
const one = async (...a) => (await as(...a)).rows[0]

// ---------------------------------------------------------------- setup
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema storage;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant select, insert, delete on storage.objects to authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create publication supabase_realtime;
`)

const migrations = readdirSync(join(root, 'supabase/migrations')).sort()
for (const f of migrations) {
  await db.exec(readFileSync(join(root, 'supabase/migrations', f), 'utf8'))
  console.log('migrated', f)
}
await db.exec(readFileSync(join(root, 'supabase/seed.sql'), 'utf8'))
await db.exec(readFileSync(join(root, 'supabase/seed.sql'), 'utf8')) // idempotent
console.log('seeded (twice, idempotent)\n')

const newUser = async (email, meta) =>
  (await db.query(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
    [email, meta])).rows[0].id

// ---------------------------------------------------------------- tests
console.log('Registration & roles')
const admin = await newUser('admin@demo.edu', { full_name: 'Admin', role: 'admin' })
const wABH = await newUser('warden.abh@demo.edu', { full_name: 'Warden ABH' })
const wKCG = await newUser('warden.kcg@demo.edu', { full_name: 'Warden KCG' })
const s1 = await newUser('s1@demo.edu', { full_name: 'Student One', srn: 'r25eh135', academic_year: '2', role: 'admin' })
const s2 = await newUser('s2@demo.edu', { full_name: 'Student Two', srn: 'R25EH136' })
const s3 = await newUser('s3@demo.edu', { full_name: 'Student Three', srn: 'R25EH137' })
const s4 = await newUser('s4@demo.edu', { full_name: 'Student Four', srn: 'R25EH138' })

const p1 = (await db.query('select * from profiles where id = $1', [s1])).rows[0]
ok(p1.role === 'student', 'sign-up metadata role:"admin" is ignored → student')
ok(p1.srn === 'R25EH135' && p1.academic_year === 2, 'SRN upper-cased, year parsed')
await expectError(newUser('dup@demo.edu', { srn: 'R25EH135' }), /duplicate|unique/i, 'duplicate SRN rejected')
ok((await one(null, `select public.is_srn_available('r25eh135') v`)).v === false, 'is_srn_available (anon) works')

await expectError(as(s1, `update profiles set role = 'admin' where id = $1`, [s1]), /permission denied/i,
  'student cannot change own role')
await as(s1, `update profiles set phone = '9999999999' where id = $1`, [s1])
ok((await db.query('select phone from profiles where id=$1', [s1])).rows[0].phone === '9999999999', 'student edits own phone')
await expectError(as(s1, `update profiles set srn = 'X1' where id = $1`, [s1]), /administrator/i, 'student cannot change SRN once set')

await db.query(`update profiles set role = 'admin' where id = $1`, [admin]) // bootstrap via SQL editor
await expectError(as(s1, `select admin_set_role($1, 'warden')`, [s2]), /Only admins/, 'student cannot call admin_set_role')
await as(admin, `select admin_set_role($1, 'warden')`, [wABH])
await as(admin, `select admin_set_role($1, 'warden')`, [wKCG])
await expectError(as(admin, `select admin_set_role($1, 'student')`, [admin]), /own role/, 'admin cannot change own role')

const hostel = async (code) => (await db.query('select id from hostels where code=$1', [code])).rows[0].id
const ABH = await hostel('ABH'); const KCG = await hostel('KCG')
await as(admin, `insert into hostel_assignments (warden_id, hostel_id, assigned_by) values ($1, $2, $3)`, [wABH, ABH, admin])
await as(admin, `insert into hostel_assignments (warden_id, hostel_id, assigned_by) values ($1, $2, $3)`, [wKCG, KCG, admin])
await expectError(as(admin, `insert into hostel_assignments (warden_id, hostel_id) values ($1, $2)`, [s1, ABH]),
  /row-level security/i, 'cannot assign a student as warden')
await expectError(as(wABH, `insert into hostel_assignments (warden_id, hostel_id) values ($1, $2)`, [wABH, KCG]),
  /row-level security/i, 'warden cannot assign themselves to another hostel')

console.log('\nRooms & applications')
const room = async (no) => (await db.query('select * from rooms where room_number=$1', [no])).rows[0]
const dbl = await room('ABH-001') // double room
ok((await as(s1, 'select count(*)::int n from rooms')).rows[0].n === 66, 'student can browse all 66 seeded rooms')
ok((await as(null, 'select count(*)::int n from rooms')).rows[0].n === 0, 'anonymous visitor sees no rooms (RLS)')
await expectError(as(s1, `update rooms set occupied = 0 where id = $1`, [dbl.id]), /permission denied/i,
  'nobody can write rooms.occupied directly')
await expectError(as(wABH, `update rooms set occupied = 0 where id = $1`, [dbl.id]), /permission denied/i,
  'not even a warden')

const app1 = (await one(s1, 'select apply_for_room($1, $2) id', [dbl.id, 'Near library please'])).id
await expectError(as(s1, 'select apply_for_room($1)', [dbl.id]), /pending application/, 'second pending application blocked')
await expectError(as(wABH, 'select apply_for_room($1)', [dbl.id]), /Only students/, 'warden cannot apply')
ok((await as(wABH, `select count(*)::int n from notifications where user_id = $1 and type = 'application'`, [wABH])).rows[0].n === 1,
  'ABH warden notified of new application')
ok((await as(wKCG, 'select count(*)::int n from applications')).rows[0].n === 0, 'KCG warden cannot see ABH applications')
ok((await as(s2, 'select count(*)::int n from applications')).rows[0].n === 0, 'other student cannot see the application')
await expectError(as(wKCG, `select review_application($1, 'approved')`, [app1]), /not allowed/, 'KCG warden cannot approve ABH application')
await expectError(as(wABH, `select review_application($1, 'rejected', '')`, [app1]), /reason/, 'rejection requires a reason')
await as(wABH, `select review_application($1, 'approved', 'Welcome')`, [app1])
ok((await room('ABH-001')).occupied === 1, 'approval → occupied 0 → 1')
ok((await one(s1, 'select get_my_room() r')).r.room.room_number === 'ABH-001', 'student sees assigned room via get_my_room()')
await expectError(as(wABH, `select review_application($1, 'approved')`, [app1]), /already been approved/, 'cannot approve twice')
await expectError(as(s1, 'select apply_for_room($1)', [(await room('ABH-002')).id]), /already have a room/, 'allocated student cannot apply again')

// Fill the last bed: two students apply for the same last bed.
const a2 = (await one(s2, 'select apply_for_room($1) id', [dbl.id])).id
const a3 = (await one(s3, 'select apply_for_room($1) id', [dbl.id])).id
await as(wABH, `select review_application($1, 'approved')`, [a2])
ok((await room('ABH-001')).occupied === 2, 'room now full (2/2)')
await expectError(as(wABH, `select review_application($1, 'approved')`, [a3]), /already full/, 'OVERBOOKING PREVENTED for third student')
ok((await db.query('select status from applications where id=$1', [a3])).rows[0].status === 'pending',
  'failed approval rolled back – application still pending')
ok((await one(s1, 'select get_my_room() r')).r.roommates.length === 1, 'roommate details visible to student')
ok((await as(s1, 'select phone from profiles where id = $1', [s2])).rows.length === 0, "student cannot read roommate's private profile")
await as(s3, 'select cancel_application($1)', [a3])
await expectError(as(wABH, `update rooms set capacity = 1 where id = $1`, [dbl.id]), /occupancy_check/, 'capacity cannot drop below occupancy')

console.log('\nDirect allocation & vacating')
const q = await room('ABH-006')
ok(q.status === 'maintenance', 'seeded maintenance room present')
await expectError(as(admin, 'select allocate_room($1, $2)', [s3, q.id]), /maintenance/, 'cannot allocate a room under maintenance')
const kRoom = await room('KCG-103')
await expectError(as(wABH, 'select allocate_room($1, $2)', [s3, kRoom.id]), /not allowed/, 'ABH warden cannot allocate in KCG')
await as(wKCG, 'select allocate_room($1, $2)', [s3, kRoom.id])
ok((await room('KCG-103')).occupied === 1, 'KCG warden allocates directly')
const alloc3 = (await db.query(`select id from allocations where student_id=$1 and status='active'`, [s3])).rows[0].id
await as(wKCG, 'select vacate_allocation($1)', [alloc3])
ok((await room('KCG-103')).occupied === 0, 'vacate → occupied back to 0')
await as(wKCG, 'select allocate_room($1, $2)', [s3, kRoom.id])

console.log('\nComplaints & photos')
await expectError(as(s4, `select create_complaint('Fan broken', 'electrical', 'The ceiling fan does not spin')`),
  /allocated room/, 'student without a room cannot complain')
const c1 = (await one(s1, `select create_complaint('Fan broken', 'electrical', 'The ceiling fan does not spin at all', 'high') id`)).id
const c = (await db.query('select * from complaints where id=$1', [c1])).rows[0]
ok(c.hostel_id === ABH && c.room_id === dbl.id, 'room & hostel filled in automatically')
const goodPath = `${s1}/${c1}/a.jpg`
await as(s1, `insert into complaint_images (complaint_id, storage_path, file_name, mime_type, size_bytes, uploaded_by)
              values ($1, $2, 'a.jpg', 'image/jpeg', 2048, $3)`, [c1, goodPath, s1])
ok(true, 'student attaches photo to own complaint')
await expectError(as(s2, `insert into complaint_images (complaint_id, storage_path, file_name, mime_type, size_bytes, uploaded_by)
              values ($1, $2, 'b.jpg', 'image/jpeg', 2048, $3)`, [c1, `${s2}/${c1}/b.jpg`, s2]),
  /row-level security/i, "other student cannot attach to someone else's complaint")
await expectError(as(s1, `insert into complaint_images (complaint_id, storage_path, file_name, mime_type, size_bytes, uploaded_by)
              values ($1, $2, 'x.gif', 'image/gif', 2048, $3)`, [c1, `${s1}/${c1}/x.gif`, s1]),
  /check/i, 'GIF rejected by mime-type constraint')
await expectError(as(s1, `insert into complaint_images (complaint_id, storage_path, file_name, mime_type, size_bytes, uploaded_by)
              values ($1, $2, 'big.jpg', 'image/jpeg', 9000000, $3)`, [c1, `${s1}/${c1}/big.jpg`, s1]),
  /check/i, '9 MB file rejected by size constraint')

// Storage policies
await db.query(`insert into storage.objects (bucket_id, name) values ('complaint-images', $1)`, [goodPath])
const canSee = async (u) => (await as(u, 'select count(*)::int n from storage.objects')).rows[0].n === 1
ok(await canSee(s1), 'storage: owner can read photo')
ok(await canSee(wABH), 'storage: ABH warden can read photo')
ok(await canSee(admin), 'storage: admin can read photo')
ok(!(await canSee(wKCG)), 'storage: KCG warden CANNOT read photo')
ok(!(await canSee(s2)), 'storage: other student CANNOT read photo')
await expectError(as(s2, `insert into storage.objects (bucket_id, name) values ('complaint-images', $1)`, [`${s1}/x/evil.jpg`]),
  /row-level security/i, "storage: cannot upload into another student's folder")

ok((await as(wKCG, 'select count(*)::int n from complaints')).rows[0].n === 0, 'KCG warden cannot see ABH complaints')
await expectError(as(wABH, `select update_complaint_status($1, 'in_progress')`, [c1]), /Assign a maintenance/, 'in_progress needs staff')
await as(wABH, `select update_complaint_status($1, 'reviewed', 'Checked by warden')`, [c1])
const staff = (await db.query(`select id from maintenance_staff where name='Ramesh Kumar'`)).rows[0].id
const kStaff = (await db.query(`select id from maintenance_staff where name='Lakshmi Devi'`)).rows[0].id
await expectError(as(wABH, `select update_complaint_status($1, 'assigned', null, $2)`, [c1, kStaff]), /not available/, 'cannot assign staff of another hostel')
await as(wABH, `select update_complaint_status($1, 'assigned', 'Electrician assigned', $2)`, [c1, staff])
await expectError(as(wABH, `select update_complaint_status($1, 'reviewed')`, [c1]), /only move forward/, 'status cannot go backwards')
await as(wABH, `select update_complaint_status($1, 'in_progress')`, [c1])
await expectError(as(wABH, `select update_complaint_status($1, 'resolved')`, [c1]), /resolution notes/, 'resolve needs notes')
await expectError(as(s1, `select submit_complaint_feedback($1, 5)`, [c1]), /resolved complaints/, 'no feedback before resolution')
await as(wABH, `select update_complaint_status($1, 'resolved', 'Replaced capacitor')`, [c1])
const hist = (await as(s1, 'select status from complaint_history where complaint_id=$1 order by created_at, status', [c1])).rows
ok(hist.length === 5, `timeline has 5 entries (${hist.map((h) => h.status).join(' → ')})`)
ok((await as(s1, `select count(*)::int n from notifications where type='complaint'`)).rows[0].n === 4, 'student got 4 status notifications')
await as(s1, `select submit_complaint_feedback($1, 4, 'Quick fix')`, [c1])
await expectError(as(s1, `select submit_complaint_feedback($1, 5)`, [c1]), /only be given once/, 'feedback only once')
await expectError(as(s1, `insert into complaint_images (complaint_id, storage_path, file_name, mime_type, size_bytes, uploaded_by)
              values ($1, $2, 'c.jpg', 'image/jpeg', 2048, $3)`, [c1, `${s1}/${c1}/c.jpg`, s1]),
  /row-level security/i, 'no new photos on a resolved complaint')

console.log('\nFees & demo payments')
await expectError(as(wABH, `select create_fee_structure($1, 'Hostel fee', 45000, '2027-01-15')`, [ABH]), /Only admins/, 'warden cannot configure fees')
const fs = (await one(admin, `select create_fee_structure($1, 'Hostel fee – Sem 1', 45000, '2027-01-15') r`, [ABH])).r
ok(fs.issued === 2, `fee issued to the 2 ABH residents (got ${fs.issued})`)
ok((await one(admin, 'select apply_fee_structure($1) n', [fs.structure_id])).n === 0, 're-issuing does not duplicate dues')
const fee1 = (await as(s1, 'select id from fees')).rows
ok(fee1.length === 1, 'student sees only own fee')
await expectError(as(s2, `select record_demo_payment($1, 'demo_upi')`, [fee1[0].id]), /not found/, "cannot pay someone else's fee")
const pay = (await one(s1, `select record_demo_payment($1, 'demo_upi') r`, [fee1[0].id])).r
ok(pay.transaction_ref.startsWith('DEMO-'), `demo payment recorded (${pay.transaction_ref})`)
await expectError(as(s1, `select record_demo_payment($1, 'demo_card')`, [fee1[0].id]), /already paid/, 'cannot pay twice')
await expectError(as(s1, `insert into payments (fee_id, student_id, amount, method, transaction_ref) values ($1, $2, 1, 'cash', 'x')`,
  [fee1[0].id, s1]), /row-level security/i, 'payments cannot be inserted directly')
const fee2 = (await as(admin, `select id from fees where student_id=$1`, [s2])).rows[0].id
await as(admin, `select record_offline_payment($1, 'cash', 'RCPT-1')`, [fee2])
ok((await as(admin, `select count(*)::int n from payments`)).rows[0].n === 2, 'admin sees all payments')

console.log('\nAnnouncements, visitors, notifications')
await expectError(as(wKCG, `insert into announcements (hostel_id, title, body, created_by) values ($1, 'Water cut', 'Tomorrow', $2)`,
  [ABH, wKCG]), /row-level security/i, 'KCG warden cannot post to ABH')
await as(wABH, `insert into announcements (hostel_id, title, body, created_by) values ($1, 'Water cut', 'No water 10–12 tomorrow', $2)`, [ABH, wABH])
ok((await as(s1, `select count(*)::int n from announcements`)).rows[0].n === 2, 'ABH resident sees global + ABH notice')
ok((await as(s3, `select count(*)::int n from announcements`)).rows[0].n === 1, 'KCG resident sees only the global notice')
ok((await as(s1, `select count(*)::int n from notifications where type='announcement'`)).rows[0].n === 1, 'resident notified of notice')
await as(wABH, `insert into visitors (hostel_id, student_id, visitor_name, relation, recorded_by) values ($1, $2, 'Ravi', 'Father', $3)`, [ABH, s1, wABH])
await expectError(as(wKCG, `insert into visitors (hostel_id, visitor_name, recorded_by) values ($1, 'X', $2)`, [ABH, wKCG]),
  /row-level security/i, 'KCG warden cannot log visitors at ABH')
ok((await as(s1, 'select count(*)::int n from visitors')).rows[0].n === 1, 'student sees own visitor log')
await expectError(as(s1, `insert into notifications (user_id, title, message) values ($1, 'x', 'y')`, [s2]),
  /permission denied/i, 'users cannot create notifications')
await as(s1, 'update notifications set is_read = true')
ok((await as(s1, 'select count(*)::int n from notifications where not is_read')).rows[0].n === 0, 'mark all read')

console.log('\nStats & anonymous access')
const st = (await one(null, 'select public_stats() s')).s
ok(st.hostels === 3 && st.residents === 3, `public_stats (anon): ${JSON.stringify(st)}`)
const ws = (await as(wABH, 'select * from get_hostel_stats()')).rows
ok(ws.length === 1 && ws[0].code === 'ABH' && Number(ws[0].occupied) === 2, 'warden stats cover only their hostel')
ok((await as(admin, 'select * from get_hostel_stats()')).rows.length === 3, 'admin stats cover all hostels')
await expectError(as(null, `select apply_for_room($1)`, [dbl.id]), /permission denied/i, 'anon cannot call workflow functions')
await as(null, `insert into contact_messages (name, email, message) values ('Visitor', 'v@x.com', 'Hello, I have a question')`)
ok((await as(admin, 'select count(*)::int n from contact_messages')).rows[0].n === 1, 'contact form saved, admin can read')
ok((await as(s1, 'select count(*)::int n from contact_messages')).rows[0].n === 0, 'students cannot read contact messages')

await expectError(as(s1, `select _notify($1, 'x', 'y')`, [s1]), /permission denied/i, 'internal _notify not callable by users')
await expectError(as(admin, `select _allocate_bed($1, $2)`, [s4, (await room('KCG-104')).id]), /permission denied/i, 'internal _allocate_bed not callable, even by admin')

console.log('\nAccount deactivation')
await as(admin, 'select admin_set_active($1, false)', [wABH])
ok((await as(wABH, 'select count(*)::int n from complaints')).rows[0].n === 0, 'deactivated warden loses hostel access')
await as(admin, 'select admin_set_active($1, true)', [wABH])

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
