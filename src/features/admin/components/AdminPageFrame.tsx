import { useState, type PropsWithChildren } from 'react'
import {
  ArrowUpRight,
  Inbox,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  MapPin,
  MapPinned,
} from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { Avatar } from '@/features/admin/components/ui'
import { displayNameFor } from '@/features/admin/overview'

export function AdminPageFrame({
  children,
  pendingRequests = 0,
}: PropsWithChildren<{ pendingRequests?: number }>) {
  const auth = useAuth()
  const [isBusy, setIsBusy] = useState(false)

  async function signOut() {
    setIsBusy(true)
    await auth.signOut()
    setIsBusy(false)
  }

  const name = auth.user ? displayNameFor(auth.user) : ''

  return (
    <div className="bg-paper text-ink min-h-screen">
      <aside className="bg-atlas-950 contours fixed inset-y-0 left-0 z-20 hidden w-72 flex-col lg:flex">
        <Link to="/admin" className="flex items-center gap-3 px-6 pt-7 pb-6">
          <span className="from-atlas-600 to-atlas-700 grid size-10 place-items-center rounded-xl bg-gradient-to-br text-white shadow-lg shadow-black/30">
            <MapPin size={20} aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="font-display block text-xl text-white">
              Tour Tracker
            </span>
            <span className="text-brass-400 block pt-0.5 text-[10px] font-semibold tracking-[0.22em] uppercase">
              Atlas Studio
            </span>
          </span>
        </Link>
        <nav aria-label="Admin navigation" className="flex-1 px-4 py-2">
          <p className="px-3 pb-2 text-[10px] font-semibold tracking-[0.18em] text-white/35 uppercase">
            Workspace
          </p>
          <AdminLinks pendingRequests={pendingRequests} />
        </nav>
        <div className="space-y-2 p-4">
          <Link
            to="/"
            className="group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm text-white/60 transition-colors hover:bg-white/5 hover:text-white"
          >
            <span>View public site</span>
            <ArrowUpRight
              size={15}
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
          {auth.user ? (
            <div className="flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/10">
              <Avatar name={auth.user.email ?? name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">
                  {name}
                </p>
                <p className="truncate text-xs text-white/45">
                  {auth.user.email}
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void signOut()}
                aria-label={isBusy ? 'Signing out…' : 'Sign out'}
                title="Sign out"
                className="rounded-lg p-2 text-white/50 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : null}
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="bg-atlas-950 flex items-center justify-between gap-3 px-4 py-3 lg:hidden">
          <Link to="/admin" className="flex items-center gap-2.5 text-white">
            <span className="bg-atlas-700 grid size-8 place-items-center rounded-lg">
              <MapPin size={16} aria-hidden="true" />
            </span>
            <span className="font-display text-lg">Tour Tracker</span>
          </Link>
          <div className="flex items-center gap-1 text-sm text-white/70">
            <Link to="/" className="rounded-lg px-3 py-2 hover:bg-white/10">
              Public site
            </Link>
            {auth.user ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void signOut()}
                className="rounded-lg px-3 py-2 hover:bg-white/10 disabled:opacity-50"
              >
                {isBusy ? 'Signing out…' : 'Sign out'}
              </button>
            ) : null}
          </div>
        </header>
        <nav
          aria-label="Admin navigation"
          className="border-edge bg-card/90 sticky top-0 z-10 flex gap-1 overflow-x-auto border-b px-3 py-2 backdrop-blur lg:hidden"
        >
          <AdminLinks pendingRequests={pendingRequests} compact />
        </nav>
        {auth.error ? (
          <div className="flex items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-800 sm:px-10">
            <p role="alert">{auth.error}</p>
            <button
              type="button"
              onClick={auth.clearError}
              className="shrink-0 font-semibold underline underline-offset-2"
            >
              Dismiss
            </button>
          </div>
        ) : null}
        <main className="mx-auto max-w-[1280px] px-5 py-8 sm:px-10 sm:py-12">
          {children}
        </main>
      </div>
    </div>
  )
}

function AdminLinks({
  pendingRequests,
  compact = false,
}: {
  pendingRequests: number
  compact?: boolean
}) {
  const links = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/cities', label: 'City catalog', icon: MapPinned },
    { to: '/admin/places', label: 'Places', icon: ListOrdered },
    {
      to: '/admin/requests',
      label: 'City requests',
      icon: Inbox,
      badge: pendingRequests,
    },
  ]
  return (
    <>
      {links.map(({ to, label, icon: Icon, end, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            compact
              ? `flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-atlas-700 text-white' : 'text-mute hover:bg-atlas-100'}`
              : `group relative my-1 flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-all duration-200 ${isActive ? 'bg-white/10 text-white shadow-inner ring-1 ring-white/10' : 'text-white/60 hover:bg-white/5 hover:text-white'}`
          }
        >
          {({ isActive }) => (
            <>
              {!compact && isActive ? (
                <span className="bg-brass-400 absolute top-2.5 bottom-2.5 -left-4 w-1 rounded-r-full" />
              ) : null}
              <Icon size={18} aria-hidden="true" />
              {label}
              {badge ? (
                <span
                  aria-hidden="true"
                  className="bg-brass-400 text-atlas-950 ml-auto grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold"
                >
                  {badge}
                </span>
              ) : null}
            </>
          )}
        </NavLink>
      ))}
    </>
  )
}
