// Warden home: live numbers for the hostels assigned to this warden.
import { Link } from 'react-router-dom'
import { BedDouble, Users, ClipboardCheck, Wrench, Building2 } from 'lucide-react'
import { PageHeader, StatCard, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import SimpleBarChart from '../../components/charts/SimpleBarChart'
import { useAuth } from '../../contexts/AuthContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { getHostelStats } from '../../services/hostelService'
import { listApplications } from '../../services/allocationService'
import { listComplaints } from '../../services/complaintService'
import { timeAgo } from '../../utils/format'

export default function WardenOverview() {
  const { profile } = useAuth()

  const { data, loading, error, reload } = useFetch(async () => {
    const [stats, pending, complaints] = await Promise.all([
      getHostelStats(),                                         // per-hostel numbers (only my hostels)
      listApplications({ status: 'pending' }),
      listComplaints({}),
    ])
    return { stats, pending, complaints }
  }, [])

  useRealtime('applications', () => reload(true))               // keep numbers live
  useRealtime('complaints', () => reload(true))
  useRealtime('allocations', () => reload(true))

  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!loading && data.stats.length === 0) {
    return <EmptyState icon={Building2} title="No hostel assigned yet" message="Ask the administrator to assign you to a hostel." />
  }

  const sum = (key) => (data?.stats || []).reduce((s, h) => s + Number(h[key]), 0) // add up a column
  const beds = sum('beds')
  const occupied = sum('occupied')
  const openComplaints = (data?.complaints || []).filter((c) => c.status !== 'resolved')

  return (
    <>
      <PageHeader title={`Welcome, ${profile.full_name?.split(' ')[0]}`} subtitle={(data?.stats || []).map((h) => h.name).join(' · ')} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={BedDouble} label="Occupancy" value={beds ? Math.round((occupied / beds) * 100) : 0} format={(v) => `${v}%`} hint={`${occupied} of ${beds} beds filled`} />
        <StatCard icon={Users} label="Residents" value={occupied} />
        <StatCard icon={ClipboardCheck} label="Pending applications" value={sum('pending_applications')} color="text-amber-700" />
        <StatCard icon={Wrench} label="Open complaints" value={sum('open_complaints')} color="text-orange-700" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Occupancy by hostel">
          {loading ? <SkeletonRows rows={4} /> : (
            <SimpleBarChart percent valueLabel="Occupancy"
              data={data.stats.map((h) => ({
                name: h.code,
                value: h.beds ? Math.round((h.occupied / h.beds) * 100) : 0,
                detail: `${h.occupied} of ${h.beds} beds`,
              }))} />
          )}
        </Card>

        <Card title="Waiting for you" action={<Link to="/warden/applications" className="text-sm text-brand-700">Review</Link>}>
          {loading ? <SkeletonRows rows={4} /> : data.pending.length === 0 && openComplaints.length === 0 ? (
            <p className="text-sm text-stone-600">All caught up. 🎉</p>
          ) : (
            <ul className="divide-y divide-stone-200 text-sm">
              {data.pending.slice(0, 4).map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2.5">
                  <Link to="/warden/applications" className="text-stone-900 hover:text-brand-700">{a.student?.full_name} → {a.room.room_number}</Link>
                  <span className="text-xs text-stone-500">{timeAgo(a.created_at)}</span>
                </li>
              ))}
              {openComplaints.slice(0, 4).map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2.5">
                  <Link to={`/warden/complaints/${c.id}`} className="text-stone-900 hover:text-brand-700">{c.title} · {c.room?.room_number}</Link>
                  <Badge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
