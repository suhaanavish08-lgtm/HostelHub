// 404 page for unknown URLs.
import { Link } from 'react-router-dom'
import Logo from '../components/Logo'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo />
      <h1 className="text-5xl font-bold text-brand-700">404</h1>
      <p className="text-stone-600">This page does not exist.</p>
      <Link to="/" className="text-brand-700 hover:underline">Back to home</Link>
    </div>
  )
}
