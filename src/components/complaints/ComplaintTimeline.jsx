// Complaint progress: Submitted → Reviewed → Assigned → In Progress → Resolved
// plus the list of every status change with notes.
import { Check } from 'lucide-react'
import { COMPLAINT_STATUSES } from '../../utils/constants'
import { formatDateTime, titleCase } from '../../utils/format'

export default function ComplaintTimeline({ status, history }) {
  const currentIndex = COMPLAINT_STATUSES.findIndex((s) => s.value === status) // how far along we are

  return (
    <div>
      {/* Step bar */}
      <ol className="flex items-center justify-between gap-1">
        {COMPLAINT_STATUSES.map((step, i) => {
          const done = i <= currentIndex                         // reached this step?
          return (
            <li key={step.value} className="flex flex-1 flex-col items-center text-center">
              <span
                className={`grid h-8 w-8 place-items-center rounded-full border text-xs font-bold
                  ${done ? 'border-brand-500 bg-brand-500 text-white' : 'border-stone-300 text-stone-500'}`}
              >
                {done ? <Check size={16} /> : i + 1}
              </span>
              <span className={`mt-2 text-[11px] sm:text-xs ${done ? 'text-stone-900' : 'text-stone-500'}`}>{step.label}</span>
            </li>
          )
        })}
      </ol>

      {/* History list */}
      <ul className="mt-6 space-y-4 border-l border-stone-200 pl-5">
        {history.map((h) => (
          <li key={h.id} className="relative">
            <span className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-500" />
            <p className="text-sm font-medium text-stone-900">{titleCase(h.status)}</p>
            {h.note && <p className="text-sm text-stone-700">{h.note}</p>}
            <p className="text-xs text-stone-500">
              {formatDateTime(h.created_at)} · {h.changed_by?.full_name || 'Hostel office'}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
