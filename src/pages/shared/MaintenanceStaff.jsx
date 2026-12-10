// Maintenance staff who can be assigned to complaints.
// Admin: any hostel (or campus-wide). Warden: only their own hostels.
import { useState } from 'react'
import { HardHat, Plus } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { DataTable, SearchBox } from '../../components/ui/DataTable'
import { Input, Select } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useTable } from '../../hooks/useTable'
import { useManagedHostels } from '../../hooks/useManagedHostels'
import { listStaff, createStaff, updateStaff } from '../../services/peopleService'
import { STAFF_SPECIALIZATIONS } from '../../utils/constants'
import { titleCase } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

export default function MaintenanceStaff() {
  const { profile } = useAuth()
  const toast = useToast()
  const isAdmin = profile.role === 'admin'
  const { hostels } = useManagedHostels()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', specialization: 'general', hostel_id: '' })
  const [busy, setBusy] = useState(false)
  const { data, loading, error, reload } = useFetch(listStaff, [])

  const myHostelIds = new Set(hostels.map((h) => h.id))
  const canEdit = (s) => isAdmin || (s.hostel_id && myHostelIds.has(s.hostel_id)) // same rule as RLS
  const visible = (data || []).filter((s) => isAdmin || !s.hostel_id || myHostelIds.has(s.hostel_id))
  const table = useTable(visible, { searchKeys: (s) => [s.name, s.specialization, s.hostel?.name], initialSort: 'name', initialDir: 'asc' })

  const save = async () => {
    if (!form.name.trim()) return toast.error('Name is required')
    if (!isAdmin && !form.hostel_id) return toast.error('Choose one of your hostels')
    setBusy(true)
    try {
      await createStaff({ ...form, hostel_id: form.hostel_id || null })
      toast.success('Staff member added')
      setOpen(false)
      setForm({ name: '', phone: '', specialization: 'general', hostel_id: '' })
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const toggleActive = async (s) => {                          // mark available / unavailable
    try {
      await updateStaff(s.id, { is_active: !s.is_active })
      toast.success(`${s.name} is now ${s.is_active ? 'inactive' : 'active'}`)
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))
    }
  }

  const columns = [
    { key: 'name', label: 'Name', sortable: true, render: (s) => <span className="font-medium text-stone-900">{s.name}</span> },
    { key: 'specialization', label: 'Trade', sortable: true, render: (s) => titleCase(s.specialization) },
    { key: 'phone', label: 'Phone' },
    { key: 'hostel.name', label: 'Hostel', sortable: true, render: (s) => s.hostel?.name || 'All hostels' },
    { key: 'is_active', label: 'Status', render: (s) => <Badge status={s.is_active ? 'active' : 'cancelled'}>{s.is_active ? 'Active' : 'Inactive'}</Badge> },
    { key: 'id', label: '', render: (s) => canEdit(s) && <Button size="sm" variant="ghost" onClick={() => toggleActive(s)}>{s.is_active ? 'Deactivate' : 'Activate'}</Button> },
  ]

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Maintenance staff" subtitle="People who fix complaints.">
        <Button icon={Plus} onClick={() => setOpen(true)}>Add staff</Button>
      </PageHeader>
      <Card>
        <div className="mb-4 max-w-sm"><SearchBox value={table.search} onChange={table.setSearch} /></div>
        {loading ? <SkeletonRows /> : <DataTable table={table} columns={columns} empty={<EmptyState icon={HardHat} title="No staff yet" />} />}
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Add maintenance staff">
        <div className="space-y-4">
          <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Select label="Trade" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })}
            options={STAFF_SPECIALIZATIONS.map((s) => ({ value: s, label: titleCase(s) }))} />
          <Select label="Hostel" value={form.hostel_id} onChange={(e) => setForm({ ...form, hostel_id: e.target.value })}
            placeholder={isAdmin ? 'All hostels (campus-wide)' : 'Select hostel'} options={hostels.map((h) => ({ value: h.id, label: h.name }))} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button loading={busy} onClick={save}>Add</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
