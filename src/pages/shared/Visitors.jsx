// Visitor entry / exit register for the warden's hostels.
import { useState } from 'react'
import { DoorOpen, LogIn, LogOut } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { DataTable, SearchBox } from '../../components/ui/DataTable'
import { Input, Select } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import HostelFilter from '../../components/HostelFilter'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useTable } from '../../hooks/useTable'
import { useManagedHostels } from '../../hooks/useManagedHostels'
import { listVisitors, logVisitorEntry, logVisitorExit } from '../../services/peopleService'
import { listAllocations } from '../../services/allocationService'
import { formatDateTime } from '../../utils/format'
import { validate, required, phone } from '../../utils/validation'
import { friendlyError } from '../../utils/errors'

const BLANK = { hostel_id: '', student_id: '', visitor_name: '', relation: '', phone: '', purpose: '' }

export default function Visitors() {
  const { profile } = useAuth()
  const toast = useToast()
  const { hostels, hostelId, setHostelId } = useManagedHostels()
  const [onlyInside, setOnlyInside] = useState(false)          // show visitors still inside
  const [open, setOpen] = useState(false)                      // "log entry" dialog
  const [form, setForm] = useState(BLANK)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const { data, loading, error, reload } = useFetch(() => listVisitors({ hostelId }), [hostelId])
  const { data: residents } = useFetch(() => listAllocations({}), [])  // for the "visiting student" dropdown

  const rows = (data || []).filter((v) => !onlyInside || !v.exit_time)
  const table = useTable(rows, { searchKeys: (v) => [v.visitor_name, v.student?.full_name, v.phone], initialSort: 'entry_time' })

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const saveEntry = async () => {
    const found = validate(form, { hostel_id: [required('Hostel')], visitor_name: [required('Visitor name')], phone: [(v) => (v ? phone(v) : '')] })
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await logVisitorEntry({ ...form, student_id: form.student_id || null, recorded_by: profile.id }) // entry time = now
      toast.success('Visitor entry logged')
      setOpen(false)
      setForm(BLANK)
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const markExit = async (v) => {
    try {
      await logVisitorExit(v.id)                                // exit time = now
      toast.success(`${v.visitor_name} checked out`)
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))
    }
  }

  const columns = [
    { key: 'visitor_name', label: 'Visitor', sortable: true, render: (v) => <div><p className="font-medium text-stone-900">{v.visitor_name}</p><p className="text-xs text-stone-500">{v.relation} {v.phone && `· ${v.phone}`}</p></div> },
    { key: 'student.full_name', label: 'Visiting', sortable: true, render: (v) => v.student ? `${v.student.full_name} (${v.student.srn})` : '—' },
    { key: 'purpose', label: 'Purpose', render: (v) => <span className="text-stone-600">{v.purpose || '—'}</span> },
    { key: 'entry_time', label: 'In', sortable: true, render: (v) => formatDateTime(v.entry_time) },
    { key: 'exit_time', label: 'Out', render: (v) => v.exit_time ? formatDateTime(v.exit_time)
      : <Button size="sm" variant="secondary" icon={LogOut} onClick={() => markExit(v)}>Check out</Button> },
    { key: 'hostel', label: 'Status', render: (v) => <Badge status={v.exit_time ? 'resolved' : 'in_progress'}>{v.exit_time ? 'Left' : 'Inside'}</Badge> },
  ]

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Visitors" subtitle="Log visitor entry and exit.">
        <HostelFilter hostels={hostels} value={hostelId} onChange={setHostelId} />
        <Button icon={LogIn} onClick={() => { setForm({ ...BLANK, hostel_id: hostelId || hostels[0]?.id || '' }); setOpen(true) }}>Log entry</Button>
      </PageHeader>
      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <div className="w-full max-w-sm"><SearchBox value={table.search} onChange={table.setSearch} placeholder="Visitor, student or phone…" /></div>
          <label className="flex items-center gap-2 text-sm text-stone-700">
            <input type="checkbox" checked={onlyInside} onChange={(e) => setOnlyInside(e.target.checked)} className="accent-orange-600" /> Only visitors inside now
          </label>
        </div>
        {loading ? <SkeletonRows /> : <DataTable table={table} columns={columns} empty={<EmptyState icon={DoorOpen} title="No visitors logged" />} />}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Log visitor entry">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Hostel" name="hostel_id" value={form.hostel_id} onChange={change} error={errors.hostel_id} placeholder="Select hostel"
            options={hostels.map((h) => ({ value: h.id, label: h.name }))} />
          <Select label="Visiting student" name="student_id" value={form.student_id} onChange={change} placeholder="(optional)"
            options={(residents || []).filter((a) => a.hostel_id === form.hostel_id).map((a) => ({ value: a.student_id, label: `${a.student.full_name} · ${a.room.room_number}` }))} />
          <Input label="Visitor name" name="visitor_name" value={form.visitor_name} onChange={change} error={errors.visitor_name} />
          <Input label="Relation" name="relation" value={form.relation} onChange={change} placeholder="Father, friend…" />
          <Input label="Phone" name="phone" value={form.phone} onChange={change} error={errors.phone} />
          <Input label="Purpose" name="purpose" value={form.purpose} onChange={change} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button loading={busy} onClick={saveEntry}>Log entry</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
