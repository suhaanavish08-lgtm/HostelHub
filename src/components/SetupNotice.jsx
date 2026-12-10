// Shown instead of the app when the .env file is missing.
import Logo from './Logo'

export default function SetupNotice() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="card max-w-lg p-8">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold">Connect Supabase</h1>
        <p className="mt-2 text-sm text-stone-600">
          Copy <code className="text-brand-700">.env.example</code> to <code className="text-brand-700">.env</code>, add your
          project URL and anon key, then restart <code className="text-brand-700">npm run dev</code>. See README.md.
        </p>
      </div>
    </div>
  )
}
