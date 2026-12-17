import { Compass, MapPin } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { useLayoutEffect, useState } from 'react'
import { useAuth } from '@/features/auth/AuthContext'

export function AppLayout() {
  const auth = useAuth()
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()

  useLayoutEffect(() => {
    if (navigationType !== 'POP' && !hash && window.scrollY) {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [hash, navigationType, pathname])
  const [isBusy, setIsBusy] = useState(false)

  async function handleSignIn() {
    setIsBusy(true)
    await auth.signInWithGoogle()
    setIsBusy(false)
  }

  async function handleSignOut() {
    setIsBusy(true)
    await auth.signOut()
    setIsBusy(false)
  }

  return (
    <div className="guide-app bg-guide-page text-guide-ink flex min-h-screen flex-col">
      <header className="on-dark bg-atlas-950/95 sticky top-0 z-30 border-b border-white/10 text-white backdrop-blur-md">
        <div className="guide-shell flex items-center justify-between gap-2 py-2">
          <Link
            to="/"
            className="flex min-h-11 shrink-0 items-center gap-2.5 font-semibold tracking-tight"
            aria-label="Tour Tracker home"
          >
            <span className="from-brass-400 to-brass-600 grid size-9 place-items-center rounded-xl bg-gradient-to-br text-white shadow-lg shadow-black/30">
              <MapPin aria-hidden="true" size={18} />
            </span>
            <span className="font-display hidden text-lg tracking-tight sm:inline">
              Tour Tracker
            </span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-3">
            <Link
              to="/"
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              <Compass aria-hidden="true" size={16} />
              <span className="sr-only sm:not-sr-only">Explore</span>
            </Link>
            {auth.isLoading ? (
              <span className="text-sm text-white/60">Checking account…</span>
            ) : auth.user ? (
              <div className="flex items-center gap-1.5 sm:gap-3">
                <Link
                  to="/admin"
                  className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-white/75 transition hover:bg-white/10 hover:text-white"
                >
                  Manage
                </Link>
                <span className="hidden max-w-48 truncate text-sm text-white/55 md:inline">
                  {auth.user.email}
                </span>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleSignOut()}
                  className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/10 disabled:opacity-60"
                >
                  {isBusy ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                aria-label={isBusy ? 'Opening Google…' : 'Sign in with Google'}
                onClick={() => void handleSignIn()}
                className="bg-brass-400 text-atlas-950 hover:bg-brass-400/90 inline-flex min-h-11 items-center rounded-xl px-3.5 text-xs font-semibold shadow-lg shadow-black/20 transition disabled:opacity-60 sm:px-5 sm:text-sm"
              >
                <span aria-hidden="true" className="sm:hidden">
                  {isBusy ? 'Opening…' : 'Sign in'}
                </span>
                <span className="hidden sm:inline">
                  {isBusy ? 'Opening Google…' : 'Sign in with Google'}
                </span>
              </button>
            )}
          </div>
        </div>
        {auth.error ? (
          <div className="bg-red-950/60 text-red-100">
            <div className="guide-shell flex items-center justify-between gap-3 py-2.5 text-sm">
              <p role="alert">{auth.error}</p>
              <button
                type="button"
                onClick={auth.clearError}
                className="shrink-0 font-semibold underline underline-offset-2"
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : null}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="on-dark bg-atlas-950 contours relative mt-16 overflow-hidden text-white">
        <div className="bg-brass-400/10 absolute -top-24 right-0 size-72 rounded-full blur-3xl" />
        <div className="guide-shell relative flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-9">
          <div>
            <p className="font-display flex items-center gap-2.5 text-xl">
              <span className="from-brass-400 to-brass-600 grid size-8 place-items-center rounded-lg bg-gradient-to-br">
                <MapPin aria-hidden="true" size={16} />
              </span>
              Tour Tracker
            </p>
            <p className="mt-2 max-w-sm text-sm leading-6 text-white/55">
              Hand-picked places in every city. Check them off as you explore.
            </p>
          </div>
          <div className="flex items-center gap-5 text-sm text-white/60">
            <Link to="/" className="font-medium text-white hover:underline">
              All city guides
            </Link>
            <span>Tour Tracker &copy; {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
