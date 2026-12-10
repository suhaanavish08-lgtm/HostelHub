// Student home: room, fees, complaints and notices at a glance (all live data).
import { Link } from 'react-router-dom'
import { Home, Wallet, Wrench, Bell, ArrowRight, Megaphone } from 'lucide-react'
import { PageHeader, StatCard, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { useAuth } from '../../contexts/AuthContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { getMyRoom, listMyApplications } from '../../services/allocationService'
import { listFees } from '../../services/feeService'
import { listComplaints } from '../../services/complaintService'
import { listAnnouncements, listNotifications } from '../../services/communicationService'
import { formatCurrency, formatDate, timeAgo } from '../../utils/format'

export default function StudentOverview() {
  const { profile } = useAuth()

  // Load everything the overview needs in parallel.
  const { data, loading, error, reload } = useFetch(async () => {
    const [room, applications, fees, complaints, notices, notifications] = await Promise.all([
      getMyRoom(),
      listMyApplications(profile.id),
      listFees({ studentId: profile.id }),
      listComplaints({ studentId: profile.id }),
      listAnnouncements(),
      listNotifications(profile.id, 50),
    ])
    return { room, applications, fees, complaints, notices, notifications }
  }, [profile.id])

  // Refresh when my application or allocation changes (e.g. warden approves).
  useRealtime('applications', () => reload(true), `student_id=eq.${profile.id}`)
  useRealtime('allocations', () => reload(true), `student_id=eq.${profile.id}`)

  if (error) return <ErrorState message={error} onRetry={reload} />

  const pendingFees = data?.fees.filter((f) => f.status === 'pending') || []          // unpaid dues
  const dueAmount = pendingFees.reduce((sum, f) => sum + Number(f.amount), 0)        // total unpaid
  const openComplaints = data?.complaints.filter((c) => c.status !== 'resolved').length || 0
  const unread = data?.notifications.filter((n) => !n.is_read).length || 0
  const latestApp = data?.applications[0]                                             // newest application

  return (
    <>
      <PageHeader title={`Hello, ${profile.full_name?.split(' ')[0] || 'there'} 👋`} subtitle="Here's what's happening with your hostel life." />

      {/* Statistic tiles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between"><p className="text-sm text-stone-600">My room</p><Home size={18} className="text-brand-700" /></div>
          <p className="mt-3 font-display text-2xl font-bold text-stone-900">{loading ? '…' : data.room ? data.room.room.room_number : 'Not allocated'}</p>
          <p className="mt-1 text-xs text-stone-500">{data?.room ? data.room.hostel.name : 'Explore rooms to apply'}</p>
        </div>
        <StatCard icon={Wallet} label="Fees due" value={dueAmount} format={formatCurrency} hint={`${pendingFees.length} unpaid`} />
        <StatCard icon={Wrench} label="Open complaints" value={openComplaints} hint={`${data?.complaints.length || 0} total`} />
        <StatCard icon={Bell} label="Unread notifications" value={unread} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Application status */}
        <Card title="Room application" action={<Link to="/student/applications" className="text-sm text-brand-700">View all</Link>}>
          {loading ? <SkeletonRows rows={2} /> : latestApp ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-medium text-stone-900">{latestApp.hostel.name} · Room {latestApp.room.room_number}</p>
                <Badge status={latestApp.status} />
              </div>
              <p className="text-sm text-stone-600">Applied {formatDate(latestApp.created_at)}</p>
              {latestApp.decision_reason && <p className="text-sm text-stone-700">“{latestApp.decision_reason}”</p>}
            </div>
          ) : (
            <EmptyState title="No applications yet" message="Find a room you like and apply."
              action={<Link to="/student/rooms" className="inline-flex items-center gap-1 text-brand-700">Explore rooms <ArrowRight size={14} /></Link>} />
          )}
        </Card>

        {/* Upcoming dues */}
        <Card title="Upcoming dues" action={<Link to="/student/fees" className="text-sm text-brand-700">Pay fees</Link>}>
          {loading ? <SkeletonRows rows={2} /> : pendingFees.length === 0 ? (
            <p className="text-sm text-stone-600">No pending dues. 🎉</p>
          ) : (
            <ul className="divide-y divide-stone-200">
              {pendingFees.slice(0, 4).map((f) => (
                <li key={f.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-stone-800">{f.title}</span>
                  <span className="text-right"><span className="font-semibold text-stone-900">{formatCurrency(f.amount)}</span><br />
                    <span className="text-xs text-stone-500">due {formatDate(f.due_date)}</span></span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Latest announcements */}
        <Card title="Latest announcements" className="lg:col-span-2"
          action={<Link to="/student/announcements" className="text-sm text-brand-700">All notices</Link>}>
          {loading ? <SkeletonRows rows={3} /> : data.notices.length === 0 ? (
            <EmptyState icon={Megaphone} title="No announcements" />
          ) : (
            <ul className="space-y-3">
              {data.notices.slice(0, 3).map((a) => (
                <li key={a.id} className="rounded-xl bg-stone-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-stone-900">{a.title}</p>
                    {a.priority !== 'normal' && <Badge status={a.priority} />}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-stone-600">{a.body}</p>
                  <p className="mt-2 text-xs text-stone-500">{a.hostel?.name || 'All hostels'} · {timeAgo(a.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
