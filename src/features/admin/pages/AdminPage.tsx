import { Navigate, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import type { PropsWithChildren } from 'react'
import { Link } from 'react-router-dom'
import { Compass, MapPin, Sparkles, WandSparkles } from 'lucide-react'
import { ErrorState } from '@/components/shared/QueryState'
import { Button } from '@/components/ui/button'
import { AdminCatalog } from '@/features/admin/components/AdminCatalog'
import { AdminOverview } from '@/features/admin/components/AdminOverview'
import { AdminPageFrame } from '@/features/admin/components/AdminPageFrame'
import { Skeleton } from '@/features/admin/components/ui'
import { checkAdminMembership } from '@/features/admin/api'
import { useAuth } from '@/features/auth/AuthContext'

export function AdminPage() {
  const auth = useAuth()
  const location = useLocation()
  const membershipQuery = useQuery({
    queryKey: ['admin-membership', auth.user?.id],
    queryFn: () => checkAdminMembership(auth.user!.id),
    enabled: Boolean(auth.user),
    staleTime: Infinity,
    retry: false,
  })

  if (auth.isLoading) return <GateLoading label="Checking account…" />

  if (!auth.user) {
    return (
      <AdminGate
        title="Sign in to manage the catalog"
        message="Only the designated administrator can add or change city guides."
      >
        <Button size="lg" onClick={() => void auth.signInWithGoogle()}>
          Sign in with Google
        </Button>
      </AdminGate>
    )
  }

  if (membershipQuery.isPending) {
    return <GateLoading label="Checking administrator access…" />
  }

  if (membershipQuery.isError) {
    return (
      <AdminPageFrame>
        <ErrorState
          title="Administrator access could not be checked"
          message={membershipQuery.error.message}
          onRetry={() => void membershipQuery.refetch()}
        />
      </AdminPageFrame>
    )
  }

  if (!membershipQuery.data) {
    return (
      <AdminGate
        title="Administrator access required"
        message="This account can browse the catalog, but it cannot change it."
      >
        <div className="flex flex-wrap gap-3">
          <Link
            to="/"
            className="bg-atlas-700 hover:bg-atlas-800 inline-flex h-12 items-center rounded-xl px-5 font-medium text-white transition-colors"
          >
            Back to the public guides
          </Link>
          <Button
            variant="outline"
            size="lg"
            onClick={() => void auth.signOut()}
          >
            Use another account
          </Button>
        </div>
      </AdminGate>
    )
  }

  if (location.pathname === '/admin') return <AdminOverview />

  if (
    !['/admin/cities', '/admin/places', '/admin/requests'].includes(
      location.pathname,
    )
  )
    return <Navigate to="/admin" replace />

  return <AdminCatalog key={`${location.pathname}${location.search}`} />
}

function GateLoading({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="bg-paper grid min-h-screen place-items-center"
    >
      <div className="flex flex-col items-center gap-4">
        <span className="bg-atlas-700 orb grid size-14 place-items-center rounded-2xl text-white shadow-lg">
          <MapPin size={24} aria-hidden="true" />
        </span>
        <Skeleton className="h-3 w-40" />
        <span className="sr-only">{label}</span>
      </div>
    </div>
  )
}

function AdminGate({
  title,
  message,
  children,
}: PropsWithChildren<{ title: string; message: string }>) {
  return (
    <div className="bg-paper grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="bg-atlas-950 contours relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="bg-brass-400/25 absolute -right-20 -bottom-24 size-96 rounded-full blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="from-atlas-600 to-atlas-700 grid size-11 place-items-center rounded-xl bg-gradient-to-br shadow-lg shadow-black/30">
            <MapPin size={22} aria-hidden="true" />
          </span>
          <span className="font-display text-2xl">Tour Tracker</span>
        </div>
        <div className="relative max-w-lg">
          <p className="text-brass-400 text-xs font-semibold tracking-[0.22em] uppercase">
            Atlas Studio
          </p>
          <p className="font-display mt-4 text-5xl leading-[1.05] tracking-tight">
            Curate the places people dream about.
          </p>
          <ul className="mt-10 space-y-4 text-white/70">
            {[
              {
                icon: Sparkles,
                text: 'Draft whole city guides with AI',
              },
              { icon: Compass, text: 'Reorder places with a simple drag' },
              {
                icon: WandSparkles,
                text: 'Polish every detail before travelers see it',
              },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-xl bg-white/10 ring-1 ring-white/10">
                  <Icon size={16} aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/40">
          Changes go straight to the public catalog.
        </p>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="rise border-edge bg-card shadow-lift w-full max-w-md rounded-[28px] border p-8 sm:p-10">
          <span className="bg-atlas-100 text-atlas-700 grid size-12 place-items-center rounded-2xl">
            <MapPin size={22} aria-hidden="true" />
          </span>
          <p className="text-atlas-700 mt-6 text-xs font-semibold tracking-[0.18em] uppercase">
            Catalog admin
          </p>
          <h1 className="font-display text-ink mt-2 text-3xl leading-tight tracking-tight">
            {title}
          </h1>
          <p className="text-mute mt-3 text-sm leading-6">{message}</p>
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </div>
  )
}
