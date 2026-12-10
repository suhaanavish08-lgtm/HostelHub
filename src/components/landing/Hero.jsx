// Opening section: headline + buttons on the left, photo with two info cards on the right.
import { Link } from 'react-router-dom'
import { ArrowRight, Play, CheckCircle2, Circle, BedDouble } from 'lucide-react'
import { useFetch } from '../../hooks/useFetch'
import { getPublicStats } from '../../services/hostelService'

// Free photo from Unsplash (Trnava University dormitory), loaded straight from Unsplash.
const PHOTO = 'https://images.unsplash.com/photo-1594027554449-269b0a979e02?w=1200&q=70&auto=format&fit=crop'

// Example of what a normal day looks like in the app (illustration only).
const DAY = [
  { text: 'Room ABH-001 allocated to Arjun', time: '9:14 AM', done: true },
  { text: 'Fan repair assigned to electrician', time: '10:40 AM', done: true },
  { text: 'Mess fee paid by 12 students', time: '1:05 PM', done: true },
  { text: 'Water-tank cleaning notice', time: 'In progress', done: false },
]

export default function Hero() {
  const { data: stats } = useFetch(getPublicStats, [])        // live numbers from Supabase
  const percent = stats?.beds ? Math.round((stats.residents / stats.beds) * 100) : 0 // how full the hostels are

  return (
    <section id="home" className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-32 sm:px-6 lg:grid-cols-2">
      {/* ---------- Left: text ---------- */}
      <div>
        <h1 className="text-[44px] font-extrabold leading-[1.05] sm:text-6xl">
          The smarter way to manage{' '}
          <span className="font-serif text-[52px] font-normal italic underline decoration-brand-500 decoration-[3px] underline-offset-[10px] sm:text-7xl">
            campus living.
          </span>
        </h1>
        <p className="mt-6 max-w-lg text-lg text-stone-600">
          HostelHub handles room applications, complaints with photos, fees and notices in one place — for students,
          wardens and the hostel office.
        </p>

        {/* Buttons */}
        <div className="mt-8 flex flex-wrap items-center gap-5">
          <Link to="/register" className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-6 py-3 font-semibold text-white hover:bg-brand-600">
            Get started <ArrowRight size={18} />
          </Link>
          <a href="#how-it-works" className="inline-flex items-center gap-3 font-semibold text-stone-900">
            <span className="grid h-10 w-10 place-items-center rounded-full border border-stone-400"><Play size={14} /></span>
            See how it works
          </a>
        </div>

        {/* Live numbers */}
        <p className="mt-10 text-sm text-stone-500">
          {stats ? `${stats.hostels} hostels · ${stats.beds} beds · ${stats.residents} residents · ${stats.resolved} issues resolved` : 'Loading live numbers…'}
        </p>
      </div>

      {/* ---------- Right: photo with an orange block behind it ---------- */}
      <div className="relative mx-auto w-full max-w-lg">
        <div className="absolute -bottom-3 -right-3 h-full w-full rounded-3xl bg-brand-500 sm:-bottom-5 sm:-right-5" /> {/* orange block */}
        <img src={PHOTO} alt="Student hostel building" className="relative h-[420px] w-full sm:h-[460px] rounded-3xl bg-stone-300 object-cover grayscale" />

        {/* Card 1 (top right): live occupancy */}
        <div className="card absolute right-4 top-4 w-44 p-4 shadow-lg sm:w-48">
          <p className="flex items-center gap-1.5 text-xs text-stone-500"><BedDouble size={14} /> Beds occupied</p>
          <p className="mt-1 text-3xl font-extrabold text-stone-900">{percent}%</p>
          <div className="mt-2 h-2 rounded-full bg-stone-200">
            <div className="h-2 rounded-full bg-stone-900" style={{ width: `${percent}%` }} />
          </div>
        </div>

        {/* Card 2 (bottom left): a day in the app */}
        <div className="card absolute bottom-6 left-3 right-3 p-4 shadow-lg sm:-left-10 sm:right-auto sm:w-80">
          <div className="mb-3 flex justify-between text-xs">
            <span className="font-semibold text-stone-900">Today in the hostel</span>
            <span className="text-stone-500">Example</span>
          </div>
          <ul className="space-y-2.5">
            {DAY.map((item) => (
              <li key={item.text} className="flex items-center gap-2 text-xs">
                {item.done ? <CheckCircle2 size={16} className="shrink-0 text-stone-900" /> : <Circle size={16} className="shrink-0 text-brand-500" />}
                <span className="flex-1 text-stone-700">{item.text}</span>
                <span className={item.done ? 'text-stone-400' : 'font-semibold text-brand-600'}>{item.time}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
