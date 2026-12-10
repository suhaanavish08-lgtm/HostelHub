// Warden: manage rooms in assigned hostels (status, capacity, facilities).
// Admins use the same page from "Hostels & Rooms" (they can also add/delete rooms there).
import { useState } from 'react'
import { BedDouble, Pencil } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { DataTable, SearchBox } from '../../components/ui/DataTable'
import { Select } from '../../components/ui/FormFields'
import Button from '../../components/ui/Button'
import HostelFilter from '../../components/HostelFilter'
import RoomForm from '../../components/rooms/RoomForm'
import { useFetch } from '../../hooks/useFetch'
import { useTable } from '../../hooks/useTable'
import { useManagedHostels } from '../../hooks/useManagedHostels'
import { listRooms } from '../../services/hostelService'
import { titleCase } from '../../utils/format'

export default function ManageRooms() {
  const { hostels, hostelId, setHostelId } = useManagedHostels()
  const [status, setStatus] = useState('')                     // available / maintenance / full filter
  const [editing, setEditing] = useState(null)                 // room open in the edit dialog

  // Rooms of the hostels I manage only.
  const { data, loading, error, reload } = useFetch(async () => {
    const rooms = await listRooms({ hostelId })
    const mine = new Set(hostels.map((h) => h.id))             // ids of my hostels
    return rooms.filter((r) => mine.has(r.hostel_id))
  }, [hostelId, hostels])

  const rows = (data || []).filter((r) =>
    !status || (status === 'full' ? r.occupied >= r.capacity : r.status === status))
  const table = useTable(rows, { searchKeys: (r) => [r.room_number, r.room_type], initialSort: 'room_number', initialDir: 'asc' })

  const columns = [
    { key: 'room_number', label: 'Room', sortable: true, render: (r) => <span className="font-medium text-stone-900">{r.room_number}</span> },
    { key: 'floor', label: 'Floor', sortable: true },
    { key: 'room_type', label: 'Type', sortable: true, render: (r) => titleCase(r.room_type) },
    { key: 'occupied', label: 'Occupancy', sortable: true, render: (r) => `${r.occupied} / ${r.capacity}` },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status === 'available' && r.occupied >= r.capacity ? 'full' : r.status} /> },
    { key: 'facilities', label: 'Facilities', render: (r) => <span className="text-xs text-stone-600">{r.facilities.join(', ')}</span> },
    { key: 'id', label: '', render: (r) => <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(r)}>Edit</Button> },
  ]

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Rooms" subtitle="Mark rooms under maintenance and keep details up to date.">
        <HostelFilter hostels={hostels} value={hostelId} onChange={setHostelId} />
      </PageHeader>
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <SearchBox value={table.search} onChange={table.setSearch} placeholder="Room number or type…" />
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All rooms"
            options={[{ value: 'available', label: 'Available' }, { value: 'full', label: 'Full' }, { value: 'maintenance', label: 'Maintenance' }]} />
        </div>
        {loading ? <SkeletonRows /> : <DataTable table={table} columns={columns} empty={<EmptyState icon={BedDouble} title="No rooms found" />} />}
      </Card>
      <RoomForm open={!!editing} room={editing} hostels={hostels} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(true) }} />
    </>
  )
}
