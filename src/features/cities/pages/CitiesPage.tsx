import { useQuery } from '@tanstack/react-query'
import { ArrowDown, CheckCheck, Compass, Sparkles } from 'lucide-react'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/shared/QueryState'
import { CityCard } from '@/features/cities/components/CityCard'
import { RequestCityCard } from '@/features/cities/components/RequestCityCard'
import { fetchCities } from '@/features/cities/api'
import { usePageMetadata } from '@/features/cities/usePageMetadata'

export function CitiesPage() {
  const citiesQuery = useQuery({ queryKey: ['cities'], queryFn: fetchCities })
  usePageMetadata({
    title: 'Tour Tracker · City guides',
    description:
      'Explore recommended places and keep track of where you’ve been.',
    image: '',
  })

  return (
    <div className="guide-shell pt-5 pb-4 sm:pt-8">
      <section className="on-dark bg-atlas-900 contours rise relative overflow-hidden rounded-[32px] px-6 py-12 text-white shadow-[0_40px_80px_-40px_#0b1f18] sm:px-12 sm:py-20">
        <div className="bg-brass-400/20 absolute -top-28 -right-20 size-96 rounded-full blur-3xl" />
        <div className="bg-atlas-600/30 absolute -bottom-32 -left-24 size-96 rounded-full blur-3xl" />
        <div className="relative max-w-2xl">
          <p className="text-brass-400 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.22em] uppercase">
            <Compass aria-hidden="true" size={15} /> Curated city guides
          </p>
          <h1 className="guide-display mt-5 text-5xl sm:text-7xl">
            Choose your next city
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/70 sm:text-lg">
            Find places worth a stop and check them off as you go.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#city-guides"
              className="bg-brass-400 text-atlas-950 hover:bg-brass-400/90 inline-flex h-12 items-center gap-2 rounded-xl px-6 text-sm font-semibold shadow-lg shadow-black/20 transition hover:-translate-y-0.5"
            >
              <ArrowDown aria-hidden="true" size={16} /> Browse guides
            </a>
            {citiesQuery.data?.length ? (
              <span className="inline-flex h-12 items-center rounded-xl px-4 text-sm font-medium text-white/80 tabular-nums ring-1 ring-white/20">
                {citiesQuery.data.length}{' '}
                {citiesQuery.data.length === 1 ? 'guide' : 'guides'} to explore
              </span>
            ) : null}
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-white/60">
            <li className="flex items-center gap-2">
              <Sparkles
                aria-hidden="true"
                size={15}
                className="text-brass-400"
              />
              Hand-picked places
            </li>
            <li className="flex items-center gap-2">
              <CheckCheck
                aria-hidden="true"
                size={15}
                className="text-brass-400"
              />
              Tick off as you go
            </li>
          </ul>
        </div>
      </section>

      <section id="city-guides" className="scroll-mt-20 pt-14 sm:pt-16">
        <header className="mb-7 flex items-end justify-between gap-3">
          <div>
            <p className="text-brass-600 text-xs font-semibold tracking-[0.2em] uppercase">
              Destinations
            </p>
            <h2 className="guide-display mt-2 text-3xl sm:text-4xl">
              All city guides
            </h2>
          </div>
        </header>

        {citiesQuery.isPending ? (
          <LoadingState label="Finding city guides…" />
        ) : citiesQuery.isError ? (
          <ErrorState
            title="We couldn’t load the city guides"
            message={
              citiesQuery.error.message ||
              'Check your connection and try again.'
            }
            onRetry={() => void citiesQuery.refetch()}
          />
        ) : citiesQuery.data.length === 0 ? (
          <EmptyState
            title="No city guides yet"
            message="Request a city below to suggest where we should start."
          />
        ) : (
          <div
            className={
              citiesQuery.data.length === 1
                ? 'grid'
                : 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3'
            }
          >
            {citiesQuery.data.map((city) => (
              <CityCard
                key={city.id}
                city={city}
                featured={citiesQuery.data.length === 1}
              />
            ))}
          </div>
        )}

        <RequestCityCard />
      </section>
    </div>
  )
}
