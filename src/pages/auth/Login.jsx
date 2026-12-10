// Login page: e-mail + password → opens the right dashboard for the user's role.
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import AuthLayout from '../../layouts/AuthLayout'
import { Input } from '../../components/ui/FormFields'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { ROLE_HOME } from '../../utils/constants'
import { validate, required, email } from '../../utils/validation'
import { friendlyError } from '../../utils/errors'

export default function Login() {
  const { signIn, profile, loading } = useAuth()               // auth helpers
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()                           // ?verified=1 after e-mail verification
  const [form, setForm] = useState({ email: '', password: '' }) // typed values
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  if (!loading && profile) return <Navigate to={ROLE_HOME[profile.role]} replace /> // already logged in

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const found = validate(form, { email: [required('E-mail'), email], password: [required('Password')] })
    setErrors(found)
    if (Object.keys(found).length) return                      // fix errors first
    setBusy(true)
    try {
      const p = await signIn(form.email, form.password)        // log in + load profile
      toast.success(`Welcome back, ${p.full_name || 'there'}!`)
      const home = ROLE_HOME[p.role]                           // e.g. /student
      const from = location.state?.from                        // page they tried to open before login
      navigate(from && from.startsWith(home) ? from : home, { replace: true })
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your HostelHub account">
      {params.get('verified') && (
        <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          E-mail verified. You can sign in now.
        </p>
      )}
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="E-mail" name="email" type="email" autoComplete="email" value={form.email} onChange={change} error={errors.email} />
        <Input label="Password" name="password" type="password" autoComplete="current-password" value={form.password} onChange={change} error={errors.password} />
        <div className="text-right">
          <Link to="/forgot-password" className="text-sm text-brand-700 hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" loading={busy} icon={LogIn} className="w-full">Sign in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-stone-600">
        New student? <Link to="/register" className="text-brand-700 hover:underline">Create an account</Link>
      </p>
      <p className="mt-2 text-center text-xs text-stone-500">Warden and admin accounts are created by the hostel administrator.</p>
    </AuthLayout>
  )
}
