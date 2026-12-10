// Warden "Students" page and admin "Allocations" page:
// everyone living in my hostels, with Allocate (direct) and Vacate actions + CSV export.
import { useState } from 'react'
import { Users, UserPlus, LogOut, Download } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { DataTable, SearchBox } from '../../components/ui/DataTable'
import { Select } from '../../components/ui/FormFields'
import { Modal, ConfirmDialog } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import HostelFilter from '../../components/HostelFilter'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { useTable } from '../../hooks/useTable'
import { useManagedHostels } from '../../hooks/useManagedHostels'
import { listAllocations, allocateRoom, vacateAllocation } from '../../services/allocationService'
import { listRooms } from '../../services/hostelService'
import { listUsers } from '../../services/peopleService'
import { downloadCSV } from '../../utils/csv'
import { formatDate } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

export default function Residents() {
  const { profile } = useAuth()
  const toast = useToast()
  const isAdmin = profile.role === 'admin'
  const { hostels, hostelId, setHostelId } = useManagedHostels()
  const [vacating, setVacating] = useState(null)               // allocation waiting for confirmation
  const [allocOpen, setAllocOpen] = useState(false)            // "allocate room" dialog
  const [busy, setBusy] = useState(false)

  const { data, loading, error, reload } = useFetch(() => listAllocations({ hostelId }), [hostelId])
  useRealtime('allocations', () => reload(true))               // changes appear live

  const table = useTable(data, {
    searchKeys: (a) => [a.student?.full_name, a.student?.srn, a.student?.department, a.room?.room_number],
    initialSort: 'room.room_number', initialDir: 'asc',
  })

  const vacate = async () => {
    setBusy(true)
    try {
      await vacateAllocation(vacating.id)                       // frees the bed (occupancy goes down)
      toast.success(`${vacating.student.full_name} has vacated room ${vacating.room.room_number}`)
      setVacating(null)
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const exportCsv = () => downloadCSV('residents', table.allRows, [   // download what is on screen
    { label: 'Name', value: (a) => a.student?.full_name },
    { label: 'SRN', value: (a) => a.student?.srn },
    { label: 'E-mail', value: (a) => a.student?.email },
    { label: 'Phone', value: (a) => a.student?.phone },
    { label: 'Department', value: (a) => a.student?.department },
    { label: 'Year', value: (a) => a.student?.academic_year },
    { label: 'Hostel', value: (a) => a.hostel?.name },
    { label: 'Room', value: (a) => a.room?.room_number },
    { label: 'Since', value: (a) => a.start_date },
  ])

  const columns = [
    { key: 'student.full_name', label: 'Student', sortable: true, render: (a) => (
      <div><p className="font-medium text-stone-900">{a.student?.full_name}</p><p className="text-xs text-stone-500">{a.student?.srn}</p></div>) },
    { key: 'student.department', label: 'Department', sortable: true, render: (a) => <span>{a.student?.department}<br /><span className="text-xs text-stone-500">Year {a.student?.academic_year}</span></span> },
    { key: 'student.phone', label: 'Contact', render: (a) => <span className="text-xs">{a.student?.phone}<br />{a.student?.email}</span> },
    { key: 'room.room_number', label: 'Room', sortable: true, render: (a) => `${a.hostel?.code} · ${a.room?.room_number}` },
    { key: 'start_date', label: 'Since', sortable: true, render: (a) => formatDate(a.start_date) },
    { key: 'id', label: '', render: (a) => <Button size="sm" variant="danger" icon={LogOut} onClick={() => setVacating(a)}>Vacate</Button> },
  ]

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title={isAdmin ? 'Room allocations' : 'Student directory'} subtitle="Students currently living in your hostels.">
        <HostelFilter hostels={hostels} value={hostelId} onChange={setHostelId} />
        <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!table.total}>Export CSV</Button>
        <Button icon={UserPlus} onClick={() => setAllocOpen(true)}>Allocate room</Button>
      </PageHeader>
      <Card>
        <div className="mb-4 max-w-sm"><SearchBox value={table.search} onChange={table.setSearch} placeholder="Name, SRN, department, room…" /></div>
        {loading ? <SkeletonRows /> : <DataTable table={table} columns={columns} empty={<EmptyState icon={Users} title="No residents yet" />} />}
      </Card>

      <ConfirmDialog open={!!vacating} onClose={() => setVacating(null)} onConfirm={vacate} loading={busy} danger confirmText="Vacate"
        title="Vacate room?" message={`${vacating?.student?.full_name} will be removed from room ${vacating?.room?.room_number}. The bed becomes free immediately.`} />

      <AllocateDialog open={allocOpen} hostels={hostels} onClose={() => setAllocOpen(false)}
        onDone={() => { setAllocOpen(false); reload(true) }} toast={toast} />
    </>
  )
}

// Allocate a bed directly to a student who has no room (no application needed).
function AllocateDialog({ open, hostels, onClose, onDone, toast }) {
  const [studentId, setStudentId] = useState('')
  const [roomId, setRoomId] = useState('')
  const [busy, setBusy] = useState(false)

  // Students without a room + free rooms in my hostels (loaded when the dialog opens).
  const { data } = useFetch(async () => {
    if (!open) return null
    const [students, allocations, rooms] = await Promise.all([listUsers({ role: 'student' }), listAllocations({}), listRooms()])
    const housed = new Set(allocations.map((a) => a.student_id))   // students who already have a bed
    const mine = new Set(hostels.map((h) => h.id))
    return {
      students: students.filter((s) => !housed.has(s.id) && s.is_active),
      rooms: rooms.filter((r) => mine.has(r.hostel_id) && r.status === 'available' && r.occupied < r.capacity),
    }
  }, [open])

  const save = async () => {
    setBusy(true)
    try {
      await allocateRoom(studentId, roomId)                      // locked database function
      toast.success('Room allocated')
      setStudentId(''); setRoomId('')
      onDone()
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Allocate a room">
      <div className="space-y-4">
        <Select label="Student (without a room)" value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Select student"
          options={(data?.students || []).map((s) => ({ value: s.id, label: `${s.full_name} (${s.srn || s.email})` }))} />
        <Select label="Room with a free bed" value={roomId} onChange={(e) => setRoomId(e.target.value)} placeholder="Select room"
          options={(data?.rooms || []).map((r) => ({ value: r.id, label: `${r.hostel.code} · ${r.room_number} (${r.capacity - r.occupied} free)` }))} />
        <p className="text-xs text-stone-500">Wardens only see students who applied to their hostels. Admins can allocate anyone.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={!studentId || !roomId} onClick={save}>Allocate</Button>
        </div>
      </div>
    </Modal>
  )
}
