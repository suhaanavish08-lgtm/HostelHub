// Hostels, rooms and statistics.
import { supabase } from '../lib/supabase'           // shared Supabase client

// Small helper: throw the error if there is one, otherwise return the data.
const unwrap = ({ data, error }) => {
  if (error) throw error                              // stop and report
  return data                                         // the rows we asked for
}

// ---------- Hostels ----------
export const listHostels = async () =>                // all hostels, A → Z
  unwrap(await supabase.from('hostels').select('*').order('name'))

export const createHostel = async (hostel) =>         // admin only (enforced by RLS)
  unwrap(await supabase.from('hostels').insert(hostel).select().single())

export const updateHostel = async (id, changes) =>    // admin only
  unwrap(await supabase.from('hostels').update(changes).eq('id', id).select().single())

export const deleteHostel = async (id) =>             // admin only; fails if rooms have history
  unwrap(await supabase.from('hostels').delete().eq('id', id))

// Hostels a warden/admin is responsible for.
export async function listManagedHostels(profile) {
  if (profile.role === 'admin') return listHostels()  // admin manages every hostel
  const rows = unwrap(
    await supabase
      .from('hostel_assignments')                     // warden ↔ hostel links
      .select('hostel:hostels(*)')                    // join to the hostel row
      .eq('warden_id', profile.id),                   // only this warden's links
  )
  return rows.map((r) => r.hostel)                    // return just the hostels
}

// ---------- Rooms ----------
export async function listRooms({ hostelId } = {}) {
  let query = supabase
    .from('rooms')
    .select('*, hostel:hostels(id, name, code, hostel_type)') // include the hostel's name
    .order('room_number')                                     // sorted by room number
  if (hostelId) query = query.eq('hostel_id', hostelId)       // optional filter
  return unwrap(await query)
}

export const createRoom = async (room) =>             // admin only
  unwrap(await supabase.from('rooms').insert(room).select().single())

export const updateRoom = async (id, changes) =>      // admin, or the hostel's warden
  unwrap(await supabase.from('rooms').update(changes).eq('id', id).select().single())

export const deleteRoom = async (id) =>               // admin only, empty rooms only
  unwrap(await supabase.from('rooms').delete().eq('id', id))

// ---------- Statistics (computed live in the database) ----------
export const getPublicStats = async () =>             // landing page numbers (no login needed)
  unwrap(await supabase.rpc('public_stats'))

export const getHostelStats = async () =>             // per-hostel numbers for wardens/admins
  unwrap(await supabase.rpc('get_hostel_stats'))
