// Admin analytics: campus-wide live numbers and charts.
import { Building2, BedDouble, Users, Wallet, Wrench, ClipboardCheck } from 'lucide-react'
import { PageHeader, StatCard, Card } from '../../components/ui/Card'
import { SkeletonRows, ErrorState } from '../../components/ui/Feedback'
import SimpleBarChart from '../../components/charts/SimpleBarChart'
import { useFetch } from '../../hooks/useFetch'
import { useRealtime } from '../../hooks/useRealtime'
import { getHostelStats } from '../../services/hostelService'
import { listComplaints } from '../../services/complaintService'
import { listPayments } from '../../services/feeService'
import { COMPLAINT_STATUSES, COMPLAINT_CATEGORIES } from '../../utils/constants'
import { formatCurrency } from '../../utils/format'

// Last 6 months as labels, e.g. ["Jul 26", …, "Dec 26"], with their totals.
function paymentsByMonth(payments) {
  const months = []
  const now = new Date()
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)  // first day of that month
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, name: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }), value: 0 })
  }
  for (const p of payments) {
    const d = new Date(p.paid_at)
    const month = months.find((m) => m.key === `${d.getFullYear()}-${d.getMonth()}`)
    if (month) month.value += Number(p.amount)                    // add to that month's total
  }
  return months
}

export default function AdminOverview() {
  const { data, loading, error, reload } = useFetch(async () => {
    const [stats, complaints, payments] = await Promise.all([getHostelStats(), listComplaints({}), listPayments({})])
    return { stats, complaints, payments }
  }, [])

  useRealtime('allocations', () => reload(true))                 // live occupancy
  useRealtime('complaints', () => reload(true))
  useRealtime('applications', () => reload(true))

  if (error) return <ErrorState message={error} onRetry={reload} />

  const sum = (key) => (data?.stats || []).reduce((s, h) => s + Number(h[key]), 0)
  const beds = sum('beds')
  const occupied = sum('occupied')
  const count = (list, key, value) => list.filter((x) => x[key] === value).length

  return (
    <>
      <PageHeader title="Campus analytics" subtitle="Live numbers across all hostels." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={Building2} label="Hostels" value={data?.stats.length || 0} />
        <StatCard icon={BedDouble} label="Total beds" value={beds} hint={`${sum('rooms')} rooms`} />
        <StatCard icon={Users} label="Occupancy" value={beds ? Math.round((occupied / beds) * 100) : 0} format={(v) => `${v}%`} hint={`${occupied} residents`} />
        <StatCard icon={ClipboardCheck} label="Pending applications" value={sum('pending_applications')} color="text-amber-700" />
        <StatCard icon={Wrench} label="Open complaints" value={sum('open_complaints')} color="text-orange-700" />
        <StatCard icon={Wallet} label="Dues outstanding" value={sum('fees_pending')} format={formatCurrency} hint={`${formatCurrency(sum('fees_collected'))} collected`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Occupancy by hostel">
          {loading ? <SkeletonRows rows={4} /> : (
            <SimpleBarChart percent valueLabel="Occupancy" data={data.stats.map((h) => ({
              name: h.code, value: h.beds ? Math.round((h.occupied / h.beds) * 100) : 0, detail: `${h.occupied} of ${h.beds} beds` }))} />
          )}
        </Card>
        <Card title="Fees collected per month">
          {loading ? <SkeletonRows rows={4} /> : (
            <SimpleBarChart valueLabel="Collected" format={formatCurrency} data={paymentsByMonth(data.payments)} />
          )}
        </Card>
        <Card title="Complaints by status">
          {loading ? <SkeletonRows rows={4} /> : (
            <SimpleBarChart valueLabel="Complaints" data={COMPLAINT_STATUSES.map((s) => ({ name: s.label, value: count(data.complaints, 'status', s.value) }))} />
          )}
        </Card>
        <Card title="Complaints by category">
          {loading ? <SkeletonRows rows={4} /> : (
            <SimpleBarChart valueLabel="Complaints" data={COMPLAINT_CATEGORIES.map((c) => ({ name: c.label.split(' ')[0], value: count(data.complaints, 'category', c.value) }))} />
          )}
        </Card>
      </div>
    </>
  )
}
