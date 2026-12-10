// A student's complaints, with search, status filter and live updates.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Wrench, Image as ImageIcon } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { DataTable, SearchBox } from '../../components/ui/DataTable'
import { Select } from '../../components/ui/FormFields'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { useTable } from '../../hooks/useTable'
import { listComplaints } from '../../services/complaintService'
import { COMPLAINT_STATUSES } from '../../utils/constants'
import { formatDate, titleCase } from '../../utils/format'

export default function StudentComplaints() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [status, setStatus] = useState('')                     // status filter
  const { data, loading, error, reload } = useFetch(() => listComplaints({ studentId: profile.id }), [profile.id])

  useRealtime('complaints', () => reload(true), `student_id=eq.${profile.id}`) // warden updated → refresh

  const rows = (data || []).filter((c) => !status || c.status === status)
  const table = useTable(rows, { searchKeys: (c) => [c.title, c.category], initialSort: 'created_at' })

  const columns = [
    { key: 'title', label: 'Complaint', sortable: true, render: (c) => (
      <span className="font-medium text-stone-900">{c.title}
        {c.images[0]?.count > 0 && <span className="ml-2 inline-flex items-center gap-1 text-xs text-stone-600"><ImageIcon size={12} />{c.images[0].count}</span>}
      </span>) },
    { key: 'category', label: 'Category', render: (c) => titleCase(c.category) },
    { key: 'priority', label: 'Priority', sortable: true, render: (c) => <Badge status={c.priority} /> },
    { key: 'status', label: 'Status', sortable: true, render: (c) => <Badge status={c.status} /> },
    { key: 'created_at', label: 'Raised on', sortable: true, render: (c) => formatDate(c.created_at) },
  ]

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="My complaints" subtitle="Report maintenance issues and follow their progress.">
        <Link to="/student/complaints/new"><Button icon={Plus}>New complaint</Button></Link>
      </PageHeader>
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <SearchBox value={table.search} onChange={table.setSearch} placeholder="Search complaints…" />
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses" options={COMPLAINT_STATUSES} />
        </div>
        {loading ? <SkeletonRows /> : (
          <DataTable table={table} columns={columns} onRowClick={(c) => navigate(`/student/complaints/${c.id}`)}
            empty={<EmptyState icon={Wrench} title="No complaints" message="Something broken? Raise a complaint and attach photos." />} />
        )}
      </Card>
    </>
  )
}
