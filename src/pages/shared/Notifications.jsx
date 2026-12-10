// All my notifications (live), with mark-as-read and delete.
import { useNavigate } from 'react-router-dom'
import { Bell, Trash2, CheckCheck } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { Pagination } from '../../components/ui/DataTable'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { useTable } from '../../hooks/useTable'
import { listNotifications, markNotificationRead, markAllNotificationsRead, deleteNotification } from '../../services/communicationService'
import { timeAgo } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

export default function Notifications() {
  const { profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { data, loading, error, reload } = useFetch(() => listNotifications(profile.id, 200), [profile.id])
  useRealtime('notifications', () => reload(true), `user_id=eq.${profile.id}`)  // live

  const table = useTable(data, { initialSort: 'created_at', pageSize: 12 })
  const unread = (data || []).filter((n) => !n.is_read).length

  const run = async (action, message) => {                     // small helper for the buttons
    try {
      await action()
      if (message) toast.success(message)
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))
    }
  }

  const open = (n) => run(async () => {                         // click → mark read + go to the page
    if (!n.is_read) await markNotificationRead(n.id)
    if (n.link) navigate(n.link.replace(/^\/(student|warden|admin)/, `/${profile.role}`))
  })

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Notifications" subtitle={`${unread} unread`}>
        <Button variant="secondary" icon={CheckCheck} disabled={!unread}
          onClick={() => run(() => markAllNotificationsRead(profile.id), 'All marked as read')}>Mark all read</Button>
      </PageHeader>
      <Card>
        {loading ? <SkeletonRows /> : table.total === 0 ? <EmptyState icon={Bell} title="No notifications" message="Updates about your rooms, complaints and fees will appear here." /> : (
          <>
            <ul className="divide-y divide-stone-200">
              {table.pageRows.map((n) => (
                <li key={n.id} className="flex items-start gap-3 py-3">
                  <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.is_read ? 'bg-transparent' : 'bg-brand-500'}`} />
                  <button onClick={() => open(n)} className="flex-1 text-left">
                    <p className={`text-sm font-medium ${n.is_read ? 'text-stone-600' : 'text-stone-900'}`}>{n.title}</p>
                    <p className="text-sm text-stone-600">{n.message}</p>
                    <p className="mt-0.5 text-xs text-stone-500">{timeAgo(n.created_at)}</p>
                  </button>
                  <button onClick={() => run(() => deleteNotification(n.id))} aria-label="Delete notification"
                    className="rounded-lg p-2 text-stone-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
            <Pagination table={table} />
          </>
        )}
      </Card>
    </>
  )
}
