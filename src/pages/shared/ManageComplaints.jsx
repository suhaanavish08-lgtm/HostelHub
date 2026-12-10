// Warden/admin list of complaints in their hostels (live updates).
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Wrench, Image as ImageIcon } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { DataTable, SearchBox } from '../../components/ui/DataTable'
import { Select } from '../../components/ui/FormFields'
import HostelFilter from '../../components/HostelFilter'
import { useAuth } from '../../contexts/AuthContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { useTable } from '../../hooks/useTable'
import { useManagedHostels } from '../../hooks/useManagedHostels'
import { listComplaints } from '../../services/complaintService'
import { COMPLAINT_STATUSES, PRIORITIES } from '../../utils/constants'
import { timeAgo, titleCase } from '../../utils/format'

export default function ManageComplaints() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const { hostels, hostelId, setHostelId } = useManagedHostels()  // hostel dropdown
  const [status, setStatus] = useState('')                       // filters
  const [priority, setPriority] = useState('')
  const { data, loading, error, reload } = useFetch(() => listComplaints({ hostelId }), [hostelId])

  useRealtime('complaints', () => reload(true))                   // any change I can see → refresh

  const rows = (data || []).filter((c) => (!status || c.status === status) && (!priority || c.priority === priority))
  const table = useTable(rows, { searchKeys: (c) => [c.title, c.student?.full_name, c.student?.srn, c.room?.room_number], initialSort: 'created_at' })

  const columns = [
    { key: 'title', label: 'Complaint', sortable: true, render: (c) => (
      <div>
        <p className="font-medium text-stone-900">{c.title}
          {c.images[0]?.count > 0 && <span className="ml-2 inline-flex items-center gap-1 text-xs text-brand-700"><ImageIcon size={12} />{c.images[0].count}</span>}
        </p>
        <p className="text-xs text-stone-500">{titleCase(c.category)}</p>
      </div>) },
    { key: 'student.full_name', label: 'Student', sortable: true, render: (c) => <span>{c.student?.full_name}<br /><span className="text-xs text-stone-500">{c.student?.srn}</span></span> },
    { key: 'room.room_number', label: 'Room', sortable: true, render: (c) => `${c.hostel.code} · ${c.room?.room_number || '—'}` },
    { key: 'priority', label: 'Priority', sortable: true, render: (c) => <Badge status={c.priority} /> },
    { key: 'status', label: 'Status', sortable: true, render: (c) => <Badge status={c.status} /> },
    { key: 'created_at', label: 'Raised', sortable: true, render: (c) => timeAgo(c.created_at) },
  ]

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Complaints" subtitle="Review complaints and photos, assign staff and update status.">
        <HostelFilter hostels={hostels} value={hostelId} onChange={setHostelId} />
      </PageHeader>
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <SearchBox value={table.search} onChange={table.setSearch} placeholder="Title, student, SRN, room…" />
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses" options={COMPLAINT_STATUSES} />
          <Select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)} placeholder="All priorities" options={PRIORITIES} />
        </div>
        {loading ? <SkeletonRows /> : (
          <DataTable table={table} columns={columns} onRowClick={(c) => navigate(`/${profile.role}/complaints/${c.id}`)}
            empty={<EmptyState icon={Wrench} title="No complaints" message="Nothing to fix right now." />} />
        )}
      </Card>
    </>
  )
}
