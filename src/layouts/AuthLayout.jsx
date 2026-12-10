// Layout for login / register pages: a centred box with the logo.
import Logo from '../components/Logo'

export default function AuthLayout({ title, subtitle, children, wide = false }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className={`panel w-full rounded-2xl p-6 sm:p-8 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <Logo />
        <h1 className="mt-6 text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-stone-600">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  )
}
