// One complaint: details, photos, timeline.
//  • Wardens/admins can move the status forward and assign staff.
//  • Students can rate the fix once it is resolved.
import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Star, ImageOff } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, ErrorState } from '../../components/ui/Feedback'
import { Select, Textarea } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import ComplaintTimeline from '../../components/complaints/ComplaintTimeline'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { getComplaint, getImageUrls, updateComplaintStatus, submitFeedback } from '../../services/complaintService'
import { listStaff } from '../../services/peopleService'
import { COMPLAINT_STATUSES } from '../../utils/constants'
import { formatDateTime, titleCase } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

export default function ComplaintDetail() {
  const { id } = useParams()                                    // complaint id from the URL
  const { profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const isStaff = profile.role !== 'student'                    // warden or admin
  const [preview, setPreview] = useState(null)                  // photo opened in the big viewer

  // Load the complaint, signed photo URLs and (for staff) the staff list.
  const { data, loading, error, reload } = useFetch(async () => {
    const complaint = await getComplaint(id)
    const urls = await getImageUrls(complaint.images.map((i) => i.storage_path))
    const staff = isStaff ? await listStaff() : []
    return { complaint, urls, staff }
  }, [id])

  useRealtime('complaint_history', () => reload(true), `complaint_id=eq.${id}`) // new timeline entry → refresh

  if (error) return <ErrorState message={error} onRetry={reload} />
  if (loading) return <SkeletonRows rows={6} />

  const c = data.complaint

  return (
    <>
      <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1 text-sm text-stone-600 hover:text-stone-900">
        <ArrowLeft size={16} /> Back
      </button>
      <PageHeader title={c.title} subtitle={`${c.hostel.name} · Room ${c.room?.room_number || '—'} · raised ${formatDateTime(c.created_at)}`}>
        <Badge status={c.priority} />
        <Badge status={c.status} />
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Description */}
          <Card title="Details">
            <p className="whitespace-pre-line text-stone-700">{c.description}</p>
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-stone-500">Category</dt><dd className="text-stone-900">{titleCase(c.category)}</dd></div>
              <div><dt className="text-stone-500">Assigned staff</dt><dd className="text-stone-900">{c.staff ? `${c.staff.name} (${titleCase(c.staff.specialization)})` : 'Not assigned yet'}</dd></div>
              {isStaff && <div><dt className="text-stone-500">Student</dt><dd className="text-stone-900">{c.student.full_name} · {c.student.srn}</dd></div>}
              {isStaff && <div><dt className="text-stone-500">Contact</dt><dd className="text-stone-900">{c.student.phone || c.student.email}</dd></div>}
            </dl>
            {c.resolution_notes && (
              <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                <strong>Resolution:</strong> {c.resolution_notes}
              </p>
            )}
          </Card>

          {/* Photos (private bucket → signed URLs valid for 1 hour) */}
          <Card title={`Photographs (${c.images.length})`}>
            {c.images.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-stone-600"><ImageOff size={16} /> No photos attached.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {c.images.map((img) => (
                  <button key={img.id} onClick={() => setPreview(data.urls[img.storage_path])}
                    className="aspect-square overflow-hidden rounded-xl border border-stone-200 hover:border-brand-500">
                    <img src={data.urls[img.storage_path]} alt={img.file_name} loading="lazy" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Timeline */}
          <Card title="Status timeline">
            <ComplaintTimeline status={c.status} history={c.history} />
          </Card>
        </div>

        {/* Right column: actions */}
        <div className="space-y-6">
          {isStaff && c.status !== 'resolved' && <StatusUpdater complaint={c} staff={data.staff} onDone={() => reload(true)} toast={toast} />}
          {!isStaff && <FeedbackBox complaint={c} onDone={() => reload(true)} toast={toast} />}
          {isStaff && c.feedback_rating && <FeedbackBox complaint={c} />}
        </div>
      </div>

      {/* Big photo viewer */}
      <Modal open={!!preview} onClose={() => setPreview(null)} title="Photograph" wide>
        <img src={preview} alt="Complaint" className="max-h-[70vh] w-full rounded-xl object-contain" />
      </Modal>
    </>
  )
}

// Form for wardens/admins to move the complaint to the next step.
function StatusUpdater({ complaint, staff, onDone, toast }) {
  const currentIndex = COMPLAINT_STATUSES.findIndex((s) => s.value === complaint.status)
  const nextOptions = COMPLAINT_STATUSES.slice(currentIndex + 1)   // only forward moves are allowed
  const hostelStaff = staff.filter((s) => s.is_active && (!s.hostel_id || s.hostel_id === complaint.hostel.id)) // staff for this hostel
  const [status, setStatus] = useState(nextOptions[0].value)       // default: the very next step
  const [staffId, setStaffId] = useState(complaint.staff?.id || '')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const needsStaff = ['assigned', 'in_progress', 'resolved'].includes(status) && !staffId // rule from the database
  const needsNote = status === 'resolved' && !note.trim()

  const save = async () => {
    setBusy(true)
    try {
      await updateComplaintStatus({ id: complaint.id, status, note, staffId: staffId !== complaint.staff?.id ? staffId : null })
      toast.success(`Status changed to ${titleCase(status)}. The student has been notified.`)
      setNote('')
      onDone()
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Update status">
      <div className="space-y-4">
        <Select label="New status" value={status} onChange={(e) => setStatus(e.target.value)} options={nextOptions} />
        <Select label="Maintenance staff" value={staffId} onChange={(e) => setStaffId(e.target.value)} placeholder="Select staff member"
          options={hostelStaff.map((s) => ({ value: s.id, label: `${s.name} – ${titleCase(s.specialization)}` }))}
          error={needsStaff ? 'Assign a staff member for this step' : ''} />
        <Textarea label={status === 'resolved' ? 'Resolution notes (required)' : 'Note (optional)'} value={note}
          onChange={(e) => setNote(e.target.value)} placeholder={status === 'resolved' ? 'What was fixed?' : 'Visible to the student'} />
        <Button className="w-full" loading={busy} disabled={needsStaff || needsNote} onClick={save}>Update status</Button>
      </div>
    </Card>
  )
}

// Students rate the fix after it is resolved (also shown read-only to staff).
function FeedbackBox({ complaint, onDone, toast }) {
  const [rating, setRating] = useState(0)                         // 1–5 stars
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)

  if (complaint.status !== 'resolved') {
    return <Card title="Feedback"><p className="text-sm text-stone-600">You can rate the work once the complaint is resolved.</p></Card>
  }
  if (complaint.feedback_rating) {                                // already rated → show it
    return (
      <Card title="Student feedback">
        <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={20} className={n <= complaint.feedback_rating ? 'fill-amber-400 text-amber-400' : 'text-stone-400'} />)}</div>
        {complaint.feedback_comment && <p className="mt-2 text-sm text-stone-700">“{complaint.feedback_comment}”</p>}
      </Card>
    )
  }

  const send = async () => {
    setBusy(true)
    try {
      await submitFeedback(complaint.id, rating, comment)
      toast.success('Thanks for your feedback!')
      onDone()
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Rate the fix">
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setRating(n)} aria-label={`${n} star`} role="radio" aria-checked={rating === n}>
            <Star size={28} className={n <= rating ? 'fill-amber-400 text-amber-400' : 'text-stone-400 hover:text-amber-400'} />
          </button>
        ))}
      </div>
      <Textarea label="Comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <Button className="mt-4 w-full" disabled={!rating} loading={busy} onClick={send}>Submit feedback</Button>
    </Card>
  )
}
