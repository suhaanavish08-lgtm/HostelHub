// Turn technical Supabase / Postgres errors into messages a user understands.
export function friendlyError(err) {
  if (!err) return 'Something went wrong'                                    // no error object at all
  const msg = err.message || String(err)                                     // the raw message text
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Network error – check your connection and try again'
  if (/Invalid login credentials/i.test(msg)) return 'Incorrect e-mail or password'
  if (/Email not confirmed/i.test(msg)) return 'Please verify your e-mail first – check your inbox'
  if (/User already registered/i.test(msg)) return 'An account with this e-mail already exists'
  if (/profiles_srn_key|Database error saving new user/i.test(msg)) return 'This SRN is already registered'
  if (/rooms_hostel_id_room_number_key/i.test(msg)) return 'A room with this number already exists in the hostel'
  if (/hostels_(name|code)_key/i.test(msg)) return 'A hostel with this name or code already exists'
  if (/rooms_occupancy_check/i.test(msg)) return 'Capacity cannot be lower than the students already in the room'
  if (/violates foreign key constraint/i.test(msg)) return 'This record is still in use (it has history). Mark it under maintenance instead.'
  if (/row-level security|permission denied/i.test(msg)) return 'You do not have permission to do that'
  if (/JWT|token.*expired/i.test(msg)) return 'Your session expired – please sign in again'
  return msg                                                                 // our own SQL errors are already readable
}
