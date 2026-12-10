// Announcements, notifications and the landing-page contact form.
import { supabase } from '../lib/supabase'           // shared Supabase client

const unwrap = ({ data, error }) => {                 // throw on error, else return data
  if (error) throw error
  return data
}

// ---------- Announcements ----------
export const listAnnouncements = async () =>          // RLS returns only the ones you may see
  unwrap(
    await supabase
      .from('announcements')
      .select('*, hostel:hostels(name, code), author:profiles(full_name, role)')
      .order('created_at', { ascending: false }),
  )

export const createAnnouncement = async ({ hostelId, title, body, priority, userId }) =>
  unwrap(await supabase.from('announcements').insert({
    hostel_id: hostelId || null,                      // null = all hostels (admin only)
    title,
    body,
    priority,
    created_by: userId,                               // must be you (checked by RLS)
  }))

export const deleteAnnouncement = async (id) =>       // author or admin
  unwrap(await supabase.from('announcements').delete().eq('id', id))

// ---------- Notifications ----------
export const listNotifications = async (userId, limit = 50) =>
  unwrap(
    await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit),                                  // latest 50
  )

export const markNotificationRead = async (id) =>     // only the is_read column can be changed
  unwrap(await supabase.from('notifications').update({ is_read: true }).eq('id', id))

export const markAllNotificationsRead = async (userId) =>
  unwrap(await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false))

export const deleteNotification = async (id) =>
  unwrap(await supabase.from('notifications').delete().eq('id', id))

// ---------- Contact form ----------
export const sendContactMessage = async ({ name, email, message }) => // works without login
  unwrap(await supabase.from('contact_messages').insert({ name, email, message }))

export const listContactMessages = async () =>        // admin only
  unwrap(await supabase.from('contact_messages').select('*').order('created_at', { ascending: false }))

export const deleteContactMessage = async (id) =>     // admin only
  unwrap(await supabase.from('contact_messages').delete().eq('id', id))
