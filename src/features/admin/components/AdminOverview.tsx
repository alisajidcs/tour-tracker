import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  ImageOff,
  Inbox,
  ListChecks,
  MapPinned,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorState } from '@/components/shared/QueryState'
import { AdminPageFrame } from '@/features/admin/components/AdminPageFrame'
import {
  Chip,
  CompletionRing,
  ImageThumb,
  Skeleton,
} from '@/features/admin/components/ui'
import {
  fetchCatalogPlaces,
  fetchPendingCityRequests,
} from '@/features/admin/api'
import {
  displayNameFor,
  greetingFor,
  summarizeCatalog,
  timeAgo,
} from '@/features/admin/overview'
import { useAuth } from '@/features/auth/AuthContext'
import { fetchCities } from '@/features/cities/api'

export function AdminOverview() {
  const auth = useAuth()
  const citiesQuery = useQuery({ queryKey: ['cities'], queryFn: fetchCities })
  const requestsQuery = useQuery({
    queryKey: ['city-requests', 'pending'],
    queryFn: fetchPendingCityRequests,
  })
  const placesQuery = useQuery({
    queryKey: ['catalog-places'],
    queryFn: fetchCatalogPlaces,
  })

  const requests = requestsQuery.data ?? []
  const frameProps = { pendingRequests: requests.length }

  if (citiesQuery.isError || placesQuery.isError) {
    const error = citiesQuery.error ?? placesQuery.error
    return (
      <AdminPageFrame {...frameProps}>
        <ErrorState
          title="The overview could not be loaded"
          message={error?.message ?? 'Try again in a moment.'}
          onRetry={() => {
            void citiesQuery.refetch()
            void placesQuery.refetch()
          }}
        />
      </AdminPageFrame>
    )
  }

  if (!citiesQuery.data || !placesQuery.data) {
    return (
      <AdminPageFrame {...frameProps}>
        <div role="status" aria-label="Loading overview" className="space-y-6">
          <Skeleton className="h-64 rounded-3xl" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-32" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-3xl" />
        </div>
      </AdminPageFrame>
    )
  }

  const cities = citiesQuery.data
  const summary = summarizeCatalog(cities, placesQuery.data)
  const now = new Date()
  const name = auth.user ? displayNameFor(auth.user) : 'there'
  const emptyCities = cities.filter((city) =>
    summary.emptyCityIds.includes(city.id),
  )
  const attention = [
    ...(requestsQuery.isError
      ? [
          {
            key: 'requests-error',
            to: '/admin/requests',
            icon: Inbox,
            title: 'City requests could not be loaded',
            detail: 'Open the requests page to retry.',
            action: 'Open',
          },
        ]
      : []),
    ...(requests.length
      ? [
          {
            key: 'requests',
            to: '/admin/requests',
            icon: Inbox,
            title: `${requests.length} city ${requests.length === 1 ? 'request' : 'requests'} waiting`,
            detail: requests
              .slice(0, 3)
              .map(
                (request) =>
                  `${request.city_name} · ${timeAgo(request.created_at, now)}`,
              )
              .join('  ·  '),
            action: 'Review',
          },
        ]
      : []),
    ...emptyCities.slice(0, 3).map((city) => ({
      key: `empty-${city.id}`,
      to: `/admin/places?city=${city.id}`,
      icon: Sparkles,
      title: `${city.name} has no places yet`,
      detail: 'Let AI Tour Guide draft a first set of places.',
      action: 'Fill it',
    })),
    ...(summary.placesMissingImage
      ? [
          {
            key: 'images',
            to: '/admin/places',
            icon: ImageOff,
            title: `${summary.placesMissingImage} ${summary.placesMissingImage === 1 ? 'place has' : 'places have'} no image`,
            detail:
              'Places with a cover photo look far more inviting to travelers.',
            action: 'Fix',
          },
        ]
      : []),
    ...(summary.placesMissingDetails
      ? [
          {
            key: 'details',
            to: '/admin/places',
            icon: FileText,
            title: `${summary.placesMissingDetails} ${summary.placesMissingDetails === 1 ? 'place needs' : 'places need'} a full description`,
            detail: 'Longer descriptions make place pages feel complete.',
            action: 'Write',
          },
        ]
      : []),
  ]

  return (
    <AdminPageFrame {...frameProps}>
      <section className="bg-atlas-900 contours rise relative overflow-hidden rounded-[28px] p-7 text-white shadow-[0_30px_70px_-30px_#0b1f18] sm:p-10">
        <div className="bg-brass-400/20 absolute -top-24 -right-16 size-72 rounded-full blur-3xl" />
        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-brass-400 text-xs font-semibold tracking-[0.2em] uppercase">
              {now.toLocaleDateString(undefined, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
            <h1 className="font-display mt-3 text-4xl leading-[1.05] tracking-tight sm:text-5xl">
              {greetingFor(now)}, {name}
            </h1>
            <p className="mt-4 max-w-lg text-base leading-7 text-white/70">
              Your atlas holds{' '}
              <strong className="font-semibold text-white">
                {summary.cityCount}{' '}
                {summary.cityCount === 1 ? 'city' : 'cities'}
              </strong>{' '}
              and{' '}
              <strong className="font-semibold text-white">
                {summary.placeCount}{' '}
                {summary.placeCount === 1 ? 'place' : 'places'}
              </strong>
              {requestsQuery.isError
                ? '. Traveler requests could not be loaded.'
                : requests.length
                  ? `, and ${requests.length} traveler ${requests.length === 1 ? 'request is' : 'requests are'} waiting for you.`
                  : attention.length
                    ? '.'
                    : '. Nothing is waiting on you right now.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/admin/cities?new=1"
                className="bg-brass-400 text-atlas-950 hover:bg-brass-400/90 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-lg shadow-black/20 transition hover:-translate-y-0.5"
              >
                <Sparkles size={16} aria-hidden="true" />
                Create a city with AI Tour Guide
              </Link>
              <Link
                to="/admin/places"
                className="inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-medium text-white ring-1 ring-white/25 transition hover:bg-white/10"
              >
                Manage places <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-5 rounded-3xl bg-white/[0.07] p-5 ring-1 ring-white/10 backdrop-blur lg:flex-col lg:items-center lg:px-9 lg:py-7">
            <CompletionRing
              percent={summary.completeness}
              size={96}
              strokeWidth={8}
              tone="dark"
            />
            <div className="lg:text-center">
              <p className="text-sm font-semibold">Guide completeness</p>
              <p className="mt-1 max-w-40 text-xs leading-5 text-white/55">
                Share of places with a cover image and a full description.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-label="Catalog statistics"
        className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {[
          {
            label: 'Cities',
            value: summary.cityCount,
            note: 'live in the public guide',
            icon: MapPinned,
            to: '/admin/cities',
          },
          {
            label: 'Places',
            value: summary.placeCount,
            note: 'ready to be checked off',
            icon: ListChecks,
            to: '/admin/places',
          },
          {
            label: 'Requests',
            value: requestsQuery.isError ? '–' : requests.length,
            note: requestsQuery.isError
              ? 'could not be loaded'
              : requests.length
                ? 'waiting for a guide'
                : 'inbox is clear',
            icon: Inbox,
            to: '/admin/requests',
          },
          {
            label: 'Missing images',
            value: summary.placesMissingImage,
            note: summary.placesMissingImage
              ? 'worth a quick fix'
              : 'every place has one',
            icon: ImageOff,
            to: '/admin/places',
          },
        ].map(({ label, value, note, icon: Icon, to }, index) => (
          <Link
            key={label}
            to={to}
            style={{ animationDelay: `${index * 70}ms` }}
            className="border-edge bg-card rise group shadow-card hover:shadow-lift rounded-3xl border p-5 transition-all duration-300 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <span className="text-mute text-sm font-medium">{label}</span>
              <span className="bg-atlas-100 text-atlas-700 group-hover:bg-atlas-700 grid size-9 place-items-center rounded-xl transition-colors group-hover:text-white">
                <Icon size={17} aria-hidden="true" />
              </span>
            </div>
            <p className="font-display text-ink mt-4 text-5xl tracking-tight">
              {value}
            </p>
            <p className="text-mute mt-1 text-xs">{note}</p>
          </Link>
        ))}
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <section
          aria-labelledby="overview-cities"
          className="border-edge bg-card shadow-card rounded-3xl border p-6"
        >
          <div className="flex items-center justify-between">
            <h2
              id="overview-cities"
              className="font-display text-ink text-2xl tracking-tight"
            >
              Your cities
            </h2>
            <Link
              to="/admin/cities"
              className="text-atlas-700 hover:text-atlas-800 inline-flex items-center gap-1 text-sm font-semibold"
            >
              View all <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          {cities.length ? (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {cities.slice(0, 6).map((city) => {
                const health = summary.byCity[city.id]
                return (
                  <li key={city.id}>
                    <Link
                      to={`/admin/places?city=${city.id}`}
                      className="border-edge hover:border-atlas-700/40 hover:bg-atlas-50 flex items-center gap-3 rounded-2xl border bg-white p-2.5 pr-4 transition-colors"
                    >
                      <ImageThumb
                        src={city.image_url}
                        alt=""
                        className="size-16 shrink-0 rounded-xl"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="text-ink block truncate text-sm font-semibold">
                          {city.name}
                        </span>
                        <span className="text-mute block text-xs">
                          {health.placeCount}{' '}
                          {health.placeCount === 1 ? 'place' : 'places'}
                        </span>
                      </span>
                      <CompletionRing percent={health.percent} size={38} />
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-mute mt-5 text-sm">
              No cities yet. Create your first one to get started.
            </p>
          )}
        </section>

        <section
          aria-labelledby="overview-attention"
          className="border-edge bg-card shadow-card rounded-3xl border p-6"
        >
          <div className="flex items-center justify-between">
            <h2
              id="overview-attention"
              className="font-display text-ink text-2xl tracking-tight"
            >
              Needs attention
            </h2>
            {attention.length ? (
              <Chip tone="warn">{attention.length}</Chip>
            ) : null}
          </div>
          {attention.length ? (
            <ul className="mt-4 space-y-2">
              {attention.map(
                ({ key, to, icon: Icon, title, detail, action }) => (
                  <li key={key}>
                    <Link
                      to={to}
                      className="hover:bg-atlas-50 group flex items-start gap-3 rounded-2xl p-3 transition-colors"
                    >
                      <span className="bg-brass-100 text-brass-600 mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl">
                        <Icon size={17} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="text-ink block text-sm font-semibold">
                          {title}
                        </span>
                        <span className="text-mute mt-0.5 block text-xs leading-5">
                          {detail}
                        </span>
                      </span>
                      <span className="text-atlas-700 mt-1 inline-flex items-center gap-1 text-xs font-semibold opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                        {action} <ArrowRight size={13} aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ),
              )}
            </ul>
          ) : (
            <div className="mt-6 flex flex-col items-center py-8 text-center">
              <span className="bg-atlas-100 text-atlas-700 grid size-14 place-items-center rounded-2xl">
                <CheckCircle2 size={26} aria-hidden="true" />
              </span>
              <p className="font-display text-ink mt-4 text-xl">
                Everything looks great
              </p>
              <p className="text-mute mt-1 max-w-56 text-sm leading-6">
                No gaps, no waiting requests. Time to add another city?
              </p>
            </div>
          )}
        </section>
      </div>
    </AdminPageFrame>
  )
}
