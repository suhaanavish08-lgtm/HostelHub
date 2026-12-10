// Users, warden assignments, maintenance staff and visitors.
import { supabase } from '../lib/supabase'           // shared Supabase client

const unwrap = ({ data, error }) => {                 // throw on error, else return data
  if (error) throw error
  return data
}

// ---------- Users / profiles ----------
export async function listUsers({ role } = {}) {      // admin sees all; wardens see their students
  let query = supabase.from('profiles').select('*').order('full_name')
  if (role) query = query.eq('role', role)            // optional role filter
  return unwrap(await query)
}

export const updateMyProfile = async (id, changes) => // only name/phone/department/year/SRN are editable
  unwrap(await supabase.from('profiles').update(changes).eq('id', id).select().single())

export const setUserRole = async (userId, role) =>    // admin promotes/demotes (database checks it)
  unwrap(await supabase.rpc('admin_set_role', { p_user: userId, p_role: role }))

export const setUserActive = async (userId, active) => // admin enables/disables an account
  unwrap(await supabase.rpc('admin_set_active', { p_user: userId, p_active: active }))

// Create a warden/admin login through the secure Edge Function.
export async function createStaffUser({ fullName, email, password, phone, role }) {
  const { data, error } = await supabase.functions.invoke('create-staff-user', {
    body: { full_name: fullName, email, password, phone, role }, // sent as JSON
  })
  if (error) {                                         // try to show the function's own message
    const details = await error.context?.json?.().catch(() => null)
    throw new Error(details?.error || error.message)
  }
  return data
}

// ---------- Warden ↔ hostel assignments ----------
export const listAssignments = async () =>
  unwrap(await supabase.from('hostel_assignments').select('*, warden:profiles!hostel_assignments_warden_id_fkey(id, full_name, email), hostel:hostels(id, name, code)'))

export const assignWarden = async (wardenId, hostelId, adminId) => // admin only
  unwrap(await supabase.from('hostel_assignments').insert({ warden_id: wardenId, hostel_id: hostelId, assigned_by: adminId }))

export const unassignWarden = async (assignmentId) => // admin only
  unwrap(await supabase.from('hostel_assignments').delete().eq('id', assignmentId))

// ---------- Maintenance staff ----------
export const listStaff = async () =>
  unwrap(await supabase.from('maintenance_staff').select('*, hostel:hostels(name, code)').order('name'))

export const createStaff = async (staff) =>           // admin, or warden for own hostel
  unwrap(await supabase.from('maintenance_staff').insert(staff))

export const updateStaff = async (id, changes) =>
  unwrap(await supabase.from('maintenance_staff').update(changes).eq('id', id))

// ---------- Visitors ----------
export async function listVisitors({ hostelId } = {}) {
  let query = supabase
    .from('visitors')
    .select('*, student:profiles!visitors_student_id_fkey(full_name, srn), hostel:hostels(name, code)')
    .order('entry_time', { ascending: false })        // latest visits first
  if (hostelId) query = query.eq('hostel_id', hostelId)
  return unwrap(await query)
}

export const logVisitorEntry = async (visitor) =>     // warden records someone arriving
  unwrap(await supabase.from('visitors').insert(visitor))

export const logVisitorExit = async (id) =>           // warden records them leaving now
  unwrap(await supabase.from('visitors').update({ exit_time: new Date().toISOString() }).eq('id', id))
