// The student's allocated room, roommates and warden contacts.
import { Link } from 'react-router-dom'
import { Home, Users, Phone, Mail, CalendarDays, Layers, BedDouble } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { getMyRoom } from '../../services/allocationService'
import { formatDate, initials, titleCase } from '../../utils/format'

export default function MyRoom() {
  const { profile } = useAuth()
  const { data, loading, error, reload } = useFetch(getMyRoom, [])        // room + roommates
  useRealtime('allocations', () => reload(true), `student_id=eq.${profile.id}`) // allocation changed → refresh

  if (error) return <ErrorState message={error} onRetry={reload} />
  if (loading) return <SkeletonRows rows={4} />
  if (!data) {
    return (
      <>
        <PageHeader title="My room" />
        <EmptyState icon={Home} title="No room allocated yet" message="Apply for a room. Once your warden approves it, the details appear here."
          action={<Link to="/student/rooms"><Button>Explore rooms</Button></Link>} />
      </>
    )
  }

  const { room, hostel, roommates, wardens, start_date } = data

  return (
    <>
      <PageHeader title={`Room ${room.room_number}`} subtitle={hostel.name} />
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Room details */}
        <Card title="Room details" className="lg:col-span-2">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-3"><BedDouble className="text-brand-700" size={20} />
              <div><dt className="text-xs text-stone-600">Type</dt><dd className="text-stone-900">{titleCase(room.room_type)} · {room.capacity} beds</dd></div></div>
            <div className="flex items-center gap-3"><Layers className="text-brand-700" size={20} />
              <div><dt className="text-xs text-stone-600">Floor</dt><dd className="text-stone-900">{room.floor === 0 ? 'Ground' : room.floor}</dd></div></div>
            <div className="flex items-center gap-3"><CalendarDays className="text-brand-700" size={20} />
              <div><dt className="text-xs text-stone-600">Allocated on</dt><dd className="text-stone-900">{formatDate(start_date)}</dd></div></div>
            <div className="flex items-center gap-3"><Users className="text-brand-700" size={20} />
              <div><dt className="text-xs text-stone-600">Occupancy</dt><dd className="text-stone-900">{room.occupied} of {room.capacity}</dd></div></div>
          </dl>
          <p className="mt-6 text-xs text-stone-600">Room facilities</p>
          <div className="mt-2 flex flex-wrap gap-2">{room.facilities.map((f) => <span key={f} className="rounded-lg bg-stone-100 px-2.5 py-1 text-sm text-stone-700">{f}</span>)}</div>
          <p className="mt-5 text-xs text-stone-600">Hostel facilities</p>
          <div className="mt-2 flex flex-wrap gap-2">{hostel.facilities.map((f) => <span key={f} className="rounded-lg bg-brand-50 px-2.5 py-1 text-sm text-brand-700">{f}</span>)}</div>
        </Card>

        {/* Wardens */}
        <Card title="Your warden">
          {wardens.length === 0 ? <p className="text-sm text-stone-600">No warden assigned yet.</p> : wardens.map((w) => (
            <div key={w.email} className="space-y-1.5 text-sm">
              <p className="font-medium text-stone-900">{w.full_name}</p>
              <p className="flex items-center gap-2 text-stone-600"><Mail size={14} /> {w.email}</p>
              {w.phone && <p className="flex items-center gap-2 text-stone-600"><Phone size={14} /> {w.phone}</p>}
            </div>
          ))}
        </Card>

        {/* Roommates */}
        <Card title={`Roommates (${roommates.length})`} className="lg:col-span-3">
          {roommates.length === 0 ? <p className="text-sm text-stone-600">You don't have roommates yet.</p> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {roommates.map((m) => (
                <div key={m.email} className="flex items-center gap-3 rounded-xl bg-stone-50 p-4">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-500 font-bold text-white">{initials(m.full_name)}</span>
                  <div>
                    <p className="font-medium text-stone-900">{m.full_name}</p>
                    <p className="text-xs text-stone-600">{m.department} · Year {m.academic_year}</p>
                    <p className="text-xs text-stone-500">{m.email}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  )
}
