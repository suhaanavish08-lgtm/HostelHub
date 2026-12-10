// Student self-registration. (Wardens/admins are created by an administrator.)
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import AuthLayout from '../../layouts/AuthLayout'
import { Input, Select } from '../../components/ui/FormFields'
import Button from '../../components/ui/Button'
import { useToast } from '../../contexts/ToastContext'
import { signUpStudent, isSrnAvailable } from '../../services/authService'
import { DEPARTMENTS } from '../../utils/constants'
import { validate, required, email, password, phone, srn } from '../../utils/validation'
import { friendlyError } from '../../utils/errors'

const EMPTY = { fullName: '', srn: '', email: '', phone: '', department: '', academicYear: '', password: '', confirm: '' }

export default function Register() {
  const toast = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)                       // typed values
  const [errors, setErrors] = useState({})                      // validation messages
  const [busy, setBusy] = useState(false)                       // button spinner

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const found = validate(form, {                              // 1. check every field
      fullName: [required('Full name')],
      srn: [required('SRN'), srn],
      email: [required('College e-mail'), email],
      phone: [required('Phone'), phone],
      department: [required('Department')],
      academicYear: [required('Academic year')],
      password: [password],
      confirm: [(v) => (v !== form.password ? 'Passwords do not match' : '')],
    })
    setErrors(found)
    if (Object.keys(found).length) return

    setBusy(true)
    try {
      if (!(await isSrnAvailable(form.srn))) {                  // 2. SRN must be unique
        setErrors({ srn: 'This SRN is already registered' })
        return
      }
      const data = await signUpStudent(form)                    // 3. create the account
      if (data.session) {                                       // e-mail confirmation switched off → logged in already
        toast.success('Account created!')
        window.location.href = '/student'                       // full reload so the profile loads
      } else {
        navigate('/check-email', { state: { email: form.email } }) // 4. ask them to verify their e-mail
      }
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Student registration" subtitle="Create your HostelHub account" wide>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Input label="Full name" name="fullName" value={form.fullName} onChange={change} error={errors.fullName} />
        <Input label="SRN" name="srn" placeholder="R25EH135" value={form.srn} onChange={change} error={errors.srn} />
        <Input label="College e-mail" name="email" type="email" value={form.email} onChange={change} error={errors.email} />
        <Input label="Phone" name="phone" type="tel" placeholder="9876543210" value={form.phone} onChange={change} error={errors.phone} />
        <Select label="Department" name="department" placeholder="Select department" options={DEPARTMENTS}
          value={form.department} onChange={change} error={errors.department} />
        <Select label="Academic year" name="academicYear" placeholder="Select year"
          options={['1', '2', '3', '4', '5'].map((y) => ({ value: y, label: `Year ${y}` }))}
          value={form.academicYear} onChange={change} error={errors.academicYear} />
        <Input label="Password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={change} error={errors.password} />
        <Input label="Confirm password" name="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={change} error={errors.confirm} />
        <div className="sm:col-span-2">
          <Button type="submit" loading={busy} icon={UserPlus} className="w-full">Create account</Button>
        </div>
      </form>
      <p className="mt-6 text-center text-sm text-stone-600">
        Already registered? <Link to="/login" className="text-brand-700 hover:underline">Sign in</Link>
      </p>
    </AuthLayout>
  )
}
