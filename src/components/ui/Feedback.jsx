// Small "status" pieces: badges, loading skeletons, empty and error states.
import { Inbox, AlertCircle, RotateCw } from 'lucide-react'
import { titleCase } from '../../utils/format'

// Colour for each status word used in the app.
const BADGE_COLORS = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  submitted: 'bg-amber-50 text-amber-700 border-amber-200',
  reviewed: 'bg-sky-50 text-sky-700 border-sky-200',
  assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  in_progress: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  urgent: 'bg-rose-50 text-rose-700 border-rose-200',
  high: 'bg-orange-50 text-orange-700 border-orange-200',
  important: 'bg-orange-50 text-orange-700 border-orange-200',
  maintenance: 'bg-orange-50 text-orange-700 border-orange-200',
  full: 'bg-rose-50 text-rose-700 border-rose-200',
}
const DEFAULT_BADGE = 'bg-stone-100 text-stone-700 border-stone-200' // anything else (cancelled, low, …)

export function Badge({ status, children }) {                // <Badge status="pending" />
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${BADGE_COLORS[status] || DEFAULT_BADGE}`}>
      {children || titleCase(status)}
    </span>
  )
}

export function Skeleton({ className = 'h-4 w-full' }) {      // grey shimmering placeholder
  return <div className={`skeleton ${className}`} />
}

export function SkeletonRows({ rows = 5 }) {                  // placeholder for a table/list
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) { // "nothing here yet"
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 px-6 py-12 text-center">
      <Icon className="mb-3 text-stone-500" size={36} />
      <p className="font-medium text-stone-900">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-stone-600">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {           // shown when loading failed
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
      <AlertCircle className="text-rose-700" />
      <p className="text-sm text-rose-700">{message}</p>
      {onRetry && (
        <button onClick={() => onRetry()} className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
          <RotateCw size={14} /> Try again
        </button>
      )}
    </div>
  )
}
