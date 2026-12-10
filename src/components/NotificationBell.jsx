// Bell icon in the top bar. Shows the unread count and updates LIVE
// (Supabase Realtime) when a new notification arrives.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useFetch } from '../hooks/useFetch'
import { useRealtime } from '../hooks/useRealtime'
import { listNotifications, markNotificationRead, markAllNotificationsRead } from '../services/communicationService'
import { timeAgo } from '../utils/format'

export default function NotificationBell() {
  const { profile } = useAuth()                                  // logged-in user
  const toast = useToast()                                       // pop-up messages
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)                        // dropdown open?
  const { data, reload } = useFetch(() => listNotifications(profile.id, 10), [profile.id]) // latest 10
  const items = data || []
  const unread = items.filter((n) => !n.is_read).length         // how many are unread

  // Live updates: a new row in "notifications" for me → toast + reload the list.
  useRealtime('notifications', (payload) => {
    if (payload.eventType === 'INSERT') toast.info(payload.new.title + ': ' + payload.new.message)
    reload(true)                                                 // quiet reload
  }, `user_id=eq.${profile.id}`)

  const openItem = async (n) => {                                // click a notification
    if (!n.is_read) await markNotificationRead(n.id)             // mark it read
    setOpen(false)
    reload(true)
    if (n.link) navigate(n.link.replace(/^\/(student|warden|admin)/, `/${profile.role}`)) // go to related page
  }

  const markAll = async () => {                                  // "Mark all read" button
    await markAllNotificationsRead(profile.id)
    reload(true)
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-label={`Notifications (${unread} unread)`}
        className="relative rounded-xl p-2 text-stone-700 hover:bg-stone-100 hover:text-stone-900">
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
          <div className="panel absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
              <p className="font-semibold text-stone-900">Notifications</p>
              {unread > 0 && <button onClick={markAll} className="text-xs text-brand-700 hover:underline">Mark all read</button>}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {items.length === 0 && <p className="p-6 text-center text-sm text-stone-600">You're all caught up.</p>}
              {items.map((n) => (
                <button key={n.id} onClick={() => openItem(n)}
                  className={`block w-full border-b border-stone-200 px-4 py-3 text-left hover:bg-stone-100 ${n.is_read ? 'opacity-60' : ''}`}>
                  <p className="text-sm font-medium text-stone-900">{!n.is_read && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-brand-500" />}{n.title}</p>
                  <p className="mt-0.5 text-xs text-stone-600">{n.message}</p>
                  <p className="mt-1 text-[11px] text-stone-500">{timeAgo(n.created_at)}</p>
                </button>
              ))}
            </div>
            <button onClick={() => { setOpen(false); navigate(`/${profile.role}/notifications`) }}
              className="block w-full py-2.5 text-center text-sm text-brand-700 hover:bg-stone-100">View all</button>
          </div>
      )}
    </div>
  )
}
