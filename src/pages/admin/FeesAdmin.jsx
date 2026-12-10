// Admin: configure fee structures, track dues and payments.
import { useState } from 'react'
import { Wallet, Plus, RefreshCw, Download, Banknote } from 'lucide-react'
import { PageHeader, Card, StatCard } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { DataTable, SearchBox } from '../../components/ui/DataTable'
import { Input, Select, Textarea } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useTable } from '../../hooks/useTable'
import { listFees, listPayments, listFeeStructures, createFeeStructure, reissueFeeStructure, recordOfflinePayment } from '../../services/feeService'
import { listHostels } from '../../services/hostelService'
import { downloadCSV } from '../../utils/csv'
import { formatCurrency, formatDate, formatDateTime, isOverdue, titleCase } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

const TABS = ['Dues', 'Fee structures', 'Payments']             // three views on one page

export default function FeesAdmin() {
  const toast = useToast()
  const [tab, setTab] = useState('Dues')
  const [statusFilter, setStatusFilter] = useState('pending')
  const [newOpen, setNewOpen] = useState(false)                 // "configure fee" dialog
  const [form, setForm] = useState({ hostelId: '', title: '', amount: '', dueDate: '', description: '' })
  const [offline, setOffline] = useState(null)                  // fee being marked as paid at the office
  const [offlineForm, setOfflineForm] = useState({ method: 'cash', reference: '' })
  const [busy, setBusy] = useState(false)

  const { data, loading, error, reload } = useFetch(async () => {
    const [fees, payments, structures, hostels] = await Promise.all([listFees({}), listPayments({}), listFeeStructures(), listHostels()])
    return { fees, payments, structures, hostels }
  }, [])

  const fees = (data?.fees || []).filter((f) => !statusFilter || (statusFilter === 'overdue' ? isOverdue(f) : f.status === statusFilter))
  const feeTable = useTable(fees, { searchKeys: (f) => [f.student?.full_name, f.student?.srn, f.title], initialSort: 'due_date', initialDir: 'asc' })
  const payTable = useTable(data?.payments, { searchKeys: (p) => [p.student?.full_name, p.transaction_ref, p.fee?.title], initialSort: 'paid_at' })

  const run = async (action, message) => {                      // helper: run, toast, reload
    setBusy(true)
    try {
      const result = await action()
      toast.success(typeof message === 'function' ? message(result) : message)
      reload(true)
      return true
    } catch (err) {
      toast.error(friendlyError(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  const saveStructure = async () => {
    if (!form.title.trim() || !(Number(form.amount) > 0) || !form.dueDate) return toast.error('Title, a positive amount and a due date are required')
    const ok = await run(() => createFeeStructure(form), (r) => `Fee issued to ${r.issued} resident(s)`)
    if (ok) { setNewOpen(false); setForm({ hostelId: '', title: '', amount: '', dueDate: '', description: '' }) }
  }

  const sumOf = (list) => list.reduce((s, x) => s + Number(x.amount), 0)
  const pendingAll = (data?.fees || []).filter((f) => f.status === 'pending')

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Fees & payments" subtitle="Configure fees per hostel, track dues and record payments.">
        <Button icon={Plus} onClick={() => setNewOpen(true)}>Configure fee</Button>
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={Wallet} label="Outstanding" value={sumOf(pendingAll)} format={formatCurrency} hint={`${pendingAll.length} unpaid dues`} />
        <StatCard icon={Wallet} label="Overdue dues" value={pendingAll.filter(isOverdue).length} color="text-rose-700" />
        <StatCard icon={Banknote} label="Collected" value={sumOf(data?.payments || [])} format={formatCurrency} color="text-emerald-700" hint={`${data?.payments.length || 0} payments`} />
      </div>

      {/* Tabs */}
      <div className="mb-4 flex gap-1 rounded-xl bg-stone-100 p-1 sm:w-fit" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`flex-1 rounded-lg px-4 py-2 text-sm transition ${tab === t ? 'bg-brand-100 text-brand-700' : 'text-stone-600 hover:text-stone-900'}`}>{t}</button>
        ))}
      </div>

      {loading ? <SkeletonRows /> : tab === 'Dues' ? (
        <Card>
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <SearchBox value={feeTable.search} onChange={feeTable.setSearch} placeholder="Student, SRN or fee…" />
            <Select aria-label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} placeholder="All dues"
              options={[{ value: 'pending', label: 'Pending' }, { value: 'overdue', label: 'Overdue' }, { value: 'paid', label: 'Paid' }]} />
          </div>
          <DataTable table={feeTable} empty={<EmptyState icon={Wallet} title="No dues" />} columns={[
            { key: 'student.full_name', label: 'Student', sortable: true, render: (f) => <span className="text-stone-900">{f.student?.full_name}<br /><span className="text-xs text-stone-500">{f.student?.srn}</span></span> },
            { key: 'title', label: 'Fee', sortable: true, render: (f) => <span>{f.title}<br /><span className="text-xs text-stone-500">{f.hostel?.code}</span></span> },
            { key: 'amount', label: 'Amount', sortable: true, render: (f) => formatCurrency(f.amount) },
            { key: 'due_date', label: 'Due', sortable: true, render: (f) => formatDate(f.due_date) },
            { key: 'status', label: 'Status', render: (f) => <Badge status={isOverdue(f) ? 'overdue' : f.status} /> },
            { key: 'id', label: '', render: (f) => f.status === 'pending' && <Button size="sm" variant="secondary" onClick={() => { setOffline(f); setOfflineForm({ method: 'cash', reference: '' }) }}>Record payment</Button> },
          ]} />
        </Card>
      ) : tab === 'Fee structures' ? (
        <div className="grid gap-4 md:grid-cols-2">
          {data.structures.length === 0 && <EmptyState icon={Wallet} title="No fee structures yet" />}
          {data.structures.map((s) => (
            <Card key={s.id} title={s.title} action={
              <Button size="sm" variant="ghost" icon={RefreshCw} loading={busy}
                onClick={() => run(() => reissueFeeStructure(s.id), (n) => (n ? `Issued to ${n} new resident(s)` : 'Everyone already has this fee'))}>Issue to new residents</Button>}>
              <p className="text-2xl font-bold text-stone-900">{formatCurrency(s.amount)}</p>
              <p className="mt-1 text-sm text-stone-600">{s.hostel?.name || 'All hostels'} · due {formatDate(s.due_date)}</p>
              {s.description && <p className="mt-2 text-sm text-stone-700">{s.description}</p>}
            </Card>
          ))}
        </div>
      ) : (
        <Card action={null}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="w-full max-w-sm"><SearchBox value={payTable.search} onChange={payTable.setSearch} placeholder="Student, reference…" /></div>
            <Button variant="secondary" icon={Download} disabled={!payTable.total} onClick={() => downloadCSV('payments', payTable.allRows, [
              { label: 'Date', value: (p) => p.paid_at }, { label: 'Student', value: (p) => p.student?.full_name }, { label: 'SRN', value: (p) => p.student?.srn },
              { label: 'Fee', value: (p) => p.fee?.title }, { label: 'Amount', value: (p) => p.amount }, { label: 'Method', value: (p) => p.method },
              { label: 'Reference', value: (p) => p.transaction_ref }, { label: 'Demo', value: (p) => (p.is_demo ? 'yes' : 'no') }])}>Export CSV</Button>
          </div>
          <DataTable table={payTable} empty={<EmptyState icon={Banknote} title="No payments yet" />} columns={[
            { key: 'paid_at', label: 'Date', sortable: true, render: (p) => formatDateTime(p.paid_at) },
            { key: 'student.full_name', label: 'Student', sortable: true, render: (p) => p.student?.full_name },
            { key: 'fee.title', label: 'Fee', render: (p) => p.fee?.title },
            { key: 'amount', label: 'Amount', sortable: true, render: (p) => formatCurrency(p.amount) },
            { key: 'method', label: 'Method', render: (p) => <span>{titleCase(p.method)} {p.is_demo && <Badge status="pending">Demo</Badge>}</span> },
            { key: 'transaction_ref', label: 'Reference', render: (p) => <span className="font-mono text-xs">{p.transaction_ref}</span> },
          ]} />
        </Card>
      )}

      {/* Configure a new fee */}
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Configure fee">
        <div className="space-y-4">
          <Select label="Applies to" value={form.hostelId} onChange={(e) => setForm({ ...form, hostelId: e.target.value })}
            placeholder="All hostels" options={(data?.hostels || []).map((h) => ({ value: h.id, label: h.name }))} />
          <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Hostel Fee – Odd Semester 2027" />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Amount (₹)" type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <Input label="Due date" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </div>
          <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <p className="text-xs text-stone-500">Saving issues this due to every current resident of the selected hostel(s) and notifies them.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button loading={busy} onClick={saveStructure}>Save & issue</Button>
          </div>
        </div>
      </Modal>

      {/* Record a cash / bank payment */}
      <Modal open={!!offline} onClose={() => setOffline(null)} title="Record office payment">
        <p className="text-sm text-stone-700">{offline?.student?.full_name} · {offline?.title} · {formatCurrency(offline?.amount)}</p>
        <div className="mt-4 space-y-4">
          <Select label="Method" value={offlineForm.method} onChange={(e) => setOfflineForm({ ...offlineForm, method: e.target.value })}
            options={[{ value: 'cash', label: 'Cash' }, { value: 'bank_transfer', label: 'Bank transfer' }]} />
          <Input label="Receipt / reference no. (optional)" value={offlineForm.reference} onChange={(e) => setOfflineForm({ ...offlineForm, reference: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOffline(null)}>Cancel</Button>
            <Button loading={busy} onClick={async () => {
              if (await run(() => recordOfflinePayment(offline.id, offlineForm.method, offlineForm.reference), 'Payment recorded')) setOffline(null)
            }}>Mark as paid</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
