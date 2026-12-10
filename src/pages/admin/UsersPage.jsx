// Admin: every account. Change roles, activate/deactivate, create staff logins.
import { useState } from 'react'
import { UserCog, UserPlus } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { DataTable, SearchBox } from '../../components/ui/DataTable'
import { Input, Select } from '../../components/ui/FormFields'
import { Modal, ConfirmDialog } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useTable } from '../../hooks/useTable'
import { listUsers, setUserRole, setUserActive, createStaffUser } from '../../services/peopleService'
import { formatDate, titleCase } from '../../utils/format'
import { validate, required, email, password } from '../../utils/validation'
import { friendlyError } from '../../utils/errors'

const ROLE_OPTIONS = ['student', 'warden', 'admin'].map((r) => ({ value: r, label: titleCase(r) }))

export default function UsersPage() {
  const { profile } = useAuth()
  const toast = useToast()
  const [role, setRole] = useState('')                          // role filter
  const [roleChange, setRoleChange] = useState(null)            // { user, role } waiting for confirmation
  const [staffOpen, setStaffOpen] = useState(false)             // "create staff" dialog
  const [busy, setBusy] = useState(false)
  const { data, loading, error, reload } = useFetch(() => listUsers({ role }), [role])

  const table = useTable(data, { searchKeys: (u) => [u.full_name, u.email, u.srn, u.department], initialSort: 'full_name', initialDir: 'asc' })

  const run = async (action, message) => {                      // helper: run, toast, reload
    setBusy(true)
    try {
      await action()
      toast.success(message)
      reload(true)
      return true
    } catch (err) {
      toast.error(friendlyError(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    { key: 'full_name', label: 'Name', sortable: true, render: (u) => <div><p className="font-medium text-stone-900">{u.full_name || '—'}</p><p className="text-xs text-stone-500">{u.email}</p></div> },
    { key: 'srn', label: 'SRN / Dept', sortable: true, render: (u) => u.srn ? <span>{u.srn}<br /><span className="text-xs text-stone-500">{u.department}</span></span> : '—' },
    { key: 'role', label: 'Role', sortable: true, render: (u) => u.id === profile.id ? <Badge status="active">{u.role} (you)</Badge> : (
      <select className="input w-auto py-1.5" value={u.role} aria-label={`Role of ${u.full_name}`}
        onChange={(e) => setRoleChange({ user: u, role: e.target.value })}>
        {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>) },
    { key: 'is_active', label: 'Status', render: (u) => <Badge status={u.is_active ? 'active' : 'rejected'}>{u.is_active ? 'Active' : 'Disabled'}</Badge> },
    { key: 'created_at', label: 'Joined', sortable: true, render: (u) => formatDate(u.created_at) },
    { key: 'id', label: '', render: (u) => u.id !== profile.id && (
      <Button size="sm" variant={u.is_active ? 'danger' : 'secondary'} disabled={busy}
        onClick={() => run(() => setUserActive(u.id, !u.is_active), u.is_active ? 'Account disabled' : 'Account enabled')}>
        {u.is_active ? 'Disable' : 'Enable'}
      </Button>) },
  ]

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Users" subtitle="Students register themselves. Wardens and admins are created or promoted here.">
        <Button icon={UserPlus} onClick={() => setStaffOpen(true)}>Create staff account</Button>
      </PageHeader>
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <SearchBox value={table.search} onChange={table.setSearch} placeholder="Name, e-mail, SRN…" />
          <Select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="All roles" options={ROLE_OPTIONS} />
        </div>
        {loading ? <SkeletonRows /> : <DataTable table={table} columns={columns} empty={<EmptyState icon={UserCog} title="No users" />} />}
      </Card>

      <ConfirmDialog open={!!roleChange} onClose={() => setRoleChange(null)} loading={busy}
        title="Change role?" confirmText="Change role"
        message={`${roleChange?.user.full_name} will become ${titleCase(roleChange?.role || '')}. ${roleChange?.role === 'warden' ? 'Assign them a hostel under “Warden Assignments”.' : ''}`}
        onConfirm={async () => { if (await run(() => setUserRole(roleChange.user.id, roleChange.role), 'Role updated')) setRoleChange(null) }} />

      <StaffDialog open={staffOpen} onClose={() => setStaffOpen(false)} busy={busy}
        onSave={async (values) => { if (await run(() => createStaffUser(values), `${titleCase(values.role)} account created`)) setStaffOpen(false) }} />
    </>
  )
}

// Form for a new warden/admin login (runs the secure Edge Function).
function StaffDialog({ open, onClose, onSave, busy }) {
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', role: 'warden' })
  const [errors, setErrors] = useState({})
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = (e) => {
    e.preventDefault()
    const found = validate(form, { fullName: [required('Name')], email: [required('E-mail'), email], password: [password] })
    setErrors(found)
    if (!Object.keys(found).length) onSave(form)
  }

  return (
    <Modal open={open} onClose={onClose} title="Create staff account">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Full name" name="fullName" value={form.fullName} onChange={change} error={errors.fullName} />
        <Input label="E-mail" name="email" type="email" value={form.email} onChange={change} error={errors.email} />
        <Input label="Phone" name="phone" value={form.phone} onChange={change} />
        <Input label="Temporary password" name="password" type="text" value={form.password} onChange={change} error={errors.password} />
        <Select label="Role" name="role" value={form.role} onChange={change} options={ROLE_OPTIONS.slice(1)} />
        <p className="text-xs text-stone-500">Share the password privately; they can change it from their profile.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Create account</Button>
        </div>
      </form>
    </Modal>
  )
}
