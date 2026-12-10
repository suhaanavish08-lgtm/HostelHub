// Helpers that turn raw values into nice text for the screen.

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }) // ₹ formatter

export const formatCurrency = (n) => rupees.format(Number(n || 0)) // 42000 → "₹42,000"

export const formatDate = (d) =>                                    // "2027-01-15" → "15 Jan 2027"
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export const formatDateTime = (d) =>                                // date + time, e.g. "15 Jan, 10:30 am"
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'

export function timeAgo(d) {                                        // "5m ago", "3h ago", "2d ago"
  if (!d) return ''                                                 // nothing to show
  const seconds = Math.floor((Date.now() - new Date(d).getTime()) / 1000) // how long ago, in seconds
  if (seconds < 60) return 'just now'                               // under a minute
  const minutes = Math.floor(seconds / 60)                          // convert to minutes
  if (minutes < 60) return `${minutes}m ago`                        // under an hour
  const hours = Math.floor(minutes / 60)                            // convert to hours
  if (hours < 24) return `${hours}h ago`                             // under a day
  const days = Math.floor(hours / 24)                               // convert to days
  return days < 30 ? `${days}d ago` : formatDate(d)                 // older than a month → full date
}

export const titleCase = (s = '') =>                                // "in_progress" → "In Progress"
  s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export const initials = (name = '') =>                              // "Arjun Mehta" → "AM" (for avatars)
  name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?'

export const formatBytes = (b) =>                                   // 204800 → "200 KB"
  b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`

export const isOverdue = (fee) =>                                   // unpaid AND due date already passed
  fee.status === 'pending' && new Date(fee.due_date) < new Date(new Date().toDateString())
