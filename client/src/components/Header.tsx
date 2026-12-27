import type { Reminder, SavedHandyman } from '../../../shared/types.ts'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'

const REFRESH_MS = 10_000

// Customers look for handymen, handymen look for jobs. Nobody needs both.
const LINKS = {
  visitor: [
    { page: 'handymen', label: 'Handymen' },
    { page: 'trust', label: 'Trust' },
  ],
  customer: [
    { page: 'handymen', label: 'Handymen' },
    { page: 'my-jobs', label: 'My jobs' },
    { page: 'saved', label: 'Saved' },
    // The link to Trust is in the footer, five links do not fit on a phone.
    { page: 'building', label: 'Building' },
  ],
  handyman: [
    { page: '', label: 'Dashboard' },
    { page: 'jobs', label: 'Find jobs' },
    { page: 'my-jobs', label: 'My jobs' },
    { page: 'trust', label: 'Trust' },
  ],
}

function Header({ page }: { page: string }) {
  const { user, logOut } = useAuth()
  const links = LINKS[user?.role ?? 'visitor']

  return (
    <header className="bg-ink text-white sm:sticky sm:top-0 sm:z-10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <a href="#/" className="flex items-center gap-2.5 text-lg font-extrabold [font-stretch:112%]">
          <img src="/icon.svg" alt="" className="size-8" />
          Pošteni Majstor
        </a>
        <nav aria-label="Main" className="order-last flex w-full gap-1 font-semibold sm:order-none sm:mr-auto sm:w-auto">
          {links.map((link) => (
            <a
              key={link.page}
              href={`#/${link.page}`}
              aria-current={page === link.page ? 'page' : undefined}
              className="rounded-lg px-1.5 py-1.5 text-[0.9375rem] whitespace-nowrap sm:text-base hover:bg-white/10 aria-[current=page]:bg-white/15 sm:px-3"
            >
              {link.label}
              {link.page === 'saved' && <EarlierDaysBadge key={page} />}
              {link.page === 'my-jobs' && user?.role === 'customer' && <DueBadge key={page} />}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4 font-semibold sm:ml-0">
          {user ? (
            <>
              <span className="hidden text-white/80 lg:inline">{user.name}</span>
              <button onClick={logOut} className="hover:underline">Log out</button>
            </>
          ) : (
            <>
              <a href="#/login" className="hover:underline">Log in</a>
              <a href="#/register" className="bg-signal text-ink rounded-lg px-3.5 py-1.5 font-bold hover:bg-amber-300">Sign up</a>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

/** Counts the saved handymen who are free earlier than the customer was told. */
function EarlierDaysBadge() {
  const { data } = useFetch<SavedHandyman[]>('/saved', REFRESH_MS)
  const count = data?.filter(({ earlierThan }) => earlierThan).length ?? 0
  return <Badge count={count} label="free earlier" />
}

/** Counts reminders that are due in the next two weeks. */
function DueBadge() {
  const { data } = useFetch<Reminder[]>('/reminders')
  return <Badge count={data?.filter(({ isDue }) => isDue).length ?? 0} label="reminders" />
}

function Badge({ count, label }: { count: number; label: string }) {
  if (count === 0) return null
  return (
    <span className="bg-signal text-ink ml-1 rounded-full px-1.5 text-sm font-bold">
      {count}
      <span className="sr-only"> {label}</span>
    </span>
  )
}

export default Header
