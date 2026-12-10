// Everything to do with logging in and out (Supabase Auth).
import { supabase } from '../lib/supabase'                         // shared Supabase client

const appUrl = window.location.origin                               // e.g. http://localhost:5173 or your live site

// Register a new STUDENT. Extra details go into "metadata"; a database
// trigger copies them into the profiles table and always sets role = student.
export async function signUpStudent({ fullName, srn, email, password, phone, department, academicYear }) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),                                            // login e-mail
    password,                                                       // chosen password
    options: {
      emailRedirectTo: `${appUrl}/login?verified=1`,                // where the verification link sends them
      data: {                                                       // stored as user metadata
        full_name: fullName.trim(),
        srn: srn.trim().toUpperCase(),
        phone: phone.trim(),
        department,
        academic_year: String(academicYear),
      },
    },
  })
  if (error) throw error                                            // let the page show the error
  return data                                                       // data.session is null until e-mail is verified
}

// Check if an SRN is free before registering (calls a database function).
export async function isSrnAvailable(srn) {
  const { data, error } = await supabase.rpc('is_srn_available', { p_srn: srn }) // RPC = call SQL function
  if (error) throw error
  return data                                                       // true / false
}

export async function signIn(email, password) {                     // e-mail + password login
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw error
  return data.session                                               // the logged-in session
}

export async function signOut() {                                   // log out on this device
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function sendPasswordReset(email) {                    // e-mail a "reset password" link
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${appUrl}/reset-password`,                         // page that lets them choose a new password
  })
  if (error) throw error
}

export async function updatePassword(newPassword) {                 // used on the reset-password page
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw error
}

export async function resendVerification(email) {                   // send the verification e-mail again
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: { emailRedirectTo: `${appUrl}/login?verified=1` },
  })
  if (error) throw error
}

export async function getProfile(userId) {                          // the user's row in public.profiles
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
  if (error) throw error
  return data
}
