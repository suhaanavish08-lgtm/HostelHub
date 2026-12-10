// "Forgot password" – sends a reset link by e-mail.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Send } from 'lucide-react'
import AuthLayout from '../../layouts/AuthLayout'
import { Input } from '../../components/ui/FormFields'
import Button from '../../components/ui/Button'
import { useToast } from '../../contexts/ToastContext'
import { sendPasswordReset } from '../../services/authService'
import { email as emailRule } from '../../utils/validation'
import { friendlyError } from '../../utils/errors'

export default function ForgotPassword() {
  const toast = useToast()
  const [email, setEmail] = useState('')                       // typed e-mail
  const [error, setError] = useState('')                       // validation message
  const [sent, setSent] = useState(false)                      // show the "sent" message
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const message = emailRule(email)                           // check the e-mail format
    setError(message)
    if (message) return
    setBusy(true)
    try {
      await sendPasswordReset(email)                           // Supabase e-mails the link
      setSent(true)
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Reset your password" subtitle="We'll e-mail you a link to choose a new password">
      {sent ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          If an account exists for {email}, a reset link is on its way. Check your inbox.
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <Input label="E-mail" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
          <Button type="submit" loading={busy} icon={Send} className="w-full">Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="text-brand-700 hover:underline">Back to sign in</Link></p>
    </AuthLayout>
  )
}
