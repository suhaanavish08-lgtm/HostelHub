// Edit my profile. Role, e-mail and (once set) SRN are locked by the database.
import { useState } from 'react'
import { Save, KeyRound } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Input, Select } from '../../components/ui/FormFields'
import { Badge } from '../../components/ui/Feedback'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { updateMyProfile } from '../../services/peopleService'
import { updatePassword } from '../../services/authService'
import { DEPARTMENTS } from '../../utils/constants'
import { validate, required, phone, password as passwordRule } from '../../utils/validation'
import { formatDate } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

export default function Profile() {
  const { profile, refreshProfile } = useAuth()
  const toast = useToast()
  const isStudent = profile.role === 'student'
  const [form, setForm] = useState({                           // start with the saved values
    full_name: profile.full_name || '',
    phone: profile.phone || '',
    department: profile.department || '',
    academic_year: profile.academic_year ? String(profile.academic_year) : '',
  })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [pw, setPw] = useState({ password: '', confirm: '' })  // change-password form
  const [pwBusy, setPwBusy] = useState(false)

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const save = async (e) => {
    e.preventDefault()
    const found = validate(form, { full_name: [required('Name')], phone: [(v) => (v ? phone(v) : '')] })
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await updateMyProfile(profile.id, {
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        department: form.department || null,
        academic_year: form.academic_year ? Number(form.academic_year) : null,
      })
      await refreshProfile()                                   // update name in the top bar
      toast.success('Profile saved')
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const changePassword = async (e) => {
    e.preventDefault()
    const problem = passwordRule(pw.password) || (pw.password !== pw.confirm ? 'Passwords do not match' : '')
    if (problem) return toast.error(problem)
    setPwBusy(true)
    try {
      await updatePassword(pw.password)
      toast.success('Password changed')
      setPw({ password: '', confirm: '' })
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="My profile" subtitle={`Member since ${formatDate(profile.created_at)}`}>
        <Badge status="active">{profile.role}</Badge>
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Personal details" className="lg:col-span-2">
          <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" name="full_name" value={form.full_name} onChange={change} error={errors.full_name} />
            <Input label="Phone" name="phone" value={form.phone} onChange={change} error={errors.phone} />
            <Input label="E-mail (cannot be changed)" value={profile.email} disabled />
            {isStudent && <Input label="SRN (cannot be changed)" value={profile.srn || ''} disabled />}
            {isStudent && <Select label="Department" name="department" value={form.department} onChange={change} placeholder="Select" options={DEPARTMENTS} />}
            {isStudent && <Select label="Academic year" name="academic_year" value={form.academic_year} onChange={change} placeholder="Select"
              options={['1', '2', '3', '4', '5'].map((y) => ({ value: y, label: `Year ${y}` }))} />}
            <div className="sm:col-span-2"><Button type="submit" icon={Save} loading={busy}>Save changes</Button></div>
          </form>
        </Card>
        <Card title="Change password">
          <form onSubmit={changePassword} className="space-y-4">
            <Input label="New password" type="password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
            <Input label="Confirm" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            <Button type="submit" variant="secondary" icon={KeyRound} loading={pwBusy} className="w-full">Update password</Button>
          </form>
        </Card>
      </div>
    </>
  )
}
