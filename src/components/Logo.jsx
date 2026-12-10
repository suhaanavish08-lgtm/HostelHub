// HostelHub logo: a black rounded square with a white house + the name.
import { Link } from 'react-router-dom'
import { House } from 'lucide-react'

export default function Logo({ to = '/' }) {
  return (
    <Link to={to} className="flex items-center gap-2" aria-label="HostelHub home">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-stone-900 text-white"><House size={18} /></span>
      <span className="text-lg font-bold tracking-tight text-stone-900">HostelHub</span>
    </Link>
  )
}
