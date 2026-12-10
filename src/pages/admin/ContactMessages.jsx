// Admin: messages sent from the landing page contact form.
import { useState } from 'react'
import { Mail, Trash2, Reply } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { ConfirmDialog } from '../../components/ui/Modal'
import { Pagination } from '../../components/ui/DataTable'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useTable } from '../../hooks/useTable'
import { listContactMessages, deleteContactMessage } from '../../services/communicationService'
import { formatDateTime } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

export default function ContactMessages() {
  const toast = useToast()
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const { data, loading, error, reload } = useFetch(listContactMessages, [])
  const table = useTable(data, { initialSort: 'created_at', pageSize: 8 })

  const remove = async () => {
    setBusy(true)
    try {
      await deleteContactMessage(deleting.id)
      toast.success('Message deleted')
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
      <PageHeader title="Contact messages" subtitle="Questions sent from the public website." />
      {loading ? <SkeletonRows /> : table.total === 0 ? <EmptyState icon={Mail} title="No messages yet" /> : (
        <div className="space-y-4">
          {table.pageRows.map((m) => (
            <Card key={m.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-stone-900">{m.name}</p>
                  <p className="text-xs text-stone-500">{m.email} · {formatDateTime(m.created_at)}</p>
                </div>
                <div className="flex gap-1">
                  <a href={`mailto:${m.email}?subject=Re: your HostelHub message`} aria-label="Reply by e-mail"
                    className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 hover:text-stone-900"><Reply size={16} /></a>
                  <button onClick={() => setDeleting(m)} aria-label="Delete message"
                    className="rounded-lg p-2 text-stone-600 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={16} /></button>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-line text-stone-700">{m.message}</p>
            </Card>
          ))}
          <Pagination table={table} />
        </div>
      )}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} loading={busy} danger confirmText="Delete"
        title="Delete message?" message={`The message from ${deleting?.name} will be removed.`} />
    </>
  )
}
