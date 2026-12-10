// Room applications and allocations.
// All changes go through database functions (RPCs) that lock the room row,
// so two wardens approving the last bed at the same time cannot overbook it.
import { supabase } from '../lib/supabase'           // shared Supabase client

const unwrap = ({ data, error }) => {                 // throw on error, else return data
  if (error) throw error
  return data
}

// ---------- Student side ----------
export const applyForRoom = async (roomId, note) =>   // student applies for a room
  unwrap(await supabase.rpc('apply_for_room', { p_room: roomId, p_note: note || null }))

export const cancelApplication = async (applicationId) => // student withdraws a pending application
  unwrap(await supabase.rpc('cancel_application', { p_application: applicationId }))

export const listMyApplications = async (studentId) =>  // the student's own applications
  unwrap(
    await supabase
      .from('applications')
      .select('*, room:rooms(room_number, room_type, floor), hostel:hostels(name, code)')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false }),       // newest first
  )

export const getMyRoom = async () =>                    // allocated room + roommates (or null)
  unwrap(await supabase.rpc('get_my_room'))

// ---------- Warden / admin side ----------
export async function listApplications({ hostelId, status } = {}) {
  let query = supabase
    .from('applications')
    .select(`*,
      student:profiles!applications_student_id_fkey(full_name, srn, email, phone, department, academic_year),
      room:rooms(room_number, room_type, capacity, occupied),
      hostel:hostels(name, code)`)                    // student, room and hostel details in one query
    .order('created_at', { ascending: false })         // newest first
  if (hostelId) query = query.eq('hostel_id', hostelId) // optional hostel filter
  if (status) query = query.eq('status', status)        // optional status filter
  return unwrap(await query)                            // RLS already hides other hostels
}

export const reviewApplication = async (id, decision, reason) => // 'approved' | 'rejected'
  unwrap(await supabase.rpc('review_application', {
    p_application: id,
    p_decision: decision,
    p_reason: reason || null,
  }))

export async function listAllocations({ hostelId, status = 'active' } = {}) {
  let query = supabase
    .from('allocations')
    .select(`*,
      student:profiles!allocations_student_id_fkey(id, full_name, srn, email, phone, department, academic_year),
      room:rooms(room_number, floor, room_type),
      hostel:hostels(name, code)`)
    .order('created_at', { ascending: false })
  if (hostelId) query = query.eq('hostel_id', hostelId) // optional hostel filter
  if (status) query = query.eq('status', status)        // active / vacated
  return unwrap(await query)
}

export const allocateRoom = async (studentId, roomId) => // direct allocation without an application
  unwrap(await supabase.rpc('allocate_room', { p_student: studentId, p_room: roomId }))

export const vacateAllocation = async (allocationId) =>  // student moves out
  unwrap(await supabase.rpc('vacate_allocation', { p_allocation: allocationId }))
