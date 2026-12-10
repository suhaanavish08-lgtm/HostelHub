// Fee structures, student dues and payments.
import { supabase } from '../lib/supabase'           // shared Supabase client

const unwrap = ({ data, error }) => {                 // throw on error, else return data
  if (error) throw error
  return data
}

export async function listFees({ studentId, status } = {}) {   // dues (student: own, admin: all)
  let query = supabase
    .from('fees')
    .select('*, student:profiles!fees_student_id_fkey(full_name, srn, email), hostel:hostels(name, code)')
    .order('due_date')                                          // earliest due date first
  if (studentId) query = query.eq('student_id', studentId)      // one student
  if (status) query = query.eq('status', status)                // pending / paid
  return unwrap(await query)
}

export async function listPayments({ studentId } = {}) {       // payment history
  let query = supabase
    .from('payments')
    .select('*, fee:fees(title), student:profiles!payments_student_id_fkey(full_name, srn)')
    .order('paid_at', { ascending: false })                     // newest first
  if (studentId) query = query.eq('student_id', studentId)
  return unwrap(await query)
}

export const listFeeStructures = async () =>                     // admin's configured fees
  unwrap(await supabase.from('fee_structures').select('*, hostel:hostels(name, code)').order('created_at', { ascending: false }))

export const createFeeStructure = async ({ hostelId, title, amount, dueDate, description }) =>
  unwrap(await supabase.rpc('create_fee_structure', {          // creates the structure AND issues dues
    p_hostel: hostelId || null,                                 // null = every hostel
    p_title: title,
    p_amount: Number(amount),
    p_due: dueDate,
    p_description: description || null,
  }))                                                           // → { structure_id, issued }

export const reissueFeeStructure = async (structureId) =>       // give it to students who joined later
  unwrap(await supabase.rpc('apply_fee_structure', { p_structure: structureId }))

// DEMO ONLY – no real money moves. Creates a payment with a DEMO- reference.
export const payFeeDemo = async (feeId, method) =>
  unwrap(await supabase.rpc('record_demo_payment', { p_fee: feeId, p_method: method }))

export const recordOfflinePayment = async (feeId, method, reference) => // admin: cash / bank transfer
  unwrap(await supabase.rpc('record_offline_payment', { p_fee: feeId, p_method: method, p_reference: reference || null }))
