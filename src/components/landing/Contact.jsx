// Contact form – messages are saved in the contact_messages table
// and admins read them under "Contact Messages".
import { useState } from 'react'
import { Mail, MapPin, Phone, Send } from 'lucide-react'
import { Input, Textarea } from '../ui/FormFields'
import Button from '../ui/Button'
import { useToast } from '../../contexts/ToastContext'
import { sendContactMessage } from '../../services/communicationService'
import { validate, required, email } from '../../utils/validation'
import { friendlyError } from '../../utils/errors'

const EMPTY = { name: '', email: '', message: '' }              // blank form

export default function Contact() {
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)                        // what the user typed
  const [errors, setErrors] = useState({})                       // validation messages
  const [sending, setSending] = useState(false)                  // button spinner

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value }) // update one field

  const submit = async (e) => {
    e.preventDefault()                                           // stop the page reloading
    const found = validate(form, {                               // check the fields
      name: [required('Name')],
      email: [required('E-mail'), email],
      message: [(v) => (v.trim().length < 10 ? 'Please write at least 10 characters' : '')],
    })
    setErrors(found)
    if (Object.keys(found).length) return                        // stop if anything is wrong
    setSending(true)
    try {
      await sendContactMessage(form)                             // save to Supabase
      toast.success('Thanks! The hostel office will get back to you.')
      setForm(EMPTY)                                             // clear the form
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <section id="contact" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Contact</p>
          <h2 className="mt-2 text-3xl font-bold">Questions about the hostel?</h2>
          <p className="mt-3 text-stone-600">Send a message to the hostel office. We usually reply within one working day.</p>
          <ul className="mt-8 space-y-4 text-sm text-stone-700">
            <li className="flex items-center gap-3"><Mail size={18} className="text-brand-700" /> hostel.office@college.edu</li>
            <li className="flex items-center gap-3"><Phone size={18} className="text-brand-700" /> +91 80 2233 4455</li>
            <li className="flex items-center gap-3"><MapPin size={18} className="text-brand-700" /> Hostel Office, Admin Block, Main Campus</li>
          </ul>
        </div>

        <form onSubmit={submit} noValidate className="card space-y-4 p-6">
          <Input label="Your name" name="name" value={form.name} onChange={change} error={errors.name} />
          <Input label="E-mail" name="email" type="email" value={form.email} onChange={change} error={errors.email} />
          <Textarea label="Message" name="message" value={form.message} onChange={change} error={errors.message} />
          <Button type="submit" loading={sending} icon={Send} className="w-full">Send message</Button>
        </form>
      </div>
    </section>
  )
}
