// Room Explorer: browse every room with filters, then apply for one.
import { useState } from 'react'
import { BedDouble, Send } from 'lucide-react'
import { PageHeader } from '../../components/ui/Card'
import { Select, Textarea } from '../../components/ui/FormFields'
import { SearchBox, Pagination } from '../../components/ui/DataTable'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Modal } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import RoomCard from '../../components/rooms/RoomCard'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useTable } from '../../hooks/useTable'
import { listHostels, listRooms } from '../../services/hostelService'
import { applyForRoom, getMyRoom, listMyApplications } from '../../services/allocationService'
import { ROOM_TYPES } from '../../utils/constants'
import { friendlyError } from '../../utils/errors'

export default function RoomExplorer() {
  const { profile } = useAuth()
  const toast = useToast()
  const [filters, setFilters] = useState({ hostel: '', floor: '', type: '', onlyFree: true }) // filter values
  const [applyRoom, setApplyRoom] = useState(null)              // room chosen in the "Apply" dialog
  const [note, setNote] = useState('')                          // optional note to the warden
  const [busy, setBusy] = useState(false)

  // Load hostels, rooms and my current status together.
  const { data, loading, error, reload } = useFetch(async () => {
    const [hostels, rooms, myRoom, apps] = await Promise.all([
      listHostels(), listRooms(), getMyRoom(), listMyApplications(profile.id),
    ])
    return { hostels, rooms, myRoom, pending: apps.find((a) => a.status === 'pending') }
  }, [profile.id])

  // Apply the dropdown filters.
  const rooms = (data?.rooms || []).filter((r) =>
    (!filters.hostel || r.hostel_id === filters.hostel) &&
    (filters.floor === '' || r.floor === Number(filters.floor)) &&
    (!filters.type || r.room_type === filters.type) &&
    (!filters.onlyFree || (r.status === 'available' && r.occupied < r.capacity)))

  // Search by room number + pagination (12 cards per page).
  const table = useTable(rooms, { searchKeys: (r) => [r.room_number, r.hostel?.name], initialSort: 'room_number', initialDir: 'asc', pageSize: 12 })

  const floors = [...new Set((data?.rooms || []).map((r) => r.floor))].sort() // floor numbers that exist
  const setFilter = (key, value) => { setFilters({ ...filters, [key]: value }); table.setPage(1) }

  // Why the student can't apply right now (or '' if they can).
  const blockReason = data?.myRoom ? `You already live in ${data.myRoom.room.room_number}`
    : data?.pending ? `You have a pending application for ${data.pending.room.room_number}` : ''

  const submitApplication = async () => {
    setBusy(true)
    try {
      await applyForRoom(applyRoom.id, note)                     // call the database function
      toast.success(`Applied for room ${applyRoom.room_number}. Your warden will review it.`)
      setApplyRoom(null)
      setNote('')
      reload(true)                                               // refresh status
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Explore rooms" subtitle="Find a room with free beds and apply." />

      {blockReason && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">{blockReason}.</p>
      )}

      {/* Filters */}
      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <SearchBox value={table.search} onChange={table.setSearch} placeholder="Room number…" />
        <Select aria-label="Hostel" value={filters.hostel} onChange={(e) => setFilter('hostel', e.target.value)}
          placeholder="All hostels" options={(data?.hostels || []).map((h) => ({ value: h.id, label: h.name }))} />
        <Select aria-label="Floor" value={filters.floor} onChange={(e) => setFilter('floor', e.target.value)}
          placeholder="All floors" options={floors.map((f) => ({ value: String(f), label: f === 0 ? 'Ground floor' : `Floor ${f}` }))} />
        <Select aria-label="Room type" value={filters.type} onChange={(e) => setFilter('type', e.target.value)}
          placeholder="All room types" options={ROOM_TYPES} />
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <input type="checkbox" checked={filters.onlyFree} onChange={(e) => setFilter('onlyFree', e.target.checked)} className="accent-orange-600" />
          Only rooms with free beds
        </label>
      </div>

      {/* Room grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-56" />)}</div>
      ) : table.total === 0 ? (
        <EmptyState icon={BedDouble} title="No rooms match your filters" message="Try another hostel or turn off “only free beds”." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {table.pageRows.map((room) => {
              const canApply = !blockReason && room.status === 'available' && room.occupied < room.capacity
              return (
                <RoomCard key={room.id} room={room} action={
                  <Button size="sm" className="w-full" disabled={!canApply} onClick={() => setApplyRoom(room)}>
                    {canApply ? 'Apply for this room' : 'Not available'}
                  </Button>
                } />
              )
            })}
          </div>
          <Pagination table={table} />
        </>
      )}

      {/* Apply dialog */}
      <Modal open={!!applyRoom} onClose={() => setApplyRoom(null)} title={`Apply for room ${applyRoom?.room_number}`}>
        <p className="mb-4 text-sm text-stone-600">
          {applyRoom?.hostel?.name} · {applyRoom?.capacity - applyRoom?.occupied} bed(s) free. You can have one pending application at a time.
        </p>
        <Textarea label="Note to the warden (optional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. I'd like to share with a classmate" />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setApplyRoom(null)}>Cancel</Button>
          <Button icon={Send} loading={busy} onClick={submitApplication}>Submit application</Button>
        </div>
      </Modal>
    </>
  )
}
