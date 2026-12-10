// Opened from the reset e-mail link: choose a new password.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import AuthLayout from '../../layouts/AuthLayout'
import { Input } from '../../components/ui/FormFields'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { updatePassword } from '../../services/authService'
import { password as passwordRule } from '../../utils/validation'
import { friendlyError } from '../../utils/errors'
import FullPageLoader from '../../components/FullPageLoader'

export default function ResetPassword() {
  const { session, loading, signOut, setIsRecovery } = useAuth() // the link logs the user in temporarily
  const toast = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState({ password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    const pwError = passwordRule(form.password)                // strength check
    if (pwError) found.password = pwError
    if (form.confirm !== form.password) found.confirm = 'Passwords do not match'
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await updatePassword(form.password)                      // save the new password
      setIsRecovery(false)
      await signOut()                                          // sign in again with the new password
      toast.success('Password updated. Please sign in.')
      navigate('/login')
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <FullPageLoader />                       // still reading the link
  if (!session) {                                              // link expired or opened directly
    return (
      <AuthLayout title="Link expired">
        <p className="text-sm text-stone-600">This reset link is invalid or has expired. Please request a new one.</p>
        <Button className="mt-6 w-full" onClick={() => navigate('/forgot-password')}>Request new link</Button>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="New password" name="password" type="password" autoComplete="new-password"
          value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} />
        <Input label="Confirm password" name="confirm" type="password" autoComplete="new-password"
          value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={errors.confirm} />
        <Button type="submit" loading={busy} icon={KeyRound} className="w-full">Update password</Button>
      </form>
    </AuthLayout>
  )
}
