// Top navigation bar of the landing page.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import Logo from '../Logo'

const LINKS = [                                             // section links (scroll to #id)
  { href: '#home', label: 'Home' },
  { href: '#features', label: 'Features' },
  { href: '#about', label: 'About' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#contact', label: 'Contact' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)                   // mobile menu open?

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-stone-200 bg-cream">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Logo />

        {/* Desktop links */}
        <ul className="hidden items-center gap-7 text-sm text-stone-700 md:flex">
          {LINKS.map((l) => <li key={l.href}><a href={l.href} className="hover:text-stone-900">{l.label}</a></li>)}
        </ul>
        <div className="hidden items-center gap-3 md:flex">
          <Link to="/login" className="text-sm font-medium text-stone-800 hover:text-stone-900">Login</Link>
          <Link to="/register" className="rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700">
            Get Started
          </Link>
        </div>

        {/* Mobile menu button */}
        <button className="text-stone-800 md:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">
          {open ? <X /> : <Menu />}
        </button>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div className="space-y-1 border-t border-stone-200 px-4 pb-4 md:hidden">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-stone-700 hover:bg-stone-100">{l.label}</a>
          ))}
          <Link to="/login" className="block rounded-lg px-3 py-2 text-stone-700 hover:bg-stone-100">Login</Link>
          <Link to="/register" className="block rounded-full bg-stone-900 px-3 py-2 text-center font-semibold text-white">Get Started</Link>
        </div>
      )}
    </header>
  )
}
