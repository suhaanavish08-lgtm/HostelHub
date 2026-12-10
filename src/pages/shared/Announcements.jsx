// Announcements: everyone reads; wardens post to their hostels, admins to any/all.
import { useState } from 'react'
import { Megaphone, Plus, Trash2 } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { Input, Select, Textarea } from '../../components/ui/FormFields'
import { Modal, ConfirmDialog } from '../../components/ui/Modal'
import { SearchBox, Pagination } from '../../components/ui/DataTable'
import Button from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { useTable } from '../../hooks/useTable'
import { useManagedHostels } from '../../hooks/useManagedHostels'
import { listAnnouncements, createAnnouncement, deleteAnnouncement } from '../../services/communicationService'
import { formatDateTime } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

const BLANK = { hostelId: '', title: '', body: '', priority: 'normal' }

export default function Announcements() {
  const { profile } = useAuth()
  const toast = useToast()
  const isStaff = profile.role !== 'student'
  const isAdmin = profile.role === 'admin'
  const { hostels } = useManagedHostels()
  const [open, setOpen] = useState(false)                      // "new announcement" dialog
  const [form, setForm] = useState(BLANK)
  const [deleting, setDeleting] = useState(null)               // announcement waiting for confirmation
  const [busy, setBusy] = useState(false)

  const { data, loading, error, reload } = useFetch(listAnnouncements, [])
  useRealtime('announcements', () => reload(true))             // new notice → appears live

  const table = useTable(data, { searchKeys: (a) => [a.title, a.body, a.hostel?.name], initialSort: 'created_at', pageSize: 8 })

  const post = async () => {
    if (form.title.trim().length < 3 || !form.body.trim()) return toast.error('Add a title (3+ characters) and a message')
    if (!isAdmin && !form.hostelId) return toast.error('Choose one of your hostels')
    setBusy(true)
    try {
      await createAnnouncement({ ...form, userId: profile.id })  // residents get notified by a DB trigger
      toast.success('Announcement posted and residents notified')
      setOpen(false)
      setForm(BLANK)
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await deleteAnnouncement(deleting.id)
      toast.success('Announcement deleted')
      setDeleting(null)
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
      <PageHeader title="Announcements" subtitle={isStaff ? 'Post notices to your residents.' : 'Notices from your hostel office.'}>
        {isStaff && <Button icon={Plus} onClick={() => { setForm({ ...BLANK, hostelId: isAdmin ? '' : hostels[0]?.id || '' }); setOpen(true) }}>New announcement</Button>}
      </PageHeader>

      <div className="mb-4 max-w-sm"><SearchBox value={table.search} onChange={table.setSearch} placeholder="Search notices…" /></div>

      {loading ? <SkeletonRows /> : table.total === 0 ? <EmptyState icon={Megaphone} title="No announcements" /> : (
        <div className="space-y-4">
          {table.pageRows.map((a) => (
            <Card key={a.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold">{a.title}</h3>
                    {a.priority !== 'normal' && <Badge status={a.priority} />}
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    {a.hostel?.name || 'All hostels'} · {formatDateTime(a.created_at)}{a.author && ` · ${a.author.full_name}`}
                  </p>
                </div>
                {(isAdmin || a.created_by === profile.id) && (
                  <button onClick={() => setDeleting(a)} aria-label="Delete announcement" className="rounded-lg p-2 text-stone-500 hover:bg-rose-50 hover:text-rose-700">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
              <p className="mt-3 whitespace-pre-line text-stone-700">{a.body}</p>
            </Card>
          ))}
          <Pagination table={table} />
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New announcement">
        <div className="space-y-4">
          <Select label="Audience" value={form.hostelId} onChange={(e) => setForm({ ...form, hostelId: e.target.value })}
            placeholder={isAdmin ? 'All hostels' : undefined} options={hostels.map((h) => ({ value: h.id, label: h.name }))} />
          <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Textarea label="Message" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          <Select label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}
            options={[{ value: 'normal', label: 'Normal' }, { value: 'important', label: 'Important' }, { value: 'urgent', label: 'Urgent' }]} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button loading={busy} onClick={post}>Post</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} loading={busy} danger confirmText="Delete"
        title="Delete announcement?" message={`“${deleting?.title}” will be removed for everyone.`} />
    </>
  )
}
