// Complaints, complaint photos (Supabase Storage) and the status timeline.
import { supabase, COMPLAINT_BUCKET } from '../lib/supabase' // client + bucket name

const unwrap = ({ data, error }) => {                 // throw on error, else return data
  if (error) throw error
  return data
}

// Columns we need for complaint lists.
const LIST_COLUMNS = `*,
  student:profiles!complaints_student_id_fkey(full_name, srn),
  room:rooms(room_number),
  hostel:hostels(name, code),
  staff:maintenance_staff(name, specialization, phone),
  images:complaint_images(count)`

export async function listComplaints({ studentId, hostelId, status } = {}) {
  let query = supabase.from('complaints').select(LIST_COLUMNS).order('created_at', { ascending: false })
  if (studentId) query = query.eq('student_id', studentId) // a student's own complaints
  if (hostelId) query = query.eq('hostel_id', hostelId)    // one hostel
  if (status) query = query.eq('status', status)           // one status
  return unwrap(await query)                               // RLS hides everything else
}

// One complaint with its photos and full history.
export async function getComplaint(id) {
  const complaint = unwrap(
    await supabase
      .from('complaints')
      .select(`*,
        student:profiles!complaints_student_id_fkey(full_name, srn, email, phone),
        room:rooms(room_number, floor),
        hostel:hostels(id, name, code),
        staff:maintenance_staff(id, name, specialization, phone),
        images:complaint_images(id, storage_path, file_name, size_bytes),
        history:complaint_history(id, status, note, created_at, changed_by:profiles(full_name, role))`)
      .eq('id', id)
      .single(),
  )
  complaint.history.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)) // oldest → newest
  return complaint
}

// Photos are in a PRIVATE bucket, so we ask for short-lived signed URLs.
export async function getImageUrls(paths) {
  if (!paths.length) return {}                               // nothing to sign
  const { data, error } = await supabase.storage
    .from(COMPLAINT_BUCKET)
    .createSignedUrls(paths, 60 * 60)                        // each link works for 1 hour
  if (error) throw error
  return Object.fromEntries(data.map((d) => [d.path, d.signedUrl])) // { path: url }
}

// Create a complaint, then upload each photo and save its path.
export async function createComplaintWithImages({ userId, title, category, description, priority, files }) {
  // 1. Create the complaint. The database finds the student's room automatically.
  const complaintId = unwrap(
    await supabase.rpc('create_complaint', {
      p_title: title,
      p_category: category,
      p_description: description,
      p_priority: priority,
    }),
  )

  // 2. Upload photos to   <userId>/<complaintId>/<random>.<ext>
  const uploaded = []                                         // paths uploaded so far
  try {
    for (const file of files) {
      const ext = file.name.split('.').pop().toLowerCase()    // jpg / png / webp
      const path = `${userId}/${complaintId}/${crypto.randomUUID()}.${ext}` // unique file name
      const { error: uploadError } = await supabase.storage
        .from(COMPLAINT_BUCKET)
        .upload(path, file, { contentType: file.type })       // send the file
      if (uploadError) throw uploadError
      uploaded.push(path)                                     // remember for clean-up

      // 3. Save the path in the database so wardens can find the photo.
      unwrap(
        await supabase.from('complaint_images').insert({
          complaint_id: complaintId,
          storage_path: path,
          file_name: file.name,
          mime_type: file.type,
          size_bytes: file.size,
          uploaded_by: userId,
        }),
      )
    }
  } catch (err) {
    if (uploaded.length) await supabase.storage.from(COMPLAINT_BUCKET).remove(uploaded) // tidy up files
    err.complaintId = complaintId                             // the complaint itself was saved
    throw err
  }
  return complaintId
}

export const updateComplaintStatus = async ({ id, status, note, staffId }) => // warden/admin moves it forward
  unwrap(await supabase.rpc('update_complaint_status', {
    p_complaint: id,
    p_status: status,
    p_note: note || null,
    p_staff: staffId || null,
  }))

export const submitFeedback = async (id, rating, comment) => // student rates the fix
  unwrap(await supabase.rpc('submit_complaint_feedback', {
    p_complaint: id,
    p_rating: rating,
    p_comment: comment || null,
  }))
