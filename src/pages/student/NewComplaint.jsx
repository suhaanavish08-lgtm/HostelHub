// Raise a complaint with photos. The room is filled in automatically.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Send, Home } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Input, Select, Textarea } from '../../components/ui/FormFields'
import { EmptyState, SkeletonRows } from '../../components/ui/Feedback'
import Button from '../../components/ui/Button'
import ImageUploader from '../../components/complaints/ImageUploader'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { getMyRoom } from '../../services/allocationService'
import { createComplaintWithImages } from '../../services/complaintService'
import { COMPLAINT_CATEGORIES, PRIORITIES } from '../../utils/constants'
import { validate, required } from '../../utils/validation'
import { friendlyError } from '../../utils/errors'

export default function NewComplaint() {
  const { profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { data: myRoom, loading } = useFetch(getMyRoom, [])     // the student's room (auto-filled)
  const [form, setForm] = useState({ title: '', category: '', priority: 'medium', description: '' })
  const [files, setFiles] = useState([])                       // chosen photos
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const found = validate(form, {                             // check the form
      title: [required('Title'), (v) => (v.trim().length < 3 ? 'At least 3 characters' : '')],
      category: [required('Category')],
      description: [required('Description'), (v) => (v.trim().length < 10 ? 'Please describe the problem (10+ characters)' : '')],
    })
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const id = await createComplaintWithImages({ userId: profile.id, ...form, files }) // save + upload photos
      toast.success('Complaint submitted. Your warden has been notified.')
      navigate(`/student/complaints/${id}`)                    // open the new complaint
    } catch (err) {
      toast.error(friendlyError(err))
      if (err.complaintId) navigate(`/student/complaints/${err.complaintId}`) // saved, but a photo failed
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <SkeletonRows rows={5} />
  if (!myRoom) {
    return (
      <EmptyState icon={Home} title="You need a room first" message="Complaints are linked to your room. Apply for a room to get started."
        action={<Link to="/student/rooms"><Button>Explore rooms</Button></Link>} />
    )
  }

  return (
    <>
      <PageHeader title="New complaint" subtitle={`Room ${myRoom.room.room_number} · ${myRoom.hostel.name} (filled in automatically)`} />
      <Card>
        <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input label="Title" name="title" placeholder="e.g. Ceiling fan not working" value={form.title} onChange={change} error={errors.title} />
          </div>
          <Select label="Category" name="category" placeholder="Select category" options={COMPLAINT_CATEGORIES} value={form.category} onChange={change} error={errors.category} />
          <Select label="Priority" name="priority" options={PRIORITIES} value={form.priority} onChange={change} />
          <div className="sm:col-span-2">
            <Textarea label="Description" name="description" placeholder="What is wrong, since when, and where exactly?" value={form.description} onChange={change} error={errors.description} />
          </div>
          <div className="sm:col-span-2">
            <ImageUploader files={files} onChange={setFiles} />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={() => navigate('/student/complaints')}>Cancel</Button>
            <Button type="submit" icon={Send} loading={busy}>{busy && files.length ? 'Uploading photos…' : 'Submit complaint'}</Button>
          </div>
        </form>
      </Card>
    </>
  )
}
