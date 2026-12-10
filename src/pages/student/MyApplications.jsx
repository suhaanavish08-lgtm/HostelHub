// A student's room applications and their status (updates live).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { ConfirmDialog } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { listMyApplications, cancelApplication } from '../../services/allocationService'
import { formatDateTime, titleCase } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

export default function MyApplications() {
  const { profile } = useAuth()
  const toast = useToast()
  const [cancelId, setCancelId] = useState(null)               // application waiting for "are you sure?"
  const [busy, setBusy] = useState(false)
  const { data, loading, error, reload } = useFetch(() => listMyApplications(profile.id), [profile.id])

  useRealtime('applications', () => reload(true), `student_id=eq.${profile.id}`) // warden decided → refresh

  const confirmCancel = async () => {
    setBusy(true)
    try {
      await cancelApplication(cancelId)
      toast.success('Application cancelled')
      setCancelId(null)
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="My applications" subtitle="Track the status of your room requests.">
        <Link to="/student/rooms"><Button size="sm">Explore rooms</Button></Link>
      </PageHeader>

      {loading ? <SkeletonRows /> : data.length === 0 ? (
        <EmptyState icon={FileText} title="No applications yet" message="Browse rooms and apply for one with free beds." />
      ) : (
        <div className="space-y-4">
          {data.map((a) => (
            <Card key={a.id}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-semibold text-stone-900">{a.hostel.name} · Room {a.room.room_number}</p>
                  <p className="text-sm text-stone-600">{titleCase(a.room.room_type)} · Floor {a.room.floor} · applied {formatDateTime(a.created_at)}</p>
                  {a.student_note && <p className="mt-2 text-sm text-stone-700">Your note: {a.student_note}</p>}
                  {a.decision_reason && <p className="mt-1 text-sm text-stone-700">Warden: “{a.decision_reason}”</p>}
                  {a.reviewed_at && <p className="mt-1 text-xs text-stone-500">Reviewed {formatDateTime(a.reviewed_at)}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge status={a.status} />
                  {a.status === 'pending' && <Button size="sm" variant="danger" onClick={() => setCancelId(a.id)}>Cancel</Button>}
                  {a.status === 'approved' && <Link to="/student/my-room"><Button size="sm" variant="secondary">View room</Button></Link>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog open={!!cancelId} onClose={() => setCancelId(null)} onConfirm={confirmCancel} loading={busy} danger
        title="Cancel application?" message="Your request will be withdrawn. You can apply for another room afterwards." confirmText="Cancel application" />
    </>
  )
}
