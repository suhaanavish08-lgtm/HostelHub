// A simple table with clickable (sortable) headers, a search box and pagination.
// It is used together with the useTable hook.
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'

// columns: [{ key: 'created_at', label: 'Date', render: (row) => ..., sortable: true }]
export function DataTable({ table, columns, onRowClick, empty }) {
  if (table.total === 0) return empty || <p className="py-8 text-center text-sm text-stone-600">No records found.</p>

  return (
    <div>
      {/* Horizontal scroll on small screens */}
      <div className="overflow-x-auto rounded-xl border border-stone-200">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-600">
            <tr>
              {columns.map((col) => (
                <th key={col.label} className="px-4 py-3 font-medium">
                  {col.sortable ? (
                    <button onClick={() => table.toggleSort(col.key)} className="inline-flex items-center gap-1 hover:text-stone-900">
                      {col.label}
                      {table.sortKey === col.key && (table.sortDir === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                    </button>
                  ) : col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {table.pageRows.map((row) => (
              <tr
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition hover:bg-stone-50 ${onRowClick ? 'cursor-pointer' : ''}`}
              >
                {columns.map((col) => (
                  <td key={col.label} className="px-4 py-3 align-middle text-stone-800">
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination table={table} />
    </div>
  )
}

// "Page 1 of 3  ‹ ›"
export function Pagination({ table }) {
  if (table.totalPages <= 1) return null                     // no buttons needed
  return (
    <div className="mt-3 flex items-center justify-between text-sm text-stone-600">
      <span>Page {table.page} of {table.totalPages} · {table.total} records</span>
      <div className="flex gap-1">
        <button aria-label="Previous page" disabled={table.page === 1} onClick={() => table.setPage(table.page - 1)}
          className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-100 disabled:opacity-40">
          <ChevronLeft size={16} />
        </button>
        <button aria-label="Next page" disabled={table.page === table.totalPages} onClick={() => table.setPage(table.page + 1)}
          className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-100 disabled:opacity-40">
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}

// Search input with a magnifying-glass icon.
export function SearchBox({ value, onChange, placeholder = 'Search…' }) {
  return (
    <div className="relative">
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
      <input
        className="input pl-9"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label="Search"
      />
    </div>
  )
}
