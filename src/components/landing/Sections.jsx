// Features, About and How It Works sections of the landing page.
import { BedDouble, Camera, Wallet, Bell, ShieldCheck, BarChart3, UserPlus, Search, ClipboardCheck, Home } from 'lucide-react'

// Section title used by all three sections.
function SectionTitle({ eyebrow, title, text }) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-bold sm:text-4xl">{title}</h2>
      {text && <p className="mt-3 text-stone-600">{text}</p>}
    </div>
  )
}

const FEATURES = [
  { icon: BedDouble, title: 'Room Explorer', text: 'Browse hostels by floor, see free beds and facilities, and apply in one click.' },
  { icon: Camera, title: 'Complaints with Photos', text: 'Attach up to five photos. Wardens see them and update a clear status timeline.' },
  { icon: Wallet, title: 'Fees & Payments', text: 'See dues, due dates and receipts. Admins configure fee structures per hostel.' },
  { icon: Bell, title: 'Live Notifications', text: 'Approvals, complaint updates and notices arrive instantly, no refresh needed.' },
  { icon: ShieldCheck, title: 'Secure by Design', text: 'Row Level Security: students see only their data, wardens only their hostels.' },
  { icon: BarChart3, title: 'Analytics & Reports', text: 'Live occupancy charts and CSV exports for the hostel office.' },
]

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <SectionTitle eyebrow="Features" title="Everything a campus hostel needs" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title}>
            <div className="card h-full p-6">
              <span className="inline-grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><f.icon size={22} /></span>
              <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-stone-600">{f.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function About() {
  return (
    <section id="about" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <div>
        <div className="card grid gap-10 p-8 sm:p-12 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">About</p>
            <h2 className="mt-2 text-3xl font-bold">Built for students, wardens and the hostel office</h2>
          </div>
          <div className="space-y-4 text-stone-600">
            <p>
              HostelHub replaces paper registers and scattered WhatsApp messages with one simple web app. Students apply for
              rooms and raise complaints, wardens manage their own hostels, and administrators see the whole campus.
            </p>
            <p>
              It runs on Supabase (PostgreSQL), so every number you see is live from the database — and room allocation uses
              locked transactions so a bed can never be given to two students.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

const STEPS = [
  { icon: UserPlus, title: 'Register', text: 'Sign up with your SRN and college e-mail, then verify your e-mail.' },
  { icon: Search, title: 'Explore & apply', text: 'Filter rooms by hostel, floor and type, then apply for a free bed.' },
  { icon: ClipboardCheck, title: 'Warden approves', text: 'Your warden reviews the application and allocates the room.' },
  { icon: Home, title: 'Move in', text: 'See your room and roommates, pay fees and raise complaints.' },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <SectionTitle eyebrow="How it works" title="From sign-up to move-in in four steps" />
      <ol className="grid gap-5 md:grid-cols-4">
        {STEPS.map((s, i) => (
          <div key={s.title}>
            <li className="card relative h-full p-6">
              <span className="absolute right-5 top-5 font-display text-4xl font-extrabold text-stone-900/5">0{i + 1}</span>
              <s.icon className="text-brand-700" size={26} />
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-stone-600">{s.text}</p>
            </li>
          </div>
        ))}
      </ol>
    </section>
  )
}
