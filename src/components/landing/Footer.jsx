// Footer at the bottom of the landing page.
import { Link } from 'react-router-dom'
import Logo from '../Logo'

export default function Footer() {
  return (
    <footer className="border-t border-stone-200">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-stone-600">Smart hostel management for modern campuses.</p>
        </div>
        <div>
          <p className="font-semibold text-stone-900">Explore</p>
          <ul className="mt-3 space-y-2 text-sm text-stone-600">
            <li><a href="#features" className="hover:text-stone-900">Features</a></li>
            <li><a href="#how-it-works" className="hover:text-stone-900">How it works</a></li>
            <li><a href="#contact" className="hover:text-stone-900">Contact</a></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-stone-900">Account</p>
          <ul className="mt-3 space-y-2 text-sm text-stone-600">
            <li><Link to="/login" className="hover:text-stone-900">Login</Link></li>
            <li><Link to="/register" className="hover:text-stone-900">Student registration</Link></li>
            <li><Link to="/forgot-password" className="hover:text-stone-900">Forgot password</Link></li>
          </ul>
        </div>
      </div>
      <p className="border-t border-stone-200 py-5 text-center text-xs text-stone-500">
        © {new Date().getFullYear()} HostelHub. Built with React and Supabase.
      </p>
    </footer>
  )
}
