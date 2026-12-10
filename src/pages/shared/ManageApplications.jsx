// Warden/admin: review room applications. Approving allocates the bed
// through the locked database function, so a room can never be overbooked.
import { useState } from 'react'
import { ClipboardCheck, Check, X } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { DataTable, SearchBox } from '../../components/ui/DataTable'
import { Select, Textarea } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import HostelFilter from '../../components/HostelFilter'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { useTable } from '../../hooks/useTable'
import { useManagedHostels } from '../../hooks/useManagedHostels'
import { listApplications, reviewApplication } from '../../services/allocationService'
import { formatDateTime, titleCase } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

const STATUS_OPTIONS = ['pending', 'approved', 'rejected', 'cancelled'].map((s) => ({ value: s, label: titleCase(s) }))

export default function ManageApplications() {
  const toast = useToast()
  const { hostels, hostelId, setHostelId } = useManagedHostels()
  const [status, setStatus] = useState('pending')              // show pending first
  const [decision, setDecision] = useState(null)               // { app, type: 'approved' | 'rejected' }
  const [reason, setReason] = useState('')                     // decision reason
  const [busy, setBusy] = useState(false)
  const { data, loading, error, reload } = useFetch(() => listApplications({ hostelId, status }), [hostelId, status])

  useRealtime('applications', () => reload(true))               // new application → appears instantly

  const table = useTable(data, { searchKeys: (a) => [a.student?.full_name, a.student?.srn, a.room?.room_number], initialSort: 'created_at', initialDir: 'asc' })

  const openDecision = (app, type) => { setDecision({ app, type }); setReason('') }

  const confirm = async () => {
    setBusy(true)
    try {
      await reviewApplication(decision.app.id, decision.type, reason)  // database checks capacity under a lock
      toast.success(decision.type === 'approved'
        ? `Approved – ${decision.app.student.full_name} is allocated room ${decision.app.room.room_number}`
        : 'Application rejected. The student has been notified.')
      setDecision(null)
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))                          // e.g. "Room ABH-001 is already full"
      reload(true)
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    { key: 'student.full_name', label: 'Student', sortable: true, render: (a) => (
      <div><p className="font-medium text-stone-900">{a.student?.full_name}</p>
        <p className="text-xs text-stone-500">{a.student?.srn} · {a.student?.department} · Yr {a.student?.academic_year}</p></div>) },
    { key: 'room.room_number', label: 'Room', sortable: true, render: (a) => (
      <div><p>{a.hostel.code} · {a.room.room_number}</p>
        <p className="text-xs text-stone-500">{titleCase(a.room.room_type)} · {a.room.occupied}/{a.room.capacity} filled</p></div>) },
    { key: 'student_note', label: 'Note', render: (a) => <span className="line-clamp-2 max-w-[220px] text-stone-600">{a.student_note || '—'}</span> },
    { key: 'created_at', label: 'Applied', sortable: true, render: (a) => formatDateTime(a.created_at) },
    { key: 'status', label: 'Status / action', render: (a) => a.status === 'pending' ? (
      <div className="flex gap-2">
        <Button size="sm" icon={Check} disabled={a.room.occupied >= a.room.capacity} onClick={() => openDecision(a, 'approved')}>Approve</Button>
        <Button size="sm" variant="danger" icon={X} onClick={() => openDecision(a, 'rejected')}>Reject</Button>
      </div>
    ) : (
      <div><Badge status={a.status} />{a.decision_reason && <p className="mt-1 max-w-[200px] text-xs text-stone-500">{a.decision_reason}</p>}</div>
    ) },
  ]

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Room applications" subtitle="Approve or reject requests. Approval allocates the bed immediately.">
        <HostelFilter hostels={hostels} value={hostelId} onChange={setHostelId} />
      </PageHeader>
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <SearchBox value={table.search} onChange={table.setSearch} placeholder="Student, SRN or room…" />
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses" options={STATUS_OPTIONS} />
        </div>
        {loading ? <SkeletonRows /> : (
          <DataTable table={table} columns={columns}
            empty={<EmptyState icon={ClipboardCheck} title={status === 'pending' ? 'No pending applications' : 'No applications'} message="New applications appear here automatically." />} />
        )}
      </Card>

      {/* Approve / reject dialog */}
      <Modal open={!!decision} onClose={() => setDecision(null)} title={decision?.type === 'approved' ? 'Approve application' : 'Reject application'}>
        {decision && (
          <>
            <p className="text-sm text-stone-700">
              {decision.app.student.full_name} ({decision.app.student.srn}) → room {decision.app.room.room_number}, {decision.app.hostel.name}.
            </p>
            <div className="mt-4">
              <Textarea label={decision.type === 'rejected' ? 'Reason (required, shown to the student)' : 'Message to the student (optional)'}
                value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDecision(null)}>Cancel</Button>
              <Button variant={decision.type === 'approved' ? 'primary' : 'danger'} loading={busy}
                disabled={decision.type === 'rejected' && !reason.trim()} onClick={confirm}>
                {decision.type === 'approved' ? 'Approve & allocate' : 'Reject'}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </>
  )
}
