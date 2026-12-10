// Admin: decide which warden manages which hostel.
import { useState } from 'react'
import { KeyRound, Plus, X } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { Select } from '../../components/ui/FormFields'
import { ConfirmDialog } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { listAssignments, assignWarden, unassignWarden, listUsers } from '../../services/peopleService'
import { listHostels } from '../../services/hostelService'
import { friendlyError } from '../../utils/errors'

export default function WardenAssignments() {
  const { profile } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({ wardenId: '', hostelId: '' })
  const [removing, setRemoving] = useState(null)                // assignment waiting for confirmation
  const [busy, setBusy] = useState(false)

  const { data, loading, error, reload } = useFetch(async () => {
    const [assignments, wardens, hostels] = await Promise.all([listAssignments(), listUsers({ role: 'warden' }), listHostels()])
    return { assignments, wardens, hostels }
  }, [])

  const assign = async () => {
    setBusy(true)
    try {
      await assignWarden(form.wardenId, form.hostelId, profile.id)
      toast.success('Warden assigned')
      setForm({ wardenId: '', hostelId: '' })
      reload(true)
    } catch (err) {
      toast.error(/duplicate/i.test(err.message) ? 'This warden already manages that hostel' : friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await unassignWarden(removing.id)
      toast.success('Assignment removed')
      setRemoving(null)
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
      <PageHeader title="Warden assignments" subtitle="A warden can only see and manage the hostels assigned here." />

      <Card title="Assign a warden">
        {loading ? <SkeletonRows rows={1} /> : data.wardens.length === 0 ? (
          <p className="text-sm text-stone-600">No wardens yet. Create one or promote a user on the Users page.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Select label="Warden" value={form.wardenId} onChange={(e) => setForm({ ...form, wardenId: e.target.value })} placeholder="Select warden"
              options={data.wardens.map((w) => ({ value: w.id, label: w.full_name || w.email }))} />
            <Select label="Hostel" value={form.hostelId} onChange={(e) => setForm({ ...form, hostelId: e.target.value })} placeholder="Select hostel"
              options={data.hostels.map((h) => ({ value: h.id, label: h.name }))} />
            <Button icon={Plus} loading={busy} disabled={!form.wardenId || !form.hostelId} onClick={assign}>Assign</Button>
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? <SkeletonRows rows={3} /> : data.hostels.map((h) => {
          const list = data.assignments.filter((a) => a.hostel_id === h.id)  // wardens of this hostel
          return (
            <Card key={h.id} title={h.name}>
              {list.length === 0 ? <p className="text-sm text-amber-700">No warden assigned</p> : (
                <ul className="space-y-2">
                  {list.map((a) => (
                    <li key={a.id} className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2 text-sm">
                      <span><span className="text-stone-900">{a.warden?.full_name}</span><br /><span className="text-xs text-stone-500">{a.warden?.email}</span></span>
                      <button aria-label="Remove assignment" onClick={() => setRemoving(a)} className="rounded-lg p-1.5 text-stone-600 hover:bg-rose-50 hover:text-rose-700"><X size={16} /></button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )
        })}
      </div>
      {!loading && data.hostels.length === 0 && <EmptyState icon={KeyRound} title="Create a hostel first" />}

      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} loading={busy} danger confirmText="Remove"
        title="Remove assignment?" message={`${removing?.warden?.full_name} will lose access to ${removing?.hostel?.name}.`} />
    </>
  )
}
