// Dropdown to pick one of "my hostels" (or all of them). Used on warden/admin pages.
export default function HostelFilter({ hostels, value, onChange, allLabel = 'All my hostels' }) {
  if (hostels.length <= 1 && !value) return null              // only one hostel → no need to choose
  return (
    <select className="input w-auto" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Filter by hostel">
      <option value="">{allLabel}</option>
      {hostels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
    </select>
  )
}
