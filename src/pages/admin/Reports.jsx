// Admin: download reports as CSV files (open in Excel / Google Sheets).
import { useState } from 'react'
import { Download, FileSpreadsheet } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import { useToast } from '../../contexts/ToastContext'
import { listRooms } from '../../services/hostelService'
import { listAllocations, listApplications } from '../../services/allocationService'
import { listComplaints } from '../../services/complaintService'
import { listFees, listPayments } from '../../services/feeService'
import { downloadCSV } from '../../utils/csv'
import { friendlyError } from '../../utils/errors'

const today = () => new Date().toISOString().slice(0, 10)       // e.g. 2026-12-10, used in file names

// Each report: what it is, how to load it, and which columns to write.
const REPORTS = [
  {
    id: 'occupancy', title: 'Room occupancy', text: 'Every room with capacity, occupied beds and status.',
    load: () => listRooms(),
    columns: [
      { label: 'Hostel', value: (r) => r.hostel?.name }, { label: 'Room', value: (r) => r.room_number }, { label: 'Floor', value: (r) => r.floor },
      { label: 'Type', value: (r) => r.room_type }, { label: 'Capacity', value: (r) => r.capacity }, { label: 'Occupied', value: (r) => r.occupied },
      { label: 'Free', value: (r) => r.capacity - r.occupied }, { label: 'Status', value: (r) => r.status },
    ],
  },
  {
    id: 'residents', title: 'Residents', text: 'Students with an active room allocation.',
    load: () => listAllocations({ status: 'active' }),
    columns: [
      { label: 'Name', value: (a) => a.student?.full_name }, { label: 'SRN', value: (a) => a.student?.srn }, { label: 'E-mail', value: (a) => a.student?.email },
      { label: 'Phone', value: (a) => a.student?.phone }, { label: 'Department', value: (a) => a.student?.department },
      { label: 'Hostel', value: (a) => a.hostel?.name }, { label: 'Room', value: (a) => a.room?.room_number }, { label: 'Since', value: (a) => a.start_date },
    ],
  },
  {
    id: 'applications', title: 'Applications', text: 'All room applications and decisions.',
    load: () => listApplications({}),
    columns: [
      { label: 'Applied', value: (a) => a.created_at }, { label: 'Student', value: (a) => a.student?.full_name }, { label: 'SRN', value: (a) => a.student?.srn },
      { label: 'Hostel', value: (a) => a.hostel?.name }, { label: 'Room', value: (a) => a.room?.room_number }, { label: 'Status', value: (a) => a.status },
      { label: 'Reason', value: (a) => a.decision_reason },
    ],
  },
  {
    id: 'complaints', title: 'Complaints', text: 'Complaints with priority, status, staff and feedback.',
    load: () => listComplaints({}),
    columns: [
      { label: 'Raised', value: (c) => c.created_at }, { label: 'Title', value: (c) => c.title }, { label: 'Category', value: (c) => c.category },
      { label: 'Priority', value: (c) => c.priority }, { label: 'Status', value: (c) => c.status }, { label: 'Student', value: (c) => c.student?.full_name },
      { label: 'Hostel', value: (c) => c.hostel?.code }, { label: 'Room', value: (c) => c.room?.room_number }, { label: 'Staff', value: (c) => c.staff?.name },
      { label: 'Photos', value: (c) => c.images[0]?.count || 0 }, { label: 'Resolved', value: (c) => c.resolved_at }, { label: 'Rating', value: (c) => c.feedback_rating },
    ],
  },
  {
    id: 'dues', title: 'Pending dues', text: 'Unpaid fees with due dates – useful for reminders.',
    load: () => listFees({ status: 'pending' }),
    columns: [
      { label: 'Student', value: (f) => f.student?.full_name }, { label: 'SRN', value: (f) => f.student?.srn }, { label: 'E-mail', value: (f) => f.student?.email },
      { label: 'Fee', value: (f) => f.title }, { label: 'Amount', value: (f) => f.amount }, { label: 'Due date', value: (f) => f.due_date },
    ],
  },
  {
    id: 'payments', title: 'Payments', text: 'All recorded payments (demo payments are marked).',
    load: () => listPayments({}),
    columns: [
      { label: 'Date', value: (p) => p.paid_at }, { label: 'Student', value: (p) => p.student?.full_name }, { label: 'Fee', value: (p) => p.fee?.title },
      { label: 'Amount', value: (p) => p.amount }, { label: 'Method', value: (p) => p.method }, { label: 'Reference', value: (p) => p.transaction_ref },
      { label: 'Demo', value: (p) => (p.is_demo ? 'yes' : 'no') },
    ],
  },
]

export default function Reports() {
  const toast = useToast()
  const [busyId, setBusyId] = useState('')                     // which report is downloading

  const download = async (report) => {
    setBusyId(report.id)
    try {
      const rows = await report.load()                          // fresh data from Supabase
      if (!rows.length) return toast.info('Nothing to export yet')
      downloadCSV(`hostelhub-${report.id}-${today()}`, rows, report.columns)
      toast.success(`${report.title}: ${rows.length} rows exported`)
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusyId('')
    }
  }

  return (
    <>
      <PageHeader title="Reports" subtitle="Download live data as CSV." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <Card key={r.id}>
            <FileSpreadsheet className="text-brand-700" />
            <h3 className="mt-3 font-semibold">{r.title}</h3>
            <p className="mt-1 text-sm text-stone-600">{r.text}</p>
            <Button className="mt-4" variant="secondary" size="sm" icon={Download} loading={busyId === r.id} onClick={() => download(r)}>Download CSV</Button>
          </Card>
        ))}
      </div>
    </>
  )
}
