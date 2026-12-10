// Cards, page headers and statistic tiles.

// A rounded box. "title" and "action" (e.g. a button) are optional.
export function Card({ title, action, children, className = '' }) {
  return (
    <section className={`card p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold">{title}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

// Title row at the top of every dashboard page.
export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-stone-600">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

// Small statistic tile: icon + big number + label.
export function StatCard({ icon: Icon, label, value, hint, format = (v) => v, color = 'text-brand-700' }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-stone-600">{label}</p>
        {Icon && <Icon size={18} className={color} />}
      </div>
      <p className="mt-3 font-display text-3xl font-bold text-stone-900">{format(Number(value) || 0)}</p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  )
}
