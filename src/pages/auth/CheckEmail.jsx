// Shown after registering: "check your inbox to verify your e-mail".
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import AuthLayout from '../../layouts/AuthLayout'
import Button from '../../components/ui/Button'
import { useToast } from '../../contexts/ToastContext'
import { resendVerification } from '../../services/authService'
import { friendlyError } from '../../utils/errors'

export default function CheckEmail() {
  const { state } = useLocation()                              // e-mail passed from the register page
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const resend = async () => {                                 // "Resend e-mail" button
    setBusy(true)
    try {
      await resendVerification(state.email)
      toast.success('Verification e-mail sent again')
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Verify your e-mail">
      <div className="flex flex-col items-center text-center">
        <MailCheck size={48} className="text-brand-700" />
        <p className="mt-4 text-stone-700">
          We sent a verification link to <span className="font-semibold text-stone-900">{state?.email || 'your e-mail'}</span>.
          Click it, then sign in.
        </p>
        {state?.email && <Button variant="secondary" className="mt-6" loading={busy} onClick={resend}>Resend e-mail</Button>}
        <Link to="/login" className="mt-4 text-sm text-brand-700 hover:underline">Go to sign in</Link>
      </div>
    </AuthLayout>
  )
}
